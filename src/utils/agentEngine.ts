/**
 * Mehregan ERP Intelligent Agent Engine
 * Senior Accountant & Financial AI Persona ("حسابدار ارشد رسمی مهرگان")
 *
 * Features:
 * - Natural Persian Language Command Parser & Preprocessor
 * - High-accuracy Intent Recognition (Invoices, Journal Vouchers, Payment/Receipts, Expenses, Queries)
 * - Advanced Fuzzy Matching for Parties (Debtor/Creditor status), Item Stock, Bank/Cashbox Balances
 * - Probing / Clarification Engine (asks smart clarifying options when user inputs are ambiguous or missing parameters)
 * - Action Preview Cards with complete debit/credit breakdowns, voucher codes, and account numbers
 * - Direct connection to live ERP foundation store
 */

import { KNOWLEDGE_BASE, queryKnowledgeBase, diagnoseError, DiagnosticResult, KnowledgeItem } from './assistantKnowledge';
import { FoundationDataResponse, PartyRecord, ItemRecord, BankAccountRecord, CashBoxRecord } from '../types/foundation';

export type AgentIntentType =
  | 'ACTION_CREATE_EXPENSE'
  | 'ACTION_CREATE_INVOICE'
  | 'ACTION_CREATE_JOURNAL_VOUCHER'
  | 'ACTION_CREATE_PAYMENT_RECEIPT'
  | 'ACTION_UPDATE_PROJECT_STATUS'
  | 'NEED_CLARIFICATION'
  | 'ACTION_NAVIGATE'
  | 'QUERY_BANK_BALANCES'
  | 'QUERY_INVENTORY'
  | 'QUERY_PARTY_LEDGER'
  | 'QUERY_CHEQUES'
  | 'GUIDE_HELP'
  | 'SYSTEM_DIAGNOSTIC'
  | 'GENERAL_CHAT';

export interface ExpensePreviewPayload {
  title: string;
  amount: number;
  amountFormatted: string;
  category: string;
  cashBoxId?: number;
  cashBoxTitle?: string;
  bankAccountId?: number;
  bankAccountTitle?: string;
  dateJalali: string;
}

export interface InvoiceItemPreview {
  itemId?: number;
  title: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface InvoicePreviewPayload {
  type: 'SALES' | 'PURCHASE';
  isProforma?: boolean;
  partyId?: number;
  partyName: string;
  items: InvoiceItemPreview[];
  totalAmount: number;
  totalAmountFormatted: string;
  warehouseId?: number;
  warehouseTitle?: string;
  dateJalali: string;
}

export interface JournalVoucherEntryPreview {
  accountCode: string;
  accountTitle: string;
  debitIrr: number;
  creditIrr: number;
}

export interface JournalVoucherPreviewPayload {
  description: string;
  dateJalali: string;
  entries: JournalVoucherEntryPreview[];
  totalAmountFormatted: string;
}

export interface PaymentReceiptPreviewPayload {
  type: 'RECEIPT' | 'PAYMENT';
  partyId?: number;
  partyName: string;
  sourceTargetTitle: string;
  amount: number;
  amountFormatted: string;
  paymentMethod: 'CASH' | 'BANK' | 'POS';
  bankAccountId?: number;
  cashBoxId?: number;
  dateJalali: string;
}

export interface ProjectStatusPreviewPayload {
  projectId: number;
  projectTitle: string;
  projectNumber?: string;
  customerName: string;
  currentStatus: string;
  newStatus: string;
  newStatusFa: string;
  notes?: string;
  dateJalali: string;
}

export interface ClarificationOption {
  label: string;
  actionPrompt: string;
}

export interface ClarificationPayload {
  questionFa: string;
  missingField: string;
  suggestedOptions: ClarificationOption[];
}

export interface AgentCardAction {
  type:
    | 'EXPENSE_CONFIRMATION'
    | 'INVOICE_CONFIRMATION'
    | 'JOURNAL_VOUCHER_CONFIRMATION'
    | 'PAYMENT_RECEIPT_CONFIRMATION'
    | 'PROJECT_STATUS_CONFIRMATION'
    | 'CLARIFICATION'
    | 'NAVIGATE'
    | 'PARTY_LEDGER'
    | 'DIAGNOSTIC_FIX';
  title: string;
  expensePayload?: ExpensePreviewPayload;
  invoicePayload?: InvoicePreviewPayload;
  journalVoucherPayload?: JournalVoucherPreviewPayload;
  paymentReceiptPayload?: PaymentReceiptPreviewPayload;
  projectStatusPayload?: ProjectStatusPreviewPayload;
  clarificationPayload?: ClarificationPayload;
  navigateTab?: string;
  partyId?: number;
  quickActionTab?: string;
}

export interface AgentMessage {
  id: string;
  sender: 'USER' | 'AGENT' | 'SYSTEM_ERROR';
  text: string;
  timestamp: string;
  intent?: AgentIntentType;
  cardAction?: AgentCardAction;
  diagnostic?: DiagnosticResult;
  knowledgeItems?: KnowledgeItem[];
  reportData?: {
    type: 'BANK' | 'INVENTORY' | 'PARTY' | 'CHEQUE' | 'PROFITABILITY';
    title: string;
    items: { label: string; value: string; badge?: string }[];
  };
}

// Convert Persian digits to English digits
export function parsePersianDigits(str: string): string {
  if (!str) return '';
  const pDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const aDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  let result = str;
  for (let i = 0; i < 10; i++) {
    result = result.replace(new RegExp(pDigits[i], 'g'), aDigits[i]);
  }
  return result;
}

// Format numbers with 3-digit comma separators
export function format3Digit(val: number | string): string {
  if (val === undefined || val === null || val === '') return '۰';
  const clean = String(val).replace(/[^\d]/g, '');
  if (!clean) return '۰';
  const formatted = Number(clean).toLocaleString('en-US');
  return parsePersianDigits(formatted);
}

// Persian text number extractor
export function extractAmountFromPersianText(text: string): number | null {
  if (!text) return null;
  const normalized = parsePersianDigits(text).replace(/,/g, '');

  // 1. Multiplier with digits ("100 هزار", "2.5 میلیون", "500k")
  const multiplierRegex = /(\d+(?:\.\d+)?)\s*(هزار|میلیون|میلیارد|k|m)/i;
  const matchMult = normalized.match(multiplierRegex);
  if (matchMult) {
    const base = parseFloat(matchMult[1]);
    const unit = matchMult[2].toLowerCase();
    let factor = 1;
    if (unit === 'هزار' || unit === 'k') factor = 1000;
    if (unit === 'میلیون' || unit === 'm') factor = 1000000;
    if (unit === 'میلیارد') factor = 1000000000;
    return Math.round(base * factor);
  }

  // 2. Persian word-based numbers
  let wordAmount = 0;
  if (normalized.includes('نیم میلیون')) wordAmount += 500000;
  if (normalized.includes('یک و نیم میلیون')) wordAmount = 1500000;
  if (normalized.includes('دو و نیم میلیون')) wordAmount = 2500000;

  if (!wordAmount) {
    if (normalized.includes('صد هزار') || normalized.includes('100 هزار') || normalized.includes('100هزار')) wordAmount = 100000;
    else if (normalized.includes('دویست هزار') || normalized.includes('200 هزار') || normalized.includes('200هزار')) wordAmount = 200000;
    else if (normalized.includes('سیصد هزار') || normalized.includes('300 هزار') || normalized.includes('300هزار')) wordAmount = 300000;
    else if (normalized.includes('چهارصد هزار') || normalized.includes('400 هزار') || normalized.includes('400هزار')) wordAmount = 400000;
    else if (normalized.includes('پانصد هزار') || normalized.includes('500 هزار') || normalized.includes('500هزار')) wordAmount = 500000;
    else if (normalized.includes('ششصد هزار') || normalized.includes('600 هزار') || normalized.includes('600هزار')) wordAmount = 600000;
    else if (normalized.includes('هفتصد هزار') || normalized.includes('700 هزار') || normalized.includes('700هزار')) wordAmount = 700000;
    else if (normalized.includes('هشتصد هزار') || normalized.includes('800 هزار') || normalized.includes('800هزار')) wordAmount = 800000;
    else if (normalized.includes('نهصد هزار') || normalized.includes('900 هزار') || normalized.includes('900هزار')) wordAmount = 900000;
    else if (normalized.includes('یک میلیون') || normalized.includes('۱ میلیون')) wordAmount = 1000000;
    else if (normalized.includes('دو میلیون') || normalized.includes('۲ میلیون')) wordAmount = 2000000;
    else if (normalized.includes('پنج میلیون') || normalized.includes('۵ میلیون')) wordAmount = 5000000;
    else if (normalized.includes('ده میلیون') || normalized.includes('۱۰ میلیون')) wordAmount = 10000000;
  }
  if (wordAmount > 0) return wordAmount;

  // 3. Standalone digits with optional currency
  const digitWithCurrency = /(\d{3,12})\s*(تومان|تومن|ریال)?/;
  const matchDigit = normalized.match(digitWithCurrency);
  if (matchDigit) {
    const rawVal = parseInt(matchDigit[1], 10);
    if (matchDigit[2] === 'ریال') {
      return Math.round(rawVal / 10);
    }
    return rawVal;
  }

  return null;
}

export interface ExtractedCurrencyAmount {
  amountToman: number;
  amountRial: number;
  detectedCurrency: 'TOMAN' | 'RIAL' | 'UNSPECIFIED';
  formattedToman: string;
  formattedRial: string;
}

// Precise Toman vs Rial disambiguation and mathematical converter
export function extractAmountWithCurrency(text: string): ExtractedCurrencyAmount | null {
  if (!text) return null;
  const normalized = parsePersianDigits(text).replace(/,/g, '');
  const isRial = normalized.includes('ریال');
  const isToman = normalized.includes('تومان') || normalized.includes('تومن');

  const baseToman = extractAmountFromPersianText(text);
  if (baseToman === null || baseToman <= 0) return null;

  let amountToman = baseToman;
  let amountRial = baseToman * 10;
  let detectedCurrency: 'TOMAN' | 'RIAL' | 'UNSPECIFIED' = 'UNSPECIFIED';

  if (isRial && !isToman) {
    detectedCurrency = 'RIAL';
    // If the user specified e.g. "۵۰ میلیون ریال", the multiplier regex in extractAmountFromPersianText
    // evaluated 50 * 1,000,000 = 50,000,000. In Rial terms, that means 50,000,000 Rials = 5,000,000 Tomans.
    const multiplierRegex = /(\d+(?:\.\d+)?)\s*(هزار|میلیون|میلیارد|k|m)\s*ریال/i;
    const matchMultRial = normalized.match(multiplierRegex);
    if (matchMultRial) {
      amountRial = baseToman;
      amountToman = Math.round(baseToman / 10);
    } else {
      amountRial = baseToman * 10;
      amountToman = baseToman;
    }
  } else if (isToman) {
    detectedCurrency = 'TOMAN';
    amountToman = baseToman;
    amountRial = baseToman * 10;
  } else {
    detectedCurrency = 'UNSPECIFIED';
    amountToman = baseToman;
    amountRial = baseToman * 10;
  }

  return {
    amountToman,
    amountRial,
    detectedCurrency,
    formattedToman: format3Digit(amountToman),
    formattedRial: parsePersianDigits(amountRial.toLocaleString('en-US')),
  };
}
export function getCurrentJalaliDate(): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const year = parts.find((p) => p.type === 'year')?.value || '1403';
    const month = parts.find((p) => p.type === 'month')?.value || '01';
    const day = parts.find((p) => p.type === 'day')?.value || '01';
    return `${year}/${month}/${day}`;
  } catch {
    return '1403/07/22';
  }
}

