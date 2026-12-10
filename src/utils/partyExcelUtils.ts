import * as XLSX from 'xlsx';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
} from './currencyUtils';
import { normalizePersianText, parseSmartExcelNumber } from './itemExcelUtils';
import type { PartyPrimaryType, PersonType } from '../types/foundation';

export type PartyExcelFieldKey =
  | 'fullName'
  | 'primaryType'
  | 'personType'
  | 'mobile'
  | 'phone'
  | 'nationalId'
  | 'economicCode'
  | 'companyTitle'
  | 'province'
  | 'city'
  | 'addressFa'
  | 'postalCode'
  | 'debitBalance'
  | 'creditBalance'
  | 'netBalance'
  | 'balanceDirection'
  | 'creditLimit'
  | 'notes';

export type PartyColumnMapping = Record<PartyExcelFieldKey, string>;

export interface PartyExcelSheetAnalysis {
  sheetName: string;
  headerRowIndex: number;
  hasExplicitHeader: boolean;
  headers: string[];
  rawRows: Record<string, unknown>[];
  columnMapping: PartyColumnMapping;
  confidenceByField: Partial<Record<PartyExcelFieldKey, number>>;
  detectedCurrency: DisplayCurrencyMode;
}

export interface SmartPartyWorkbookAnalysis {
  fileName: string;
  sheetNames: string[];
  selectedSheetName: string;
  sheets: Record<string, PartyExcelSheetAnalysis>;
}

export interface SmartParsedPartyRow {
  rowIndex: number;
  fullName: string;
  primaryType: PartyPrimaryType;
  personType: PersonType;
  mobile: string;
  phone: string;
  nationalId: string;
  economicCode: string;
  companyTitle: string;
  province: string;
  city: string;
  addressFa: string;
  postalCode: string;
  openingBalanceType: 'DEBTOR' | 'CREDITOR';
  openingBalanceDisplay: number;
  openingBalanceIrr: number;
  creditLimitDisplay: number;
  creditLimitIrr: number;
  notes: string;
  inferredHints: string[];
  isValid: boolean;
  validationNote?: string;
}

export const PARTY_FIELD_DEFINITIONS: Array<{
  key: PartyExcelFieldKey;
  labelFa: string;
  required?: boolean;
  hintFa: string;
}> = [
  { key: 'fullName', labelFa: 'نام / عنوان شخص یا شرکت', required: true, hintFa: 'نام، نام مشتری، طرف حساب' },
  { key: 'primaryType', labelFa: 'نقش (مشتری / تأمین‌کننده)', hintFa: 'تشخیص خودکار یا پیش‌فرض' },
  { key: 'personType', labelFa: 'حقیقی / حقوقی', hintFa: 'بر اساس نام شرکت یا کد ملی تشخیص داده می‌شود' },
  { key: 'mobile', labelFa: 'شماره موبایل', hintFa: 'تلفن همراه' },
  { key: 'phone', labelFa: 'تلفن ثابت', hintFa: 'تلفن یا شماره تماس' },
  { key: 'nationalId', labelFa: 'کد ملی / شناسه ملی', hintFa: 'کد یا شناسه ملی' },
  { key: 'economicCode', labelFa: 'کد اقتصادی', hintFa: 'کد اقتصادی مؤدیان' },
  { key: 'companyTitle', labelFa: 'نام شرکت / فروشگاه', hintFa: 'عنوان تجاری' },
  { key: 'province', labelFa: 'استان', hintFa: 'استان' },
  { key: 'city', labelFa: 'شهر', hintFa: 'شهرستان / شهر' },
  { key: 'addressFa', labelFa: 'آدرس / نشانی', hintFa: 'نشانی کامل' },
  { key: 'postalCode', labelFa: 'کد پستی', hintFa: 'کد پستی ۱۰ رقمی' },
  { key: 'debitBalance', labelFa: 'مانده بدهکار (بدهی به ما)', hintFa: 'ستون مجزای بدهکار' },
  { key: 'creditBalance', labelFa: 'مانده بستانکار (طلب از ما)', hintFa: 'ستون مجزای بستانکار' },
  { key: 'netBalance', labelFa: 'مانده حساب (تک‌ستونی)', hintFa: 'اگر بدهکار و بستانکار در یک ستون است' },
  { key: 'balanceDirection', labelFa: 'تشخیص نوع مانده (بد/بس)', hintFa: 'ستون وضعیت بدهکار/بستانکار' },
  { key: 'creditLimit', labelFa: 'سقف اعتبار', hintFa: 'حداکثر اعتبار مجاز' },
  { key: 'notes', labelFa: 'توضیحات', hintFa: 'یادداشت و ملاحظات' },
];

