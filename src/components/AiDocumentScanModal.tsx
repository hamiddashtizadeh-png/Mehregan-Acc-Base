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
  Cpu
} from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { parsePersianDocumentText } from '../utils/persianOcrParser';

export interface DocumentAnalysisResult {
  analysisEngine: 'GEMINI_VISION' | 'LOCAL_OCR' | 'MANUAL';
  documentType: 'purchase_invoice' | 'sales_invoice' | 'expense_receipt' | 'bank_transfer' | 'cheque' | 'general_document';
  recommendedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_EXPENSE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REVIEW_ONLY';
  title: string;
  summary: string;
  partyName: string;
  partyPhone?: string;
  documentNumber?: string;
  documentDate?: string;
  items: Array<{
    title: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    description?: string;
  }>;
  totalAmount: number;
  taxAmount?: number;
  discountAmount?: number;
  paymentMethod?: string;
  notes?: string;
  rawTranscript?: string;
  confidence: number;
}

interface AiDocumentScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (committedAction: string) => void;
  currentProfileName?: string;
}

export const AiDocumentScanModal: React.FC<AiDocumentScanModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  currentProfileName
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [ocrImageUrl, setOcrImageUrl] = useState<string | null>(null);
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
  const dropAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedImage(null);
      setOcrImageUrl(null);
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

  /**
   * Prepares two canvases from an uploaded image:
   * 1) colorDataUrl: clean resized image for Vision AI
   * 2) enhancedOcrDataUrl: grayscale + contrast stretched image for local Persian Tesseract OCR
   */
  const prepareImages = (file: File): Promise<{ colorDataUrl: string; enhancedOcrDataUrl: string; mimeType: string }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const rawUrl = e.target?.result as string;
        const img = new Image();
        img.onload = () => {
          try {
            // 1. Resized color image
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            const maxDimension = 1800;

            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            const colorDataUrl = canvas.toDataURL('image/jpeg', 0.88);

            // 2. Contrast-enhanced grayscale image for OCR
            let enhancedOcrDataUrl = colorDataUrl;
            if (ctx) {
              const ocrCanvas = document.createElement('canvas');
              // Upscale slightly if small so Persian ligatures separate better
              const scale = Math.max(1, Math.min(2, 1400 / Math.max(width, height)));
              ocrCanvas.width = Math.round(width * scale);
              ocrCanvas.height = Math.round(height * scale);
              const octx = ocrCanvas.getContext('2d');
              if (octx) {
                octx.drawImage(canvas, 0, 0, ocrCanvas.width, ocrCanvas.height);
                const imgData = octx.getImageData(0, 0, ocrCanvas.width, ocrCanvas.height);
                const d = imgData.data;

                // Convert to luminance + compute contrast boost
                let minL = 255;
                let maxL = 0;
                const lum = new Uint8Array(ocrCanvas.width * ocrCanvas.height);
                for (let i = 0, p = 0; i < d.length; i += 4, p++) {
                  const l = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
                  lum[p] = l;
                  if (l < minL) minL = l;
                  if (l > maxL) maxL = l;
                }
                const range = Math.max(1, maxL - minL);
                for (let i = 0, p = 0; i < d.length; i += 4, p++) {
                  let stretched = ((lum[p] - minL) * 255) / range;
                  // Gentle S-curve for sharper ink vs paper background
                  stretched = stretched < 145 ? Math.max(0, stretched * 0.72) : Math.min(255, stretched * 1.15);
                  d[i] = stretched;
                  d[i + 1] = stretched;
                  d[i + 2] = stretched;
                }
                octx.putImageData(imgData, 0, 0);
                enhancedOcrDataUrl = ocrCanvas.toDataURL('image/png');
              }
            }

            resolve({ colorDataUrl, enhancedOcrDataUrl, mimeType: 'image/jpeg' });
          } catch {
            resolve({ colorDataUrl: rawUrl, enhancedOcrDataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
          }
        };
        img.onerror = () => {
          resolve({ colorDataUrl: rawUrl, enhancedOcrDataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
        };
        img.src = rawUrl;
      };
      reader.onerror = () => {
        resolve({ colorDataUrl: '', enhancedOcrDataUrl: '', mimeType: 'image/jpeg' });
      };
      reader.readAsDataURL(file);
    });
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

  const runLocalPersianOcr = async (imageSource: string): Promise<DocumentAnalysisResult> => {
    setAnalysisStatusText('در حال بارگذاری موتور OCR فارسی (تشخیص متن و ارقام)...');
    setOcrProgress(10);

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      worker = await createWorker(['fas', 'eng'], 1, {
        logger: (m) => {
          if (m.status === 'loading tesseract core' || m.status === 'loading language traineddata') {
            setAnalysisStatusText('در حال دریافت بسته زبان فارسی برای اسکن محلی...');
          } else if (m.status === 'recognizing text') {
            const pct = Math.max(15, Math.min(98, Math.round((m.progress || 0) * 100)));
            setOcrProgress(pct);
            setAnalysisStatusText(`در حال بازخوانی متن و ارقام فارسی تصویر (${pct.toLocaleString('fa-IR')}٪)...`);
          }
        },
      });

      const ret = await worker.recognize(imageSource);
      const rawText = ret?.data?.text || '';
      const parsed = parsePersianDocumentText(rawText);

      return {
        analysisEngine: 'LOCAL_OCR',
        documentType: parsed.documentType,
        recommendedAction: parsed.recommendedAction,
        title: parsed.title,
        summary: parsed.summary,
        partyName: parsed.partyName,
        partyPhone: parsed.partyPhone,
        documentNumber: parsed.documentNumber,
        documentDate: parsed.documentDate,
        items: parsed.items,
        totalAmount: parsed.totalAmount,
        notes: parsed.isRialConverted ? 'مبالغ ریالی به تومان تبدیل شدند.' : '',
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
    if (!file.type.startsWith('image/')) {
      setError('لطفاً یک فایل تصویری معتبر (JPG, PNG, WebP) انتخاب فرمایید.');
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    setOcrProgress(0);
    setAnalysisStatusText('در حال بهینه‌سازی و آماده‌سازی تصویر...');

    try {
      const { colorDataUrl, enhancedOcrDataUrl, mimeType: compressedMime } = await prepareImages(file);
      if (!colorDataUrl) {
        throw new Error('بارگذاری فایل ناموفق بود.');
      }
      setSelectedImage(colorDataUrl);
      setOcrImageUrl(enhancedOcrDataUrl);
      setMimeType(compressedMime);
      await analyzeImage(colorDataUrl, compressedMime, enhancedOcrDataUrl);
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری تصویر');
      setIsAnalyzing(false);
    }
  };

  const analyzeImage = async (dataUrl: string, type: string, enhancedOcrUrl?: string) => {
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setSuccessMessage(null);
    setOcrProgress(0);
    setAnalysisStatusText('در حال ارسال تصویر به موتور بینایی و تحلیل سند...');

    try {
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      let serverData: any = null;

      try {
        const response = await fetch('/api/ai/analyze-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: type,
            profileContext: currentProfileName || 'کسب‌وکار جامع مهرگان'
          })
        });
        serverData = await response.json().catch(() => null);
      } catch {
        serverData = null;
      }

      const raw = serverData?.data;

      // 1. If Cloud Gemini Vision succeeded (best for printed AND handwritten Persian)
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
              const tot = Number(it.totalPriceToman ?? it.totalPrice ?? (q * p));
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
          partyPhone: raw.partyPhone || raw.accountOrCard || '',
          documentNumber: raw.refNumber || '',
          documentDate: raw.dateJalali || new Date().toLocaleDateString('fa-IR'),
          totalAmount: totalToman,
          items: parsedItems,
          notes: raw.notesFa || raw.summaryFa || '',
          rawTranscript: raw.rawTranscriptFa || '',
          confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.94
        });
        return;
      }

      // 2. Otherwise run REAL Local Persian OCR via Tesseract.js in browser
      const localResult = await runLocalPersianOcr(enhancedOcrUrl || ocrImageUrl || dataUrl);
      applyParsedResult(localResult);
    } catch (err: any) {
      console.error('Document analysis failed:', err);
      // Even if Tesseract failed to fetch language files offline, open clean manual form alongside preview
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

  const updateItem = (index: number, field: string, val: any) => {
    const updated = [...items];
    const target = { ...updated[index], [field]: val };
    if (field === 'quantity' || field === 'unitPrice') {
      const q = field === 'quantity' ? Number(val) || 0 : target.quantity;
      const p = field === 'unitPrice' ? Number(val) || 0 : target.unitPrice;
      target.totalPrice = q * p;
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
    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        action: actionType,
        payload: {
          partyName,
          partyPhone,
          documentNumber: docNumber,
          date: docDate,
          items,
          totalAmount: totalAmount || items.reduce((s, it) => s + (Number(it.totalPrice) || 0), 0),
          notes: notes || analysisResult.summary
        }
      };

      const res = await fetch('/api/ai/commit-document-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data.success && !data.ok)) {
        throw new Error(data.messageFa || data.message || data.error || 'ثبت عملیات در سیستم با خطا مواجه شد.');
      }

      setSuccessMessage(data.messageFa || data.message || 'عملیات با موفقیت در سیستم حسابداری ثبت گردید.');
      if (onSuccess) {
        onSuccess(actionType);
      }
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      console.error('Commit failed:', err);
      setError(err.message || 'خطا در ثبت نهایی سند.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-md shadow-inner">
              <Camera className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg sm:text-xl">اسکن و تحلیل هوشمند اسناد و فاکتورها</h3>
                <span className="px-2 py-0.5 text-xs font-semibold bg-amber-400 text-slate-900 rounded-full flex items-center gap-1 shadow-sm">
                  <Sparkles className="w-3 h-3" /> تمام صنف‌ها
                </span>
              </div>
              <p className="text-xs text-white/85 mt-0.5">
                تصویر فاکتور خرید، فروش، قبض، چک یا فیش بانکی را بارگذاری کنید تا استخراج شده و پس از تأیید شما ثبت گردد.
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
              ref={dropAreaRef}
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
                accept="image/*"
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
                  عکس فاکتور یا سند را اینجا بکشید یا برای انتخاب کلیک کنید
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  پشتیبانی از عکس دوربین گوشی، رسید کاغذی، فاکتور رسمی، فیش POS و اسناد فارسی
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  فاکتور خرید و فروش
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  فیش واریز بانکی / POS
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  رسید هزینه و بارنامه
                </span>
                <span className="px-3 py-1 text-xs rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">
                  تصویر چک صیادی
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left col: Image Preview */}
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

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImage(null);
                      setOcrImageUrl(null);
                      setAnalysisResult(null);
                      setError(null);
                    }}
                    className="flex-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    انتخاب عکس دیگر
                  </button>
                  <button
                    type="button"
                    onClick={() => analyzeImage(selectedImage, mimeType)}
                    disabled={isAnalyzing}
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
                      متون فارسی، ارقام فاکتور، تاریخ و نام طرف‌حساب جهت بازبینی شما استخراج می‌شوند.
                    </p>
                  </div>
                ) : analysisResult ? (
                  <div className="space-y-4">
                    {/* Engine Status & Summary Badge */}
                    <div
                      className={`p-3.5 rounded-2xl border space-y-2 ${
                        analysisResult.analysisEngine === 'GEMINI_VISION'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                          {analysisResult.analysisEngine === 'GEMINI_VISION' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Cpu className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span>{analysisResult.summary || analysisResult.title}</span>
                        </div>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                          {analysisResult.analysisEngine === 'GEMINI_VISION'
                            ? `هوش مصنوعی Gemini Vision (${Math.round(analysisResult.confidence * 100)}٪)`
                            : 'موتور OCR محلی فارسی (چاپی)'}
                        </span>
                      </div>

                      {analysisResult.analysisEngine === 'LOCAL_OCR' && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                          پردازش با موتور OCR محلی مرورگر انجام شد (مناسب فاکتورها و رسیدهای چاپی). برای تشخیص خودکار فاکتورهای کاملاً دست‌نویس و خط تحریری شکسته، لازم است سرویس ابری Gemini Vision روی سرور فعال باشد؛ در صورت نیاز فیلدها را از روی تصویر سمت راست اصلاح فرمایید.
                        </p>
                      )}

                      {analysisResult.rawTranscript && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowRawTranscript((v) => !v)}
                            className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:underline flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>مشاهده متن خام استخراج‌شده از تصویر</span>
                            {showRawTranscript ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          {showRawTranscript && (
                            <pre className="mt-2 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-36 overflow-y-auto font-sans leading-relaxed">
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
                          نام طرف‌حساب / مشتری / تأمین‌کننده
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
                          شماره فاکتور / شماره سند / کد پیگیری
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
                      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          اقلام استخراج‌شده ({items.length} ردیف)
                        </span>
                        <button
                          type="button"
                          onClick={addItem}
                          className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" /> افزودن ردیف
                        </button>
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
                      <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-bold">
                        <span>مبلغ کل سند (تومان):</span>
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
