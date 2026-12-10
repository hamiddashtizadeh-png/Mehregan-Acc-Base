import * as XLSX from 'xlsx';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
} from './currencyUtils';
import type {
  ItemBrandRecord,
  ItemCategoryRecord,
  ItemUnitRecord,
  WarehouseRecord,
} from '../types/foundation';

export type ItemExcelFieldKey =
  | 'titleFa'
  | 'model'
  | 'barcode'
  | 'categoryName'
  | 'brandName'
  | 'unitName'
  | 'purchasePrice'
  | 'salePrice'
  | 'initialStock'
  | 'minStockAlert'
  | 'warehouseName'
  | 'isSerialized'
  | 'hasMacAddress'
  | 'notes';

export type ItemColumnMapping = Record<ItemExcelFieldKey, string>;

export interface ExcelSheetAnalysis {
  sheetName: string;
  headerRowIndex: number;
  hasExplicitHeader: boolean;
  headers: string[];
  rawRows: Record<string, unknown>[];
  columnMapping: ItemColumnMapping;
  confidenceByField: Partial<Record<ItemExcelFieldKey, number>>;
  detectedCurrency: DisplayCurrencyMode;
  unmappedHeaders: string[];
}

export interface SmartExcelWorkbookAnalysis {
  fileName: string;
  sheetNames: string[];
  selectedSheetName: string;
  sheets: Record<string, ExcelSheetAnalysis>;
}

export interface SmartParsedItemRow {
  rowIndex: number;
  selected: boolean;
  titleFa: string;
  model: string;
  barcode: string;
  categoryName: string;
  brandName: string;
  unitName: string;
  purchasePriceDisplay: number;
  purchasePriceIrr: number;
  salePriceDisplay: number;
  salePriceIrr: number;
  initialStock: number;
  minStockAlert: number;
  warehouseName: string;
  isSerialized: boolean;
  hasMacAddress: boolean;
  notes: string;
  technicalSpecs: Record<string, string>;
  inferredHints: string[];
  isValid: boolean;
  validationNote?: string;
}

export const ITEM_FIELD_DEFINITIONS: Array<{
  key: ItemExcelFieldKey;
  labelFa: string;
  required?: boolean;
  hintFa: string;
}> = [
  { key: 'titleFa', labelFa: 'نام / عنوان کالا', required: true, hintFa: 'نام، عنوان یا شرح کالا' },
  { key: 'model', labelFa: 'مدل / پارت نامبر', hintFa: 'در صورت نبودن، از نام کالا استخراج می‌شود' },
  { key: 'barcode', labelFa: 'بارکد / کد کالا', hintFa: 'بارکد یا کد کالا در نرم‌افزار مبدأ' },
  { key: 'categoryName', labelFa: 'دسته‌بندی / گروه', hintFa: 'گروه یا طبقه کالا' },
  { key: 'brandName', labelFa: 'برند / سازنده', hintFa: 'در صورت نبودن، هوشمند تشخیص داده می‌شود' },
  { key: 'unitName', labelFa: 'واحد سنجش', hintFa: 'عدد، متر، بسته، کارتن و...' },
  { key: 'purchasePrice', labelFa: 'قیمت خرید', hintFa: 'فی خرید / بهای تمام‌شده' },
  { key: 'salePrice', labelFa: 'قیمت فروش', hintFa: 'فی فروش / قیمت مصرف‌کننده' },
  { key: 'initialStock', labelFa: 'موجودی اولیه / تعداد', hintFa: 'مانده موجودی در فایل مبدأ' },
  { key: 'minStockAlert', labelFa: 'نقطه سفارش (حداقل)', hintFa: 'حداقل موجودی هشدار' },
  { key: 'warehouseName', labelFa: 'نام انبار', hintFa: 'انبار نگهداری کالا' },
  { key: 'isSerialized', labelFa: 'سریال‌دار', hintFa: 'بله / خیر / دارد' },
  { key: 'hasMacAddress', labelFa: 'دارای MAC آدرس', hintFa: 'بله / خیر / دارد' },
  { key: 'notes', labelFa: 'توضیحات / مشخصات', hintFa: 'شرح تکمیلی و ویژگی‌ها' },
];

