import { DisplayCurrencyMode } from './currencyUtils';

export interface PdfViewportTextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface PdfViewportImageRect {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  area: number;
}

export interface ExtractedPdfPageColumnItem {
  model: string;
  priceRaw: number;
  isCallPrice: boolean;
  currency: DisplayCurrencyMode | 'UNKNOWN';
  categoryName?: string;
  brandName?: string;
  imageRect?: { x: number; y: number; w: number; h: number };
}

export function normalizePdfDigits(input: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  let out = String(input || '');
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(fa[i], 'g'), String(i));
    out = out.replace(new RegExp(ar[i], 'g'), String(i));
  }
  return out;
}

export function mulPdfMatrix(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export function applyPdfPoint(pt: [number, number], m: number[]): [number, number] {
  return [pt[0] * m[0] + pt[1] * m[2] + m[4], pt[0] * m[1] + pt[1] * m[3] + m[5]];
}

export function extractViewportTextItems(
  rawItems: any[],
  vpTransform: number[],
  vpScale: number = 1
): PdfViewportTextItem[] {
  const out: PdfViewportTextItem[] = [];
  for (const it of rawItems || []) {
    const str = String(it?.str || '').replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const t = it?.transform;
    if (!Array.isArray(t) || t.length < 6) continue;
    const pt = applyPdfPoint([Number(t[4]) || 0, Number(t[5]) || 0], vpTransform);
    const x = pt[0];
    const y = pt[1];
    const w = Math.max(4, Math.abs(Number(it.width || 0) * vpScale));
    const h = Math.max(6, Math.abs(Number(it.height || 0) * vpScale) || Math.hypot(Number(t[2]) || 0, Number(t[3]) || 0) * vpScale);
    out.push({
      str,
      x,
      y,
      w,
      h,
      cx: x + w / 2,
      cy: y - h / 2,
    });
  }
  return out;
}

export function extractViewportImageRects(
  ops: { fnArray: number[]; argsArray: any[] },
  vpTransform: number[],
  OPS: {
    save: number;
    restore: number;
    transform: number;
    paintFormXObjectBegin: number;
    paintFormXObjectEnd: number;
    paintImageXObject: number;
    paintInlineImageXObject: number;
  }
): PdfViewportImageRect[] {
  const rects: PdfViewportImageRect[] = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i];
    if (fn === OPS.save) {
      stack.push([...ctm]);
    } else if (fn === OPS.restore) {
      ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    } else if (fn === OPS.transform && args && typeof args.length === 'number' && args.length >= 6) {
      ctm = mulPdfMatrix(ctm, args as number[]);
    } else if (fn === OPS.paintFormXObjectBegin) {
      stack.push([...ctm]);
      const mat = args?.[0];
      if (mat && typeof mat.length === 'number' && mat.length >= 6) {
        ctm = mulPdfMatrix(ctm, mat as number[]);
      }
    } else if (fn === OPS.paintFormXObjectEnd) {
      ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const full = mulPdfMatrix(vpTransform, ctm);
      const p1 = applyPdfPoint([0, 0], full);
      const p2 = applyPdfPoint([1, 1], full);
      const p3 = applyPdfPoint([1, 0], full);
      const p4 = applyPdfPoint([0, 1], full);
      const xs = [p1[0], p2[0], p3[0], p4[0]];
      const ys = [p1[1], p2[1], p3[1], p4[1]];
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const w = maxX - minX;
      const h = maxY - minY;
      if (w >= 12 && h >= 12) {
        rects.push({
          name: String(args?.[0] || `img_${i}`),
          x: minX,
          y: minY,
          w,
          h,
          cx: (minX + maxX) / 2,
          cy: (minY + maxY) / 2,
          area: w * h,
        });
      }
    }
  }

  return rects;
}

