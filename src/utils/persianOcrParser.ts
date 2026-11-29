export interface OcrWordBox {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  confidence?: number;
}

export interface ParsedOcrDocument {
  documentType: 'purchase_invoice' | 'sales_invoice' | 'expense_receipt' | 'bank_transfer' | 'cheque' | 'general_document';
  recommendedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_EXPENSE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REVIEW_ONLY';
  title: string;
  summary: string;
  partyName: string;
  sellerName?: string;
  buyerName?: string;
  partyPhone: string;
  documentNumber: string;
  documentDate: string;
  detectedCurrency: 'IRR' | 'IRT' | 'UNKNOWN';
  items: Array<{
    title: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  wordsTotalAmount: number;
  arithmeticVerified: boolean;
  isRialConverted: boolean;
  rawText: string;
  confidence: number;
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizePersianText(input: string): string {
  if (!input) return '';
  let out = input
    .replace(/ي/g, 'ی')
    .replace(/ى/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/إ|أ/g, 'ا')
    .replace(/\u200c/g, ' ')
    .replace(/\u200f|\u200e/g, '')
    .replace(/٬/g, ',')
    .replace(/،/g, ',');

  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(PERSIAN_DIGITS[i], 'g'), String(i));
    out = out.replace(new RegExp(ARABIC_DIGITS[i], 'g'), String(i));
  }
  return out;
}

export function isGarbledPdfText(rawText: string): boolean {
  const s = (rawText || '').trim();
  if (s.length < 15) return true;
  let validChars = 0;
  let garbledChars = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code <= 32) continue; // whitespace / control skip count or treat control below
    if (code < 32) {
      garbledChars += 2;
      continue;
    }
    const isPersian =
      (code >= 0x0600 && code <= 0x06ff) ||
      (code >= 0xfb50 && code <= 0xfdff) ||
      (code >= 0xfe70 && code <= 0xfeff);
    const isAsciiAlphaNumPunct = code >= 0x20 && code <= 0x7e;
    const isPua = code >= 0xe000 && code <= 0xf8ff;
    const isBrokenLatin = (code >= 0x0080 && code <= 0x024f) || (code >= 0x2200 && code <= 0x25ff);

    if (isPua || isBrokenLatin) {
      garbledChars++;
    } else if (isPersian || isAsciiAlphaNumPunct) {
      validChars++;
    } else {
      garbledChars++;
    }
  }
  const total = validChars + garbledChars;
  if (total === 0) return true;
  const garbledRatio = garbledChars / total;
  return garbledRatio >= 0.14 || validChars / total < 0.65;
}