const FIELD_SYNONYMS: Record<ItemExcelFieldKey, string[]> = {
  titleFa: [
    'نام کالا',
    'عنوان کالا',
    'شرح کالا',
    'نام محصول',
    'عنوان محصول',
    'شرح محصول',
    'نام و مشخصات کالا',
    'کالا',
    'محصول',
    'نام',
    'عنوان',
    'شرح',
    'اقلام',
    'item name',
    'product name',
    'title',
    'titlefa',
    'name',
    'product',
    'description',
    'item',
  ],
  model: [
    'مدل',
    'مدل سخت افزاری',
    'مدل دستگاه',
    'کد فنی',
    'پارت نامبر',
    'شماره فنی',
    'پارت',
    'تیپ',
    'سری',
    'model',
    'part no',
    'part number',
    'partno',
    'sku',
    'mpn',
  ],
  barcode: [
    'بارکد',
    'کد میله ای',
    'کد کالا',
    'کد محصول',
    'کد سیستم',
    'شناسه کالا',
    'کد حسابداری',
    'کد',
    'شناسه',
    'barcode',
    'ean',
    'upc',
    'item code',
    'itemcode',
    'code',
  ],
  categoryName: [
    'دسته بندی',
    'گروه کالا',
    'گروه اصلی',
    'گروه فرعی',
    'دسته',
    'گروه',
    'طبقه',
    'سردسته',
    'نوع کالا',
    'category',
    'group',
    'product group',
    'dept',
  ],
  brandName: [
    'برند',
    'سازنده',
    'مارک',
    'کمپانی',
    'شرکت سازنده',
    'نام برند',
    'تولیدکننده',
    'brand',
    'manufacturer',
    'maker',
  ],
  unitName: [
    'واحد سنجش',
    'واحد شمارش',
    'واحد کالا',
    'واحد اصلی',
    'نوع واحد',
    'واحد',
    'unit',
    'uom',
    'measure',
  ],
  purchasePrice: [
    'قیمت خرید',
    'فی خرید',
    'نرخ خرید',
    'مبلغ خرید',
    'بهای تمام شده',
    'قیمت تمام شده',
    'ارزش خرید',
    'قیمت پایه',
    'خرید',
    'buy price',
    'purchase price',
    'cost price',
    'cost',
  ],
  salePrice: [
    'قیمت فروش',
    'فی فروش',
    'نرخ فروش',
    'مبلغ فروش',
    'قیمت مصرف کننده',
    'قیمت تک',
    'قیمت عمده',
    'قیمت واحد',
    'قیمت',
    'فی',
    'فروش',
    'sale price',
    'selling price',
    'sell price',
    'price',
  ],
  initialStock: [
    'موجودی اولیه',
    'موجودی اول دوره',
    'موجودی فعلی',
    'مانده انبار',
    'موجودی انبار',
    'موجودی کل',
    'موجودی',
    'تعداد موجودی',
    'تعداد',
    'مقدار',
    'مانده',
    'stock',
    'initial stock',
    'qty',
    'quantity',
    'balance',
    'on hand',
  ],
  minStockAlert: [
    'حداقل موجودی',
    'نقطه سفارش',
    'سقف هشدار',
    'حد سفارش',
    'حداقل',
    'min stock',
    'minimum',
    'reorder',
  ],
  warehouseName: [
    'انبار پیش فرض',
    'نام انبار',
    'انبار',
    'محل نگهداری',
    'warehouse',
    'store',
  ],
  isSerialized: [
    'سریال دار',
    'ردیابی سریال',
    'دارای سریال',
    'سریال',
    'serialized',
    'serial tracking',
    'is serialized',
  ],
  hasMacAddress: [
    'مک آدرس',
    'دارای مک',
    'ردیابی مک',
    'مک',
    'mac address',
    'has mac',
    'mac',
  ],
  notes: [
    'توضیحات',
    'شرح تکمیلی',
    'مشخصات فنی',
    'مشخصات',
    'ملاحظات',
    'یادداشت',
    'توضیح',
    'notes',
    'specs',
    'remark',
    'remarks',
    'comment',
  ],
};