const PARTY_FIELD_SYNONYMS: Record<PartyExcelFieldKey, string[]> = {
  fullName: [
    'نام و نام خانوادگی',
    'نام شخص',
    'نام مشتری',
    'نام طرف حساب',
    'طرف حساب',
    'نام حساب',
    'عنوان حساب',
    'نام کامل',
    'شخص',
    'مشتری',
    'تامین کننده',
    'فروشنده',
    'خریدار',
    'نام',
    'عنوان',
    'full name',
    'fullname',
    'party name',
    'customer name',
    'customer',
    'name',
  ],
  primaryType: [
    'نوع شخص',
    'نوع طرف حساب',
    'گروه شخص',
    'دسته شخص',
    'گروه مشتری',
    'نقش',
    'نوع رابطه',
    'type',
    'role',
    'party type',
    'category',
  ],
  personType: [
    'حقیقی یا حقوقی',
    'نوع شخصیت',
    'شخصیت',
    'person type',
    'legal',
  ],
  mobile: [
    'شماره همراه',
    'تلفن همراه',
    'شماره موبایل',
    'موبایل',
    'همراه',
    'mobile',
    'cell',
    'cellphone',
  ],
  phone: [
    'تلفن ثابت',
    'شماره تلفن',
    'تلفن',
    'شماره تماس',
    'تماس',
    'phone',
    'tel',
    'telephone',
  ],
  nationalId: [
    'کد ملی',
    'شناسه ملی',
    'کد/شناسه ملی',
    'شماره ملی',
    'national id',
    'national code',
    'ssn',
  ],
  economicCode: [
    'کد اقتصادی',
    'شماره اقتصادی',
    'economic code',
    'tax id',
  ],
  companyTitle: [
    'نام شرکت',
    'عنوان شرکت',
    'نام فروشگاه',
    'نام تجاری',
    'شرکت',
    'فروشگاه',
    'company',
    'company name',
    'business',
  ],
  province: ['استان', 'province', 'state'],
  city: ['شهر', 'شهرستان', 'city', 'town'],
  addressFa: ['آدرس', 'نشانی', 'محل سکونت', 'address', 'location'],
  postalCode: ['کد پستی', 'postal code', 'zip'],
  debitBalance: [
    'مانده بدهکار',
    'مبلغ بدهکار',
    'بدهی اول دوره',
    'مانده بدهی',
    'بدهکار',
    'بدهی',
    'debit',
    'debit balance',
  ],
  creditBalance: [
    'مانده بستانکار',
    'مبلغ بستانکار',
    'بستانکاری اول دوره',
    'بستانکار',
    'طلب',
    'credit',
    'credit balance',
  ],
  netBalance: [
    'مانده اول دوره',
    'مانده حساب',
    'مانده فعلی',
    'مانده کل',
    'تراز حساب',
    'مانده',
    'حساب',
    'balance',
    'opening balance',
    'net balance',
  ],
  balanceDirection: [
    'تشخیص',
    'ماهیت',
    'وضعیت مانده',
    'نوع مانده',
    'بدهکار/بستانکار',
    'بد/بس',
    'direction',
    'nature',
  ],
  creditLimit: ['سقف اعتبار', 'حداکثر اعتبار', 'اعتبار', 'credit limit'],
  notes: ['توضیحات', 'شرح', 'ملاحظات', 'یادداشت', 'notes', 'description', 'remark'],
};