function cleanOcrBorderNoise(str: string): string {
  return str
    .replace(/[|¦│┃┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬_~`]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseAmountToken(token: string): number {
  const cleaned = normalizePersianText(token).replace(/[,.\s/\\_-]/g, '');
  if (!/^\d+$/.test(cleaned)) return 0;
  // Reject 11-16 digit phone numbers starting with 0 (e.g. 0917..., 021..., 0177023750906)
  if (/^0\d{7,}$/.test(cleaned)) return 0;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : 0;
}

function extractNumbersFromText(line: string): number[] {
  // Strip masked card numbers, 0-prefixed phone/terminal IDs, and digits glued inside Latin SKU codes (e.g. TC-C32XP, mlg12/7)
  const norm = normalizePersianText(line)
    .replace(/\d{4}[-\s*]+\d{2}[\d*\-]+/g, ' ')
    .replace(/\b0\d{7,16}\b/g, ' ')
    .replace(/[a-zA-Z]+[-/]?\d+(?:[-/]\d+)*[a-zA-Z0-9]*/g, ' ')
    .replace(/\d+[a-zA-Z]+[-/0-9a-zA-Z]*/g, ' ');
  // Match formatted numbers with consistent separator (never glue two adjacent comma/dot amounts across a space)
  const matches =
    norm.match(/\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:\s\d{3})+|\d+(?:\.\d+)?/g) || [];
  return matches
    .map((m) => {
      if (/^\d+\.\d{1,2}$/.test(m)) return Number(m);
      return parseAmountToken(m);
    })
    .filter((n) => n > 0 && n < 1000000000000);
}

function tokenizePersianNumberWords(text: string): string[] {
  const norm = normalizePersianText(text)
    .replace(/[-:()«».,،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const knownTokens = [
    'میلیارد',
    'ملیارد',
    'میلیون',
    'ملیون',
    'چهارصد',
    'پانصد',
    'ششصد',
    'هفتصد',
    'هشتصد',
    'نهصد',
    'سیصد',
    'دویست',
    'یکصد',
    'چهارده',
    'پانزده',
    'شانزده',
    'یازده',
    'دوازده',
    'سیزده',
    'هفده',
    'هجده',
    'نوزده',
    'تومانی',
    'تومان',
    'ریالی',
    'ریال',
    'تومن',
    'هزار',
    'بیست',
    'پنجاه',
    'هفتاد',
    'هشتاد',
    'چهل',
    'شصت',
    'نود',
    'چهار',
    'پنج',
    'شیش',
    'هفت',
    'هشت',
    'یک',
    'دو',
    'سه',
    'شش',
    'نه',
    'ده',
    'سی',
    'صد',
  ];

  const out: string[] = [];
  for (const chunk of norm.split(' ')) {
    let rest = chunk.trim();
    while (rest.length > 0) {
      if (rest.startsWith('و') && rest.length > 1) {
        rest = rest.slice(1);
        continue;
      }
      if (rest === 'و') break;

      const matched = knownTokens.find((tok) => rest.startsWith(tok));
      if (matched) {
        out.push(matched);
        rest = rest.slice(matched.length);
      } else {
        out.push(rest);
        break;
      }
    }
  }
  return out;
}

/**
 * Parses Persian number words (مبلغ به حروف), including concatenated words like
 * "یک میلیاردودویست ونوددومیلیون وپانصدهزاروده", into an exact integer value.
 */
export function parsePersianNumberWords(text: string): { value: number; currency: 'IRR' | 'IRT' | 'UNKNOWN' } {
  const words = tokenizePersianNumberWords(text);
  const units: Record<string, number> = {
    یک: 1,
    دو: 2,
    سه: 3,
    چهار: 4,
    پنج: 5,
    شش: 6,
    شیش: 6,
    هفت: 7,
    هشت: 8,
    نه: 9,
    ده: 10,
    یازده: 11,
    دوازده: 12,
    سیزده: 13,
    چهارده: 14,
    پانزده: 15,
    شانزده: 16,
    هفده: 17,
    هجده: 18,
    نوزده: 19,
    بیست: 20,
    سی: 30,
    چهل: 40,
    پنجاه: 50,
    شصت: 60,
    هفتاد: 70,
    هشتاد: 80,
    نود: 90,
    صد: 100,
    یکصد: 100,
    دویست: 200,
    سیصد: 300,
    چهارصد: 400,
    پانصد: 500,
    ششصد: 600,
    هفتصد: 700,
    هشتصد: 800,
    نهصد: 900,
  };
  const scales: Record<string, number> = {
    هزار: 1000,
    میلیون: 1000000,
    ملیون: 1000000,
    میلیارد: 1000000000,
    ملیارد: 1000000000,
  };

  let total = 0;
  let current = 0;
  let matchedWords = 0;
  let currency: 'IRR' | 'IRT' | 'UNKNOWN' = 'UNKNOWN';

  for (const w of words) {
    if (!w || w === 'و') continue;
    if (/^(ریال|ریالی)$/.test(w)) {
      currency = 'IRR';
      break;
    }
    if (/^(تومان|تومن|تومانی)$/.test(w)) {
      currency = 'IRT';
      break;
    }
    if (units[w] !== undefined) {
      current += units[w];
      matchedWords++;
    } else if (scales[w] !== undefined) {
      current = (current || 1) * scales[w];
      total += current;
      current = 0;
      matchedWords++;
    } else if (matchedWords > 0) {
      break;
    }
  }

  const finalVal = total + current;
  return {
    value: matchedWords >= 1 && finalVal >= 100 ? finalVal : 0,
    currency,
  };
}

interface VisualCell {
  x0: number;
  x1: number;
  xc: number;
  text: string;
  words: OcrWordBox[];
}

interface VisualRow {
  yCenter: number;
  y0: number;
  y1: number;
  cells: VisualCell[]; // ordered right-to-left (descending x1)
  fullText: string;
}

function buildVisualRows(wordBoxes: OcrWordBox[]): VisualRow[] {
  if (!wordBoxes.length) return [];

  const valid = wordBoxes
    .map((w) => ({
      ...w,
      text: cleanOcrBorderNoise(normalizePersianText(w.text)),
    }))
    .filter((w) => w.text.length > 0 && w.x1 >= w.x0 && w.y1 >= w.y0);

  if (!valid.length) return [];

  const heights = valid.map((w) => Math.max(8, w.y1 - w.y0)).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 16;
  const rowTol = Math.max(8, medianH * 0.65);

  // Sort top-to-bottom
  const sortedY = [...valid].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);

  const rawRows: OcrWordBox[][] = [];
  for (const w of sortedY) {
    const yc = (w.y0 + w.y1) / 2;
    const lastRow = rawRows[rawRows.length - 1];
    if (!lastRow) {
      rawRows.push([w]);
      continue;
    }
    const rowAvgY = lastRow.reduce((s, item) => s + (item.y0 + item.y1) / 2, 0) / lastRow.length;
    if (Math.abs(yc - rowAvgY) <= rowTol) {
      lastRow.push(w);
    } else {
      rawRows.push([w]);
    }
  }

  // Average character width to detect horizontal cell gaps
  const avgCharWidths = valid
    .filter((w) => w.text.length >= 2)
    .map((w) => (w.x1 - w.x0) / w.text.length);
  const medianCharW =
    avgCharWidths.length > 0
      ? avgCharWidths.sort((a, b) => a - b)[Math.floor(avgCharWidths.length / 2)]
      : medianH * 0.5;
  const cellGapThreshold = Math.max(medianH * 1.1, medianCharW * 2.4, 18);

  return rawRows.map((rowWords) => {
    // Sort right-to-left (descending x1) for RTL Persian columns
    const rtlWords = [...rowWords].sort((a, b) => b.x1 - a.x1);
    const cells: VisualCell[] = [];

    for (const w of rtlWords) {
      const prevCell = cells[cells.length - 1];
      if (!prevCell) {
        cells.push({
          x0: w.x0,
          x1: w.x1,
          xc: (w.x0 + w.x1) / 2,
          text: w.text,
          words: [w],
        });
        continue;
      }
      // Horizontal gap between previous (rightmost) cell's left edge (x0) and this word's right edge (x1)
      const gap = prevCell.x0 - w.x1;
      if (gap <= cellGapThreshold) {
        prevCell.words.push(w);
        prevCell.x0 = Math.min(prevCell.x0, w.x0);
        prevCell.x1 = Math.max(prevCell.x1, w.x1);
        prevCell.xc = (prevCell.x0 + prevCell.x1) / 2;
        prevCell.text = `${prevCell.text} ${w.text}`.trim();
      } else {
        cells.push({
          x0: w.x0,
          x1: w.x1,
          xc: (w.x0 + w.x1) / 2,
          text: w.text,
          words: [w],
        });
      }
    }

    const y0 = Math.min(...rtlWords.map((w) => w.y0));
    const y1 = Math.max(...rtlWords.map((w) => w.y1));
    const yCenter = (y0 + y1) / 2;
    const fullText = cells.map((c) => c.text).join(' | ');

    return { yCenter, y0, y1, cells, fullText };
  });
}

type ColumnRole = 'rowNo' | 'code' | 'title' | 'qty' | 'unit' | 'unitPrice' | 'discount' | 'tax' | 'total';

interface DetectedColumn {
  role: ColumnRole;
  x0: number;
  x1: number;
  xc: number;
}

function classifyHeaderCell(text: string): ColumnRole | null {
  const t = text.replace(/\(.*?\)/g, '').trim();
  const low = t.toLowerCase();
  if (/^(#|ردیف|شماره ردیف|رديف|s\.?no\.?|no\.?)$/.test(low) || /\bردیف\b/.test(t)) return 'rowNo';
  if (/کد\s*کالا|کد\s*خدمت|شناسه\s*کالا|^کد$|shipping\s*marks|item\s*code|sku/.test(low)) return 'code';
  if (/شرح|نام\s*کالا|کالا\s*و\s*خدمات|عنوان\s*کالا|نوع\s*کالا|description|مواصفات\s*البضاعة/.test(low)) return 'title';
  if (/تعداد|مقدار|^qty$|^quantity$|عدد\s*ونوع/.test(low)) return 'qty';
  if (/^واحد$|واحد\s*سنجش|^unit$/.test(low)) return 'unit';
  if (/قیمت\s*واحد|مبلغ\s*واحد|فی|بهای\s*واحد|نرخ|unit\s*price|unity\s*price/.test(low)) return 'unitPrice';
  if (/تخفیف|discount/.test(low)) return 'discount';
  if (/مالیات|عوارض|ارزش\s*افزوده|vat|tax/.test(low)) return 'tax';
  if (/جمع\s*کل|مبلغ\s*کل|جمع\s*مبلغ|قابل\s*پرداخت|خالص|کل\s*مبلغ|^مبلغ$|^جمع$|total\s*price|total|amount/.test(low)) return 'total';
  return null;
}

function extractDocumentDateFromText(normText: string): string {
  // Priority 1: explicit تاریخ or INV. DATE / DATE label
  const labeled = normText.match(
    /(?:تاریخ(?:\s*فاکتور|\s*سند|\s*صدور|\s*تراکنش)?|inv\.?\s*date|date)[\s:：-]*(\d{1,4}[/\-.]\d{1,2}[/\-.]\d{1,4})/i
  );
  const candidates = [labeled?.[1], normText].filter(Boolean) as string[];

  for (const src of candidates) {
    // Jalali YYYY/MM/DD
    let m = src.match(/(139\d|140\d|141\d)[/\-.](1[0-2]|0?[1-9])[/\-.](3[01]|[12]\d|0?[1-9])/);
    if (m) {
      return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
    }
    // Reversed RTL DD/MM/YYYY
    m = src.match(/(3[01]|[12]\d|0?[1-9])[/\-.](1[0-2]|0?[1-9])[/\-.](139\d|140\d|141\d)/);
    if (m) {
      return `${m[3]}/${m[2].padStart(2, '0')}/${m[1].padStart(2, '0')}`;
    }
    // Gregorian YYYY/MM/DD (e.g. 2026/11/03 or 2022.08.13)
    m = src.match(/(20[2-3]\d)[/\-.](1[0-2]|0?[1-9])[/\-.](3[01]|[12]\d|0?[1-9])/);
    if (m) {
      return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
    }
  }

  const fallbackJalali = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return normalizePersianText(fallbackJalali);
}

function cleanExtractedParty(raw: string): string {
  return raw
    .replace(
      /(?:کد\s*اقتصادی|شماره\s*اقتصادی|شناسه\s*ملی|کد\s*ملی|شماره\s*ثبت|شماره\s*تماس|شماره\s*موبایل|شماره\s*تلفن|تلفن|موبایل|همراه|فکس|آدرس|نشانی|address|p\.?o\.?\s*box|tel\.?no|کد\s*پستی|تاریخ|ش?ماره\s*فاکتور|خریدار|فروشنده|توسط|09\d{9}|0[1-8]\d{8,9}).*$/gi,
      ''
    )
    .replace(/^[\s:：\-|]+|[\s:：\-|]+$/g, '')
    .trim()
    .slice(0, 65);
}

function extractDocNumber(lines: string[], normText: string): string {
  const strongPatterns = [
    /(?:ش?ماره\s*فاکتور|شماره\s*صورتحساب|شماره\s*سند|کد\s*رهگیری|شماره\s*پیگیری|کد\s*پیگیری|شماره\s*قبض|شماره\s*حواله|شماره\s*چک|سریال\s*فاکتور|inv\.?\s*no\.?|invoice\s*no\.?|رقم\s*الفاتورة)[\s:：.#-]*([a-zA-Z0-9\-/]{2,24})/i,
    /(?:^|\s|\|)(?:شماره|سریال|پیگیری|رهگیری)(?:\s*[:：#-]\s*|\s+)([a-zA-Z]*\d[a-zA-Z0-9\-/]{1,13})/i,
  ];

  const badDocNumber = (val: string) =>
    !val ||
    /^09\d{8,}/.test(val) ||
    /^0\d{9,}$/.test(val) ||
    /^(?:139\d|140\d|202\d)[/\-]/.test(val);

  for (const pat of strongPatterns) {
    for (const line of lines) {
      if (/اقتصادی|ملی|ثبت|پستی|تلفن|همراه|موبایل|شبا|کارت|حساب|پلاک|factor\s*id|version/i.test(line)) {
        // Test only explicit invoice/tracking phrase if it coexists on same line
        const explicitOnly = line.match(
          /(?:ش?ماره\s*فاکتور|شماره\s*پیگیری|کد\s*پیگیری|inv\.?\s*no\.?)[\s:：.#-]*([a-zA-Z0-9\-/]{2,20})/i
        );
        if (explicitOnly && explicitOnly[1] && !badDocNumber(explicitOnly[1])) return explicitOnly[1];
        continue;
      }
      const m = line.match(pat);
      if (m && m[1] && !badDocNumber(m[1])) return m[1];
    }
  }

  const fallback = normText.match(strongPatterns[0]);
  return fallback?.[1] && !badDocNumber(fallback[1]) ? fallback[1] : '';
}

function findBestArithmeticTriple(
  nums: number[],
  toToman: (n: number) => number
): { qty: number; unitPrice: number; totalPrice: number } | null {
  if (nums.length === 0) return null;
  if (nums.length === 1) {
    const t = toToman(nums[0]);
    return { qty: 1, unitPrice: t, totalPrice: t };
  }

  // Try every ordered triple (qty, unit, total) checking qty * unit === total (or within 2% / VAT 9-10%)
  let bestScore = -1;
  let best: { qty: number; unitPrice: number; totalPrice: number } | null = null;

  for (let i = 0; i < nums.length; i++) {
    const q = nums[i];
    if (q <= 0 || q > 10000) continue;
    for (let j = 0; j < nums.length; j++) {
      if (j === i) continue;
      const u = nums[j];
      if (u < 100) continue;
      for (let k = 0; k < nums.length; k++) {
        if (k === i || k === j) continue;
        const tot = nums[k];
        if (tot < u) continue;
        const expected = q * u;
        const diffRatio = Math.abs(expected - tot) / Math.max(1, tot);
        if (diffRatio <= 0.02) {
          const score = 100 - diffRatio * 100 + (tot > 1000 ? 10 : 0);
          if (score > bestScore) {
            bestScore = score;
            best = { qty: q, unitPrice: toToman(u), totalPrice: toToman(tot) };
          }
        }
      }
    }
  }

  if (best) return best;

  // Try pairs (unit, total) where total is multiple of unit
  for (let j = 0; j < nums.length; j++) {
    for (let k = 0; k < nums.length; k++) {
      if (j === k) continue;
      const u = nums[j];
      const tot = nums[k];
      if (u >= 500 && tot >= u && tot % u === 0 && tot / u <= 500) {
        return { qty: tot / u, unitPrice: toToman(u), totalPrice: toToman(tot) };
      }
    }
  }

  return null;
}

function repairBorderClippedRowPrices(
  qty: number,
  unitPrice: number,
  totalPrice: number
): { unitPrice: number; totalPrice: number } {
  let u = unitPrice;
  let tot = totalPrice;
  if (qty > 0 && u > 0 && tot > 0) {
    const expectedTotal = Math.round(qty * u);
    const relDiff = Math.abs(expectedTotal - tot) / Math.max(expectedTotal, tot);
    if (relDiff > 0.15) {
      const unitDerived = Math.round(tot / qty);
      // Compare against +/-1 tolerance too for Rial->Toman rounding (e.g. 4636364 vs 4636363.7)
      const uStr = String(u);
      const totStr = String(tot);
      const uSuffixMatch =
        String(unitDerived).endsWith(uStr) ||
        String(unitDerived - 1).endsWith(uStr) ||
        String(unitDerived + 1).endsWith(uStr) ||
        String(unitDerived).slice(1).slice(0, Math.max(3, uStr.length - 1)) === uStr.slice(0, Math.max(3, uStr.length - 1));
      if (uSuffixMatch && tot > u) {
        u = unitDerived;
      } else if (String(expectedTotal).endsWith(totStr)) {
        tot = expectedTotal;
      }
    }
  }
  return { unitPrice: u, totalPrice: tot };
}

/**
 * Spatial 2D layout-aware parser for Iranian computer-printed invoices, PDFs, receipts, and bills.
 */
export function parsePersianDocumentLayout(
  wordBoxes: OcrWordBox[],
  rawOcrText: string = '',
  context?: { companyTitle?: string }
): ParsedOcrDocument {
  const visualRows = wordBoxes.length > 0 ? buildVisualRows(wordBoxes) : [];

  const textLines =
    visualRows.length > 0
      ? visualRows.map((r) => r.fullText)
      : normalizePersianText(rawOcrText)
          .split(/\r?\n/)
          .map((l) => cleanOcrBorderNoise(l))
          .filter(Boolean);

  const normText = textLines.join('\n') || normalizePersianText(rawOcrText);

  // 1. Detect Rial vs Toman (including Persian number words)
  const rialMatches = (normText.match(/ریال|rial|irr/gi) || []).length;
  const tomanMatches = (normText.match(/تومان|تومن|toman|irt/gi) || []).length;
  let detectedCurrency: 'IRR' | 'IRT' | 'UNKNOWN' = 'UNKNOWN';
  if (rialMatches > tomanMatches) detectedCurrency = 'IRR';
  else if (tomanMatches > 0) detectedCurrency = 'IRT';

  // Check Persian number words ("به حروف")
  let wordsTotalAmount = 0;
  let wordsCurrency: 'IRR' | 'IRT' | 'UNKNOWN' = 'UNKNOWN';
  for (const line of textLines) {
    if (/به\s*حروف|حروف|جمع\s*به\s*حروف|قابل\s*پرداخت/i.test(line)) {
      const cleanedLine = line.replace(/^.*?(?:به\s*حروف|حروف)\s*[:：-]?\s*/i, '');
      const parsedWords = parsePersianNumberWords(cleanedLine);
      if (parsedWords.value > 0) {
        wordsCurrency = parsedWords.currency;
        const effectiveWordCurr = wordsCurrency !== 'UNKNOWN' ? wordsCurrency : detectedCurrency;
        wordsTotalAmount =
          effectiveWordCurr === 'IRR' && parsedWords.value >= 100
            ? Math.round(parsedWords.value / 10)
            : Math.round(parsedWords.value);
        if (detectedCurrency === 'UNKNOWN' && wordsCurrency !== 'UNKNOWN') {
          detectedCurrency = wordsCurrency;
        }
        break;
      }
    }
  }

  let convertRialToToman = detectedCurrency === 'IRR';
  const toToman = (val: number): number => {
    if (!val || val <= 0) return 0;
    if (convertRialToToman && val >= 100) {
      return Math.round(val / 10);
    }
    return Math.round(val);
  };

  // 2. Document type & Seller vs Buyer detection (Persian + Bank Receipts + Bilingual Export/Commercial)
  const isBankReceipt =
    /کارتخوان|پوز|\bpos\b|شماره\s*پیگیری|کد\s*پیگیری|شماره\s*مرجع|کارت\s*به\s*کارت|انتقال\s*وجه|شبا|درخواست\s*موفق|مبلغ\s*تراکنش|رسید\s*تراکنش|نام\s*دارنده\s*کارت|نام\s*واریز\s*کننده/i.test(
      normText
    ) && !/فاکتور|صورتحساب|ردیف.*شرح|مبلغ\s*واحد/i.test(normText);
  const isCheque = /چک\s*صیادی|شناسه\s*صیاد|در\s*وجه|حواله\s*کرد/i.test(normText);
  const isCommercialBilingual = /certificate\s*of\s*origin|شهادة\s*منش|exporter|consignee|inv\.?\s*value/i.test(normText);
  const isExpense = /قبض\s*(?:برق|آب|گاز|تلفن|موبایل)|کرایه|باربری|بنزین|سوخت|هزینه\s*حمل|تنخواه/i.test(normText);
  const isExplicitSales = /فاکتور\s*فروش|صورتحساب\s*فروش/i.test(normText);
  const isExplicitPurchase = /فاکتور\s*خرید|صورتحساب\s*خرید/i.test(normText);

  let sellerName = '';
  let buyerName = '';
  let bankPayerName = '';
  let bankRecipientName = '';
  let bankTitle = '';
  let activePartySection: 'SELLER' | 'BUYER' | null = null;

  const isDisclaimerLine = (s: string) =>
    /هیچ\s*مسئولیت|جهت\s*مصرف|بر\s*عهده|خروج\s*[آا]ن|مانده\s*حساب|تسویه\s*حساب|نحوه\s*تسویه|دریافت\s*از\s*دستگاه|نرم\s*افزار\s*حسابداری|فروشگاه\s*کامپیوتر|نماینده\s*انحصاری|خدا\s*خیر|factor\s*id|version\s*:|چاپ\s*شده/i.test(
      s
    );

  // Extract explicit mobile banking receipt fields (supports both colon-delimited and two-column space-separated rows)
  for (const line of textLines) {
    const explicitBank = line.match(/نام\s*بانک(?:\s*[:：|-]\s*|\s+)([^\d|:\-]{2,30})/);
    if (explicitBank && explicitBank[1]) {
      const bClean = explicitBank[1].replace(/مرکزی|موفق|\|/g, '').trim();
      if (bClean.length >= 2) bankTitle = bClean;
    } else if (!bankTitle) {
      const bm = line.match(/بانک\s+([^\d|:\-]{2,30})/);
      if (bm && bm[1]) {
        const bClean = bm[1].replace(/مرکزی|موفق|\|/g, '').trim();
        if (bClean.length >= 2) bankTitle = bClean;
      }
    }
    const payerM = line.match(/(?:نام\s*واریز\s*کننده|واریز\s*کننده|پرداخت\s*کننده)(?:\s*[:：|-]\s*|\s+)(.{2,50})/);
    if (payerM && payerM[1]) {
      bankPayerName = cleanExtractedParty(payerM[1].replace(/\|/g, ' '));
    }
    const recipM = line.match(/(?:نام\s*دارنده\s*کارت|دارنده\s*کارت|گیرنده|ذینفع)(?:\s*[:：|-]\s*|\s+)(.{2,50})/);
    if (recipM && recipM[1]) {
      bankRecipientName = cleanExtractedParty(recipM[1].replace(/\|/g, ' '));
    }
  }

  for (let li = 0; li < textLines.length; li++) {
    const line = textLines[li];
    if (isDisclaimerLine(line)) continue;
    if (/مشخصات\s*فروشنده/.test(line)) {
      activePartySection = 'SELLER';
    } else if (/مشخصات\s*خریدار/.test(line)) {
      activePartySection = 'BUYER';
    }

    const legalPersonMatch = line.match(
      /(?:نام\s*شخص(?:\s*حقیقی\s*[/\\]?\s*حقوقی)?|شخص\s*حقیقی\s*[/\\]?\s*حقوقی)\s*[:：-]\s*(.{2,65})/
    );
    if (legalPersonMatch && legalPersonMatch[1]) {
      const cand = cleanExtractedParty(legalPersonMatch[1]);
      if (cand.length >= 2 && !/^(مشخصات|فروشنده|خریدار|تلفن|شماره)/.test(cand)) {
        if (activePartySection === 'BUYER' && !buyerName) buyerName = cand;
        else if (!sellerName) sellerName = cand;
      }
    }

    // Bilingual English/Arabic Exporter & Consignee (value may be on same line OR next non-empty line!)
    if (/1\.?\s*exporter|المصدر/i.test(line) && !sellerName) {
      const sameLine = line.replace(/^.*?(?:exporter|المصدر)\s*[:：-]?\s*/i, '').trim();
      const cand = sameLine.length >= 3 ? sameLine : (textLines[li + 1] || '').split('|')[0] || '';
      const cleaned = cleanExtractedParty(cand);
      if (cleaned.length >= 3) sellerName = cleaned;
    }
    if (/2\.?\s*consignee|المستورد/i.test(line) && !buyerName) {
      const sameLine = line.replace(/^.*?(?:consignee|المستورد)\s*[:：-]?\s*/i, '').trim();
      const cand = sameLine.length >= 3 ? sameLine : (textLines[li + 1] || '').split('|')[0] || '';
      const cleaned = cleanExtractedParty(cand);
      if (cleaned.length >= 3) buyerName = cleaned;
    }
  }

  // Inspect cells & lines to separate Seller vs Buyer accurately
  const allCellsText =
    visualRows.length > 0
      ? visualRows.flatMap((r) => r.cells.map((c) => c.text))
      : textLines;

  for (const segment of [...allCellsText, ...textLines]) {
    if (isDisclaimerLine(segment)) continue;
    if (!sellerName) {
      const m = segment.match(/(?:نام\s*فروشنده|فروشنده|فروشگاه|صادرکننده|exporter|shipper)[\s:：-]+(.{2,65})/i);
      if (m && m[1]) {
        const cand = cleanExtractedParty(m[1]);
        if (cand.length >= 2 && !/^(مشخصات|خریدار|تلفن|شماره|بوده)/.test(cand)) sellerName = cand;
      }
    }
    if (!buyerName) {
      const m = segment.match(/(?:نام\s*خریدار|ن?ام\s*مشتری|خریدار|مشتری|صورتحساب\s*جهت|صورتحساب|consignee)[\s:：-]+(.{2,65})/i);
      if (m && m[1]) {
        const cand = cleanExtractedParty(m[1]);
        if (cand.length >= 2 && !/^(مشخصات|فروشنده|تلفن|شماره|بوده)/.test(cand)) buyerName = cand;
      }
    }
  }

  const ownCompany = context?.companyTitle ? normalizePersianText(context.companyTitle).trim() : '';
  const weAreSeller = Boolean(ownCompany && sellerName && (sellerName.includes(ownCompany) || ownCompany.includes(sellerName)));

  let documentType: ParsedOcrDocument['documentType'] = 'purchase_invoice';
  let recommendedAction: ParsedOcrDocument['recommendedAction'] = 'REGISTER_PURCHASE';
  let title = isCommercialBilingual ? 'سند بازرگانی / فاکتور وارداتی' : 'فاکتور خرید / سند کالا';

  if (isCheque) {
    documentType = 'cheque';
    recommendedAction = /دریافت/.test(normText) ? 'REGISTER_RECEIPT' : 'REGISTER_PAYMENT';
    title = 'تصویر چک / سند بانکی';
  } else if (isBankReceipt) {
    documentType = 'bank_transfer';
    recommendedAction = /واریز\s*به\s*حساب\s*شما|بستانکار|دریافت/.test(normText)
      ? 'REGISTER_RECEIPT'
      : 'REGISTER_PAYMENT';
    title = 'فیش بانکی / رسید کارت به کارت';
  } else if (isExpense && !isExplicitSales && !isExplicitPurchase) {
    documentType = 'expense_receipt';
    recommendedAction = 'REGISTER_EXPENSE';
    title = 'قبض یا رسید هزینه';
  } else if ((isExplicitSales || weAreSeller) && !isExplicitPurchase) {
    documentType = 'sales_invoice';
    recommendedAction = 'REGISTER_SALE';
    title = 'فاکتور فروش';
  }

  let partyName =
    isBankReceipt
      ? bankRecipientName || bankPayerName || bankTitle
      : recommendedAction === 'REGISTER_SALE'
      ? buyerName || sellerName
      : sellerName || buyerName;

  if (!partyName && textLines.length > 0) {
    const headerLine = textLines.find(
      (l) =>
        !isDisclaimerLine(l) &&
        /[\u0600-\u06FFa-zA-Z]{3,}/.test(l) &&
        !/فاکتور|صورتحساب|تاریخ|شماره|ردیف|شرح\s*کالا|تعداد|مبلغ|درخواست\s*موفق/.test(l)
    );
    if (headerLine) {
      partyName = cleanExtractedParty(headerLine.split('|')[0] || headerLine).slice(0, 45);
    }
  }

  // 3. Date, Phone, Document Number
  const documentDate = extractDocumentDateFromText(normText);
  const phoneMatch = normText.match(/09\d{9}|0[1-8]\d{9}/);
  const partyPhone = phoneMatch ? phoneMatch[0] : '';
  const documentNumber = extractDocNumber(textLines, normText);

  // 4. Table Extraction using 2D Column Headers when visualRows exist
  const items: ParsedOcrDocument['items'] = [];
  let headerRowIdx = -1;
  let detectedCols: DetectedColumn[] = [];

  if (visualRows.length > 0 && !isBankReceipt) {
    for (let idx = 0; idx < visualRows.length; idx++) {
      const row = visualRows[idx];
      const matchedCols: DetectedColumn[] = [];
      for (const cell of row.cells) {
        const role = classifyHeaderCell(cell.text);
        if (role) {
          matchedCols.push({ role, x0: cell.x0, x1: cell.x1, xc: cell.xc });
        }
      }
      const uniqueRoles = new Set(matchedCols.map((c) => c.role));
      if (uniqueRoles.has('title') && (uniqueRoles.has('qty') || uniqueRoles.has('unitPrice') || uniqueRoles.has('total'))) {
        headerRowIdx = idx;
        detectedCols = matchedCols;
        break;
      }
    }
  }

  if (headerRowIdx >= 0 && detectedCols.length >= 2) {
    const stopFooterRegex = /^(?:جمع\s*کل|جمع\s*کالا|جمع\s*فاکتور|جمع\s*نهایی|جمع(?:\s|\d|$)|مبلغ\s*فاکتور|مبلغ\s*قابل\s*پرداخت|قابل\s*پرداخت|پرداخت\s*شده|تخفیف|مالیات\s*و\s*عوارض|ارزش\s*افزوده|به\s*حروف|نحوه\s*تسویه|مانده\s*حساب|مهر\s*و\s*امضا|امضای|remarks|this\s*certificate)/i;

    for (let r = headerRowIdx + 1; r < visualRows.length; r++) {
      const row = visualRows[r];
      const cleanLine = row.fullText.replace(/\|/g, ' ').trim();
      if (stopFooterRegex.test(cleanLine) || isDisclaimerLine(cleanLine) || /جمع\s*کل|جمع\s*کالا|قابل\s*پرداخت|مبلغ\s*به\s*حروف|جمع\s*فاکتور\s*به\s*حروف/.test(cleanLine)) {
        break;
      }

      // Map each cell to nearest column center
      const buckets: Partial<Record<ColumnRole, string[]>> = {};
      for (const cell of row.cells) {
        let bestCol: DetectedColumn | null = null;
        let bestDist = Infinity;
        for (const col of detectedCols) {
          const overlap = Math.min(cell.x1, col.x1) - Math.max(cell.x0, col.x0);
          const dist = overlap > 0 ? -overlap : Math.abs(cell.xc - col.xc);
          if (dist < bestDist) {
            bestDist = dist;
            bestCol = col;
          }
        }
        if (bestCol) {
          buckets[bestCol.role] = buckets[bestCol.role] || [];
          buckets[bestCol.role]!.push(cell.text);
        }
      }

      const itemTitle = (buckets.title || []).join(' ').trim();
      const qtyNums = extractNumbersFromText((buckets.qty || []).join(' '));
      const unitNums = extractNumbersFromText((buckets.unitPrice || []).join(' '));
      const totalNums = extractNumbersFromText((buckets.total || []).join(' '));

      const qty = qtyNums[0] && qtyNums[0] <= 10000 ? qtyNums[0] : 1;
      let unitPrice = unitNums.length > 0 ? toToman(unitNums[unitNums.length - 1]) : 0;
      let totalPrice = totalNums.length > 0 ? toToman(totalNums[totalNums.length - 1]) : 0;

      const repaired = repairBorderClippedRowPrices(qty, unitPrice, totalPrice);
      unitPrice = repaired.unitPrice;
      totalPrice = repaired.totalPrice;

      if (!totalPrice && unitPrice > 0) totalPrice = Math.round(qty * unitPrice);
      if (!unitPrice && totalPrice > 0 && qty > 0) unitPrice = Math.round(totalPrice / qty);

      // Continuation title line (e.g. wrapped product description with no prices on this line)
      if (itemTitle && !unitPrice && !totalPrice && items.length > 0 && !/^[0-9\s]+$/.test(itemTitle)) {
        const last = items[items.length - 1];
        if (last.title.length < 75 && !/weight|gross|bundle/i.test(itemTitle)) {
          last.title = `${last.title} ${itemTitle}`.trim();
        }
        continue;
      }

      if (itemTitle.length >= 2 && /[\u0600-\u06FFa-zA-Z]{2,}/.test(itemTitle) && (totalPrice > 0 || unitPrice > 0 || isCommercialBilingual)) {
        items.push({
          title: itemTitle.slice(0, 80),
          quantity: qty,
          unitPrice,
          totalPrice,
        });
      }
    }
  }

  // Fallback line-by-line spatial/heuristic extraction when table headers weren't matched cleanly
  if (items.length === 0 && !isBankReceipt) {
    const nonItemLabels = /^(?:شماره|سریال|تاریخ|ساعت|تلفن|موبایل|فکس|آدرس|نشانی|خریدار|فروشنده|صادرکننده|گیرنده|ریال|تومان|تومن|جمع|کل|مبلغ|قابل\s*پرداخت|تخفیف|مالیات|عوارض|ارزش\s*افزوده|شرح\s*کالا|ردیف|تعداد|فی|واحد|original|exporter|consignee|description\s*of\s*the\s*goods)$/i;

    for (const line of textLines) {
      if (
        isDisclaimerLine(line) ||
        /^(?:ش?ماره|تاریخ|ساعت|سریال|کد\s*پیگیری|شماره\s*تماس|مبلغ|قیمت\s*کل|کل\s*مبلغ|date|no\.)(?:\s*[:：]|\s+\d)/i.test(line) ||
        /جمع\s*کل|جمع\s*کالا|جمع\s*نهایی|جمع\s*فاکتور|قابل\s*پرداخت|مبلغ\s*فاکتور|پرداخت\s*شده|مبلغ\s*کل|قیمت\s*کل|کل\s*مبلغ|تخفیف|مالیات|عوارض|ارزش\s*افزوده|به\s*حروف|تاریخ|ش?ماره\s*(?:فاکتور|سند|صورتحساب|تماس|موبایل|تلفن|اقتصادی|ثبت)|تلفن|موبایل|کد\s*ملی|شناسه\s*ملی|اقتصادی|آدرس|کد\s*پستی|فروشنده|خریدار|بانک|شبا|کارت|inv\.?\s*value|inv\.?\s*no|inv\.?\s*date|means\s*of\s*transport|country\s*of\s*origin|gross\s*weight|net\s*weight|description\s*of\s*the\s*goods|shipping\s*marks|chamber\s*of\s*commerce|p\.?o\.?\s*box|tel\.?\s*no|director\s*general|exporter|consignee|certificate|پیش\s*فاکتور|فاکتور\s*فروش|فاکتور\s*خرید/i.test(
          line
        )
      ) {
        continue;
      }

      const withoutRowIndex = line.replace(/^\s*\d{1,2}(?=\s+(?![.,]\d)|\|)\s*\|?\s*/, '');
      const segments = withoutRowIndex.split('|').map((s) => s.trim()).filter(Boolean);
      const textSegments = segments.filter((s) => /[\u0600-\u06FFa-zA-Z]{2,}/.test(s.replace(/\d+/g, '')));
      const titleCandidate = (
        textSegments.join(' ').replace(/\d{1,3}(?:[,.\s]\d{3})+|\d+/g, ' ').replace(/\s{2,}/g, ' ').trim() ||
        withoutRowIndex
          .replace(/\d{1,3}(?:[,.\s]\d{3})+|\d+/g, '')
          .replace(/[|،,.\-_:()[\]]+/g, ' ')
          .trim()
      );

      if (
        titleCandidate.length < 2 ||
        !/[\u0600-\u06FFa-zA-Z]{2,}/.test(titleCandidate) ||
        nonItemLabels.test(titleCandidate)
      ) {
        continue;
      }

      // Preserve leading/embedded SKU tokens (e.g. "2016 سانکام", "دوربین مداربسته TC-C32XP", "باتری mlg12/7")
      // while removing standalone trailing quantity/price numbers from the title
      const rawTitleSource = textSegments.length > 0 && segments.length > 1 ? textSegments[0] : withoutRowIndex;
      const displayTitle = rawTitleSource
        .replace(/\b\d{1,3}(?:[,.\s]\d{3})+\b/g, ' ')
        .replace(/(\s+\d+(?:[-/]+\d*)?)+$/g, '')
        .replace(/\s+\d+\s+(?=ریال|تومان|تومن|bundle|pcs|carton|box|$)/gi, ' ')
        .replace(/[|]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim() || titleCandidate;

      const nums = extractNumbersFromText(withoutRowIndex).filter(
        (n) => !(n >= 1390 && n <= 1420) && !(isCommercialBilingual && n >= 2000 && n <= 2040)
      );

      const hasCargoPackageUnit = isCommercialBilingual && /(?:bundle|pcs|carton|box|pkg|pack|set|pallet|بسته|کارتن|عدد)/i.test(line);
      if (!nums.some((n) => n >= 500) && !(hasCargoPackageUnit && nums.length > 0)) continue;

      if (hasCargoPackageUnit && !nums.some((n) => n >= 500)) {
        const cargoQty = nums.find((n) => n >= 1 && n <= 10000) || 1;
        items.push({
          title: displayTitle.slice(0, 80),
          quantity: cargoQty,
          unitPrice: 0,
          totalPrice: 0,
        });
        continue;
      }

      const triple = findBestArithmeticTriple(nums, toToman);
      if (triple) {
        items.push({
          title: displayTitle.slice(0, 80),
          quantity: triple.qty,
          unitPrice: triple.unitPrice,
          totalPrice: triple.totalPrice,
        });
      } else {
        const priceCandidates = nums.filter((n) => n >= 500).map(toToman);
        const qtyCandidates = nums.filter((n) => n >= 1 && n < 500);
        const qty = qtyCandidates.length > 0 ? qtyCandidates[0] : 1;
        let lineTotal = priceCandidates[priceCandidates.length - 1] || Math.max(...priceCandidates);
        let unitPrice =
          priceCandidates.length >= 2
            ? priceCandidates[0]
            : Math.round(lineTotal / Math.max(1, qty));
        const repaired = repairBorderClippedRowPrices(qty, unitPrice, lineTotal);
        unitPrice = repaired.unitPrice;
        lineTotal = repaired.totalPrice;
        items.push({
          title: displayTitle.slice(0, 80),
          quantity: qty,
          unitPrice,
          totalPrice: lineTotal,
        });
      }
    }
  }

  // 5. Totals, Discount & Tax extraction + cross-check
  let totalAmount = 0;
  let discountAmount = 0;
  let taxAmount = 0;

  for (const line of textLines) {
    if (
      /مبلغ\s*قابل\s*پرداخت|قابل\s*پرداخت|جمع\s*نهایی|جمع\s*کل|مبلغ\s*کل|قیمت\s*کل|کل\s*مبلغ|جمع\s*فاکتور|مبلغ\s*فاکتور|جمع\s*کالا|مبلغ\s*تراکنش|inv\.?\s*value|total\s*value/i.test(
        line
      ) ||
      (isBankReceipt && /(?:^|\s|\|)مبلغ(?:\s|\||[:：])/i.test(line))
    ) {
      const nums = extractNumbersFromText(line).filter((n) => n >= 100 && !(n >= 1390 && n <= 1420));
      if (nums.length > 0) {
        const candidate = toToman(Math.max(...nums));
        totalAmount = Math.max(totalAmount, candidate);
      }
    } else if (/جمع\s*تخفیف|تخفیف\s*کل|مبلغ\s*تخفیف/i.test(line)) {
      const nums = extractNumbersFromText(line).filter((n) => n >= 100);
      if (nums.length > 0) discountAmount = toToman(Math.max(...nums));
    } else if (/مالیات|ارزش\s*افزوده|عوارض/i.test(line) && !/شناسه|اقتصادی/.test(line)) {
      const nums = extractNumbersFromText(line).filter((n) => n >= 100);
      if (nums.length > 0) taxAmount = toToman(Math.max(...nums));
    }
  }

  const itemsSubtotalBeforeCrossCheck = items.reduce((sum, it) => sum + it.totalPrice, 0);

  // Detect unlabelled Rial-scale Iranian software invoices (e.g. printed invoices without "ریال" text where prices are 10x Toman)
  if (
    detectedCurrency === 'UNKNOWN' &&
    !convertRialToToman &&
    !isCommercialBilingual &&
    !isBankReceipt &&
    tomanMatches === 0
  ) {
    const effectiveRawTotal = Math.max(totalAmount, wordsTotalAmount, itemsSubtotalBeforeCrossCheck);
    const hasBillionRialEnding = /میلیارد/.test(normText) && (/و\s*ده\b/.test(normText) || effectiveRawTotal % 10 === 0);
    const highValueRialScaleItems = items.filter((it) => it.totalPrice >= 10_000_000 && it.totalPrice % 10 === 0).length;
    const looksUnlabelledRial =
      hasBillionRialEnding ||
      (effectiveRawTotal >= 100_000_000 &&
        (effectiveRawTotal % 10 === 0 || wordsTotalAmount % 10 === 0) &&
        (items.length === 0 || highValueRialScaleItems >= Math.ceil(items.length / 2)));

    if (looksUnlabelledRial) {
      for (const it of items) {
        it.unitPrice = Math.round(it.unitPrice / 10);
        it.totalPrice = Math.round(it.totalPrice / 10);
      }
      discountAmount = Math.round(discountAmount / 10);
      taxAmount = Math.round(taxAmount / 10);
      totalAmount = Math.round(totalAmount / 10);
      if (wordsTotalAmount > 0) {
        wordsTotalAmount = Math.round(wordsTotalAmount / 10);
      }
      convertRialToToman = true;
      detectedCurrency = 'IRR';
    }
  }

  const itemsSubtotalAfterScale = items.reduce((sum, it) => sum + it.totalPrice, 0);

  // Cross-check digits total against Persian number words ("به حروف")
  if (wordsTotalAmount > 0 && totalAmount > 0) {
    const ratio = totalAmount / wordsTotalAmount;
    if (ratio >= 8.5 && ratio <= 11.5) {
      for (const it of items) {
        it.unitPrice = Math.round(it.unitPrice / 10);
        it.totalPrice = Math.round(it.totalPrice / 10);
      }
      discountAmount = Math.round(discountAmount / 10);
      taxAmount = Math.round(taxAmount / 10);
      totalAmount = Math.round(totalAmount / 10);
      convertRialToToman = true;
      detectedCurrency = 'IRR';
    } else if (
      Math.abs(wordsTotalAmount - totalAmount) / wordsTotalAmount > 0.05 &&
      Math.abs(itemsSubtotalAfterScale - totalAmount) > Math.max(500, totalAmount * 0.03)
    ) {
      totalAmount = wordsTotalAmount;
    }
  } else if (wordsTotalAmount > 0 && totalAmount === 0) {
    totalAmount = wordsTotalAmount;
  }

  // Fill single cargo item total price if bilingual commercial doc had qty without row price
  if (isCommercialBilingual && totalAmount > 0 && items.length === 1 && items[0].totalPrice === 0) {
    items[0].totalPrice = totalAmount;
    items[0].unitPrice = Math.round(totalAmount / Math.max(1, items[0].quantity));
  }

  const subtotalAmount = items.reduce((sum, it) => sum + it.totalPrice, 0);
  if (totalAmount === 0 && subtotalAmount > 0) {
    totalAmount = Math.max(0, subtotalAmount - discountAmount + taxAmount);
  }

  // Infer 9% or 10% VAT if totalAmount is ~9%-10% above subtotalAmount and VAT row label wasn't recognized
  if (taxAmount === 0 && subtotalAmount > 0 && totalAmount > subtotalAmount) {
    const diff = totalAmount - subtotalAmount + discountAmount;
    const pct = diff / subtotalAmount;
    if (pct >= 0.082 && pct <= 0.108) {
      taxAmount = diff;
    }
  }

  if (totalAmount === 0) {
    const allNums = textLines
      .flatMap(extractNumbersFromText)
      .filter((n) => n >= 1000 && !String(n).startsWith('09') && !(n >= 1390 && n <= 1420));
    if (allNums.length > 0) {
      totalAmount = toToman(Math.max(...allNums));
    }
  }

  if (items.length === 0) {
    const receiptDesc = isBankReceipt
      ? `انتقال وجه${bankPayerName ? ` از ${bankPayerName}` : ''}${bankRecipientName ? ` به ${bankRecipientName}` : ''}${bankTitle ? ` (${bankTitle})` : ''}${documentNumber ? ` | پیگیری: ${documentNumber}` : ''}`
      : title;
    items.push({
      title: receiptDesc,
      quantity: 1,
      unitPrice: totalAmount,
      totalPrice: totalAmount,
    });
  }

  const expectedTotal = Math.max(0, items.reduce((s, it) => s + it.totalPrice, 0) - discountAmount + taxAmount);
  const arithmeticVerified =
    totalAmount > 0 && expectedTotal > 0 && Math.abs(totalAmount - expectedTotal) <= Math.max(100, totalAmount * 0.02);

  const avgWordConf =
    wordBoxes.length > 0
      ? wordBoxes.reduce((s, w) => s + (w.confidence || 75), 0) / (wordBoxes.length * 100)
      : textLines.length > 0
      ? 0.78
      : 0.3;

  const summary =
    textLines.length > 0
      ? `سند پردازش شد (${textLines.length} سطر، ${items.length} ردیف) — ${title}${
          totalAmount > 0 ? ` به مبلغ ${totalAmount.toLocaleString('fa-IR')} تومان` : ''
        }`
      : 'تصویر بررسی شد اما متن خوانایی یافت نشد؛ لطفاً تصویر را بچرخانید یا مقادیر را دستی وارد کنید.';

  return {
    documentType,
    recommendedAction,
    title,
    summary,
    partyName,
    sellerName: sellerName || undefined,
    buyerName: buyerName || undefined,
    partyPhone,
    documentNumber,
    documentDate,
    detectedCurrency,
    items,
    subtotalAmount,
    discountAmount,
    taxAmount,
    totalAmount,
    wordsTotalAmount,
    arithmeticVerified,
    isRialConverted: convertRialToToman,
    rawText: normText,
    confidence: Math.max(0.35, Math.min(0.98, avgWordConf)),
  };
}

export function parsePersianDocumentText(
  rawOcrText: string,
  context?: { companyTitle?: string }
): ParsedOcrDocument {
  return parsePersianDocumentLayout([], rawOcrText, context);
}