const KNOWN_BRAND_DICTIONARY: Array<{ match: RegExp; canonicalFa: string }> = [
  { match: /\btiandy\b|تیاندی/i, canonicalFa: 'تیاندی (Tiandy)' },
  { match: /\bhikvision\b|هایک\s*ویژن|هایکویژن/i, canonicalFa: 'هایک‌ویژن (Hikvision)' },
  { match: /\bdahua\b|داهوا/i, canonicalFa: 'داهوا (Dahua)' },
  { match: /\buniview\b|یونی\s*ویو/i, canonicalFa: 'یونی‌ویو (Uniview)' },
  { match: /\bimou\b|آیمو/i, canonicalFa: 'آیمو (Imou)' },
  { match: /\bezviz\b|ایزویز/i, canonicalFa: 'ایزویز (Ezviz)' },
  { match: /\btp-?link\b|تی\s*پی\s*لینک/i, canonicalFa: 'تی‌پی‌لینک (TP-Link)' },
  { match: /\bd-?link\b|دی\s*لینک/i, canonicalFa: 'دی‌لینک (D-Link)' },
  { match: /\bmikrotik\b|میکروتیک/i, canonicalFa: 'میکروتیک (MikroTik)' },
  { match: /\bwestern\b|\bwd\b|وسترن/i, canonicalFa: 'وسترن دیجیتال (WD)' },
  { match: /\bseagate\b|سیگیت/i, canonicalFa: 'سیگیت (Seagate)' },
  { match: /\btoshiba\b|توشیبا/i, canonicalFa: 'توشیبا (Toshiba)' },
  { match: /\bsamsung\b|سامسونگ/i, canonicalFa: 'سامسونگ (Samsung)' },
  { match: /\bapple\b|\biphone\b|\bipad\b|اپل|آیفون/i, canonicalFa: 'اپل (Apple)' },
  { match: /\bxiaomi\b|\bredmi\b|\bpoco\b|شیائومی/i, canonicalFa: 'شیائومی (Xiaomi)' },
  { match: /\basus\b|ایسوس/i, canonicalFa: 'ایسوس (Asus)' },
  { match: /\blenovo\b|لنوو/i, canonicalFa: 'لنوو (Lenovo)' },
  { match: /\bhp\b|اچ\s*پی/i, canonicalFa: 'اچ‌پی (HP)' },
  { match: /\bdell\b|دل/i, canonicalFa: 'دل (Dell)' },
  { match: /\bsony\b|سونی/i, canonicalFa: 'سونی (Sony)' },
  { match: /\blg\b|ال\s*جی/i, canonicalFa: 'ال‌جی (LG)' },
  { match: /\bnexans\b|نکزنس/i, canonicalFa: 'نکزنس (Nexans)' },
  { match: /\blegrand\b|لگراند/i, canonicalFa: 'لگراند (Legrand)' },
  { match: /\bdelixi\b|دلیکسی/i, canonicalFa: 'دلیکسی' },
  { match: /\bsuzuki\b|سوزوکی/i, canonicalFa: 'سوزوکی' },
  { match: /\bsimarra\b|\balba\b|آلبا|سیماران/i, canonicalFa: 'سیماران' },
  { match: /\belectropeyk\b|الکتروپیک/i, canonicalFa: 'الکتروپیک' },
  { match: /\btabba\b|تابا/i, canonicalFa: 'تابا' },
];

export function normalizePersianText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ۀ/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/أ|إ/g, 'ا')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSmartExcelNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const rawNormalized = normalizePersianText(raw);
  const isAccountingNeg =
    /^\(.*\)$/.test(rawNormalized.trim()) || /\d\s*[-−–]\s*$/.test(rawNormalized.trim());
  const normalized = rawNormalized
    .replace(/[,٬،\s()]/g, '')
    .replace(/[−–]/g, '-')
    .replace(/ریال|تومان|تومن|عدد|متر|IRR|IRT/gi, '')
    .replace(/[^\d.-]/g, '')
    .replace(/-$/, '');
  if (!normalized || normalized === '-' || normalized === '.') return 0;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return isAccountingNeg && n > 0 ? -n : n;
}

function parseSmartBoolean(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  const s = normalizePersianText(raw).toLowerCase();
  return ['1', 'true', 'yes', 'y', 'ok', 'بله', 'آری', 'دارد', 'فعال', 'هست', '✓', '✔'].includes(s);
}