function emptyPartyMapping(): PartyColumnMapping {
  return {
    fullName: '',
    primaryType: '',
    personType: '',
    mobile: '',
    phone: '',
    nationalId: '',
    economicCode: '',
    companyTitle: '',
    province: '',
    city: '',
    addressFa: '',
    postalCode: '',
    debitBalance: '',
    creditBalance: '',
    netBalance: '',
    balanceDirection: '',
    creditLimit: '',
    notes: '',
  };
}

function scorePartyHeaderMatch(header: string, field: PartyExcelFieldKey): number {
  const norm = normalizePersianText(header)
    .toLowerCase()
    .replace(/[()\[\]_\-:/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return 0;

  const normWithoutUnit = norm.replace(/\b(ریال|تومان|تومن|irr|irt)\b/g, '').trim();
  const synonyms = PARTY_FIELD_SYNONYMS[field];

  let best = 0;
  for (let i = 0; i < synonyms.length; i++) {
    const syn = normalizePersianText(synonyms[i]).toLowerCase();
    const priorityBonus = Math.max(0, 10 - i * 0.3);

    if (norm === syn || normWithoutUnit === syn) {
      best = Math.max(best, 100 + priorityBonus);
    } else if (normWithoutUnit.startsWith(syn) || normWithoutUnit.endsWith(syn)) {
      best = Math.max(best, 78 + priorityBonus);
    } else if (norm.includes(syn)) {
      const isAmbiguous = syn === 'نام' || syn === 'عنوان' || syn === 'حساب' || syn === 'شرح' || syn === 'نوع';
      best = Math.max(best, (isAmbiguous ? 45 : 64) + priorityBonus);
    }
  }

  // Disambiguation guards
  if (field === 'fullName' && (/شرکت|فروشگاه|موبایل|تلفن|کد|شناسه|آدرس|استان|شهر|مانده|بدهکار|بستانکار/.test(norm) && !/شخص|مشتری|طرف حساب|خانوادگی/.test(norm))) {
    best = Math.min(best, 20);
  }
  if (field === 'creditLimit' && /مانده|بستانکار|افتتاحیه/.test(norm) && !/سقف|حداکثر/.test(norm)) {
    best = 0;
  }
  if (field === 'creditBalance' && /سقف|حداکثر|limit/i.test(norm)) {
    best = 0;
  }
  if (field === 'debitBalance' && /بستانکار|سقف|credit/i.test(norm)) {
    best = 0;
  }
  if (field === 'netBalance' && (/بدهکار/.test(norm) || /بستانکار/.test(norm)) && !/بدهکار.*بستانکار/.test(norm)) {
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

function autoDetectPartyMapping(
  headers: string[],
  sampleRows: Record<string, unknown>[]
): {
  mapping: PartyColumnMapping;
  confidenceByField: Partial<Record<PartyExcelFieldKey, number>>;
} {
  const mapping = emptyPartyMapping();
  const confidenceByField: Partial<Record<PartyExcelFieldKey, number>> = {};
  const usedHeaders = new Set<string>();

  const priorityFields: PartyExcelFieldKey[] = [
    'fullName',
    'mobile',
    'nationalId',
    'debitBalance',
    'creditBalance',
    'netBalance',
    'balanceDirection',
    'primaryType',
    'phone',
    'companyTitle',
    'economicCode',
    'addressFa',
    'city',
    'province',
    'postalCode',
    'personType',
    'creditLimit',
    'notes',
  ];

  const candidates: Array<{ field: PartyExcelFieldKey; header: string; score: number }> = [];
  for (const field of priorityFields) {
    for (const header of headers) {
      const score = scorePartyHeaderMatch(header, field);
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

  // Fallback for fullName if missing
  if (!mapping.fullName && headers.length > 0) {
    let bestCol = '';
    let bestScore = -1;
    for (const h of headers) {
      if (usedHeaders.has(h)) continue;
      let textCount = 0;
      let avgLen = 0;
      for (const r of sampleRows.slice(0, 15)) {
        const val = normalizePersianText(r[h]);
        if (!val) continue;
        if (!/^[\d,.\-/\s]+$/.test(val) && /[آ-یa-zA-Z]/.test(val)) {
          textCount++;
          avgLen += val.length;
        }
      }
      const sc = textCount * 10 + (textCount > 0 ? avgLen / textCount : 0);
      if (textCount > 0 && sc > bestScore) {
        bestScore = sc;
        bestCol = h;
      }
    }
    if (bestCol) {
      mapping.fullName = bestCol;
      confidenceByField.fullName = 55;
      usedHeaders.add(bestCol);
    }
  }

  return { mapping, confidenceByField };
}

function analyzePartySheetMatrix(sheetName: string, matrix: unknown[][]): PartyExcelSheetAnalysis {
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
      columnMapping: emptyPartyMapping(),
      confidenceByField: {},
      detectedCurrency: 'IRT',
    };
  }

  let bestHeaderRowIdx = 0;
  let bestHeaderScore = -1;
  const maxScan = Math.min(nonEmptyRows.length, 25);

  for (let r = 0; r < maxScan; r++) {
    const row = nonEmptyRows[r] || [];
    const cells = row.map((c) => normalizePersianText(c)).filter((c) => c !== '');
    if (cells.length < 2) continue;

    let rowScore = 0;
    const matched = new Set<PartyExcelFieldKey>();
    for (const cell of cells) {
      if (/^[\d,.\s]+$/.test(cell) && cell.length > 3) continue;
      for (const field of Object.keys(PARTY_FIELD_SYNONYMS) as PartyExcelFieldKey[]) {
        const sc = scorePartyHeaderMatch(cell, field);
        if (sc >= 55 && !matched.has(field)) {
          rowScore += sc;
          matched.add(field);
        }
      }
    }
    if (matched.size >= 2) rowScore += cells.length * 4;
    if (rowScore > bestHeaderScore) {
      bestHeaderScore = rowScore;
      bestHeaderRowIdx = r;
    }
  }

  const hasExplicitHeader = bestHeaderScore >= 100;
  const headerSourceRow = hasExplicitHeader ? nonEmptyRows[bestHeaderRowIdx] : [];
  const dataStartIdx = hasExplicitHeader ? bestHeaderRowIdx + 1 : 0;

  const maxCols = nonEmptyRows.reduce((mx, r) => Math.max(mx, r.length), 0);
  const headers: string[] = [];
  const seenHeaders = new Map<string, number>();

  for (let c = 0; c < maxCols; c++) {
    const rawHeader = hasExplicitHeader ? normalizePersianText(headerSourceRow[c]) : '';
    let baseName = rawHeader || `ستون ${c + 1}`;
    const count = seenHeaders.get(baseName) || 0;
    seenHeaders.set(baseName, count + 1);
    if (count > 0) baseName = `${baseName} (${count + 1})`;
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
    if (hasValue) rawRows.push(obj);
  }

  const activeHeaders = headers.filter((h) => {
    if (!h.startsWith('ستون ')) return true;
    return rawRows.some((r) => normalizePersianText(r[h]) !== '');
  });

  const { mapping, confidenceByField } = autoDetectPartyMapping(activeHeaders, rawRows);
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
  };
}

export async function analyzePartiesExcelFile(file: File): Promise<SmartPartyWorkbookAnalysis> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('فایل اکسل خالی است و هیچ شیتی ندارد.');
  }

  const sheets: Record<string, PartyExcelSheetAnalysis> = {};
  let bestSheetName = wb.SheetNames[0];
  let bestScore = -1;

  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const analysis = analyzePartySheetMatrix(name, matrix);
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

function inferPrimaryType(rawType: string, fallback: PartyPrimaryType): PartyPrimaryType {
  const t = normalizePersianText(rawType).toLowerCase();
  if (!t) return fallback;
  if (/تامین|فروشنده|بازرگانی|پخش|supplier|vendor/.test(t)) return 'SUPPLIER';
  if (/نصاب|تکنسین|مجری|پیمانکار|installer|tech/.test(t)) return 'INSTALLER';
  if (/همکار|شریک|سایر|بنکدار|partner|colleague|other/.test(t)) return 'PARTNER_OTHER';
  if (/مشتری|خریدار|کارفرما|customer|client|buyer/.test(t)) return 'CUSTOMER';
  return fallback;
}

function inferPersonType(rawPersonType: string, fullName: string, nationalId: string): PersonType {
  const t = normalizePersianText(rawPersonType).toLowerCase();
  if (/حقوقی|شرکت|legal|corp/.test(t)) return 'LEGAL';
  if (/حقیقی|شخص|natural/.test(t)) return 'NATURAL';
  if (/شرکت|مؤسسه|موسسه|بازرگانی|تعاونی|صنایع|گروه\s*فنی/.test(fullName)) return 'LEGAL';
  if (nationalId.replace(/\D/g, '').length === 11) return 'LEGAL';
  return 'NATURAL';
}

function normalizePhoneOrMobile(raw: unknown): string {
  const digits = normalizePersianText(raw).replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  if (/^\+?989\d{9}$/.test(digits)) return `0${digits.slice(-10)}`;
  return digits;
}

export function buildSmartParsedParties(options: {
  sheet: PartyExcelSheetAnalysis;
  mapping: PartyColumnMapping;
  currencyMode: DisplayCurrencyMode;
  defaultPrimaryType: PartyPrimaryType;
  negativeBalanceMeansCreditor?: boolean;
}): SmartParsedPartyRow[] {
  const {
    sheet,
    mapping,
    currencyMode,
    defaultPrimaryType,
    negativeBalanceMeansCreditor = true,
  } = options;

  const results: SmartParsedPartyRow[] = [];

  for (let idx = 0; idx < sheet.rawRows.length; idx++) {
    const row = sheet.rawRows[idx];
    const fullName = mapping.fullName ? normalizePersianText(row[mapping.fullName]) : '';

    if (!fullName || /^(جمع کل|جمع|مجموع|ردیف|total|sum)$/i.test(fullName)) {
      continue;
    }

    const hints: string[] = [];
    const rawType = mapping.primaryType ? normalizePersianText(row[mapping.primaryType]) : '';
    const primaryType = inferPrimaryType(rawType, defaultPrimaryType);

    const mobile = mapping.mobile ? normalizePhoneOrMobile(row[mapping.mobile]) : '';
    const phone = mapping.phone ? normalizePhoneOrMobile(row[mapping.phone]) : '';
    const nationalId = mapping.nationalId ? normalizePersianText(row[mapping.nationalId]).replace(/\s+/g, '') : '';
    const economicCode = mapping.economicCode ? normalizePersianText(row[mapping.economicCode]).replace(/\s+/g, '') : '';
    const companyTitle = mapping.companyTitle ? normalizePersianText(row[mapping.companyTitle]) : '';
    const province = mapping.province ? normalizePersianText(row[mapping.province]) || 'تهران' : 'تهران';
    const city = mapping.city ? normalizePersianText(row[mapping.city]) || 'تهران' : 'تهران';
    const addressFa = mapping.addressFa ? normalizePersianText(row[mapping.addressFa]) : '';
    const postalCode = mapping.postalCode ? normalizePersianText(row[mapping.postalCode]).replace(/\D/g, '') : '';
    const notes = mapping.notes ? normalizePersianText(row[mapping.notes]) : '';

    const rawPersonType = mapping.personType ? normalizePersianText(row[mapping.personType]) : '';
    const personType = inferPersonType(rawPersonType, fullName, nationalId);

    const debitRaw = mapping.debitBalance ? Math.max(0, parseSmartExcelNumber(row[mapping.debitBalance])) : 0;
    const creditRaw = mapping.creditBalance ? Math.max(0, parseSmartExcelNumber(row[mapping.creditBalance])) : 0;

    let openingBalanceType: 'DEBTOR' | 'CREDITOR' = primaryType === 'SUPPLIER' ? 'CREDITOR' : 'DEBTOR';
    let openingBalanceDisplay = 0;

    if (debitRaw > 0 && creditRaw === 0) {
      openingBalanceType = 'DEBTOR';
      openingBalanceDisplay = debitRaw;
    } else if (creditRaw > 0 && debitRaw === 0) {
      openingBalanceType = 'CREDITOR';
      openingBalanceDisplay = creditRaw;
    } else if (debitRaw > 0 && creditRaw > 0) {
      if (debitRaw >= creditRaw) {
        openingBalanceType = 'DEBTOR';
        openingBalanceDisplay = debitRaw - creditRaw;
      } else {
        openingBalanceType = 'CREDITOR';
        openingBalanceDisplay = creditRaw - debitRaw;
      }
    } else if (mapping.netBalance) {
      const rawCellStr = normalizePersianText(row[mapping.netBalance]);
      const netVal = parseSmartExcelNumber(rawCellStr);
      const dirText = mapping.balanceDirection
        ? normalizePersianText(row[mapping.balanceDirection])
        : rawCellStr;

      if (Math.abs(netVal) > 0) {
        openingBalanceDisplay = Math.abs(netVal);
        if (/بستانکار|بس\b|credit|\bcr\b/i.test(dirText)) {
          openingBalanceType = 'CREDITOR';
          hints.push('بستانکار از عنوان/ستون وضعیت تشخیص داده شد');
        } else if (/بدهکار|بد\b|debit|\bdr\b/i.test(dirText)) {
          openingBalanceType = 'DEBTOR';
          hints.push('بدهکار از عنوان/ستون وضعیت تشخیص داده شد');
        } else if (netVal < 0) {
          openingBalanceType = negativeBalanceMeansCreditor ? 'CREDITOR' : 'DEBTOR';
        } else {
          openingBalanceType = negativeBalanceMeansCreditor ? 'DEBTOR' : 'CREDITOR';
        }
      }
    }

    const openingBalanceIrr = displayAmountToIrr(openingBalanceDisplay, currencyMode);
    const creditLimitDisplay = mapping.creditLimit
      ? Math.max(0, parseSmartExcelNumber(row[mapping.creditLimit]))
      : 0;
    const creditLimitIrr = displayAmountToIrr(creditLimitDisplay, currencyMode);

    results.push({
      rowIndex: idx + 1,
      fullName,
      primaryType,
      personType,
      mobile,
      phone,
      nationalId,
      economicCode,
      companyTitle,
      province,
      city,
      addressFa,
      postalCode,
      openingBalanceType,
      openingBalanceDisplay,
      openingBalanceIrr,
      creditLimitDisplay,
      creditLimitIrr,
      notes,
      inferredHints: hints,
      isValid: fullName.length > 0,
      validationNote: fullName.length === 0 ? 'نام شخص خالی است' : undefined,
    });
  }

  return results;
}

export function downloadSamplePartiesExcelTemplate(currencyMode: DisplayCurrencyMode = 'IRT') {
  const currLabel = getCurrencyLabel(currencyMode);
  const sampleRows = [
    {
      'نام و نام خانوادگی': 'رضا کریمی',
      'نوع شخص': 'مشتری',
      'شماره همراه': '09121234567',
      'کد ملی': '0012345678',
      'شهر': 'تهران',
      'آدرس': 'خیابان ولیعصر، پلاک ۴۵',
      [`مانده بدهکار (${currLabel})`]: currencyMode === 'IRR' ? 45000000 : 4500000,
      [`مانده بستانکار (${currLabel})`]: 0,
      'توضیحات': 'بدهی اول دوره بابت فاکتورهای سال قبل',
    },
    {
      'نام و نام خانوادگی': 'شرکت بازرگانی نورنگار پیشرو',
      'نوع شخص': 'تأمین‌کننده',
      'شماره همراه': '09171112233',
      'کد ملی': '14001234567',
      'شهر': 'تهران',
      'آدرس': 'میدان فردوسی، مجتمع تجاری',
      [`مانده بدهکار (${currLabel})`]: 0,
      [`مانده بستانکار (${currLabel})`]: currencyMode === 'IRR' ? 120000000 : 12000000,
      'توضیحات': 'طلب تأمین‌کننده از ابتدای دوره',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 28 },
    { wch: 15 },
    { wch: 16 },
    { wch: 15 },
    { wch: 14 },
    { wch: 28 },
    { wch: 20 },
    { wch: 20 },
    { wch: 28 },
  ];
  if (!ws['!views']) ws['!views'] = [{}];
  (ws['!views'][0] as any).rightToLeft = true;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, 'mehregan-parties-import-sample.xlsx');
}
