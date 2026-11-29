import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  FileText,
  CheckCircle2,
  AlertTriangle,
  X,
  Trash2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Receipt,
  ShoppingCart,
  TrendingDown,
  CreditCard,
  Building2,
  Calendar,
  Hash,
  ChevronDown,
  ChevronUp,
  Cpu,
  RotateCw,
  Calculator,
  ArrowLeftRight
} from 'lucide-react';
import { createWorker, PSM } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  parsePersianDocumentLayout,
  normalizePersianText,
  isGarbledPdfText,
  type OcrWordBox
} from '../utils/persianOcrParser';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface DocumentAnalysisResult {
  analysisEngine: 'GEMINI_VISION' | 'PDF_DIRECT' | 'LOCAL_OCR' | 'MANUAL';
  missingApiKey?: boolean;
  documentType: 'purchase_invoice' | 'sales_invoice' | 'expense_receipt' | 'bank_transfer' | 'cheque' | 'general_document';
  recommendedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_EXPENSE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REVIEW_ONLY';
  title: string;
  summary: string;
  partyName: string;
  sellerName?: string;
  buyerName?: string;
  partyPhone?: string;
  documentNumber?: string;
  documentDate?: string;
  detectedCurrency?: 'IRR' | 'IRT' | 'UNKNOWN';
  items: Array<{
    title: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    description?: string;
  }>;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  paymentMethod?: string;
  notes?: string;
  rawTranscript?: string;
  confidence: number;
}

interface AiDocumentScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (committedAction: string) => void | Promise<void>;
  currentProfileName?: string;
}

interface PreparedSource {
  colorDataUrl: string;
  printedOcrCanvas: HTMLCanvasElement | null;
  adaptiveOcrCanvas: HTMLCanvasElement | null;
  mimeType: string;
  isPdf: boolean;
  extractedPdfText?: string;
  pdfWordBoxes?: OcrWordBox[];
  additionalImages?: Array<{ base64: string; mimeType: string }>;
}

/**
 * Removes long straight table borders (horizontal & vertical grid lines) from a grayscale array
 * without erasing actual digit/letter strokes that cross them, preventing border-touching digit merges
 * (e.g. "4" or "2" glued to a vertical column separator).
 */
function suppressTableBorders(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(src);
  const hMask = new Uint8Array(w * h);
  const vMask = new Uint8Array(w * h);
  const darkThresh = 185;

  // 1. Detect horizontal table lines spanning >= 16% of canvas width (allowing up to 2px AA/crease gaps)
  const minHRun = Math.max(48, Math.round(w * 0.16));
  for (let y = 0; y < h; y++) {
    let x = 0;
    const rowOff = y * w;
    while (x < w) {
      if (src[rowOff + x] < darkThresh) {
        const start = x;
        let lastDark = x;
        let gap = 0;
        x++;
        while (x < w && gap <= 2) {
          if (src[rowOff + x] < darkThresh) {
            lastDark = x;
            gap = 0;
          } else {
            gap++;
          }
          x++;
        }
        if (lastDark - start + 1 >= minHRun) {
          for (let k = start; k <= lastDark; k++) {
            hMask[rowOff + k] = 1;
          }
        }
      } else {
        x++;
      }
    }
  }

  // 2. Detect vertical table lines spanning >= 14% of canvas height (allowing up to 2px AA/crease gaps)
  const minVRun = Math.max(48, Math.round(h * 0.14));
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (src[y * w + x] < darkThresh) {
        const start = y;
        let lastDark = y;
        let gap = 0;
        y++;
        while (y < h && gap <= 2) {
          if (src[y * w + x] < darkThresh) {
            lastDark = y;
            gap = 0;
          } else {
            gap++;
          }
          y++;
        }
        if (lastDark - start + 1 >= minVRun) {
          for (let k = start; k <= lastDark; k++) {
            vMask[k * w + x] = 1;
          }
        }
      } else {
        y++;
      }
    }
  }

  // 3. Whiten pure line pixels & one-sided grazing borders while keeping bidirectional character crossings intact
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (hMask[idx]) {
        const topWhite = src[(y - 2) * w + x] > 192 || src[(y - 3 < 0 ? 0 : y - 3) * w + x] > 192;
        const botWhite = src[(y + 2) * w + x] > 192 || src[(y + 3 >= h ? h - 1 : y + 3) * w + x] > 192;
        if (topWhite || botWhite) {
          out[idx] = 255;
        }
      }
      if (vMask[idx]) {
        const leftWhite = src[y * w + (x - 2)] > 192 || src[y * w + (x - 3 < 0 ? 0 : x - 3)] > 192;
        const rightWhite = src[y * w + (x + 2)] > 192 || src[y * w + (x + 3 >= w ? w - 1 : x + 3)] > 192;
        if (leftWhite || rightWhite) {
          out[idx] = 255;
        }
      }
    }
  }

  return out;
}

/**
 * Builds two OCR-optimized canvases from a crisp high-res source canvas:
 * 1) printedOcrCanvas: Upscaled grayscale + unsharp mask + table-border cleanup + safe contrast stretch
 * 2) adaptiveOcrCanvas: Local illumination background division (cleans faint watermarks, shaded cells, & photo shadows)
 */