function scoreHeaderMatch(header: string, field: ItemExcelFieldKey): number {
  const norm = normalizePersianText(header)
    .toLowerCase()
    .replace(/[()\[\]_\-:/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return 0;

  // Strip unit suffixes for pure comparison while keeping context
  const normWithoutUnit = norm.replace(/\b(ریال|تومان|تومن|irr|irt)\b/g, '').trim();
  const synonyms = FIELD_SYNONYMS[field];

  let best = 0;
  for (let i = 0; i < synonyms.length; i++) {
    const syn = normalizePersianText(synonyms[i]).toLowerCase();
    const priorityBonus = Math.max(0, 10 - i * 0.3);

    if (norm === syn || normWithoutUnit === syn) {
      best = Math.max(best, 100 + priorityBonus);
    } else if (normWithoutUnit.startsWith(syn) || normWithoutUnit.endsWith(syn)) {
      best = Math.max(best, 78 + priorityBonus);
    } else if (norm.includes(syn)) {
      // Avoid confusing "کد کالا" with "نام کالا" or "قیمت خرید" with "قیمت فروش"
      const isAmbiguousSingleWord = syn === 'کد' || syn === 'نام' || syn === 'قیمت' || syn === 'کالا' || syn === 'شرح' || syn === 'عنوان';
      best = Math.max(best, (isAmbiguousSingleWord ? 48 : 65) + priorityBonus);
    }
  }

  // Disambiguation guards
  if (field === 'titleFa' && (/^(کد|شناسه|بارکد|گروه|دسته|برند|واحد|انبار)/.test(norm) && !/نام|عنوان|شرح/.test(norm))) {
    best = Math.min(best, 20);
  }
  if (field === 'barcode' && (/نام|عنوان|شرح/.test(norm) && !/بارکد/.test(norm))) {
    best = Math.min(best, 15);
  }
  if (field === 'salePrice' && /خرید|بهای تمام|تمام شده|buy|cost|purchase/i.test(norm)) {
    best = 0;
  }
  if (field === 'purchasePrice' && /فروش|مصرف کننده|sale|sell/i.test(norm)) {
    best = 0;
  }
  if (field === 'initialStock' && /حداقل|نقطه سفارش|min|reorder/i.test(norm)) {
    best = 0;
  }
  if (field === 'minStockAlert' && /اولیه|فعلی|انبار/.test(norm) && !/حداقل|سفارش/.test(norm)) {
    best = 0;
  }

  return best;
}

function detectCurrencyFromHeaders(headers: string[]): DisplayCurrencyMode {
  const joined = headers.map((h) => normalizePersianText(h)).join(' ');
  if (/(ریال|\bIRR\b)/i.test(joined) && !/(تومان|تومن|\bIRT\b)/i.test(joined)) {
    return 'IRR';
  }
  return 'IRT';
}

export function extractModelFromTitle(titleFa: string): string {
  const clean = normalizePersianText(titleFa);
  // Look for hardware model codes like TC-C34QN, IPC-HDW2431T, DS-2CE16D0T-ITPF, WD20PURX, S24, etc.
  const modelMatch = clean.match(
    /\b([A-Za-z]{1,6}[-_/]?[0-9]{1,5}[A-Za-z0-9\-_/]*|[0-9]{2,4}[A-Za-z]{1,4}[0-9A-Za-z\-_/]*)\b/
  );
  if (modelMatch && modelMatch[1] && modelMatch[1].length >= 3) {
    // Skip pure resolution/units like 4MP, 1080P, 2TB, 64GB, 12V, 24M, 30M
    if (!/^(?:[1-9]\d{0,3}(?:MP|P|TB|GB|MB|V|A|W|M|MM|HZ|CH|K))$/i.test(modelMatch[1])) {
      return modelMatch[1].toUpperCase();
    }
  }
  return '';
}

export function inferBrandFromTitle(
  titleFa: string,
  existingBrands: ItemBrandRecord[]
): string {
  const clean = normalizePersianText(titleFa);
  for (const b of existingBrands) {
    if (b.nameFa && clean.toLowerCase().includes(normalizePersianText(b.nameFa).toLowerCase())) {
      return b.nameFa;
    }
    if (b.nameEn && clean.toLowerCase().includes(b.nameEn.toLowerCase())) {
      return b.nameFa;
    }
  }
  for (const entry of KNOWN_BRAND_DICTIONARY) {
    if (entry.match.test(clean)) {
      return entry.canonicalFa;
    }
  }
  return '';
}

export function inferCategoryFromTitle(
  titleFa: string,
  existingCategories: ItemCategoryRecord[]
): string {
  const clean = normalizePersianText(titleFa).toLowerCase();
  for (const c of existingCategories) {
    const cname = normalizePersianText(c.nameFa || c.titleFa).toLowerCase();
    if (cname && clean.includes(cname)) {
      return c.nameFa || c.titleFa;
    }
  }
  if (/دوربین|مداربسته|ip\s*cam|ahd|بولت|دام|تیاندی|هایک|داهوا/.test(clean)) {
    const match = existingCategories.find((c) => /دوربین/i.test(c.nameFa || c.titleFa));
    if (match) return match.nameFa || match.titleFa;
  }
  if (/nvr|dvr|xvr|رکوردر|ضبط/.test(clean)) {
    const match = existingCategories.find((c) => /ضبط|nvr|dvr/i.test(c.nameFa || c.titleFa));
    if (match) return match.nameFa || match.titleFa;
  }
  if (/هارد|hdd|ssd|رم|فلش|مموری/.test(clean)) {
    const match = existingCategories.find((c) => /هارد|حافظه|ذخیره‌سازی|ذخیره سازی/i.test(c.nameFa || c.titleFa));
    if (match) return match.nameFa || match.titleFa;
  }
  if (/کابل|فیش|bnc|سوکت|پچ|آداپتور|پاور|منبع تغذیه|سوییچ|مودم|روتر|تجهیزات شبکه/.test(clean)) {
    const match = existingCategories.find((c) => /تجهیزات|شبکه|کابل|جانبی/i.test(c.nameFa || c.titleFa));
    if (match) return match.nameFa || match.titleFa;
  }
  return '';
}

function emptyMapping(): ItemColumnMapping {
  return {
    titleFa: '',
    model: '',
    barcode: '',
    categoryName: '',
    brandName: '',
    unitName: '',
    purchasePrice: '',
    salePrice: '',
    initialStock: '',
    minStockAlert: '',
    warehouseName: '',
    isSerialized: '',
    hasMacAddress: '',
    notes: '',
  };
}

function autoDetectMappingFromHeaders(
  headers: string[],
  sampleRows: Record<string, unknown>[]
): {
  mapping: ItemColumnMapping;
  confidenceByField: Partial<Record<ItemExcelFieldKey, number>>;
} {
  const mapping = emptyMapping();
  const confidenceByField: Partial<Record<ItemExcelFieldKey, number>> = {};
  const usedHeaders = new Set<string>();

  // Assign fields in priority order so critical fields claim the best header first
  const priorityFields: ItemExcelFieldKey[] = [
    'titleFa',
    'salePrice',
    'purchasePrice',
    'initialStock',
    'model',
    'barcode',
    'categoryName',
    'brandName',
    'unitName',
    'minStockAlert',
    'warehouseName',
    'isSerialized',
    'hasMacAddress',
    'notes',
  ];

  // Collect all candidate scores
  const candidates: Array<{ field: ItemExcelFieldKey; header: string; score: number }> = [];
  for (const field of priorityFields) {
    for (const header of headers) {
      const score = scoreHeaderMatch(header, field);
      if (score >= 45) {
        candidates.push({ field, header, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  for (const cand of candidates) {
    if (!mapping[cand.field] && !usedHeaders.has(cand.header)) {
      mapping[cand.field] = cand.header;
      confidenceByField[cand.field] = Math.min(100, Math.round(cand.score));
      usedHeaders.add(cand.header);
    }
  }

  // Fallback heuristic by inspecting cell data if titleFa or prices were not found via header names
  if (!mapping.titleFa && headers.length > 0) {
    let bestCol = '';
    let bestTextScore = -1;
    for (const h of headers) {
      if (usedHeaders.has(h)) continue;
      let nonNumericTextCount = 0;
      let avgLen = 0;
      for (const r of sampleRows.slice(0, 15)) {
        const val = normalizePersianText(r[h]);
        if (!val) continue;
        const isPureNum = /^[\d,.\-/\s]+$/.test(val);
        if (!isPureNum && /[آ-یa-zA-Z]/.test(val)) {
          nonNumericTextCount++;
          avgLen += val.length;
        }
      }
      const score = nonNumericTextCount * 10 + (nonNumericTextCount > 0 ? avgLen / nonNumericTextCount : 0);
      if (nonNumericTextCount > 0 && score > bestTextScore) {
        bestTextScore = score;
        bestCol = h;
      }
    }
    if (bestCol) {
      mapping.titleFa = bestCol;
      confidenceByField.titleFa = 55;
      usedHeaders.add(bestCol);
    }
  }

  return { mapping, confidenceByField };
}

function analyzeSheetMatrix(sheetName: string, matrix: unknown[][]): ExcelSheetAnalysis {
  // Trim empty trailing rows
  const nonEmptyRows = matrix.filter(
    (row) => Array.isArray(row) && row.some((cell) => normalizePersianText(cell) !== '')
  );

  if (nonEmptyRows.length === 0) {
    return {
      sheetName,
      headerRowIndex: 0,
      hasExplicitHeader: false,
      headers: [],
      rawRows: [],
      columnMapping: emptyMapping(),
      confidenceByField: {},
      detectedCurrency: 'IRT',
      unmappedHeaders: [],
    };
  }

  // Score the first 25 rows to locate the true table header row
  // (Handles Excel exports from Sepidar/Holoo/Mahak that put company/report titles in rows 1..4)
  let bestHeaderRowIdx = 0;
  let bestHeaderScore = -1;
  const maxScan = Math.min(nonEmptyRows.length, 25);

  for (let r = 0; r < maxScan; r++) {
    const row = nonEmptyRows[r] || [];
    const cells = row.map((c) => normalizePersianText(c));
    const nonEmptyCells = cells.filter((c) => c !== '');
    if (nonEmptyCells.length < 2) continue;

    let rowScore = 0;
    const matchedFields = new Set<ItemExcelFieldKey>();
    for (const cell of nonEmptyCells) {
      // Header cells are rarely long sentences or pure large numbers
      if (/^[\d,.\s]+$/.test(cell) && cell.length > 3) continue;
      for (const field of Object.keys(FIELD_SYNONYMS) as ItemExcelFieldKey[]) {
        const sc = scoreHeaderMatch(cell, field);
        if (sc >= 55 && !matchedFields.has(field)) {
          rowScore += sc;
          matchedFields.add(field);
        }
      }
    }
    // Bonus if the row has multiple distinct text columns
    if (matchedFields.size >= 2) {
      rowScore += nonEmptyCells.length * 4;
    }
    if (rowScore > bestHeaderScore) {
      bestHeaderScore = rowScore;
      bestHeaderRowIdx = r;
    }
  }

  const hasExplicitHeader = bestHeaderScore >= 110;
  const headerSourceRow = hasExplicitHeader ? nonEmptyRows[bestHeaderRowIdx] : [];
  const dataStartIdx = hasExplicitHeader ? bestHeaderRowIdx + 1 : 0;

  // Determine widest column count
  const maxCols = nonEmptyRows.reduce((mx, r) => Math.max(mx, r.length), 0);
  const headers: string[] = [];
  const seenHeaders = new Map<string, number>();

  for (let c = 0; c < maxCols; c++) {
    const rawHeader = hasExplicitHeader ? normalizePersianText(headerSourceRow[c]) : '';
    let baseName = rawHeader || `ستون ${c + 1}`;
    const count = seenHeaders.get(baseName) || 0;
    seenHeaders.set(baseName, count + 1);
    if (count > 0) {
      baseName = `${baseName} (${count + 1})`;
    }
    headers.push(baseName);
  }

  const rawRows: Record<string, unknown>[] = [];
  for (let r = dataStartIdx; r < nonEmptyRows.length; r++) {
    const row = nonEmptyRows[r] || [];
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const val = row[c] !== undefined && row[c] !== null ? row[c] : '';
      if (normalizePersianText(val) !== '') hasValue = true;
      obj[headers[c]] = val;
    }
    if (hasValue) {
      // Skip likely footer summary rows like "جمع کل" when title column looks like summary
      rawRows.push(obj);
    }
  }

  // Filter out empty columns that never have data and have generic headers
  const activeHeaders = headers.filter((h) => {
    if (!h.startsWith('ستون ')) return true;
    return rawRows.some((r) => normalizePersianText(r[h]) !== '');
  });

  const { mapping, confidenceByField } = autoDetectMappingFromHeaders(activeHeaders, rawRows);
  const mappedHeaderSet = new Set(Object.values(mapping).filter(Boolean));
  const unmappedHeaders = activeHeaders.filter((h) => !mappedHeaderSet.has(h));
  const detectedCurrency = detectCurrencyFromHeaders(activeHeaders);

  return {
    sheetName,
    headerRowIndex: hasExplicitHeader ? bestHeaderRowIdx + 1 : 1,
    hasExplicitHeader,
    headers: activeHeaders,
    rawRows,
    columnMapping: mapping,
    confidenceByField,
    detectedCurrency,
    unmappedHeaders,
  };
}

export async function analyzeItemsExcelFile(file: File): Promise<SmartExcelWorkbookAnalysis> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('فایل اکسل خالی است و هیچ شیتی ندارد.');
  }

  const sheets: Record<string, ExcelSheetAnalysis> = {};
  let bestSheetName = wb.SheetNames[0];
  let bestScore = -1;

  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const analysis = analyzeSheetMatrix(name, matrix);
    sheets[name] = analysis;

    const confSum = Object.values(analysis.confidenceByField).reduce((s, v) => s + (v || 0), 0);
    const score = confSum + Math.min(analysis.rawRows.length, 50) * 3;
    if (analysis.rawRows.length > 0 && score > bestScore) {
      bestScore = score;
      bestSheetName = name;
    }
  }

  return {
    fileName: file.name,
    sheetNames: wb.SheetNames,
    selectedSheetName: bestSheetName,
    sheets,
  };
}

export function buildSmartParsedItems(options: {
  sheet: ExcelSheetAnalysis;
  mapping: ItemColumnMapping;
  currencyMode: DisplayCurrencyMode;
  existingCategories: ItemCategoryRecord[];
  existingBrands: ItemBrandRecord[];
  existingUnits: ItemUnitRecord[];
  existingWarehouses: WarehouseRecord[];
  defaultCategoryName: string;
  defaultBrandName: string;
  defaultUnitName: string;
  defaultWarehouseName: string;
}): SmartParsedItemRow[] {
  const {
    sheet,
    mapping,
    currencyMode,
    existingCategories,
    existingBrands,
    existingUnits,
    defaultCategoryName,
    defaultBrandName,
    defaultUnitName,
    defaultWarehouseName,
  } = options;

  const mappedHeaders = new Set(Object.values(mapping).filter(Boolean));
  const extraHeaders = sheet.headers.filter((h) => !mappedHeaders.has(h) && !/^ستون \d+$/.test(h));

  const results: SmartParsedItemRow[] = [];

  for (let idx = 0; idx < sheet.rawRows.length; idx++) {
    const row = sheet.rawRows[idx];
    const titleRaw = mapping.titleFa ? normalizePersianText(row[mapping.titleFa]) : '';

    // Skip footer/total/divider rows exported by accounting packages
    if (!titleRaw || /^(جمع کل|جمع|مجموع|ردیف|total|sum)$/i.test(titleRaw)) {
      continue;
    }

    const hints: string[] = [];

    let model = mapping.model ? normalizePersianText(row[mapping.model]) : '';
    if (!model) {
      const extracted = extractModelFromTitle(titleRaw);
      if (extracted) {
        model = extracted;
        hints.push('مدل از نام کالا استخراج شد');
      } else {
        model = 'استاندارد';
      }
    }

    const barcode = mapping.barcode ? normalizePersianText(row[mapping.barcode]) : '';

    let categoryName = mapping.categoryName ? normalizePersianText(row[mapping.categoryName]) : '';
    if (!categoryName) {
      const inferredCat = inferCategoryFromTitle(titleRaw, existingCategories);
      if (inferredCat) {
        categoryName = inferredCat;
        hints.push('دسته هوشمند تشخیص داده شد');
      } else {
        categoryName = defaultCategoryName;
      }
    }

    let brandName = mapping.brandName ? normalizePersianText(row[mapping.brandName]) : '';
    if (!brandName) {
      const inferredBrand = inferBrandFromTitle(titleRaw, existingBrands);
      if (inferredBrand) {
        brandName = inferredBrand;
        hints.push('برند از عنوان تشخیص داده شد');
      } else {
        brandName = defaultBrandName;
      }
    }

    let unitName = mapping.unitName ? normalizePersianText(row[mapping.unitName]) : '';
    if (!unitName) {
      // Check if unit keyword appears cleanly at end or in existing units
      const foundUnit = existingUnits.find((u) =>
        new RegExp(`(^|\\s)${normalizePersianText(u.nameFa)}(\\s|$)`).test(titleRaw)
      );
      unitName = foundUnit ? foundUnit.nameFa : defaultUnitName;
    }

    const purchasePriceDisplay = mapping.purchasePrice
      ? Math.max(0, parseSmartExcelNumber(row[mapping.purchasePrice]))
      : 0;
    const salePriceDisplay = mapping.salePrice
      ? Math.max(0, parseSmartExcelNumber(row[mapping.salePrice]))
      : 0;

    const purchasePriceIrr = displayAmountToIrr(purchasePriceDisplay, currencyMode);
    const salePriceIrr = displayAmountToIrr(salePriceDisplay, currencyMode);

    const initialStock = mapping.initialStock
      ? parseSmartExcelNumber(row[mapping.initialStock])
      : 0;
    const minStockAlert = mapping.minStockAlert
      ? Math.max(0, parseSmartExcelNumber(row[mapping.minStockAlert]))
      : 5;

    const warehouseName = mapping.warehouseName
      ? normalizePersianText(row[mapping.warehouseName]) || defaultWarehouseName
      : defaultWarehouseName;

    const isSerialized = mapping.isSerialized ? parseSmartBoolean(row[mapping.isSerialized]) : false;
    const hasMacAddress = mapping.hasMacAddress ? parseSmartBoolean(row[mapping.hasMacAddress]) : false;

    const notesParts: string[] = [];
    if (mapping.notes) {
      const n = normalizePersianText(row[mapping.notes]);
      if (n) notesParts.push(n);
    }

    const technicalSpecs: Record<string, string> = {};
    for (const h of extraHeaders) {
      const val = normalizePersianText(row[h]);
      if (val && h !== 'ردیف' && !/^row$/i.test(h)) {
        technicalSpecs[h] = val;
      }
    }

    results.push({
      rowIndex: idx + 1,
      selected: titleRaw.length > 0,
      titleFa: titleRaw,
      model,
      barcode,
      categoryName,
      brandName,
      unitName,
      purchasePriceDisplay,
      purchasePriceIrr,
      salePriceDisplay,
      salePriceIrr,
      initialStock,
      minStockAlert,
      warehouseName,
      isSerialized,
      hasMacAddress,
      notes: notesParts.join(' | '),
      technicalSpecs,
      inferredHints: hints,
      isValid: titleRaw.length > 0,
      validationNote: titleRaw.length === 0 ? 'نام کالا خالی است' : undefined,
    });
  }

  return results;
}

export function downloadSampleItemsExcelTemplate(currencyMode: DisplayCurrencyMode = 'IRT') {
  const currLabel = getCurrencyLabel(currencyMode);
  const sampleRows = [
    {
      'نام کالا': 'دوربین مداربسته بولت 4 مگاپیکسل تیاندی TC-C34QN',
      'مدل': 'TC-C34QN',
      'بارکد': '6970001000201',
      'دسته‌بندی': 'دوربین مداربسته',
      'برند': 'تیاندی (Tiandy)',
      'واحد سنجش': 'عدد',
      [`قیمت خرید (${currLabel})`]: currencyMode === 'IRR' ? 28500000 : 2850000,
      [`قیمت فروش (${currLabel})`]: currencyMode === 'IRR' ? 34500000 : 3450000,
      'موجودی اولیه': 12,
      'حداقل موجودی': 4,
      'انبار': 'انبار مرکزی',
      'سریال‌دار': 'خیر',
      'توضیحات': 'دید در شب رنگی 30 متر، ضدآب IP67',
    },
    {
      'نام کالا': 'کابل شبکه Cat6 تمام مس نکزنس (متری)',
      'مدل': 'NX-CAT6-CU',
      'بارکد': '6970001000202',
      'دسته‌بندی': 'کابل و تجهیزات شبکه',
      'برند': 'نکزنس (Nexans)',
      'واحد سنجش': 'متر',
      [`قیمت خرید (${currLabel})`]: currencyMode === 'IRR' ? 240000 : 24000,
      [`قیمت فروش (${currLabel})`]: currencyMode === 'IRR' ? 320000 : 32000,
      'موجودی اولیه': 305,
      'حداقل موجودی': 50,
      'انبار': 'انبار مرکزی',
      'سریال‌دار': 'خیر',
      'توضیحات': 'مغز تمام مس خالص 0.57 میلی‌متر',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 38 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 13 },
    { wch: 13 },
    { wch: 15 },
    { wch: 10 },
    { wch: 28 },
  ];
  if (!ws['!views']) ws['!views'] = [{}];
  (ws['!views'][0] as any).rightToLeft = true;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'کالاها');
  XLSX.writeFile(wb, 'mehregan-items-import-sample.xlsx');
}
