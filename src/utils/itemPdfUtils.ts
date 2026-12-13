import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DisplayCurrencyMode } from './currencyUtils';
import {
  extractCatalogPageItems,
  extractViewportImageRects,
  extractViewportTextItems,
} from './itemPdfLayout';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedPdfItemRow {
  rowIndex: number;
  pageNumber: number;
  model: string;
  priceRaw: number;
  isCallPrice: boolean;
  currency: DisplayCurrencyMode | 'UNKNOWN';
  categoryName: string;
  brandName: string;
  imageUrl: string | null;
}

export interface PdfItemsAnalysisResult {
  fileName: string;
  pageCount: number;
  detectedCurrency: DisplayCurrencyMode;
  detectedBrand: string;
  rows: ParsedPdfItemRow[];
  usedAiFallback: boolean;
}

const THUMB_SIZE = 160;

/**
 * Crops a rectangular region [x, y, w, h] (in scale=1 viewport points) from a scaled page canvas
 * into a clean square JPEG data URL with white background and subtle margin.
 */
function cropCanvasThumbnail(
  sourceCanvas: HTMLCanvasElement,
  rect: { x: number; y: number; w: number; h: number },
  renderScale: number
): string | null {
  const padPts = 3;
  const sx = Math.max(0, Math.floor((rect.x - padPts) * renderScale));
  const sy = Math.max(0, Math.floor((rect.y - padPts) * renderScale));
  const sw = Math.min(sourceCanvas.width - sx, Math.ceil((rect.w + padPts * 2) * renderScale));
  const sh = Math.min(sourceCanvas.height - sy, Math.ceil((rect.h + padPts * 2) * renderScale));

  if (sw < 8 || sh < 8) return null;

  const out = document.createElement('canvas');
  out.width = THUMB_SIZE;
  out.height = THUMB_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, THUMB_SIZE, THUMB_SIZE);

  const innerMax = THUMB_SIZE - 12;
  const fitScale = Math.min(innerMax / sw, innerMax / sh);
  const dw = Math.max(1, Math.round(sw * fitScale));
  const dh = Math.max(1, Math.round(sh * fitScale));
  const dx = Math.round((THUMB_SIZE - dw) / 2);
  const dy = Math.round((THUMB_SIZE - dh) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, dx, dy, dw, dh);

  return out.toDataURL('image/jpeg', 0.84);
}

/**
 * Crops a Gemini normalized [ymin, xmin, ymax, xmax] (0..1000) box from the rendered canvas.
 */
function cropNormalizedBoxThumbnail(
  sourceCanvas: HTMLCanvasElement,
  box: [number, number, number, number]
): string | null {
  const [ymin, xmin, ymax, xmax] = box;
  const sx = Math.max(0, Math.floor((xmin / 1000) * sourceCanvas.width));
  const sy = Math.max(0, Math.floor((ymin / 1000) * sourceCanvas.height));
  const sw = Math.min(sourceCanvas.width - sx, Math.ceil(((xmax - xmin) / 1000) * sourceCanvas.width));
  const sh = Math.min(sourceCanvas.height - sy, Math.ceil(((ymax - ymin) / 1000) * sourceCanvas.height));
  if (sw < 10 || sh < 10) return null;
  return cropCanvasThumbnail(sourceCanvas, { x: sx, y: sy, w: sw, h: sh }, 1);
}

/**
 * Compresses any uploaded local image file (PNG/JPG/WebP) into a lightweight 240x240 JPEG data URL
 * suitable for storing on an ItemRecord.
 */
export async function resizeItemImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('خطا در پردازش تصویر'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        const pad = 10;
        const fit = Math.min((size - pad * 2) / img.width, (size - pad * 2) / img.height);
        const dw = Math.round(img.width * fit);
        const dh = Math.round(img.height * fit);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, Math.round((size - dw) / 2), Math.round((size - dh) / 2), dw, dh);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('فایل تصویر معتبر نیست.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر.'));
    reader.readAsDataURL(file);
  });
}