function parseNumericPriceToken(raw: string): number {
  const norm = normalizePdfDigits(raw);
  const cleaned = norm.replace(/[^\d]/g, '');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function detectPageCurrency(texts: PdfViewportTextItem[]): DisplayCurrencyMode | 'UNKNOWN' {
  const joined = texts.map((t) => t.str).join(' ');
  const hasRial = /ریال|rial/i.test(joined);
  const hasToman = /تومان|تومن|toman/i.test(joined);
  if (hasRial && !hasToman) return 'IRR';
  if (hasToman && !hasRial) return 'IRT';
  return 'UNKNOWN';
}

function combineModelAndSpec(lines: string[]): string {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return cleaned[0];
  const base = cleaned[0];
  const rest = cleaned
    .slice(1)
    .map((l) => l.replace(/^spec\s*:\s*/i, '').trim())
    .filter(Boolean)
    .join(' ');
  if (!rest) return base;
  return `${base} (${rest})`;
}

export function extractCatalogPageItems(
  texts: PdfViewportTextItem[],
  imageRects: PdfViewportImageRect[],
  vpWidth: number,
  vpHeight: number
): ExtractedPdfPageColumnItem[] {
  if (texts.length === 0) return [];
  const pageCurrency = detectPageCurrency(texts);

  // 1. Try Column-Based Spec-Sheet / Catalog Layout (e.g. Tiandy: Part number row + Price row)
  const partLbl = texts.find(
    (t) =>
      t.x < vpWidth * 0.45 &&
      /^(part\s*(number|no\.?)|model(\s*(no|number))?|کد\s*کالا|شماره\s*مدل|مدل)$/i.test(t.str)
  );
  const priceLbl = texts.find(
    (t) =>
      t.x < vpWidth * 0.45 &&
      /^(price|unit\s*price|sale\s*price|قیمت(\s*فروش|\s*واحد)?)$/i.test(t.str)
  );

  if (partLbl && priceLbl) {
    // Detect brand & category in top-left header above Part number label
    const headerLines = texts
      .filter(
        (t) =>
          Math.abs(t.cx - partLbl.cx) < 75 &&
          t.y < partLbl.y - 6 &&
          t.y > 8 &&
          !/^part\s*number$/i.test(t.str)
      )
      .sort((a, b) => a.y - b.y);

    const brandName = headerLines[0]?.str || undefined;
    const categoryName =
      headerLines.length > 1
        ? headerLines.slice(1).map((h) => h.str).join(' ').trim() || undefined
        : undefined;

    // Gather text items on the Part number row (to the right of label column)
    const minContentX = Math.max(partLbl.x + partLbl.w + 8, partLbl.x + 28);
    const modelTokens = texts
      .filter(
        (t) =>
          Math.abs(t.y - partLbl.y) <= 18 &&
          t.x >= minContentX &&
          !/^(part\s*number|max\.\s*resolution|access\s*channel)$/i.test(t.str)
      )
      .sort((a, b) => a.cx - b.cx);

    // Cluster model tokens horizontally into columns
    const columns: Array<{ cx: number; tokens: PdfViewportTextItem[] }> = [];
    for (const tok of modelTokens) {
      const target = columns.find((col) => Math.abs(col.cx - tok.cx) <= 46);
      if (target) {
        target.tokens.push(tok);
        target.cx = target.tokens.reduce((s, x) => s + x.cx, 0) / target.tokens.length;
      } else {
        columns.push({ cx: tok.cx, tokens: [tok] });
      }
    }
    columns.sort((a, b) => a.cx - b.cx);

    if (columns.length > 0) {
      // Price row tokens (exclude lone currency words)
      const priceTokens = texts
        .filter(
          (t) =>
            Math.abs(t.y - priceLbl.y) <= 18 &&
            t.x >= minContentX &&
            !/^(ریال|تومان|تومن|irr|irt|rial|toman)$/i.test(t.str)
        )
        .sort((a, b) => a.cx - b.cx);

      const results: ExtractedPdfPageColumnItem[] = [];

      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const prevCx = i > 0 ? columns[i - 1].cx : col.cx - (columns[1] ? columns[1].cx - col.cx : 130);
        const nextCx = i < columns.length - 1 ? columns[i + 1].cx : col.cx + (i > 0 ? col.cx - columns[i - 1].cx : 130);
        const colLeft = i === 0 ? Math.max(minContentX - 10, (prevCx + col.cx) / 2) : (prevCx + col.cx) / 2;
        const colRight = i === columns.length - 1 ? Math.min(vpWidth - 4, (col.cx + nextCx) / 2) : (col.cx + nextCx) / 2;

        const sortedLines = [...col.tokens].sort((a, b) => a.y - b.y).map((t) => t.str);
        const model = combineModelAndSpec(sortedLines);
        if (!model) continue;

        // Find matching price token inside column bounds (or closest within half column width)
        const matchingPriceTokens = priceTokens
          .filter((p) => p.cx >= colLeft - 12 && p.cx <= colRight + 12)
          .sort((a, b) => Math.abs(a.cx - col.cx) - Math.abs(b.cx - col.cx));

        let isCallPrice = false;
        let priceRaw = 0;
        const primaryPriceTok = matchingPriceTokens[0];
        if (primaryPriceTok) {
          if (/^call$/i.test(primaryPriceTok.str) || /تماس/.test(primaryPriceTok.str)) {
            isCallPrice = true;
            priceRaw = 0;
          } else {
            priceRaw = parseNumericPriceToken(primaryPriceTok.str);
            if (priceRaw === 0) isCallPrice = true;
          }
        } else {
          isCallPrice = true;
        }

        // Find the primary product image XObject in the photo zone above Part number
        const candidates = imageRects
          .filter(
            (img) =>
              img.cx >= colLeft - 12 &&
              img.cx <= colRight + 12 &&
              img.y >= 10 &&
              img.y + img.h <= partLbl.y + 32 &&
              img.w >= 32 &&
              img.h >= 24 &&
              img.w <= 220 &&
              img.h <= 180 &&
              img.area >= 1200
          )
          .sort((a, b) => b.area - a.area);

        const chosenImg = candidates[0];

        results.push({
          model,
          priceRaw,
          isCallPrice,
          currency: pageCurrency,
          categoryName,
          brandName,
          imageRect: chosenImg
            ? { x: chosenImg.x, y: chosenImg.y, w: chosenImg.w, h: chosenImg.h }
            : undefined,
        });
      }

      if (results.length > 0) return results;
    }
  }

  // 2. Fallback: Row-Based Tabular Price List Layout
  // Group text items by horizontal row (y within 10px)
  const rows: Array<{ y: number; items: PdfViewportTextItem[] }> = [];
  for (const t of [...texts].sort((a, b) => a.y - b.y)) {
    const target = rows.find((r) => Math.abs(r.y - t.y) <= 10);
    if (target) {
      target.items.push(t);
    } else {
      rows.push({ y: t.y, items: [t] });
    }
  }

  const rowResults: ExtractedPdfPageColumnItem[] = [];
  for (const r of rows) {
    if (r.y > vpHeight - 38 || r.y < 24) continue;
    const sorted = [...r.items].sort((a, b) => a.x - b.x);
    const modelCand = sorted.find(
      (it) =>
        /^[A-Za-z]{1,6}[-_]?[0-9][A-Za-z0-9\-./]{1,28}$/.test(it.str) &&
        !/^(13\d{2}|14\d{2}|202\d)/.test(it.str)
    );
    const priceCand = [...sorted]
      .reverse()
      .find((it) => {
        if (/^call$/i.test(it.str) || /تماس/.test(it.str)) return true;
        const n = parseNumericPriceToken(it.str);
        return n >= 1000;
      });
    if (!modelCand || !priceCand) continue;

    const isCall = /^call$/i.test(priceCand.str) || /تماس/.test(priceCand.str);
    const priceRaw = isCall ? 0 : parseNumericPriceToken(priceCand.str);

    const imgCand = imageRects
      .filter(
        (img) =>
          Math.abs(img.cy - r.y) <= 34 &&
          img.w >= 24 &&
          img.h >= 20 &&
          img.w <= 200 &&
          img.h <= 160 &&
          img.area >= 800
      )
      .sort((a, b) => b.area - a.area)[0];

    rowResults.push({
      model: modelCand.str,
      priceRaw,
      isCallPrice: isCall || priceRaw === 0,
      currency: pageCurrency,
      imageRect: imgCand
        ? { x: imgCand.x, y: imgCand.y, w: imgCand.w, h: imgCand.h }
        : undefined,
    });
  }

  return rowResults;
}