// Normalize Persian Text helper
export function normalizePersianText(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/[\u200c\u200b\u200e\u200f]/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[آأإ]/g, 'ا')
    .replace(/[\.\,\-\_\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PARTY_QUERY_STOP_WORDS = new Set([
  'بدهکاره', 'بستانکاره', 'بدهکار', 'بستانکار', 'بدهی', 'طلب', 'طلبکار', 'حساب', 'حسابش',
  'وضعیت', 'مانده', 'صورتحساب', 'صورت', 'تفصیلی', 'تفصيلي', 'گردش', 'معین', 'دفتر',
  'شخص', 'اشخاص', 'اقا', 'آقا', 'آقای', 'اقای', 'خانم', 'مهندس', 'دکتر', 'شرکت', 'فروشگاه',
  'مشتری', 'تامین', 'تأمین', 'کننده', 'چقدر', 'چقدره', 'داره', 'دارد', 'چطوریه', 'چطوره',
  'چطور', 'چیه', 'است', 'هست', 'هستش', 'روی', 'را', 'رو', 'بگو', 'بده', 'نشون', 'نشان',
  'صادر', 'چک', 'کن', 'ایا', 'آیا', 'پیدا', 'سرچ', 'نمایش', 'اطلاعات', 'گزارش', 'ریز',
  'لیست', 'کامل', 'دقیق', 'برام', 'برایم', 'لطفا', 'لطفاً', 'از', 'به', 'در', 'با', 'و',
  'که', 'این', 'آن', 'اون', 'هم', 'تا', 'برای', 'توی', 'مربوط', 'کارکرد', 'تراکنش',
  'تراکنشها', 'تراکنش‌ها', 'اسناد', 'سند', 'فقط', 'مبلغ', 'چند', 'میخوام', 'می‌خوام',
]);

function tokenizePersianStrict(text: string): string[] {
  return normalizePersianText(text)
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/[،؛:.!؟?()\[\]{}"'«»\/\\\-_|]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export interface PartyMatchResult {
  bestMatch: PartyRecord | null;
  candidates: PartyRecord[];
  isAmbiguous: boolean;
  cleanedQuery: string;
}

/**
 * Strict Unicode-safe Persian Party Matching Engine.
 * Fixes JS `\b` word-boundary failure on Persian text and avoids loose substring noise.
 */
export function matchPartiesStrict(input: string, parties: PartyRecord[]): PartyMatchResult {
  const normInput = normalizePersianText(input).replace(/[،؛:.!؟?()\[\]{}"'«»]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normInput || !parties || parties.length === 0) {
    return { bestMatch: null, candidates: [], isAmbiguous: false, cleanedQuery: '' };
  }

  // Filter out Persian stop words using token Set (works cleanly with Unicode!)
  const rawTokens = tokenizePersianStrict(normInput);
  const meaningfulTokens = rawTokens.filter((t) => !PARTY_QUERY_STOP_WORDS.has(t));
  const cleanedQuery = meaningfulTokens.join(' ').trim();

  // Extract potential digits (party code or mobile)
  const inputDigits = normInput.replace(/[^\d]/g, '');

  const scored: { party: PartyRecord; score: number }[] = [];

  for (const party of parties) {
    const normFull = normalizePersianText(party.fullName).replace(/[،؛:.!؟?()\[\]{}"'«»]/g, ' ').replace(/\s+/g, ' ').trim();
    const normComp = party.companyTitle
      ? normalizePersianText(party.companyTitle).replace(/[،؛:.!؟?()\[\]{}"'«»]/g, ' ').replace(/\s+/g, ' ').trim()
      : '';
    const normCode = party.partyCode ? normalizePersianText(party.partyCode).trim() : '';
    const normMobile = (party.mobile || '').replace(/[^\d]/g, '');
    const paddedInput = ` ${normInput} `;
    const paddedFull = ` ${normFull} `;

    let score = 0;

    // 1. Exact full name match against cleaned query
    if (cleanedQuery && normFull === cleanedQuery) {
      score = Math.max(score, 1000);
    }
    // 2. Complete full name appears as whole phrase inside original query
    if (normFull.length >= 2 && paddedInput.includes(paddedFull)) {
      score = Math.max(score, 960 + normFull.length);
    }
    // 3. Exact partyCode or mobile match
    if (normCode && (paddedInput.includes(` ${normCode} `) || (cleanedQuery && cleanedQuery === normCode))) {
      score = Math.max(score, 950);
    }
    if (normMobile.length >= 7 && inputDigits.includes(normMobile)) {
      score = Math.max(score, 950);
    }
    // 4. Exact company title match
    if (normComp.length >= 2 && (normComp === cleanedQuery || paddedInput.includes(` ${normComp} `))) {
      score = Math.max(score, 880 + normComp.length);
    }

    // 5. Token-level strict matching (no short 2-char arbitrary substring overlaps!)
    if (meaningfulTokens.length > 0 && score < 880) {
      const partyTokens = tokenizePersianStrict(`${normFull} ${normComp}`);
      const partyTokenSet = new Set(partyTokens);
      let exactMatches = 0;
      let prefixMatches = 0;

      for (const qt of meaningfulTokens) {
        if (partyTokenSet.has(qt)) {
          exactMatches += 1;
        } else if (
          qt.length >= 3 &&
          partyTokens.some((pt) => pt.startsWith(qt) || (pt.length >= 3 && qt.startsWith(pt)))
        ) {
          prefixMatches += 1;
        }
      }

      const totalMatched = exactMatches + prefixMatches;
      if (totalMatched > 0) {
        // Reward matching ALL query tokens, penalize extra unmatched tokens on party name
        const allMatchedBonus = totalMatched === meaningfulTokens.length ? 300 : 0;
        const extraTokensPenalty = Math.max(0, partyTokens.length - exactMatches) * 18;
        const tokenScore =
          allMatchedBonus + exactMatches * 140 + prefixMatches * 60 - extraTokensPenalty;
        if (tokenScore > 0) {
          score = Math.max(score, tokenScore);
        }
      }
    }

    if (score >= 100) {
      scored.push({ party, score });
    }
  }

  if (scored.length === 0) {
    return { bestMatch: null, candidates: [], isAmbiguous: false, cleanedQuery };
  }

  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0].score;

  // Keep only strong contenders close to the top score
  const strongThreshold = topScore >= 850 ? topScore - 40 : Math.max(120, topScore - 110);
  const topCandidates = scored.filter((s) => s.score >= strongThreshold).map((s) => s.party);

  // If the top match is dramatically stronger (e.g. exact full name vs partial first name), pick it cleanly!
  const isAmbiguous = topCandidates.length > 1;
  return {
    bestMatch: isAmbiguous ? null : topCandidates[0],
    candidates: topCandidates.slice(0, 8),
    isAmbiguous,
    cleanedQuery,
  };
}

/**
 * Fuzzy Party Search Engine (now delegates to strict Unicode-safe matcher)
 */
export function findMatchedParties(input: string, parties: PartyRecord[]): PartyRecord[] {
  const res = matchPartiesStrict(input, parties);
  return res.bestMatch ? [res.bestMatch] : res.candidates;
}

/**
 * Fuzzy Item Search Engine
 */
export function findMatchedItems(input: string, items: ItemRecord[]): ItemRecord[] {
  const normInput = normalizePersianText(input);
  if (!normInput || !items || items.length === 0) return [];

  const stopWords = [
    'موجودی', 'کالا', 'انبار', 'کاردکس', 'چقدر', 'چند', 'تا', 'داری', 'داریم',
    'موجود', 'رو', 'بگو', 'بده', 'تعداد', 'است', 'هست', 'قیمت', 'قیمتش', 'چندتا',
    'سرچ', 'پیدا', 'کن', 'لیست', 'وضعیت', 'نام', 'مدل'
  ];

  let cleanedQuery = normInput;
  stopWords.forEach((sw) => {
    cleanedQuery = cleanedQuery.replace(new RegExp(`\\b${sw}\\b`, 'g'), ' ');
  });
  cleanedQuery = cleanedQuery.replace(/\s+/g, ' ').trim();

  const queryTokens = cleanedQuery.split(' ').filter((t) => t.length >= 1);

  const scoredItems: { item: ItemRecord; score: number }[] = [];

  for (const item of items) {
    const normTitle = normalizePersianText(item.titleFa);
    const normModel = item.model ? normalizePersianText(item.model) : '';
    const normCode = item.itemCode ? normalizePersianText(item.itemCode) : '';
    const normBrand = item.brandName ? normalizePersianText(item.brandName) : '';

    let score = 0;

    if (cleanedQuery.length >= 2 && normTitle.includes(cleanedQuery)) {
      score += 100;
    } else if (cleanedQuery && normCode.includes(cleanedQuery)) {
      score += 100;
    } else if (normInput.includes(normTitle)) {
      score += 90;
    }

    if (queryTokens.length > 0) {
      const itemTokens = normTitle
        .split(' ')
        .concat(normModel ? normModel.split(' ') : [])
        .concat(normBrand ? normBrand.split(' ') : [])
        .filter((t) => t.length >= 1);

      let tokenHits = 0;
      for (const qToken of queryTokens) {
        if (itemTokens.some((iToken) => iToken.includes(qToken) || qToken.includes(iToken))) {
          tokenHits++;
        }
      }
      if (tokenHits > 0) {
        score += tokenHits * 35;
      }
    }

    if (score > 0) {
      scoredItems.push({ item, score });
    }
  }

  scoredItems.sort((a, b) => b.score - a.score);
  return scoredItems.map((si) => si.item);
}

/**
 * Fuzzy Bank & CashBox Search Engine
 */
export function findMatchedBanksAndCashBoxes(
  input: string,
  bankAccounts: BankAccountRecord[],
  cashBoxes: CashBoxRecord[]
): { matchedBanks: BankAccountRecord[]; matchedCashBoxes: CashBoxRecord[] } {
  const normInput = normalizePersianText(input);

  const matchedBanks = (bankAccounts || []).filter((ba) => {
    const normName = normalizePersianText(ba.bankNameFa);
    const normAcc = normalizePersianText(ba.accountNumber || '');
    const tokens = normName.split(' ').concat(normAcc).filter((t) => t.length >= 2);
    return normInput.includes(normName) || tokens.some((t) => normInput.includes(t) && t !== 'بانک');
  });

  const matchedCashBoxes = (cashBoxes || []).filter((cb) => {
    const normTitle = normalizePersianText(cb.titleFa);
    const tokens = normTitle.split(' ').filter((t) => t.length >= 2);
    return normInput.includes(normTitle) || tokens.some((t) => normInput.includes(t) && t !== 'صندوق');
  });

  return { matchedBanks, matchedCashBoxes };
}

/**
 * Preprocessing Intent Parser Layer
 */
export interface IntentParsingResult {
  rawInput: string;
  actionType: 'REGISTRATION' | 'INVOICE' | 'ACCOUNTING' | 'PAYMENT_RECEIPT' | 'REPORT' | 'SEARCH' | 'NAVIGATION' | 'GENERAL';
  domainFocus: 'EXPENSE' | 'SALES' | 'PURCHASE' | 'BANK_CASH' | 'INVENTORY' | 'PARTY' | 'CHEQUE' | 'JOURNAL' | 'GENERAL';
  matchedKeywords: string[];
  extractedAmount: number | null;
  suggestedTab?: string;
  structuredPromptPrefix: string;
  summaryFa: string;
  missingParameters: string[];
}

export function parseUserIntentPreprocess(input: string): IntentParsingResult {
  const rawInput = input.trim();
  const lower = rawInput.toLowerCase();
  const matchedKeywords: string[] = [];
  const missingParameters: string[] = [];

  let actionType: IntentParsingResult['actionType'] = 'GENERAL';

  if (/(فاکتور|صدور فاکتور|فروش بزن|پیش‌فاکتور|خرید بزن)/.test(lower)) {
    actionType = 'INVOICE';
    matchedKeywords.push('فاکتور/معامله');
  } else if (/(سند|سند حسابداری|دفتر روزنامه|بدهکار|بستانکار|موازنه)/.test(lower)) {
    actionType = 'ACCOUNTING';
    matchedKeywords.push('سند حسابداری');
  } else if (/(پرداخت|دریافت|قبض|واریز|برداشت|حواله|کارت به کارت|تسویه)/.test(lower)) {
    actionType = 'PAYMENT_RECEIPT';
    matchedKeywords.push('قبض دریافت/پرداخت');
  } else if (/(ثبت|اضافه|ایجاد|جدید|خرج|هزینه)/.test(lower)) {
    actionType = 'REGISTRATION';
    matchedKeywords.push('ثبت عملیات');
  } else if (/(گزارش|مانده|موجودی|تراز|صورت‌حساب|صورتحساب|سود|آمار|چقدر)/.test(lower)) {
    actionType = 'REPORT';
    matchedKeywords.push('گزارش/استعلام');
  } else if (/(جستجو|پیدا|سرچ|مشاهده|ببین)/.test(lower)) {
    actionType = 'SEARCH';
    matchedKeywords.push('جستجو/یافتن');
  } else if (/(برو|باز کن|صفحه|نمایش|انتقال)/.test(lower)) {
    actionType = 'NAVIGATION';
    matchedKeywords.push('ناوبری/صفحه');
  }

  let domainFocus: IntentParsingResult['domainFocus'] = 'GENERAL';
  let suggestedTab: string | undefined = undefined;

  if (/(هزینه|خرج|خرید برای|پلاستیک|کرایه|اسنپ|ناهار|قبض|شارژ|اجاره|حقوق|پذیرایی)/.test(lower)) {
    domainFocus = 'EXPENSE';
    suggestedTab = 'ACCOUNTING';
    matchedKeywords.push('هزینه');
  } else if (/(فروش|فاکتور فروش|پوز|pos|پیش‌فاکتور|مرجوعی فروش)/.test(lower)) {
    domainFocus = 'SALES';
    suggestedTab = 'SALES';
    matchedKeywords.push('فروش');
  } else if (/(خرید|فاکتور خرید|تدارکات|تأمین‌کننده)/.test(lower)) {
    domainFocus = 'PURCHASE';
    suggestedTab = 'PURCHASES';
    matchedKeywords.push('خرید');
  } else if (/(بانک|صندوق|حساب|نقدینگی|پول|موجودی بانک|موجودی صندوق)/.test(lower)) {
    domainFocus = 'BANK_CASH';
    suggestedTab = 'TREASURY';
    matchedKeywords.push('بانک/صندوق');
  } else if (/(کالا|انبار|کاردکس|موجودی کالا|سریال|مک آدرس|mac)/.test(lower)) {
    domainFocus = 'INVENTORY';
    suggestedTab = 'INVENTORY';
    matchedKeywords.push('انبار/کالا');
  } else if (/(مشتری|شخص|اشخاص|بدهکار|بستانکار|طلب|بدهی)/.test(lower)) {
    domainFocus = 'PARTY';
    suggestedTab = 'PARTIES';
    matchedKeywords.push('اشخاص/مشتری');
  } else if (/(چک|صیادی|سررسید چک|پاس)/.test(lower)) {
    domainFocus = 'CHEQUE';
    suggestedTab = 'TREASURY';
    matchedKeywords.push('چک/خزانه');
  } else if (/(سند|دفتر روزنامه|کدینگ|تراز)/.test(lower)) {
    domainFocus = 'JOURNAL';
    suggestedTab = 'ACCOUNTING';
    matchedKeywords.push('دفترکل/روزنامه');
  }

  const extractedAmount = extractAmountFromPersianText(rawInput);

  if ((actionType === 'INVOICE' || actionType === 'PAYMENT_RECEIPT' || actionType === 'REGISTRATION') && !extractedAmount) {
    missingParameters.push('مبلغ (تومان)');
  }

  let summaryFa = `کلیدواژه‌های مالی: [${matchedKeywords.join(' - ')}]`;
  if (extractedAmount) {
    summaryFa += ` | مبلغ شناسایی‌شده: ${format3Digit(extractedAmount)} تومان`;
  }
  if (missingParameters.length > 0) {
    summaryFa += ` | پارامترهای غایب: [${missingParameters.join(', ')}]`;
  }

  const structuredPromptPrefix = `[پیش‌پردازش حسابدار ارشد - نقش: Senior Accountant | INTENT: ${actionType} | حوزه: ${domainFocus} | کلیدواژه‌ها: ${matchedKeywords.join(
    ','
  )}${extractedAmount ? ` | مبلغ عددی: ${extractedAmount} تومان` : ''}${
    missingParameters.length > 0 ? ` | پارامترهای ناقص: ${missingParameters.join(',')}` : ''
  }]\nدستور کاربر: `;

  return {
    rawInput,
    actionType,
    domainFocus,
    matchedKeywords,
    extractedAmount,
    suggestedTab,
    structuredPromptPrefix,
    summaryFa,
    missingParameters,
  };
}

/**
 * Main Agent Command Processor (Senior Accountant Local Engine with Fuzzy Match)
 */
export function processAgentCommand(
  input: string,
  foundationData: FoundationDataResponse | null
): AgentMessage {
  const rawInput = input.trim();
  const timeStr = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  const msgId = `msg_${Date.now()}`;

  if (!rawInput) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: 'با درود. من **حسابدار ارشد رسمی مهرگان** هستم. چطور می‌توانم در امور مالی، استعلام بدهکار/بستانکار اشخاص، موجودی کالاها، بانک‌ها و صدور اسناد به شما کمک کنم؟',
      timestamp: timeStr,
      intent: 'GENERAL_CHAT',
    };
  }

  const lower = rawInput.toLowerCase();
  const parties = foundationData?.parties || [];
  const items = foundationData?.items || [];
  const bankAccounts = foundationData?.bankAccounts || [];
  const cashBoxes = foundationData?.cashBoxes || [];

  // Fuzzy matches
  const matchedParties = findMatchedParties(rawInput, parties);
  const matchedParty = matchedParties.length > 0 ? matchedParties[0] : null;

  const matchedItems = findMatchedItems(rawInput, items);
  const matchedItem = matchedItems.length > 0 ? matchedItems[0] : null;

  const { matchedBanks, matchedCashBoxes } = findMatchedBanksAndCashBoxes(rawInput, bankAccounts, cashBoxes);

  const amount = extractAmountFromPersianText(rawInput);

  // =========================================================================
  // 1. SPECIFIC PARTY LEDGER QUERY (استعلام بدهکاری/بستانکاری شخص)
  // =========================================================================
  const isPartyQuery =
    matchedParties.length > 0 &&
    (lower.includes('بدهکار') ||
      lower.includes('بستانکار') ||
      lower.includes('وضعیت') ||
      lower.includes('حساب') ||
      lower.includes('صورتحساب') ||
      lower.includes('بدهی') ||
      lower.includes('طلب') ||
      lower.includes('مانده') ||
      lower.includes('چقدر') ||
      lower.includes('شخص') ||
      matchedParties.length === 1);

  const isActionVerb =
    lower.includes('فاکتور') ||
    lower.includes('پیش‌فاکتور') ||
    lower.includes('پیش فاکتور') ||
    lower.includes('پروژه') ||
    lower.includes('نصب') ||
    lower.includes('هزینه') ||
    lower.includes('دریافت') ||
    lower.includes('پرداخت') ||
    lower.includes('واریز') ||
    lower.includes('سند') ||
    lower.includes('ایجاد') ||
    lower.includes('ثبت');

  if (isPartyQuery && !amount && !isActionVerb) {
    if (matchedParties.length === 1) {
      const p = matchedParties[0];
      const balToman = Math.round(Number(p.transactionsSummary?.netBalanceIrr || 0) / 10);

      let statusBadge = 'تسویه کامل';
      let statusDesc = 'دارای مانده حساب صفر بوده و کاملاً تسویه است (بی‌حساب)';
      let amtFormatted = '۰ تومان';

      if (balToman < 0) {
        statusBadge = 'بدهکار';
        amtFormatted = `${format3Digit(Math.abs(balToman))} تومان`;
        statusDesc = `به مبلغ **${amtFormatted} بدهکار است** (بدهی به مجموعه شما)`;
      } else if (balToman > 0) {
        statusBadge = 'بستانکار';
        amtFormatted = `${format3Digit(balToman)} تومان`;
        statusDesc = `به مبلغ **${amtFormatted} بستانکار است** (طلبکار از مجموعه شما)`;
      }

      return {
        id: msgId,
        sender: 'AGENT',
        text: `طرف تجاری **«${p.fullName}»** (کد معین: \`${p.partyCode}\`) ${statusDesc}.`,
        timestamp: timeStr,
        intent: 'QUERY_PARTY_LEDGER',
        cardAction: {
          type: 'PARTY_LEDGER',
          title: 'مشاهده کامل گردش حساب در دفتر معین',
          navigateTab: 'PARTIES',
          partyId: p.id,
        },
        reportData: {
          type: 'PARTY',
          title: `صورتحساب معین ${p.fullName}`,
          items: [
            { label: 'نام و نام خانوادگی', value: p.fullName },
            { label: 'کد معین حسابداری', value: p.partyCode },
            { label: 'شماره همراه', value: p.mobile || '-' },
            { label: 'وضعیت بدهکار/بستانکار', value: `${statusBadge}: ${amtFormatted}`, badge: statusBadge },
            { label: 'جمع فروش ثبت‌شده', value: `${format3Digit(Math.round((p.transactionsSummary?.totalSalesIrr || 0) / 10))} تومان` },
            { label: 'جمع دریافتی‌های ثبت‌شده', value: `${format3Digit(Math.round((p.transactionsSummary?.totalReceiptsIrr || 0) / 10))} تومان` },
            { label: 'مانده نهایی حساب', value: `${amtFormatted} (${statusBadge})`, badge: statusBadge },
          ],
        },
      };
    } else {
      // Multiple matched parties
      const reportItems = matchedParties.slice(0, 5).map((p) => {
        const balToman = Math.round(Number(p.transactionsSummary?.netBalanceIrr || 0) / 10);
        const bBadge = balToman < 0 ? 'بدهکار' : balToman > 0 ? 'طلبکار' : 'تسویه';
        const bVal = balToman < 0 ? `${format3Digit(Math.abs(balToman))} تومان بدهکار` : balToman > 0 ? `${format3Digit(balToman)} تومان بستانکار` : 'تسویه (۰)';
        return {
          label: `${p.fullName} (کد: ${p.partyCode})`,
          value: bVal,
          badge: bBadge,
        };
      });

      return {
        id: msgId,
        sender: 'AGENT',
        text: `تعداد **${matchedParties.length} طرف حساب** متناسب با جستجوی شما یافت گردید. وضعیت حساب‌ها:`,
        timestamp: timeStr,
        intent: 'QUERY_PARTY_LEDGER',
        cardAction: {
          type: 'NAVIGATE',
          title: 'ورود به فهرست کامل اشخاص',
          navigateTab: 'PARTIES',
        },
        reportData: {
          type: 'PARTY',
          title: 'نتایج جستجوی اشخاص',
          items: reportItems,
        },
      };
    }
  }

  // =========================================================================
  // 2. SPECIFIC INVENTORY ITEM QUERY (استعلام موجودی کالا - حتی با اسم ناقص)
  // =========================================================================
  const isProfitLossPhrase = /(سود\s*و?\s*زیان|صورت\s*سود|سود\s*خالص|زیان\s*دوره)/.test(lower);
  const isInventoryQuery =
    !isProfitLossPhrase &&
    (lower.includes('موجودی') ||
      lower.includes('کالا') ||
      lower.includes('انبار') ||
      lower.includes('کاردکس') ||
      lower.includes('چند تا') ||
      lower.includes('چقدر داریم') ||
      matchedItems.length > 0) &&
    !amount;

  if (isInventoryQuery && !isActionVerb) {
    const itemsToReport = matchedItems.length > 0 ? matchedItems.slice(0, 5) : items.slice(0, 5);

    if (itemsToReport.length > 0) {
      const itemSummaries = itemsToReport.map((it) => {
        const qty = Number(it.totalStock || 0);
        const badge = qty > 0 ? 'موجود' : 'اتمام موجودی';
        return `📦 **«${it.titleFa}»** (کد: \`${it.itemCode}\` | مدل: \`${it.model || '-'}\`):\n  👈 موجودی فعلی: **${format3Digit(
          qty
        )} ${it.unitNameFa || 'عدد'}** (${badge === 'موجود' ? '🟢 موجود در انبار' : '🔴 اتمام موجودی'})`;
      });

      const reportItems = itemsToReport.map((it) => {
        const qty = Number(it.totalStock || 0);
        return {
          label: `${it.titleFa} (کد: ${it.itemCode})`,
          value: `${format3Digit(qty)} ${it.unitNameFa || 'عدد'}`,
          badge: qty > 0 ? 'موجود' : 'اتمام موجودی',
        };
      });

      return {
        id: msgId,
        sender: 'AGENT',
        text: `استعلام کاردکس موجودی کالا در انبار مهرگان:\n\n${itemSummaries.join('\n\n')}`,
        timestamp: timeStr,
        intent: 'QUERY_INVENTORY',
        cardAction: {
          type: 'NAVIGATE',
          title: 'مشاهده کامل کاردکس و انبار',
          navigateTab: 'INVENTORY',
        },
        reportData: {
          type: 'INVENTORY',
          title: 'گزارش استعلام موجودی کالا',
          items: reportItems,
        },
      };
    }
  }

  // =========================================================================
  // 3. BANK & CASHBALANCES SPECIFIC QUERY (استعلام بانک خاص یا صندوق)
  // =========================================================================
  const isBankQuery =
    lower.includes('بانک') ||
    lower.includes('صندوق') ||
    lower.includes('نقدینگی') ||
    lower.includes('پول') ||
    lower.includes('موجودی') ||
    lower.includes('چقدر داریم') ||
    lower.includes('چند تومان') ||
    matchedBanks.length > 0 ||
    matchedCashBoxes.length > 0;

  if (isBankQuery && !amount && !isActionVerb) {
    if (matchedBanks.length === 1 && matchedCashBoxes.length === 0) {
      const ba = matchedBanks[0];
      const balToman = Math.round(Number(ba.balanceIrr || 0) / 10);
      return {
        id: msgId,
        sender: 'AGENT',
        text: `استعلام حساب بانکی از دفتر کل:\n\n🏦 **«${ba.bankNameFa}»** (شماره حساب: \`${ba.accountNumber}\`):\nمانده فعلی نقدینگی: **${format3Digit(
          balToman
        )} تومان**`,
        timestamp: timeStr,
        intent: 'QUERY_BANK_BALANCES',
        cardAction: {
          type: 'NAVIGATE',
          title: 'ورود به دفتر عملیات پرداخت و دریافت',
          navigateTab: 'TREASURY',
        },
        reportData: {
          type: 'BANK',
          title: `گزارش موجودی ${ba.bankNameFa}`,
          items: [
            { label: 'نام بانک', value: ba.bankNameFa },
            { label: 'شماره حساب', value: ba.accountNumber },
            { label: 'وضعیت حساب', value: ba.status === 'ACTIVE' ? 'فعال' : 'غیرفعال', badge: 'فعال' },
            { label: 'مانده موجودی نقد', value: `${format3Digit(balToman)} تومان`, badge: 'حساب بانکی' },
          ],
        },
      };
    }

    if (matchedCashBoxes.length === 1 && matchedBanks.length === 0) {
      const cb = matchedCashBoxes[0];
      const balToman = Math.round(Number(cb.balanceIrr || 0) / 10);
      return {
        id: msgId,
        sender: 'AGENT',
        text: `استعلام موجودی صندوق از دفتر کل:\n\n💵 **«${cb.titleFa}»** (کد صندوق: \`${cb.boxCode}\`):\nمانده نهایی صندوق: **${format3Digit(
          balToman
        )} تومان**`,
        timestamp: timeStr,
        intent: 'QUERY_BANK_BALANCES',
        cardAction: {
          type: 'NAVIGATE',
          title: 'ورود به دفتر عملیات پرداخت و دریافت',
          navigateTab: 'TREASURY',
        },
        reportData: {
          type: 'BANK',
          title: `گزارش موجودی ${cb.titleFa}`,
          items: [
            { label: 'عنوان صندوق', value: cb.titleFa },
            { label: 'کد صندوق', value: cb.boxCode },
            { label: 'مانده نقدینگی', value: `${format3Digit(balToman)} تومان`, badge: 'صندوق' },
          ],
        },
      };
    }

    // Comprehensive liquidity breakdown: Cash Boxes + Bank Accounts + Grand Total (in Toman)
    let totalCashBoxesToman = 0;
    let totalBankAccountsToman = 0;

    const cashLines = cashBoxes.map((cb) => {
      const balToman = Math.round(Number(cb.balanceIrr || 0) / 10);
      totalCashBoxesToman += balToman;
      return `- 💵 **«${cb.titleFa}»**: **${format3Digit(balToman)} تومان**`;
    });

    const bankLines = bankAccounts.map((ba) => {
      const balToman = Math.round(Number(ba.balanceIrr || 0) / 10);
      totalBankAccountsToman += balToman;
      return `- 🏦 **«${ba.bankNameFa}»** (${ba.accountNumber}): **${format3Digit(balToman)} تومان**`;
    });

    const grandTotalToman = totalCashBoxesToman + totalBankAccountsToman;

    const reportItems: { label: string; value: string; badge?: string }[] = [];

    cashBoxes.forEach((cb) => {
      const balToman = Math.round(Number(cb.balanceIrr || 0) / 10);
      reportItems.push({
        label: `صندوق: ${cb.titleFa}`,
        value: `${format3Digit(balToman)} تومان`,
        badge: 'صندوق',
      });
    });
    reportItems.push({
      label: '🔹 جمع کل موجودی صندوق‌ها',
      value: `${format3Digit(totalCashBoxesToman)} تومان`,
      badge: 'جمع صندوق‌ها',
    });

    bankAccounts.forEach((ba) => {
      const balToman = Math.round(Number(ba.balanceIrr || 0) / 10);
      reportItems.push({
        label: `بانک: ${ba.bankNameFa} (${ba.accountNumber})`,
        value: `${format3Digit(balToman)} تومان`,
        badge: 'حساب بانکی',
      });
    });
    reportItems.push({
      label: '🔹 جمع کل موجودی بانک‌ها',
      value: `${format3Digit(totalBankAccountsToman)} تومان`,
      badge: 'جمع بانک‌ها',
    });

    reportItems.push({
      label: '⭐️ مجموع کل نقدینگی (صندوق + بانک)',
      value: `${format3Digit(grandTotalToman)} تومان`,
      badge: 'کل نقدینگی',
    });

    const textResponse =
      `گزارش تفکیکی نقدینگی و موجودی وجوه از دفتر کل خزانه مهرگان:\n\n` +
      `💵 **۱. موجودی صندوق‌های نقدی:**\n${
        cashLines.length > 0 ? cashLines.join('\n') : '- صندوقی ثبت نشده'
      }\n` +
      `📌 **جمع کل صندوق‌ها:** **${format3Digit(totalCashBoxesToman)} تومان**\n\n` +
      `🏦 **۲. موجودی حساب‌های بانکی:**\n${
        bankLines.length > 0 ? bankLines.join('\n') : '- حساب بانکی ثبت نشده'
      }\n` +
      `📌 **جمع کل بانک‌ها:** **${format3Digit(totalBankAccountsToman)} تومان**\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `⭐️ **مجموع کل نقدینگی در دسترس (صندوق‌ها + بانک‌ها):**\n` +
      `💰 **${format3Digit(grandTotalToman)} تومان**`;

    return {
      id: msgId,
      sender: 'AGENT',
      text: textResponse,
      timestamp: timeStr,
      intent: 'QUERY_BANK_BALANCES',
      cardAction: {
        type: 'NAVIGATE',
        title: 'ورود به دفتر عملیات پرداخت و دریافت',
        navigateTab: 'TREASURY',
      },
      reportData: {
        type: 'BANK',
        title: 'گزارش نقدینگی به تفکیک بانک و صندوق',
        items: reportItems,
      },
    };
  }

  // =========================================================================
  // 4a. SMART PROFORMA / PRE-INVOICE INTENT (پیش‌فاکتور فروش)
  // =========================================================================
  const isProformaRequest =
    lower.includes('پیش‌فاکتور') ||
    lower.includes('پیش فاکتور') ||
    lower.includes('استعلام قیمت') ||
    (lower.includes('فاکتور') && lower.includes('پیش'));

  if (isProformaRequest) {
    const partyName = matchedParty ? matchedParty.fullName : 'مشتری عمومی (پیش‌فاکتور)';
    const partyId = matchedParty ? matchedParty.id : 1;
    const itemTitle = matchedItem ? matchedItem.titleFa : 'اقلام و تجهیزات پیش‌فاکتور';
    const itemId = matchedItem ? matchedItem.id : 1;
    const estAmount = amount && amount > 0 ? amount : 1500000;
    const formattedAmt = format3Digit(estAmount);

    return {
      id: msgId,
      sender: 'AGENT',
      text: `پیش‌نویس **پیش‌فاکتور فروش** برای طرف حساب **«${partyName}»** آماده ثبت گردید.\nشما می‌توانید اقلام، مبالغ و شرایط معامله را در فرم زیر بررسی یا ویرایش نمایید:`,
      timestamp: timeStr,
      intent: 'ACTION_CREATE_INVOICE',
      cardAction: {
        type: 'INVOICE_CONFIRMATION',
        title: `تایید صدور پیش‌فاکتور برای ${partyName}`,
        invoicePayload: {
          type: 'SALES',
          isProforma: true,
          partyId,
          partyName,
          items: [
            {
              itemId,
              title: itemTitle,
              quantity: 1,
              unitPrice: estAmount,
              totalPrice: estAmount,
            },
          ],
          totalAmount: estAmount,
          totalAmountFormatted: formattedAmt,
          warehouseId: 1,
          warehouseTitle: 'انبار مرکزی',
          dateJalali: getCurrentJalaliDate(),
        },
      },
    };
  }

  // =========================================================================
  // 4b. SMART INSTALLATION PROJECT STATUS INTENT (وضعیت نصب پروژه مشتری)
  // =========================================================================
  const isProjectStatusRequest =
    lower.includes('وضعیت نصب') ||
    lower.includes('نصب پروژه') ||
    lower.includes('پروژه مشتری') ||
    lower.includes('پیشرفت پروژه') ||
    lower.includes('گزارش نصب');

  if (isProjectStatusRequest) {
    const projects = foundationData?.projects || [];
    const matchedProject =
      projects.find((p) => {
        const pCust = normalizePersianText(p.customerTitleFa || '');
        const pTitle = normalizePersianText(p.titleFa || '');
        return (
          (matchedParty && p.customerId === matchedParty.id) ||
          (matchedParty && pCust.includes(normalizePersianText(matchedParty.fullName))) ||
          pTitle.includes(lower)
        );
      }) || projects[0];

    const customerName = matchedProject ? matchedProject.customerTitleFa : (matchedParty?.fullName || 'مشتری پروژه');
    const projectTitle = matchedProject ? matchedProject.titleFa : 'پروژه نصب دوربین و سیستم نظارتی';
    const projectCode = matchedProject ? matchedProject.projectCode : 'PRJ-1405-001';
    const projectId = matchedProject ? matchedProject.id : 1;
    const currentStatus = matchedProject ? matchedProject.status : 'IN_PROGRESS';

    let newStatus = 'IN_PROGRESS';
    let newStatusFa = 'در حال اجرا و پیشرفت';
    if (lower.includes('تکمیل') || lower.includes('پایان') || lower.includes('تمام')) {
      newStatus = 'COMPLETED';
      newStatusFa = 'تکمیل شده و پایان یافته';
    } else if (lower.includes('قطعه') || lower.includes('کسری')) {
      newStatus = 'NEED_PARTS';
      newStatusFa = 'نیازمند قطعات و متریال';
    }

    return {
      id: msgId,
      sender: 'AGENT',
      text: `پیش‌نمایش **ثبت وضعیت نصب پروژه «${projectTitle}»** مربوط به مشتری **«${customerName}»** تنظیم گردید.\nجهت ثبت قطعی در کارتابل، کارت زیر را بررسی و تایید فرمایید:`,
      timestamp: timeStr,
      intent: 'ACTION_UPDATE_PROJECT_STATUS',
      cardAction: {
        type: 'PROJECT_STATUS_CONFIRMATION',
        title: `تایید تغییر وضعیت پروژه: ${projectTitle}`,
        projectStatusPayload: {
          projectId,
          projectTitle,
          projectNumber: projectCode,
          customerName,
          currentStatus,
          newStatus,
          newStatusFa,
          notes: `ثبت وضعیت از طریق دستیار هوشمند: ${rawInput}`,
          dateJalali: getCurrentJalaliDate(),
        },
      },
    };
  }

  // =========================================================================
  // 4. PROBING / CLARIFICATION CHECK FOR AMBIGUOUS COMMANDS
  // =========================================================================
  if (
    (lower.includes('فاکتور') || lower.includes('صدور فاکتور') || lower.includes('فروش')) &&
    !amount &&
    !matchedItem
  ) {
    const partyName = matchedParty ? matchedParty.fullName : 'طرف حساب نامشخص';
    return {
      id: msgId,
      sender: 'AGENT',
      text: `جناب مدیر، دستور صدور فاکتور برای **«${partyName}»** دریافت شد. اما اقلام، تعداد و مبلغ معامله مشخص نشده است.\nجهت صدور دقیق فاکتور، لطفاً یکی از گزینه‌های زیر را انتخاب نمایید:`,
      timestamp: timeStr,
      intent: 'NEED_CLARIFICATION',
      cardAction: {
        type: 'CLARIFICATION',
        title: 'استعلام اطلاعات مکمل فاکتور',
        clarificationPayload: {
          questionFa: `اقلام و مبلغ فاکتور برای ${partyName} مشخص نشده است.`,
          missingField: 'اقلام و مبلغ فاکتور',
          suggestedOptions: [
            {
              label: 'ورود به فرم فاکتور فروش و انتخاب کالاها',
              actionPrompt: 'ورود به فاکتور فروش',
            },
            {
              label: 'صدور فاکتور با مبلغ کلی ۱ میلیون تومان',
              actionPrompt: `فاکتور فروش برای ${partyName} به مبلغ ۱ میلیون تومان`,
            },
            {
              label: 'صدور پیش‌فاکتور رسمی',
              actionPrompt: `صدور پیش‌فاکتور برای ${partyName}`,
            },
          ],
        },
      },
    };
  }

  if (
    (lower.includes('پرداخت') || lower.includes('واریز') || lower.includes('دریافت')) &&
    !amount &&
    !lower.includes('گزارش') &&
    !lower.includes('موجودی')
  ) {
    const partyName = matchedParty ? matchedParty.fullName : 'طرف حساب';
    return {
      id: msgId,
      sender: 'AGENT',
      text: `دستور پرداخت/دریافت وجه مربوط به **«${partyName}»** ناقص است (مبلغ و حساب مبدأ/مقصد مشخص نیست).\nلطفاً یکی از گزینه‌های زیر را انتخاب فرمایید:`,
      timestamp: timeStr,
      intent: 'NEED_CLARIFICATION',
      cardAction: {
        type: 'CLARIFICATION',
        title: 'تکمیل اطلاعات قبض پرداخت/دریافت',
        clarificationPayload: {
          questionFa: 'مبلغ و محل واریز/برداشت مشخص نگردیده است.',
          missingField: 'مبلغ و حساب بانکی',
          suggestedOptions: [
            {
              label: 'پرداخت ۵۰۰ هزار تومان از بانک اصلی',
              actionPrompt: `پرداخت ۵۰۰ هزار تومان به ${partyName} از بانک`,
            },
            {
              label: 'دریافت ۱ میلیون تومان نقد به صندوق',
              actionPrompt: `دریافت ۱ میلیون تومان از ${partyName} به صندوق`,
            },
            {
              label: 'ورود به بخش خزانه و تسویه سریع',
              actionPrompt: 'ورود به خزانه',
            },
          ],
        },
      },
    };
  }

  // =========================================================================
  // 5. SMART INVOICE ISSUANCE INTENT (صدور فاکتور فروش / خرید)
  // =========================================================================
  if (
    (lower.includes('فاکتور') || lower.includes('فروش') || lower.includes('خرید')) &&
    amount &&
    amount > 0 &&
    !lower.includes('هزینه')
  ) {
    const isPurchase = lower.includes('خرید');
    const partyName = matchedParty ? matchedParty.fullName : isPurchase ? 'تأمین‌کننده عمومی' : 'مشتری عمومی (نقدی)';
    const partyId = matchedParty ? matchedParty.id : 1;
    const itemTitle = matchedItem ? matchedItem.titleFa : 'کالا / خدمات عمومی';
    const itemId = matchedItem ? matchedItem.id : 1;

    const formattedAmt = format3Digit(amount);

    return {
      id: msgId,
      sender: 'AGENT',
      text: `اینجانب به عنوان حسابدار ارشد، **پیش‌نمایش ${isPurchase ? 'فاکتور خرید' : 'فاکتور فروش'}** را بر اساس استاندارد مالی مهرگان تنظیم نمودم.\nاطلاعات طرف حساب، اثر مالی بدهکار/بستانکار و جزئیات سند در کارت زیر آماده تایید نهایی شماست:`,
      timestamp: timeStr,
      intent: 'ACTION_CREATE_INVOICE',
      cardAction: {
        type: 'INVOICE_CONFIRMATION',
        title: `تایید صدور ${isPurchase ? 'فاکتور خرید' : 'فاکتور فروش'} رسمی`,
        invoicePayload: {
          type: isPurchase ? 'PURCHASE' : 'SALES',
          partyId,
          partyName,
          items: [
            {
              itemId,
              title: itemTitle,
              quantity: 1,
              unitPrice: amount,
              totalPrice: amount,
            },
          ],
          totalAmount: amount,
          totalAmountFormatted: formattedAmt,
          warehouseId: 1,
          warehouseTitle: 'انبار مرکزی فروشگاه',
          dateJalali: getCurrentJalaliDate(),
        },
      },
    };
  }

  // =========================================================================
  // 6. AUTOMATED JOURNAL VOUCHER INTENT (سند حسابداری دوطرفه)
  // =========================================================================
  if (
    (lower.includes('سند حسابداری') || lower.includes('ثبت سند') || lower.includes('دفتر روزنامه')) &&
    amount &&
    amount > 0
  ) {
    const formattedAmt = format3Digit(amount);
    const partyName = matchedParty ? matchedParty.fullName : 'طرف حساب';

    const entries: JournalVoucherEntryPreview[] = [
      {
        accountCode: '1102',
        accountTitle: 'حساب‌های دریافتنی / طرف تجاری ' + partyName,
        debitIrr: amount,
        creditIrr: 0,
      },
      {
        accountCode: '4101',
        accountTitle: 'درآمد حاصل از ارائه خدمات / فروش',
        debitIrr: 0,
        creditIrr: amount,
      },
    ];

    return {
      id: msgId,
      sender: 'AGENT',
      text: `سند حسابداری دوطرفه موازنه شده به مبلغ **${formattedAmt} تومان** تنظیم گردید. کدینگ حساب‌ها بر اساس دفترکل صادر شده است:`,
      timestamp: timeStr,
      intent: 'ACTION_CREATE_JOURNAL_VOUCHER',
      cardAction: {
        type: 'JOURNAL_VOUCHER_CONFIRMATION',
        title: 'تایید ثبت سند حسابداری در دفتر روزنامه',
        journalVoucherPayload: {
          description: `سند حسابداری خودکار صادرشده توسط ایجنت - ${rawInput}`,
          dateJalali: getCurrentJalaliDate(),
          entries,
          totalAmountFormatted: formattedAmt,
        },
      },
    };
  }

  // =========================================================================
  // 7. PAYMENTS & RECEIPTS VOUCHER INTENT (قبوض دریافت و پرداخت خزانه)
  // =========================================================================
  if (
    (lower.includes('پرداخت') || lower.includes('دریافت') || lower.includes('واریز') || lower.includes('قبض')) &&
    amount &&
    amount > 0
  ) {
    const isPayment = lower.includes('پرداخت') || lower.includes('واریز به') || lower.includes('برداشت');
    const partyName = matchedParty ? matchedParty.fullName : isPayment ? 'تأمین‌کننده / شخص' : 'مشتری / بدهکار';
    const formattedAmt = format3Digit(amount);

    const defaultBank = bankAccounts[0];
    const defaultCash = cashBoxes[0];
    const sourceTargetTitle = lower.includes('بانک')
      ? defaultBank?.bankNameFa || 'حساب بانکی اصلی'
      : defaultCash?.titleFa || 'صندوق اصلی فروشگاه';

    return {
      id: msgId,
      sender: 'AGENT',
      text: `پیش‌نمایش **قبض ${isPayment ? 'پرداخت وجه' : 'دریافت وجه'}** بر اساس حساب **${sourceTargetTitle}** آماده ثبت گردید:`,
      timestamp: timeStr,
      intent: 'ACTION_CREATE_PAYMENT_RECEIPT',
      cardAction: {
        type: 'PAYMENT_RECEIPT_CONFIRMATION',
        title: `تایید و صدور قبض ${isPayment ? 'پرداخت' : 'دریافت'} خزانه`,
        paymentReceiptPayload: {
          type: isPayment ? 'PAYMENT' : 'RECEIPT',
          partyId: matchedParty?.id || 1,
          partyName,
          sourceTargetTitle,
          amount,
          amountFormatted: formattedAmt,
          paymentMethod: lower.includes('بانک') ? 'BANK' : 'CASH',
          bankAccountId: defaultBank?.id || 1,
          cashBoxId: defaultCash?.id || 1,
          dateJalali: getCurrentJalaliDate(),
        },
      },
    };
  }

  // =========================================================================
  // 8. OPERATIONAL EXPENSE CREATION INTENT (ثبت هزینه جاری)
  // =========================================================================
  const expenseKeywords = [
    'هزینه', 'خرج', 'خرید برای', 'پلاستیک', 'کیسه', 'کرایه', 'تاکسی', 'اسنپ',
    'پیک', 'ناهار', 'شام', 'قبض', 'آب', 'برق', 'گاز', 'تلفن', 'شارژ', 'اجاره', 'تعمیر',
    'تعمیرات', 'بنزین', 'لوازم', 'ملزومات', 'پذیرایی', 'چسب', 'کاغذ', 'شوینده', 'حقوق',
    'پاداش', 'کارمزد'
  ];
  const hasExpenseContext = expenseKeywords.some((kw) => lower.includes(kw));

  if (amount && amount > 0 && (hasExpenseContext || amount >= 1000)) {
    let title = rawInput
      .replace(/(ثبت|کن|اضافه|کنید|شد|شدند|بود|هزینه|خريد|خرید|مبلغ|تومان|تومن|ریال|\d+|هزار|میلیون|میلیارد|k|m)/gi, '')
      .replace(/[^\u0600-\u06FF\s]/g, '')
      .trim();
    if (!title || title.length < 2) {
      title = 'هزینه جاری و عملیاتی';
    } else {
      if (!title.startsWith('هزینه')) {
        title = `هزینه ${title}`;
      }
    }

    const defaultCashBox = cashBoxes[0];
    const cashBoxTitle = defaultCashBox?.titleFa || 'صندوق اصلی فروشگاه';
    const cashBoxId = defaultCashBox?.id || 1;
    const formattedAmt = format3Digit(amount);

    return {
      id: msgId,
      sender: 'AGENT',
      text: `پیش‌نمایش **سند ثبت هزینه جاری** به مبلغ **${formattedAmt} تومان** تنظیم شد. کد حساب: \`8101-هزینه‌های عمومی و اداری\`.\nلطفاً فاکتور و مشخصات زیر را تایید بفرمایید:`,
      timestamp: timeStr,
      intent: 'ACTION_CREATE_EXPENSE',
      cardAction: {
        type: 'EXPENSE_CONFIRMATION',
        title: 'تایید و صدور سند هزینه',
        expensePayload: {
          title,
          amount,
          amountFormatted: formattedAmt,
          category: 'هزینه‌های جاری و اداری',
          cashBoxId,
          cashBoxTitle,
          dateJalali: getCurrentJalaliDate(),
        },
      },
    };
  }

  // =========================================================================
  // 9. CHEQUE QUERY INTENT (چک‌های صیادی و خزانه)
  // =========================================================================
  if (
    lower.includes('چک') ||
    lower.includes('سررسید چک') ||
    lower.includes('چک صیادی')
  ) {
    const cheques = foundationData?.cheques || [];
    let pendingCount = 0;
    let pendingAmount = 0;

    cheques.forEach((c) => {
      if (c.status === 'IN_HAND' || c.status === 'DEPOSITED') {
        pendingCount++;
        pendingAmount += Number(c.amountIrr || 0);
      }
    });

    return {
      id: msgId,
      sender: 'AGENT',
      text: `گزارش اسناد دریافتنی / چک‌های صیادی: تعداد **${pendingCount} فقره چک** در جریان رسیدگی به ارزش کل **${format3Digit(
        pendingAmount
      )} تومان** ثبت شده است.`,
      timestamp: timeStr,
      intent: 'QUERY_CHEQUES',
      cardAction: {
        type: 'NAVIGATE',
        title: 'مدیریت چک‌های صیادی و اعلام وصول',
        navigateTab: 'TREASURY',
      },
    };
  }

  // =========================================================================
  // 10. SYSTEM NAVIGATION INTENTS (باز کردن فرم‌ها و ناوبری مستقیم به تب‌ها)
  // =========================================================================
  const isNavRequest = lower.includes('بیار') || lower.includes('باز کن') || lower.includes('نمایش بده') || lower.includes('برو به') || lower.includes('فرم') || lower.includes('کارتابل');

  if (isNavRequest && (lower.includes('فروش') || lower.includes('فاکتور فروش') || lower.includes('پوز') || lower.includes('pos'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **فرم فاکتور فروش و صندوق سریع POS باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده و صدور فاکتور فروش', navigateTab: 'SALES' },
    };
  }

  if (isNavRequest && (lower.includes('خرید') || lower.includes('فاکتور خرید'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **فرم فاکتورهای خرید و تامین‌کنندگان باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده فاکتورهای خرید', navigateTab: 'PURCHASES' },
    };
  }

  if (isNavRequest && (lower.includes('پرداخت') || lower.includes('دریافت') || lower.includes('خزانه') || lower.includes('قبض'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **فرم عملیات دریافت، پرداخت و خزانه باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده دریافت و پرداخت خزانه', navigateTab: 'TREASURY' },
    };
  }

  if (isNavRequest && (lower.includes('انبار') || lower.includes('کالا') || lower.includes('کاردکس'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **بخش مدیریت کالاها و کاردکس انبار باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده انباردار و کالاها', navigateTab: 'INVENTORY' },
    };
  }

  if (isNavRequest && (lower.includes('پروژه') || lower.includes('نصاب') || lower.includes('کارتابل'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **کارتابل پروژه‌ها، سفارشات نصب و تکنسین‌ها باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده کارتابل پروژه‌ها و نصابان', navigateTab: 'INSTALLATION' },
    };
  }

  if (isNavRequest && (lower.includes('اشخاص') || lower.includes('مشتری') || lower.includes('دفتر معین'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **بخش مدیریت اشخاص و طرف‌های تجاری باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده لیست اشخاص', navigateTab: 'PARTIES' },
    };
  }

  if (isNavRequest && (lower.includes('حسابداری') || lower.includes('تراز') || lower.includes('سند') || lower.includes('کدینگ'))) {
    return {
      id: msgId,
      sender: 'AGENT',
      text: '✅ **بخش اسناد حسابداری، ترازنامه و دفتر روزنامه باز گردید.**',
      timestamp: timeStr,
      intent: 'ACTION_NAVIGATE',
      cardAction: { type: 'NAVIGATE', title: 'مشاهده اسناد و دفتر روزنامه', navigateTab: 'ACCOUNTING' },
    };
  }

  // Fallback Knowledge Search
  const matchedKnowledge = queryKnowledgeBase(rawInput);
  if (matchedKnowledge.length > 0) {
    const topItem = matchedKnowledge[0];
    return {
      id: msgId,
      sender: 'AGENT',
      text: `پاسخ تخصصی حسابداری درباره **«${topItem.titleFa}»**:\n\n${topItem.summaryFa}`,
      timestamp: timeStr,
      intent: 'GUIDE_HELP',
      knowledgeItems: matchedKnowledge,
      cardAction: topItem.suggestedTab
        ? {
            type: 'NAVIGATE',
            title: `ورود به بخش ${topItem.titleFa}`,
            navigateTab: topItem.suggestedTab,
          }
        : undefined,
    };
  }

  // Probing Fallback Options
  return {
    id: msgId,
    sender: 'AGENT',
    text: `درخواست شما دریافت گردید: «${rawInput}».\nبه عنوان حسابدار ارشد، جهت اجرای دقیق عملیات مالی، لطفاً یکی از دستورات زیر را انتخاب فرمایید:`,
    timestamp: timeStr,
    intent: 'NEED_CLARIFICATION',
    cardAction: {
      type: 'CLARIFICATION',
      title: 'راهنمایی عملیات‌های مالی مجاز',
      clarificationPayload: {
        questionFa: 'چه نوع عملیات یا گزارشی مد نظر شماست؟',
        missingField: 'نوع عملیات',
        suggestedOptions: [
          {
            label: 'استعلام بدهکار/بستانکار بودن یک شخص',
            actionPrompt: 'رضایی بدهکاره یا بستانکار؟',
          },
          {
            label: 'استعلام موجودی یک کالا در انبار',
            actionPrompt: 'موجودی کالا رو بگو',
          },
          {
            label: 'استعلام موجودی یک بانک خاص یا صندوق',
            actionPrompt: 'موجودی بانک ملی چقدره؟',
          },
          {
            label: 'ثبت هزینه جاری جدید',
            actionPrompt: '100 هزار تومان هزینه خرید ملزومات',
          },
        ],
      },
    },
  };
}

/**
 * Async Online Agent Command Processor (Gemini AI + Senior Accountant Persona)
 */
export async function processAgentCommandOnline(
  input: string,
  foundationData: FoundationDataResponse | null
): Promise<AgentMessage> {
  const timeStr = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  const msgId = `msg_${Date.now()}`;

  const preprocessed = parseUserIntentPreprocess(input);

  try {
    const summary = {
      currencyUnit: 'تومان (همه مبالغ زیر بر حسب تومان تبدیل شده‌اند)',
      cashBoxes: foundationData?.cashBoxes?.map((c) => ({ id: c.id, title: c.titleFa, boxCode: c.boxCode, balanceToman: Math.round(Number(c.balanceIrr || 0) / 10) })),
      bankAccounts: foundationData?.bankAccounts?.map((b) => ({ id: b.id, name: b.bankNameFa, accountNumber: b.accountNumber, balanceToman: Math.round(Number(b.balanceIrr || 0) / 10) })),
      totalItemsCount: foundationData?.items?.length || 0,
      allItems: foundationData?.items?.map((i) => ({ code: i.itemCode, title: i.titleFa, model: i.model, stock: i.totalStock, unit: i.unitNameFa })),
      partiesCount: foundationData?.parties?.length || 0,
      allParties: foundationData?.parties?.map((p) => ({
        id: p.id,
        code: p.partyCode,
        name: p.fullName,
        mobile: p.mobile,
        netBalanceToman: Math.round(Number(p.transactionsSummary?.netBalanceIrr || 0) / 10),
        salesToman: Math.round(Number(p.transactionsSummary?.totalSalesIrr || 0) / 10),
        receiptsToman: Math.round(Number(p.transactionsSummary?.totalReceiptsIrr || 0) / 10),
      })),
      intentSummaryFa: preprocessed.summaryFa,
    };

    const promptWithIntentPrefix = `${preprocessed.structuredPromptPrefix}${input}`;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return processAgentCommand(input, foundationData);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 6000) : null;
    let data: any;
    try {
      const response = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: promptWithIntentPrefix, foundationDataSummary: summary }),
        signal: controller?.signal,
      });
      data = await response.json();
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    if (data.ok && data.mode === 'GEMINI_AI' && data.aiResult) {
      const res = data.aiResult;
      let cardAction: any = undefined;
      let reportData: any = undefined;

      // Extract fuzzy report if AI query
      const matchedParties = findMatchedParties(input, foundationData?.parties || []);
      const matchedItems = findMatchedItems(input, foundationData?.items || []);
      const { matchedBanks, matchedCashBoxes } = findMatchedBanksAndCashBoxes(
        input,
        foundationData?.bankAccounts || [],
        foundationData?.cashBoxes || []
      );

      if (res.intent === 'QUERY_PARTY_LEDGER' && matchedParties.length > 0) {
        const p = matchedParties[0];
        const balToman = Math.round(Number(p.transactionsSummary?.netBalanceIrr || 0) / 10);
        const statusBadge = balToman < 0 ? 'بدهکار' : balToman > 0 ? 'طلبکار' : 'تسویه';
        const amtFormatted = `${format3Digit(Math.abs(balToman))} تومان`;

        cardAction = {
          type: 'PARTY_LEDGER',
          title: 'مشاهده صورتحساب در دفتر معین',
          navigateTab: 'PARTIES',
          partyId: p.id,
        };

        reportData = {
          type: 'PARTY',
          title: `صورتحساب معین ${p.fullName}`,
          items: [
            { label: 'نام طرف تجاری', value: p.fullName },
            { label: 'کد معین حسابداری', value: p.partyCode },
            { label: 'شماره همراه', value: p.mobile || '-' },
            { label: 'وضعیت بدهکار/بستانکار', value: `${statusBadge}: ${amtFormatted}`, badge: statusBadge },
            { label: 'مانده نهایی حساب', value: `${amtFormatted} (${statusBadge})`, badge: statusBadge },
          ],
        };
      } else if (res.intent === 'QUERY_INVENTORY' && matchedItems.length > 0) {
        const itemsToReport = matchedItems.slice(0, 5);
        reportData = {
          type: 'INVENTORY',
          title: 'گزارش استعلام موجودی کالا',
          items: itemsToReport.map((it) => ({
            label: `${it.titleFa} (کد: ${it.itemCode})`,
            value: `${format3Digit(it.totalStock || 0)} ${it.unitNameFa || 'عدد'}`,
            badge: (it.totalStock || 0) > 0 ? 'موجود' : 'اتمام موجودی',
          })),
        };
        cardAction = { type: 'NAVIGATE', title: 'مشاهده کامل انبار', navigateTab: 'INVENTORY' };
      } else if (res.intent === 'QUERY_BANK_BALANCES' && (matchedBanks.length > 0 || matchedCashBoxes.length > 0)) {
        if (matchedBanks.length > 0) {
          const ba = matchedBanks[0];
          reportData = {
            type: 'BANK',
            title: `گزارش موجودی ${ba.bankNameFa}`,
            items: [
              { label: 'نام بانک', value: ba.bankNameFa },
              { label: 'شماره حساب', value: ba.accountNumber },
              { label: 'مانده موجودی نقد', value: `${format3Digit(Math.round(Number(ba.balanceIrr || 0) / 10))} تومان`, badge: 'حساب بانکی' },
            ],
          };
        } else if (matchedCashBoxes.length > 0) {
          const cb = matchedCashBoxes[0];
          reportData = {
            type: 'BANK',
            title: `گزارش موجودی ${cb.titleFa}`,
            items: [
              { label: 'عنوان صندوق', value: cb.titleFa },
              { label: 'کد صندوق', value: cb.boxCode },
              { label: 'مانده نقدینگی', value: `${format3Digit(Math.round(Number(cb.balanceIrr || 0) / 10))} تومان`, badge: 'صندوق' },
            ],
          };
        }
      } else if (res.intent === 'NEED_CLARIFICATION' && res.clarificationPayload) {
        cardAction = {
          type: 'CLARIFICATION',
          title: 'استعلام اطلاعات مکمل',
          clarificationPayload: res.clarificationPayload,
        };
      } else if (res.intent === 'ACTION_CREATE_EXPENSE' && res.expensePayload) {
        const amt = Number(res.expensePayload.amount || 0);
        const formattedAmt = format3Digit(amt);
        const defaultCashBox = foundationData?.cashBoxes?.[0];

        cardAction = {
          type: 'EXPENSE_CONFIRMATION',
          title: 'تایید و صدور سند هزینه',
          expensePayload: {
            title: res.expensePayload.title || 'هزینه عملیاتی',
            amount: amt,
            amountFormatted: formattedAmt,
            category: res.expensePayload.category || 'هزینه‌های جاری و اداری',
            cashBoxId: defaultCashBox?.id || 1,
            cashBoxTitle: defaultCashBox?.titleFa || 'صندوق اصلی فروشگاه',
            dateJalali: getCurrentJalaliDate(),
          },
        };
      } else if (res.intent === 'ACTION_CREATE_INVOICE' && res.invoicePayload) {
        const amt = Number(res.invoicePayload.totalAmount || 0);
        cardAction = {
          type: 'INVOICE_CONFIRMATION',
          title: `تایید صدور ${res.invoicePayload.type === 'PURCHASE' ? 'فاکتور خرید' : 'فاکتور فروش'}`,
          invoicePayload: {
            ...res.invoicePayload,
            totalAmountFormatted: format3Digit(amt),
            dateJalali: getCurrentJalaliDate(),
          },
        };
      } else if (res.intent === 'ACTION_CREATE_JOURNAL_VOUCHER' && res.journalVoucherPayload) {
        cardAction = {
          type: 'JOURNAL_VOUCHER_CONFIRMATION',
          title: 'تایید ثبت سند حسابداری در دفتر روزنامه',
          journalVoucherPayload: {
            ...res.journalVoucherPayload,
            dateJalali: getCurrentJalaliDate(),
          },
        };
      } else if (res.intent === 'ACTION_CREATE_PAYMENT_RECEIPT' && res.paymentReceiptPayload) {
        cardAction = {
          type: 'PAYMENT_RECEIPT_CONFIRMATION',
          title: `تایید صدور قبض ${res.paymentReceiptPayload.type === 'PAYMENT' ? 'پرداخت' : 'دریافت'}`,
          paymentReceiptPayload: {
            ...res.paymentReceiptPayload,
            amountFormatted: format3Digit(res.paymentReceiptPayload.amount || 0),
            dateJalali: getCurrentJalaliDate(),
          },
        };
      } else if (res.intent === 'ACTION_UPDATE_PROJECT_STATUS' && res.projectPayload) {
        cardAction = {
          type: 'PROJECT_STATUS_CONFIRMATION',
          title: `تایید تغییر وضعیت پروژه: ${res.projectPayload.projectTitle || 'پروژه'}`,
          projectStatusPayload: {
            projectId: res.projectPayload.projectId || 1,
            projectTitle: res.projectPayload.projectTitle || 'پروژه نصب',
            customerName: res.projectPayload.customerName || 'مشتری',
            currentStatus: 'IN_PROGRESS',
            newStatus: res.projectPayload.newStatus || 'IN_PROGRESS',
            newStatusFa: res.projectPayload.statusFa || 'در حال اجرا',
            notes: res.projectPayload.notes || '',
            dateJalali: getCurrentJalaliDate(),
          },
        };
      } else if (res.navigateTab) {
        cardAction = {
          type: 'NAVIGATE',
          title: `انتقال به بخش ${res.navigateTab}`,
          navigateTab: res.navigateTab,
        };
      }

      return {
        id: msgId,
        sender: 'AGENT',
        text: res.text || 'درخواست توسط حسابدار ارشد ارزیابی گردید.',
        timestamp: timeStr,
        intent: res.intent || 'GENERAL_CHAT',
        cardAction,
        reportData,
      };
    }
  } catch {
    // Fallback to local NLP
  }

  return processAgentCommand(input, foundationData);
}