export async function analyzeItemsPdfFile(
  file: File,
  options?: {
    onProgress?: (currentPage: number, totalPages: number) => void;
    allowAiFallback?: boolean;
  }
): Promise<PdfItemsAnalysisResult> {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  const totalPages = pdf.numPages;

  const allRows: ParsedPdfItemRow[] = [];
  let rowIndexCounter = 1;
  let irrVotes = 0;
  let irtVotes = 0;
  const brandCounts = new Map<string, number>();
  let usedAiFallback = false;

  const RENDER_SCALE = 2.0;

  for (let p = 1; p <= totalPages; p++) {
    options?.onProgress?.(p, totalPages);

    const page = await pdf.getPage(p);
    const vp1 = page.getViewport({ scale: 1 });
    const vpRender = page.getViewport({ scale: RENDER_SCALE });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vpRender.width));
    canvas.height = Math.max(1, Math.round(vpRender.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vpRender, canvas }).promise;
    }

    const tc = await page.getTextContent();
    const texts = extractViewportTextItems(tc.items, vp1.transform, vp1.scale);
    const ops = await page.getOperatorList();
    const imageRects = extractViewportImageRects(ops, vp1.transform, pdfjsLib.OPS as any);

    let extracted = extractCatalogPageItems(texts, imageRects, vp1.width, vp1.height);

    // If native PDF text/layout yielded nothing (e.g. scanned PDF), try backend Gemini Vision
    if (extracted.length === 0 && options?.allowAiFallback !== false && canvas) {
      try {
        const pageJpeg = canvas.toDataURL('image/jpeg', 0.85);
        const res = await fetch('/api/inventory/parse-catalog-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: pageJpeg, mimeType: 'image/jpeg' }),
        });
        const json = await res.json();
        if (json?.ok && Array.isArray(json.items) && json.items.length > 0) {
          usedAiFallback = true;
          for (const aiItem of json.items) {
            const thumb = aiItem.imageBox
              ? cropNormalizedBoxThumbnail(canvas, aiItem.imageBox)
              : null;
            if (aiItem.currency === 'IRR') irrVotes++;
            else if (aiItem.currency === 'IRT') irtVotes++;
            const b = String(aiItem.brandName || '').trim();
            if (b) brandCounts.set(b, (brandCounts.get(b) || 0) + 1);
            allRows.push({
              rowIndex: rowIndexCounter++,
              pageNumber: p,
              model: String(aiItem.model || '').trim(),
              priceRaw: Number(aiItem.priceRaw || 0),
              isCallPrice: Boolean(aiItem.isCallPrice) || Number(aiItem.priceRaw || 0) === 0,
              currency: aiItem.currency || 'UNKNOWN',
              categoryName: String(aiItem.categoryName || '').trim(),
              brandName: b,
              imageUrl: thumb,
            });
          }
          continue;
        }
      } catch {
        // Ignore AI fallback error and continue scanning remaining pages
      }
    }

    for (const item of extracted) {
      if (item.currency === 'IRR') irrVotes++;
      else if (item.currency === 'IRT') irtVotes++;
      if (item.brandName) {
        brandCounts.set(item.brandName, (brandCounts.get(item.brandName) || 0) + 1);
      }

      const thumb =
        item.imageRect && canvas
          ? cropCanvasThumbnail(canvas, item.imageRect, RENDER_SCALE)
          : null;

      allRows.push({
        rowIndex: rowIndexCounter++,
        pageNumber: p,
        model: item.model,
        priceRaw: item.priceRaw,
        isCallPrice: item.isCallPrice,
        currency: item.currency,
        categoryName: item.categoryName || '',
        brandName: item.brandName || '',
        imageUrl: thumb,
      });
    }
  }

  // Decide overall detected currency: if Rial votes >= Toman votes (or prices look >= 50,000,000), default IRR
  const maxPrice = allRows.reduce((m, r) => Math.max(m, r.priceRaw), 0);
  const detectedCurrency: DisplayCurrencyMode =
    irrVotes > 0 && irrVotes >= irtVotes
      ? 'IRR'
      : irtVotes > irrVotes
      ? 'IRT'
      : maxPrice >= 50_000_000
      ? 'IRR'
      : 'IRT';

  let detectedBrand = '';
  let topCount = 0;
  for (const [b, cnt] of brandCounts.entries()) {
    if (cnt > topCount) {
      topCount = cnt;
      detectedBrand = b;
    }
  }

  return {
    fileName: file.name,
    pageCount: totalPages,
    detectedCurrency,
    detectedBrand,
    rows: allRows,
    usedAiFallback,
  };
}