function buildOcrVariantsFromCanvas(sourceCanvas: HTMLCanvasElement): {
  printedOcrCanvas: HTMLCanvasElement;
  adaptiveOcrCanvas: HTMLCanvasElement;
} {
  const maxSide = Math.max(sourceCanvas.width, sourceCanvas.height);
  const scale = maxSide < 2200 ? Math.min(2.6, 2400 / Math.max(1, maxSide)) : 1;
  const w = Math.round(sourceCanvas.width * scale);
  const h = Math.round(sourceCanvas.height * scale);

  // 1. Printed crisp grayscale + unsharp mask + border cleanup
  const printedCanvas = document.createElement('canvas');
  printedCanvas.width = w;
  printedCanvas.height = h;
  const pctx = printedCanvas.getContext('2d');

  // 2. Adaptive photo/watermark-cleaned canvas
  const adaptiveCanvas = document.createElement('canvas');
  adaptiveCanvas.width = w;
  adaptiveCanvas.height = h;
  const actx = adaptiveCanvas.getContext('2d');

  if (!pctx || !actx) {
    return { printedOcrCanvas: sourceCanvas, adaptiveOcrCanvas: sourceCanvas };
  }

  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, w, h);
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = pctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const totalPixels = w * h;
  const gray = new Uint8Array(totalPixels);
  const hist = new Uint32Array(256);

  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])));
    gray[p] = lum;
    hist[lum]++;
  }

  // Use 0.4% black floor (capped at 85) so sparse screenshots/watermarks are never pulled into black ink
  const lowTarget = totalPixels * 0.004;
  const highTarget = totalPixels * 0.985;
  let acc = 0;
  let pLow = 0;
  let pHigh = 255;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= lowTarget) {
      pLow = Math.min(b, 85);
      break;
    }
  }
  acc = 0;
  for (let b = 255; b >= 0; b--) {
    acc += hist[b];
    if (totalPixels - acc <= highTarget) {
      pHigh = Math.max(b, 180);
      break;
    }
  }
  const span = Math.max(30, pHigh - pLow);

  // Subtle 3x3 unsharp sharpen + linear stretch
  const sharp = new Uint8Array(totalPixels);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      let val = gray[idx];
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const blur =
          (gray[idx - w - 1] +
            gray[idx - w] * 2 +
            gray[idx - w + 1] +
            gray[idx - 1] * 2 +
            gray[idx] * 4 +
            gray[idx + 1] * 2 +
            gray[idx + w - 1] +
            gray[idx + w] * 2 +
            gray[idx + w + 1]) >>
          4;
        val = Math.min(255, Math.max(0, Math.round(val + 0.55 * (val - blur))));
      }
      const stretched = Math.min(255, Math.max(0, Math.round(((val - pLow) * 255) / span)));
      // Clean faint background watermarks (>222) cleanly to paper white while keeping light thermal print untouched
      sharp[idx] = stretched > 222 ? 255 : stretched;
    }
  }

  const borderCleaned = suppressTableBorders(sharp, w, h);
  for (let idx = 0; idx < totalPixels; idx++) {
    const off = idx * 4;
    const v = borderCleaned[idx];
    d[off] = v;
    d[off + 1] = v;
    d[off + 2] = v;
    d[off + 3] = 255;
  }
  pctx.putImageData(imgData, 0, 0);

  // Local illumination background division (turns gray-shaded cells, diagonal watermarks & shadowed paper white)
  const integral = new Float64Array(totalPixels);
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      rowSum += borderCleaned[idx];
      integral[idx] = rowSum + (y > 0 ? integral[idx - w] : 0);
    }
  }

  const adaptiveImg = actx.createImageData(w, h);
  const ad = adaptiveImg.data;
  const sRadius = Math.max(16, Math.round(Math.max(w, h) / 42));

  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - sRadius);
    const y2 = Math.min(h - 1, y + sRadius);
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - sRadius);
      const x2 = Math.min(w - 1, x + sRadius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[y2 * w + x2] -
        (y1 > 0 ? integral[(y1 - 1) * w + x2] : 0) -
        (x1 > 0 ? integral[y2 * w + (x1 - 1)] : 0) +
        (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * w + (x1 - 1)] : 0);
      const idx = y * w + x;
      const localMean = Math.max(24, sum / count);
      // Normalize relative to local paper brightness and stretch [45%..88%] -> [0..255] so watermarks vanish
      const normalized = Math.min(255, (borderCleaned[idx] * 255) / localMean);
      const val = Math.min(255, Math.max(0, Math.round(((normalized - 115) * 255) / 110)));
      const off = idx * 4;
      ad[off] = val;
      ad[off + 1] = val;
      ad[off + 2] = val;
      ad[off + 3] = 255;
    }
  }
  actx.putImageData(adaptiveImg, 0, 0);

  return { printedOcrCanvas: printedCanvas, adaptiveOcrCanvas: adaptiveCanvas };
}

function renderDataUrlRotatedToCanvas(rawUrl: string, rotationDeg: number): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const rad = ((rotationDeg % 360) * Math.PI) / 180;
      const swap = rotationDeg % 180 !== 0;
      const w = swap ? img.height : img.width;
      const h = swap ? img.width : img.height;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('خواندن تصویر با خطا مواجه شد.'));
    img.src = rawUrl;
  });
}

function extractWordBoxesFromTesseractPage(pageData: any): OcrWordBox[] {
  const boxes: OcrWordBox[] = [];
  const blocks = pageData?.blocks;
  if (!Array.isArray(blocks)) return boxes;

  for (const block of blocks) {
    const paragraphs = block?.paragraphs || [];
    for (const para of paragraphs) {
      const lines = para?.lines || [];
      for (const line of lines) {
        const words = line?.words || [];
        for (const w of words) {
          const text = String(w?.text || '').trim();
          const b = w?.bbox;
          if (text && b && typeof b.x0 === 'number' && typeof b.y0 === 'number') {
            boxes.push({
              text,
              x0: b.x0,
              y0: b.y0,
              x1: b.x1,
              y1: b.y1,
              confidence: typeof w.confidence === 'number' ? w.confidence : 70,
            });
          }
        }
      }
    }
  }
  return boxes;
}

export const AiDocumentScanModal: React.FC<AiDocumentScanModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  currentProfileName
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [preparedSource, setPreparedSource] = useState<PreparedSource | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatusText, setAnalysisStatusText] = useState('در حال خواندن و استخراج هوشمند اطلاعات...');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<DocumentAnalysisResult | null>(null);
  const [showRawTranscript, setShowRawTranscript] = useState(false);

  // Editable fields for user review before committing
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState('');
  const [items, setItems] = useState<Array<{ title: string; quantity: number; unitPrice: number; totalPrice: number }>>([]);
  const [actionType, setActionType] = useState<DocumentAnalysisResult['recommendedAction']>('REGISTER_PURCHASE');
  const [notes, setNotes] = useState('');
  const [totalAmount, setTotalAmount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedImage(null);
      setRawImageUrl(null);
      setRotationDeg(0);
      setPreparedSource(null);
      setIsAnalyzing(false);
      setOcrProgress(0);
      setIsSubmitting(false);
      setError(null);
      setSuccessMessage(null);
      setAnalysisResult(null);
      setShowRawTranscript(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const prepareImageSource = async (dataUrl: string, rotation: number): Promise<PreparedSource> => {
    const fullCanvas = await renderDataUrlRotatedToCanvas(dataUrl, rotation);
    // Color canvas for Gemini Vision (keep high resolution up to 2200px PNG/JPEG)
    const colorCanvas = document.createElement('canvas');
    let cw = fullCanvas.width;
    let ch = fullCanvas.height;
    const maxDim = 2200;
    if (cw > maxDim || ch > maxDim) {
      if (cw > ch) {
        ch = Math.round((ch * maxDim) / cw);
        cw = maxDim;
      } else {
        cw = Math.round((cw * maxDim) / ch);
        ch = maxDim;
      }
    }
    colorCanvas.width = cw;
    colorCanvas.height = ch;
    const cctx = colorCanvas.getContext('2d');
    if (cctx) {
      cctx.fillStyle = '#ffffff';
      cctx.fillRect(0, 0, cw, ch);
      cctx.imageSmoothingEnabled = true;
      cctx.imageSmoothingQuality = 'high';
      cctx.drawImage(fullCanvas, 0, 0, cw, ch);
    }
    const colorDataUrl = colorCanvas.toDataURL('image/png');
    const { printedOcrCanvas, adaptiveOcrCanvas } = buildOcrVariantsFromCanvas(fullCanvas);

    return {
      colorDataUrl,
      printedOcrCanvas,
      adaptiveOcrCanvas,
      mimeType: 'image/png',
      isPdf: false,
    };
  };

  const preparePdfSource = async (file: File): Promise<PreparedSource> => {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const pagesToRead = Math.min(pdf.numPages, 3);

    const renderedPageCanvases: HTMLCanvasElement[] = [];
    const pdfWordBoxes: OcrWordBox[] = [];
    const pageTextLines: string[] = [];
    let yOffset = 0;

    for (let p = 1; p <= pagesToRead; p++) {
      const page = await pdf.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const targetScale = Math.min(3.2, Math.max(2.0, 2100 / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale: targetScale });

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = Math.round(viewport.width);
      pageCanvas.height = Math.round(viewport.height);
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas: pageCanvas }).promise;
      }
      renderedPageCanvases.push(pageCanvas);

      // Extract native PDF text layer + exact 2D coordinates
      const textContent = await page.getTextContent();
      const pageLines: string[] = [];
      for (const item of textContent.items as any[]) {
        const str = String(item?.str || '').trim();
        if (!str) continue;
        const tx = Array.isArray(item.transform) ? item.transform[4] : 0;
        const ty = Array.isArray(item.transform) ? item.transform[5] : 0;
        const w = Math.max(4, (item.width || 10) * targetScale);
        const h = Math.max(8, (item.height || Math.abs(item.transform?.[3]) || 12) * targetScale);
        // PDF origin is bottom-left -> flip Y to top-down canvas coordinates
        const x0 = tx * targetScale;
        const yBottom = pageCanvas.height - ty * targetScale;
        const y0 = yOffset + Math.max(0, yBottom - h);
        pdfWordBoxes.push({
          text: str,
          x0,
          y0,
          x1: x0 + w,
          y1: y0 + h,
          confidence: 99,
        });
        pageLines.push(str);
      }
      if (pageLines.length > 0) {
        pageTextLines.push(normalizePersianText(pageLines.join(' ')));
      }
      yOffset += pageCanvas.height + 24;
    }

    const primaryCanvas = renderedPageCanvases[0];
    const colorDataUrl = primaryCanvas.toDataURL('image/png');
    const additionalImages = renderedPageCanvases.slice(1).map((c) => ({
      base64: c.toDataURL('image/png').split(',')[1] || '',
      mimeType: 'image/png',
    }));
    const { printedOcrCanvas, adaptiveOcrCanvas } = buildOcrVariantsFromCanvas(primaryCanvas);

    // Reject corrupted PDF custom ToUnicode font layers (Private-Use glyph soup) so visual OCR & Vision stay clean
    const joinedRawPdf = pageTextLines.join('\n');
    const hasGarbledPdf = isGarbledPdfText(joinedRawPdf);
    const previewParsed =
      !hasGarbledPdf && pdfWordBoxes.length > 0
        ? parsePersianDocumentLayout(pdfWordBoxes, joinedRawPdf)
        : null;
    const extractedPdfText = !hasGarbledPdf ? (previewParsed?.rawText || joinedRawPdf) : undefined;

    return {
      colorDataUrl,
      printedOcrCanvas,
      adaptiveOcrCanvas,
      mimeType: 'image/png',
      isPdf: true,
      extractedPdfText,
      pdfWordBoxes: hasGarbledPdf ? [] : pdfWordBoxes,
      additionalImages,
    };
  };

  const applyParsedResult = (result: DocumentAnalysisResult) => {
    setAnalysisResult(result);
    setActionType(result.recommendedAction);
    setPartyName(result.partyName || '');
    setPartyPhone(result.partyPhone || '');
    setDocNumber(result.documentNumber || '');
    setDocDate(result.documentDate || new Date().toLocaleDateString('fa-IR'));
    setNotes(result.notes || '');
    const calcSum = result.items.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
    setTotalAmount(result.totalAmount || calcSum);
    setItems(result.items);
  };

  const runLocalPersianOcr = async (src: PreparedSource, companyTitle?: string): Promise<DocumentAnalysisResult> => {
    const formatNoteParts = (p: ReturnType<typeof parsePersianDocumentLayout>) => {
      const parts: string[] = [];
      if (p.isRialConverted) parts.push('مبالغ ریالی به تومان تبدیل شدند.');
      if (p.taxAmount > 0) parts.push(`ارزش افزوده / مالیات: ${p.taxAmount.toLocaleString('fa-IR')} تومان`);
      if (p.discountAmount > 0) parts.push(`تخفیف: ${p.discountAmount.toLocaleString('fa-IR')} تومان`);
      return parts.join(' | ');
    };

    // 1. If digital PDF has clean, non-garbled Unicode text layer, parse exact coordinates directly
    if (
      src.isPdf &&
      src.pdfWordBoxes &&
      src.pdfWordBoxes.length >= 12 &&
      src.extractedPdfText &&
      src.extractedPdfText.length >= 50 &&
      !isGarbledPdfText(src.extractedPdfText)
    ) {
      setAnalysisStatusText('استخراج مستقیم داده‌ها از لایه متنی PDF...');
      setOcrProgress(95);
      const parsedPdf = parsePersianDocumentLayout(src.pdfWordBoxes, src.extractedPdfText, { companyTitle });
      return {
        analysisEngine: 'PDF_DIRECT',
        documentType: parsedPdf.documentType,
        recommendedAction: parsedPdf.recommendedAction,
        title: parsedPdf.title,
        summary: parsedPdf.summary,
        partyName: parsedPdf.partyName,
        sellerName: parsedPdf.sellerName,
        buyerName: parsedPdf.buyerName,
        partyPhone: parsedPdf.partyPhone,
        documentNumber: parsedPdf.documentNumber,
        documentDate: parsedPdf.documentDate,
        detectedCurrency: parsedPdf.detectedCurrency,
        items: parsedPdf.items,
        discountAmount: parsedPdf.discountAmount,
        taxAmount: parsedPdf.taxAmount,
        totalAmount: parsedPdf.totalAmount,
        notes: formatNoteParts(parsedPdf),
        rawTranscript: parsedPdf.rawText,
        confidence: 0.96,
      };
    }

    setAnalysisStatusText('در حال بارگذاری موتور پیشرفته OCR فارسی و انگلیسی...');
    setOcrProgress(10);

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      worker = await createWorker(['fas', 'eng'], 1, {
        logger: (m) => {
          if (m.status === 'loading tesseract core' || m.status === 'loading language traineddata') {
            setAnalysisStatusText('در حال آماده‌سازی بسته زبان فارسی و انگلیسی...');
          } else if (m.status === 'recognizing text') {
            const pct = Math.max(15, Math.min(95, Math.round((m.progress || 0) * 100)));
            setOcrProgress(pct);
            setAnalysisStatusText(`در حال تحلیل ستون‌ها و ارقام سند (${pct.toLocaleString('fa-IR')}٪)...`);
          }
        },
      });

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
        user_defined_dpi: '300',
      });

      const primaryTarget = src.printedOcrCanvas || src.colorDataUrl;
      const pass1 = await worker.recognize(primaryTarget, {}, { blocks: true, text: true });
      const boxes1 = extractWordBoxesFromTesseractPage(pass1?.data);
      const text1 = pass1?.data?.text || '';
      let bestParsed = parsePersianDocumentLayout(boxes1, text1, { companyTitle });

      const scoreParsed = (p: ReturnType<typeof parsePersianDocumentLayout>, wordCount: number) =>
        (p.arithmeticVerified ? 55 : 0) +
        (p.wordsTotalAmount > 0 ? 35 : 0) +
        (p.totalAmount > 0 ? 22 : 0) +
        (p.partyName ? 16 : 0) +
        (p.documentNumber ? 12 : 0) +
        Math.min(8, p.items.filter((i) => i.totalPrice > 0).length) * 12 +
        Math.min(30, wordCount * 0.15);

      let bestScore = scoreParsed(bestParsed, boxes1.length);

      // Pass 2: Keep ['fas', 'eng'] active and scan background-divided canvas with SPARSE_TEXT
      const needsPass2 =
        !bestParsed.arithmeticVerified ||
        (bestParsed.documentType !== 'bank_transfer' && bestParsed.items.filter((i) => i.totalPrice > 0).length < 2) ||
        !bestParsed.partyName ||
        bestParsed.totalAmount === 0;

      if (src.adaptiveOcrCanvas && needsPass2) {
        setAnalysisStatusText('حذف واترمارک، خطوط جدول و بازخوانی دوزبانه...');
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.SPARSE_TEXT,
          preserve_interword_spaces: '1',
          user_defined_dpi: '300',
        });
        const pass2 = await worker.recognize(src.adaptiveOcrCanvas, {}, { blocks: true, text: true });
        const boxes2 = extractWordBoxesFromTesseractPage(pass2?.data);
        const text2 = pass2?.data?.text || '';
        const parsed2 = parsePersianDocumentLayout(boxes2, text2, { companyTitle });
        const score2 = scoreParsed(parsed2, boxes2.length);

        if (score2 > bestScore) {
          bestParsed = parsed2;
          bestScore = score2;
        }
      }

      // Pass 3: Fallback SINGLE_BLOCK pass on crisp border-cleaned canvas for dense printed/PDF tables
      const needsPass3 =
        !bestParsed.arithmeticVerified &&
        src.printedOcrCanvas &&
        bestParsed.documentType !== 'bank_transfer';

      if (needsPass3 && src.printedOcrCanvas) {
        setAnalysisStatusText('تطبیق نهایی سطرهای جدول با الگوریتم بلوکی...');
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
          preserve_interword_spaces: '1',
          user_defined_dpi: '300',
        });
        const pass3 = await worker.recognize(src.printedOcrCanvas, {}, { blocks: true, text: true });
        const boxes3 = extractWordBoxesFromTesseractPage(pass3?.data);
        const text3 = pass3?.data?.text || '';
        const parsed3 = parsePersianDocumentLayout(boxes3, text3, { companyTitle });
        const score3 = scoreParsed(parsed3, boxes3.length);

        if (score3 > bestScore) {
          bestParsed = parsed3;
          bestScore = score3;
        }
      }

      const parsed = bestParsed;

      return {
        analysisEngine: 'LOCAL_OCR',
        documentType: parsed.documentType,
        recommendedAction: parsed.recommendedAction,
        title: parsed.title,
        summary: parsed.summary,
        partyName: parsed.partyName,
        sellerName: parsed.sellerName,
        buyerName: parsed.buyerName,
        partyPhone: parsed.partyPhone,
        documentNumber: parsed.documentNumber,
        documentDate: parsed.documentDate,
        detectedCurrency: parsed.detectedCurrency,
        items: parsed.items,
        discountAmount: parsed.discountAmount,
        taxAmount: parsed.taxAmount,
        totalAmount: parsed.totalAmount,
        notes: formatNoteParts(parsed),
        rawTranscript: parsed.rawText,
        confidence: parsed.confidence,
      };
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // ignore
        }
      }
    }
  };

  const handleFileChange = async (file: File) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (!isImage && !isPdf) {
      setError('لطفاً یک فایل تصویری معتبر (JPG, PNG, WebP) یا فایل PDF فاکتور انتخاب فرمایید.');
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    setOcrProgress(0);
    setRotationDeg(0);
    setAnalysisStatusText(isPdf ? 'در حال پردازش و رندر باکیفیت فایل PDF...' : 'در حال بهینه‌سازی و آماده‌سازی تصویر...');

    try {
      let src: PreparedSource;
      if (isPdf) {
        src = await preparePdfSource(file);
        setRawImageUrl(null);
      } else {
        const rawUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve((e.target?.result as string) || '');
          reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
          reader.readAsDataURL(file);
        });
        setRawImageUrl(rawUrl);
        src = await prepareImageSource(rawUrl, 0);
      }

      if (!src.colorDataUrl) {
        throw new Error('بارگذاری فایل ناموفق بود.');
      }

      setPreparedSource(src);
      setSelectedImage(src.colorDataUrl);
      setMimeType(src.mimeType);
      await analyzePreparedSource(src);
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری فایل سند');
      setIsAnalyzing(false);
    }
  };

  const handleRotate90 = async () => {
    if (!rawImageUrl || isAnalyzing) return;
    const nextDeg = (rotationDeg + 90) % 360;
    setRotationDeg(nextDeg);
    setIsAnalyzing(true);
    setError(null);
    setAnalysisStatusText('در حال چرخش تصویر و تحلیل مجدد...');
    try {
      const src = await prepareImageSource(rawImageUrl, nextDeg);
      setPreparedSource(src);
      setSelectedImage(src.colorDataUrl);
      await analyzePreparedSource(src);
    } catch (err: any) {
      setError(err?.message || 'خطا در چرخش تصویر');
      setIsAnalyzing(false);
    }
  };

  const analyzePreparedSource = async (src: PreparedSource) => {
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setSuccessMessage(null);
    setOcrProgress(0);
    setAnalysisStatusText('در حال تحلیل هوشمند سند و تفکیک ستون‌های فاکتور...');

    try {
      const base64Data = src.colorDataUrl.includes(',') ? src.colorDataUrl.split(',')[1] : src.colorDataUrl;
      let serverData: any = null;

      try {
        const response = await fetch('/api/ai/analyze-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: src.mimeType,
            extractedPdfText: src.extractedPdfText,
            additionalImages: src.additionalImages,
            profileContext: currentProfileName || 'کسب‌وکار جامع مهرگان'
          })
        });
        serverData = await response.json().catch(() => null);
      } catch {
        serverData = null;
      }

      const raw = serverData?.data;
      const companyTitle = typeof serverData?.companyTitle === 'string' ? serverData.companyTitle : '';

      // 1. If Cloud Gemini Vision succeeded
      if (raw && raw.analysisEngine === 'GEMINI_VISION') {
        let resolvedAction: DocumentAnalysisResult['recommendedAction'] = 'REGISTER_PURCHASE';
        const rawAction = String(raw.suggestedAction || raw.recommendedAction || '');
        if (rawAction === 'REGISTER_SALE') resolvedAction = 'REGISTER_SALE';
        else if (rawAction === 'REGISTER_EXPENSE') resolvedAction = 'REGISTER_EXPENSE';
        else if (rawAction === 'REGISTER_PAYMENT') resolvedAction = 'REGISTER_PAYMENT';
        else if (rawAction === 'REGISTER_RECEIPT') resolvedAction = 'REGISTER_RECEIPT';
        else if (rawAction === 'REGISTER_PURCHASE') resolvedAction = 'REGISTER_PURCHASE';

        const totalToman = Number(raw.totalAmountToman ?? raw.totalAmount ?? 0);
        const rawItems = Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : [];

        const parsedItems = rawItems.length > 0
          ? rawItems.map((it: any) => {
              const q = Number(it.quantity) || 1;
              const p = Number(it.unitPriceToman ?? it.unitPrice ?? 0);
              const tot = Number(it.totalPriceToman ?? it.totalPrice ?? q * p);
              return {
                title: it.title || 'ردیف کالا/خدمت',
                quantity: q,
                unitPrice: p,
                totalPrice: tot
              };
            })
          : [
              {
                title: raw.documentTypeFa || raw.summaryFa || 'مبلغ کل سند',
                quantity: 1,
                unitPrice: totalToman,
                totalPrice: totalToman
              }
            ];

        applyParsedResult({
          analysisEngine: 'GEMINI_VISION',
          documentType: raw.documentType || 'purchase_invoice',
          recommendedAction: resolvedAction,
          title: raw.documentTypeFa || 'سند مالی',
          summary: raw.summaryFa || 'سند با هوش مصنوعی بینایی خوانده شد.',
          partyName: raw.partyName || '',
          sellerName: raw.sellerName,
          buyerName: raw.buyerName,
          partyPhone: raw.partyPhone || raw.accountOrCard || '',
          documentNumber: raw.refNumber || '',
          documentDate: raw.dateJalali || new Date().toLocaleDateString('fa-IR'),
          detectedCurrency: raw.detectedCurrency,
          discountAmount: Number(raw.discountAmountToman || 0),
          taxAmount: Number(raw.taxAmountToman || 0),
          totalAmount: totalToman,
          items: parsedItems,
          notes: raw.notesFa || raw.summaryFa || '',
          rawTranscript: raw.rawTranscriptFa || src.extractedPdfText || '',
          confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.94
        });
        return;
      }

      // 2. High-precision local PDF layout or 2-pass spatial Persian OCR
      const localResult = await runLocalPersianOcr(src, companyTitle);
      localResult.missingApiKey = Boolean(raw?.missingApiKey);
      applyParsedResult(localResult);
    } catch (err: any) {
      console.error('Document analysis failed:', err);
      applyParsedResult({
        analysisEngine: 'MANUAL',
        documentType: 'purchase_invoice',
        recommendedAction: 'REGISTER_PURCHASE',
        title: 'ثبت سند از روی تصویر',
        summary: 'امکان استخراج خودکار متن میسر نشد؛ تصویر در سمت راست جهت مشاهده و ورود اطلاعات آماده است.',
        partyName: '',
        partyPhone: '',
        documentNumber: `DOC-${Date.now().toString().slice(-5)}`,
        documentDate: new Date().toLocaleDateString('fa-IR'),
        items: [{ title: 'ردیف کالا / خدمات', quantity: 1, unitPrice: 0, totalPrice: 0 }],
        totalAmount: 0,
        notes: '',
        confidence: 0,
      });
      setError(err?.message || 'پردازش خودکار متن با محدودیت مواجه شد؛ می‌توانید مبالغ و اقلام را از روی تصویر وارد و ثبت کنید.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const scaleAllAmounts = (factor: 0.1 | 10) => {
    const scaledItems = items.map((it) => {
      const newUnit = Math.round((Number(it.unitPrice) || 0) * factor);
      const newTot = Math.round((Number(it.totalPrice) || 0) * factor);
      return { ...it, unitPrice: newUnit, totalPrice: newTot };
    });
    setItems(scaledItems);
    setTotalAmount((prev) => Math.round((Number(prev) || 0) * factor));
  };

  const syncTotalFromItems = () => {
    const sum = items.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
    setTotalAmount(sum);
  };

  const updateItem = (index: number, field: string, val: any) => {
    const updated = [...items];
    const target = { ...updated[index], [field]: val };
    if (field === 'quantity' || field === 'unitPrice') {
      const q = field === 'quantity' ? Number(val) || 0 : target.quantity;
      const p = field === 'unitPrice' ? Number(val) || 0 : target.unitPrice;
      target.totalPrice = Math.round(q * p);
    }
    updated[index] = target;
    setItems(updated);

    const sum = updated.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
    setTotalAmount(sum);
  };

  const removeItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
    const sum = updated.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
    setTotalAmount(sum);
  };

  const addItem = () => {
    setItems([...items, { title: 'کالا یا خدمات جدید', quantity: 1, unitPrice: 0, totalPrice: 0 }]);
  };

  const handleCommit = async () => {
    if (!analysisResult) return;
    if ((actionType === 'REGISTER_PURCHASE' || actionType === 'REGISTER_SALE') && !partyName.trim()) {
      setError('لطفاً نام طرف‌حساب (فروشنده یا خریدار) را وارد فرمایید.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const idempotencyKey = `doc_commit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const payload = {
        idempotencyKey,
        action: actionType,
        payload: {
          partyName: partyName.trim(),
          partyPhone: partyPhone.trim(),
          documentNumber: docNumber.trim(),
          date: docDate.trim(),
          items,
          totalAmount: totalAmount || items.reduce((s, it) => s + (Number(it.totalPrice) || 0), 0),
          amountUnit: 'IRT',
          notes: notes || analysisResult.summary
        }
      };

      const requestBody = JSON.stringify(payload);
      const executeCommitFetch = () =>
        fetch('/api/ai/commit-document-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody
        });

      let res: Response;
      try {
        res = await executeCommitFetch();
      } catch (firstErr: any) {
        const isNetworkDrop =
          firstErr?.name === 'TypeError' ||
          /failed to fetch|networkerror|load failed/i.test(String(firstErr?.message || ''));
        if (!isNetworkDrop) throw firstErr;

        // Wake backend / recover dropped keep-alive socket and retry once with same idempotencyKey
        await fetch('/api/health').catch(() => null);
        await new Promise((r) => setTimeout(r, 550));
        res = await executeCommitFetch();
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data.success && !data.ok)) {
        throw new Error(data.messageFa || data.message || data.error || 'ثبت عملیات در سیستم با خطا مواجه شد.');
      }

      const successMsg =
        data.messageFa || data.message || 'عملیات با موفقیت در سیستم حسابداری ثبت گردید.';
      setSuccessMessage(successMsg);

      const commitDetail = {
        actionType,
        createdDoc: data.createdDoc || null,
        messageFa: successMsg,
        timestamp: Date.now(),
      };
      (window as any).__mehreganPendingDocCommit = commitDetail;
      window.dispatchEvent(new CustomEvent('mehregan:document-committed', { detail: commitDetail }));
      setTimeout(() => {
        if ((window as any).__mehreganPendingDocCommit?.timestamp === commitDetail.timestamp) {
          delete (window as any).__mehreganPendingDocCommit;
        }
      }, 3000);

      if (onSuccess) {
        await Promise.resolve(onSuccess(actionType));
      }
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isNetworkErr =
        err?.name === 'TypeError' || /failed to fetch|networkerror|load failed/i.test(msg);
      console.warn('Document commit issue:', err);
      setError(
        isNetworkErr
          ? 'ارتباط با سرور هنگام ثبت نهایی سند برقرار نشد. لطفاً لحظه‌ای صبر کرده و دوباره دکمه «تأیید و ثبت نهایی» را بزنید.'
          : msg || 'خطا در ثبت نهایی سند.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const itemsSum = items.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
  const taxOffset = Number(analysisResult?.taxAmount || 0);
  const discountOffset = Number(analysisResult?.discountAmount || 0);
  const expectedTotalWithAdjustments = Math.max(0, itemsSum - discountOffset + taxOffset);
  const diffTotal = Math.abs(expectedTotalWithAdjustments - totalAmount);
  const isTotalBalanced = totalAmount > 0 && diffTotal <= Math.max(50, totalAmount * 0.015);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-md shadow-inner">
              <Camera className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg sm:text-xl">اسکن و تحلیل هوشمند اسناد، فاکتور و PDF</h3>
                <span className="px-2 py-0.5 text-xs font-semibold bg-amber-400 text-slate-900 rounded-full flex items-center gap-1 shadow-sm">
                  <Sparkles className="w-3 h-3" /> تشخیص دقیق جدولی
                </span>
              </div>
              <p className="text-xs text-white/85 mt-0.5">
                عکس فاکتور، فایل PDF، رسید کارتخوان، قبض یا چک را بارگذاری کنید تا ردیف‌ها، تعداد، قیمت واحد و جمع کل به‌صورت تراز استخراج شوند.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-3 p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-sm">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div className="flex-1">{error}</div>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-700 dark:text-emerald-300 text-sm font-medium animate-in zoom-in-95">
              <CheckCircle2 className="w-6 h-6 flex-shrink-0 text-emerald-600" />
              <div>{successMessage}</div>
            </div>
          )}

          {/* Upload and preview section */}
          {!selectedImage ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileChange(e.dataTransfer.files[0]);
                }
              }}
              className="group border-2 border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 dark:hover:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/80 rounded-3xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center space-y-4"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
              />
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center group-hover:scale-110 transition-transform shadow-md">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 mb-1">
                  فایل PDF یا تصویر فاکتور را اینجا بکشید یا انتخاب کنید
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  پشتیبانی از فاکتورهای کامپیوتری (PDF / PNG / JPG)، فاکتور رسمی، فیش POS، قبض و عکس موبایل
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  فایل PDF فاکتور رسمی
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  اسکرین‌شات و چاپ کامپیوتری
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  فیش واریز بانکی / POS
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  فاکتور دستی و چک صیادی
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left col: Image Preview & Controls */}
              <div className="lg:col-span-4 flex flex-col space-y-3">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 aspect-[3/4] flex items-center justify-center shadow-inner">
                  <img
                    src={selectedImage}
                    alt="Document preview"
                    className="w-full h-full object-contain"
                  />
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-white text-center space-y-3">
                      <div className="w-10 h-10 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
                      <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
                        <span>{analysisStatusText}</span>
                      </div>
                      {ocrProgress > 0 && (
                        <div className="w-full max-w-[200px] bg-white/20 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-emerald-400 h-full transition-all duration-200"
                            style={{ width: `${ocrProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImage(null);
                      setRawImageUrl(null);
                      setPreparedSource(null);
                      setAnalysisResult(null);
                      setError(null);
                    }}
                    className="flex-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    فایل دیگر
                  </button>
                  {rawImageUrl && (
                    <button
                      type="button"
                      onClick={handleRotate90}
                      disabled={isAnalyzing}
                      title="چرخش ۹۰ درجه تصویر برای اسکن عمودی صحیح"
                      className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 disabled:opacity-50"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      چرخش ۹۰°
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => preparedSource && analyzePreparedSource(preparedSource)}
                    disabled={isAnalyzing || !preparedSource}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    تحلیل مجدد
                  </button>
                </div>
              </div>

              {/* Right col: Analysis & Confirmation Form */}
              <div className="lg:col-span-8 flex flex-col space-y-4">
                {isAnalyzing ? (
                  <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center min-h-[300px] space-y-3">
                    <div className="p-4 bg-emerald-100 dark:bg-emerald-900/40 rounded-2xl text-emerald-600 dark:text-emerald-400 animate-bounce">
                      <Sparkles className="w-8 h-8" />
                    </div>
                    <h4 className="font-bold text-base text-slate-800 dark:text-slate-100">
                      {analysisStatusText}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-sm">
                      ستون‌های جدول، تعداد، قیمت واحد، تبدیل ریال به تومان و نام طرف‌حساب با تطبیق ریاضی استخراج می‌شوند.
                    </p>
                  </div>
                ) : analysisResult ? (
                  <div className="space-y-4">
                    {/* Engine Status & Verification Summary */}
                    <div
                      className={`p-3.5 rounded-2xl border space-y-2 ${
                        analysisResult.analysisEngine === 'GEMINI_VISION' || analysisResult.analysisEngine === 'PDF_DIRECT'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                          {analysisResult.analysisEngine === 'GEMINI_VISION' || analysisResult.analysisEngine === 'PDF_DIRECT' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Cpu className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span>{analysisResult.summary || analysisResult.title}</span>
                        </div>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                          {analysisResult.analysisEngine === 'GEMINI_VISION'
                            ? `هوش مصنوعی Gemini Vision (${Math.round(analysisResult.confidence * 100)}٪)`
                            : analysisResult.analysisEngine === 'PDF_DIRECT'
                            ? 'استخراج مستقیم متن PDF (دقت بالا)'
                            : `موتور OCR مکانی دوگذره (${Math.round(analysisResult.confidence * 100)}٪)`}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isTotalBalanced ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <Calculator className="w-3.5 h-3.5" />
                          {isTotalBalanced
                            ? 'تراز ریاضی: مجموع اقلام با مبلغ کل سند همخوانی دارد'
                            : `اختلاف مجموع اقلام (${itemsSum.toLocaleString('fa-IR')}) با کل (${totalAmount.toLocaleString('fa-IR')})`}
                        </span>

                        {!isTotalBalanced && itemsSum > 0 && (
                          <button
                            type="button"
                            onClick={syncTotalFromItems}
                            className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 font-bold hover:bg-amber-100/60"
                          >
                            قراردادن جمع اقلام به‌عنوان مبلغ کل
                          </button>
                        )}
                      </div>

                      {analysisResult.analysisEngine === 'LOCAL_OCR' && analysisResult.missingApiKey && (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 leading-relaxed">
                          <strong>هشدار دقت اسکن تصویر:</strong> سرویس هوش مصنوعی بینایی ابری (<code>GEMINI_API_KEY</code>) در بخش <strong>Settings &gt; Secrets</strong> این سرور تنظیم نشده است؛ بنابراین برنامه ناچار به استفاده از OCR آفلاین مرورگر شده است. موتور آفلاین برای <strong>فایل PDF اصلی فاکتور</strong> دقیق است، اما در عکس‌های گوشی از کاغذ یا مانیتور (به‌ویژه اعداد ریز داخل کادرهای خاکستری یا دست‌خط) بدون سرویس بینایی ابری دقت کافی ندارد.
                        </div>
                      )}

                      {(analysisResult.sellerName || analysisResult.buyerName) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {analysisResult.sellerName && (
                            <button
                              type="button"
                              onClick={() => setPartyName(analysisResult.sellerName || '')}
                              className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                            >
                              فروشنده: {analysisResult.sellerName}
                            </button>
                          )}
                          {analysisResult.buyerName && (
                            <button
                              type="button"
                              onClick={() => setPartyName(analysisResult.buyerName || '')}
                              className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                            >
                              خریدار: {analysisResult.buyerName}
                            </button>
                          )}
                        </div>
                      )}

                      {analysisResult.rawTranscript && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowRawTranscript((v) => !v)}
                            className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:underline flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>مشاهده متن خام و جدول خوانده‌شده</span>
                            {showRawTranscript ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          {showRawTranscript && (
                            <pre className="mt-2 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto font-sans leading-relaxed">
                              {analysisResult.rawTranscript}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Operational Action selector */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        نوع عملیات در حسابداری:
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[
                          { id: 'REGISTER_PURCHASE', label: 'فاکتور خرید', icon: ShoppingCart },
                          { id: 'REGISTER_SALE', label: 'فاکتور فروش', icon: Receipt },
                          { id: 'REGISTER_EXPENSE', label: 'هزینه عملیاتی', icon: TrendingDown },
                          { id: 'REGISTER_RECEIPT', label: 'دریافت از طرف‌حساب', icon: CreditCard },
                          { id: 'REGISTER_PAYMENT', label: 'پرداخت به طرف‌حساب', icon: CreditCard }
                        ].map((btn) => {
                          const Icon = btn.icon;
                          const active = actionType === btn.id;
                          return (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => setActionType(btn.id as any)}
                              className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold border transition-all text-right ${
                                active
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Icon className="w-4 h-4 flex-shrink-0" />
                              <span className="truncate">{btn.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Basic details fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          نام طرف‌حساب / فروشنده / مشتری
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={partyName}
                            onChange={(e) => setPartyName(e.target.value)}
                            placeholder="مثال: بازرگانی البرز یا احمدی"
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                          <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          شماره تماس (اختیاری)
                        </label>
                        <input
                          type="text"
                          value={partyPhone}
                          onChange={(e) => setPartyPhone(e.target.value)}
                          placeholder="0912..."
                          className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-left font-mono"
                          dir="ltr"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          شماره فاکتور / سند / کد پیگیری
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={docNumber}
                            onChange={(e) => setDocNumber(e.target.value)}
                            placeholder="مثال: 1405-8902"
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-left font-mono"
                            dir="ltr"
                          />
                          <Hash className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          تاریخ سند
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={docDate}
                            onChange={(e) => setDocDate(e.target.value)}
                            placeholder="1405/08/14"
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                          />
                          <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        </div>
                      </div>
                    </div>

                    {/* Items table */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            اقلام استخراج‌شده ({items.length} ردیف) — بر حسب تومان
                          </span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-lg font-semibold border ${
                              analysisResult.detectedCurrency === 'IRR'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : analysisResult.detectedCurrency === 'IRT'
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {analysisResult.detectedCurrency === 'IRR'
                              ? 'واحد سند: ریال (تبدیل به تومان ÷۱۰)'
                              : analysisResult.detectedCurrency === 'IRT'
                              ? 'واحد سند: تومان'
                              : 'واحد سند نامشخص — در صورت ریال بودن ÷۱۰ بزنید'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => scaleAllAmounts(0.1)}
                            title="اگر مبالغ فاکتور ریالی بوده و تقسیم بر ۱۰ نشده‌اند"
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100 flex items-center gap-1"
                          >
                            <ArrowLeftRight className="w-3 h-3" /> ÷۱۰ (ریال به تومان)
                          </button>
                          <button
                            type="button"
                            onClick={() => scaleAllAmounts(10)}
                            title="اگر مبالغ به‌اشتباه بر ۱۰ تقسیم شده‌اند"
                            className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                          >
                            ×۱۰
                          </button>
                          <button
                            type="button"
                            onClick={addItem}
                            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                          >
                            <Plus className="w-3.5 h-3.5" /> افزودن ردیف
                          </button>
                        </div>
                      </div>

                      <div className="max-h-56 overflow-y-auto">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] sticky top-0">
                            <tr>
                              <th className="p-2">شرح کالا / خدمت</th>
                              <th className="p-2 w-16 text-center">تعداد</th>
                              <th className="p-2 w-28">قیمت واحد (تومان)</th>
                              <th className="p-2 w-28">مبلغ کل</th>
                              <th className="p-2 w-10 text-center">حذف</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {items.map((it, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={it.title}
                                    onChange={(e) => updateItem(idx, 'title', e.target.value)}
                                    className="w-full px-2 py-1 bg-transparent border border-transparent focus:border-slate-300 dark:focus:border-slate-700 rounded"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={it.quantity}
                                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                    className="w-full text-center px-1 py-1 bg-transparent border border-transparent focus:border-slate-300 dark:focus:border-slate-700 rounded font-mono"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={it.unitPrice}
                                    onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                                    className="w-full px-2 py-1 bg-transparent border border-transparent focus:border-slate-300 dark:focus:border-slate-700 rounded font-mono"
                                  />
                                </td>
                                <td className="p-2 font-mono font-medium text-emerald-700 dark:text-emerald-400">
                                  {(Number(it.totalPrice) || 0).toLocaleString('fa-IR')}
                                </td>
                                <td className="p-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => removeItem(idx)}
                                    className="text-rose-500 hover:text-rose-700 p-1 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Total Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-bold">
                        <div>
                          <span>مبلغ کل سند (تومان):</span>
                          <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                            معادل {(Math.round(totalAmount || 0) * 10).toLocaleString('fa-IR')} ریال (در سیستم به تومان ثبت و نمایش داده می‌شود)
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={totalAmount}
                            onChange={(e) => setTotalAmount(Number(e.target.value) || 0)}
                            className="w-36 px-2.5 py-1 text-left font-mono text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                            dir="ltr"
                          />
                          <span className="text-xs text-slate-500">تومان</span>
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        توضیحات و یادداشت سند
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="توضیحات تکمیلی برای دفاتر مالی..."
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>اطلاعات سند فقط پس از تأیید شما در سیستم حسابداری ثبت نهایی می‌شود.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              انصراف
            </button>

            {analysisResult && (
              <button
                type="button"
                onClick={handleCommit}
                disabled={isSubmitting || isAnalyzing}
                className="px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    در حال ثبت...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    تأیید و ثبت نهایی در حسابداری
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
