import { FoundationDataResponse, PartyRecord, ItemRecord } from '../types/foundation';
import { WorkspaceTab } from '../components/layout/types';
import { normalizePersianText } from './persianOcrParser';
import {
  AgentMessage,
  processAgentCommand,
  processAgentCommandOnline,
  findMatchedParties,
  findMatchedItems,
  format3Digit,
} from './agentEngine';

export type VoiceAssistantMode = 'IDLE' | 'PURCHASE_INVOICE' | 'SALES_INVOICE';

export interface DictatedInvoiceLine {
  itemId?: number;
  title: string;
  quantity: number;
  unitName?: string;
  unitPriceToman?: number;
  discountToman?: number;
}

export interface PurchaseInvoiceVoiceDirective {
  action:
    | 'OPEN_CREATE'
    | 'SET_SUPPLIER'
    | 'SET_WAREHOUSE'
    | 'ADD_ITEMS'
    | 'REMOVE_LINE'
    | 'CLEAR_LINES'
    | 'SET_META'
    | 'SUBMIT';
  supplierId?: number;
  supplierName?: string;
  warehouseId?: number;
  supplierInvoiceNumber?: string;
  notesFa?: string;
  freightToman?: number;
  globalDiscountToman?: number;
  lineDiscountToman?: number;
  lineIndex?: number; // -1 for last
  items?: DictatedInvoiceLine[];
}

export interface SalesInvoiceVoiceDirective {
  action:
    | 'OPEN_POS'
    | 'SET_CUSTOMER'
    | 'SET_WAREHOUSE'
    | 'ADD_ITEMS'
    | 'REMOVE_LINE'
    | 'CLEAR_LINES'
    | 'SET_PAYMENT'
    | 'SUBMIT';
  customerId?: number;
  customerName?: string;
  warehouseId?: number;
  paymentMethod?: 'CASH' | 'POS' | 'CARD_TO_CARD' | 'BANK_TRANSFER' | 'CREDIT_ARREARS';
  paidAmountToman?: number;
  globalDiscountToman?: number;
  lineIndex?: number;
  items?: DictatedInvoiceLine[];
}

export interface VoiceCommandExecutionPlan {
  replyFa: string;
  speakFa?: string;
  nextMode?: VoiceAssistantMode;
  navigateTab?: WorkspaceTab;
  navigateSubTab?: string;
  partyAction?: {
    action: 'OPEN_LEDGER' | 'SEARCH' | 'OPEN_CREATE' | 'OPEN_SETTLE';
    partyId?: number;
    query?: string;
  };
  purchaseDirective?: PurchaseInvoiceVoiceDirective;
  salesDirective?: SalesInvoiceVoiceDirective;
  openModal?: 'AI_SCANNER' | 'GLOBAL_SEARCH' | 'DOWNLOAD_BACKUP' | 'NEW_ITEM';
  agentResult?: AgentMessage;
  handledOffline: boolean;
}

// ---------------------------------------------------------------------------
// Spoken Persian Number & Price Extractor (Offline-first)
// ---------------------------------------------------------------------------

const SPOKEN_ONES: Record<string, number> = {
  صفر: 0,
  یک: 1,
  یه: 1,
  یکی: 1,
  یدونه: 1,
  دوتا: 2,
  دو: 2,
  سه: 3,
  ست: 3,
  چهار: 4,
  چارتا: 4,
  چار: 4,
  پنج: 5,
  پونزده: 15,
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
  شونزده: 16,
  هفده: 17,
  هیفده: 17,
  هجده: 18,
  هیجده: 18,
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
  پونصد: 500,
  ششصد: 600,
  شیشصد: 600,
  هفتصد: 700,
  هشتصد: 800,
  نهصد: 900,
};

const SPOKEN_SCALES: Record<string, number> = {
  هزار: 1000,
  میلیون: 1_000_000,
  ملیون: 1_000_000,
  میلیارد: 1_000_000_000,
  ملیارد: 1_000_000_000,
};

/**
 * Parses natural spoken Persian amounts such as:
 * - "۱ میلیون و ۵۰۰ هزار تومن" -> 1500000
 * - "دو میلیون و نیم" -> 2500000
 * - "۵۰۰ هزار" -> 500000
 * - "۱.۵ میلیون" -> 1500000
 * - "دونه ای ۲۵۰ تومن" -> 250
 * - "۵۰۰۰۰۰۰ ریال" -> converts to Toman (500000) when unit is ریال!
 */
export function parseSpokenAmountToman(rawText: string): { amountToman: number; matchedSpan?: string } {
  const norm = normalizePersianText(rawText)
    .replace(/([۰-۹0-9]+)[/٫]([۰-۹0-9]+)/g, '$1.$2')
    .replace(/تومنی/g, 'تومان')
    .replace(/تومن/g, 'تومان');

  // 1) Mixed digits + scale keywords e.g. "1 میلیون و 500 هزار", "1.5 میلیون", "2 و نیم میلیون", "80 هزار"
  const compoundRegex =
    /(?:دونه\s*ای|دونه‌ای|هر\s*(?:کدوم|عدد|تا)|فی|قیمت(?:\s*واحد)?|مبلغ|تخفیف(?:\s*کل)?|هزینه(?:\s*حمل)?|متری|به\s*قیمت)?\s*((?:(?:[\d.,]+|یک|یه|دو|سه|چهار|چار|پنج|شش|شیش|هفت|هشت|نه|ده|یازده|دوازده|سیزده|چهارده|پانزده|پونزده|شانزده|هفده|هجده|نوزده|بیست|سی|چهل|پنجاه|شصت|هفتاد|هشتاد|نهصد|هشتصد|هفتصد|ششصد|پانصد|پونصد|چهارصد|سیصد|دویست|یکصد|صد|نیم|و|هزار|میلیون|ملیون|میلیارد|ملیارد)\s*)+)\s*(تومان|ریال)?/g;

  let bestAmount = 0;
  let bestSpan = '';
  let m: RegExpExecArray | null;

  while ((m = compoundRegex.exec(norm)) !== null) {
    const phrase = (m[1] || '').trim();
    const currencyUnit = m[2] || '';
    if (!phrase) continue;

    // Must either contain a scale word, currency unit, or number >= 100
    const hasCurrencyOrScale = Boolean(currencyUnit) || /(هزار|میلیون|ملیون|میلیارد|ملیارد)/.test(phrase);
    const val = evaluateSpokenNumericPhrase(phrase);
    if (val <= 0) continue;
    if (!hasCurrencyOrScale && val < 500) continue; // avoid grabbing small quantities like "5" as price

    const tomanVal = currencyUnit === 'ریال' ? Math.round(val / 10) : Math.round(val);
    if (tomanVal > bestAmount || (tomanVal > 0 && currencyUnit)) {
      bestAmount = tomanVal;
      bestSpan = m[0];
    }
  }

  return { amountToman: bestAmount, matchedSpan: bestSpan || undefined };
}

function evaluateSpokenNumericPhrase(phrase: string): number {
  const tokens = phrase
    .replace(/[,]/g, '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) return 0;

  let total = 0;
  let current = 0;
  let lastScale = 0;
  let sawToken = false;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'و') continue;

    if (t === 'نیم') {
      if (lastScale >= 1000) {
        total += lastScale * 0.5;
        sawToken = true;
      } else if (current > 0) {
        current += 0.5;
        sawToken = true;
      } else {
        // Peek ahead: e.g. "نیم میلیون"
        const nextScale = SPOKEN_SCALES[tokens[i + 1] || ''];
        if (nextScale) {
          current += 0.5;
          sawToken = true;
        }
      }
      continue;
    }

    if (/^\d+(?:\.\d+)?$/.test(t)) {
      current += Number(t);
      sawToken = true;
      continue;
    }

    if (SPOKEN_ONES[t] !== undefined) {
      current += SPOKEN_ONES[t];
      sawToken = true;
      continue;
    }

    if (SPOKEN_SCALES[t] !== undefined) {
      const scale = SPOKEN_SCALES[t];
      // Handle "یک میلیون و 500" -> if current was empty and previous scale was larger
      const base = current > 0 ? current : 1;
      total += base * scale;
      current = 0;
      lastScale = scale;
      sawToken = true;
      continue;
    }
  }

  // Handle "2 میلیون و 500" (without repeating "هزار" at the end -> 500 means 500 thousand)
  if (total >= 1_000_000 && current > 0 && current < 1000 && lastScale === 1_000_000) {
    total += current * 1000;
    current = 0;
  }

  return sawToken ? total + current : 0;
}

const HONORIFIC_WORDS = new Set([
  'اقای',
  'آقای',
  'اقا',
  'آقا',
  'خانم',
  'جناب',
  'سرکار',
  'مهندس',
  'دکتر',
  'حاج',
  'شرکت',
  'فروشگاه',
  'گروه',
  'مجموعه',
  'بازرگانی',
]);

function stripHonorifics(name: string): string {
  return normalizePersianText(name)
    .split(/\s+/)
    .filter((w) => !HONORIFIC_WORDS.has(w))
    .join(' ')
    .trim();
}

export function findBestPartyMatch(
  queryRaw: string,
  parties: PartyRecord[],
  preferredRole?: 'SUPPLIER' | 'CUSTOMER'
): PartyRecord | null {
  const direct = findMatchedParties(queryRaw, parties);
  const strippedQuery = stripHonorifics(queryRaw);
  const strippedMatches = strippedQuery ? findMatchedParties(strippedQuery, parties) : [];

  const pool = direct.length > 0 ? direct : strippedMatches;
  if (pool.length === 0 && strippedQuery) {
    // Word-overlap partial match (e.g., "دشتی" matching "حمید دشتی زاده")
    const qWords = strippedQuery.split(/\s+/).filter((w) => w.length >= 2);
    const partial = parties.filter((p) => {
      const full = normalizePersianText(`${p.fullName || ''} ${p.companyTitle || ''}`);
      return qWords.some((qw) => full.includes(qw));
    });
    if (partial.length > 0) {
      if (preferredRole) {
        const roleHit = partial.find(
          (p) => p.primaryType === preferredRole || p.roles?.includes(preferredRole)
        );
        if (roleHit) return roleHit;
      }
      return partial[0];
    }
  }

  if (pool.length === 0) return null;
  if (preferredRole) {
    const roleHit = pool.find(
      (p) => p.primaryType === preferredRole || p.roles?.includes(preferredRole)
    );
    if (roleHit) return roleHit;
  }
  return pool[0];
}

export function findBestItemMatch(queryRaw: string, items: ItemRecord[]): ItemRecord | null {
  const direct = findMatchedItems(queryRaw, items);
  if (direct.length > 0) return direct[0];

  const words = normalizePersianText(queryRaw)
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  if (words.length === 0) return null;

  let best: { item: ItemRecord; score: number } | null = null;
  for (const it of items) {
    const hay = normalizePersianText(`${it.titleFa} ${it.model || ''} ${it.itemCode || ''}`);
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { item: it, score };
    }
  }
  return best ? best.item : null;
}

/**
 * Splits a multi-item spoken clause like:
 * "5 تا دوربین دام دونه ای 1 میلیون تومن و 10 متر کابل متری 50 هزار تومن"
 * WITHOUT breaking compound numbers like "1 میلیون و 500 هزار تومن"!
 */
function splitSpokenInvoiceClauses(text: string): string[] {
  const norm = normalizePersianText(text).replace(/[،,;]+/g, '|');
  // Protect "و نیم" and "و [number/scale]" inside amounts before splitting item conjunctions
  const tokens = norm.split(/\s+/);
  const segments: string[] = [];
  let currentTokens: string[] = [];

  const isNumberOrScale = (tok: string): boolean => {
    if (!tok) return false;
    if (/^\d+(?:\.\d+)?$/.test(tok)) return true;
    return (
      SPOKEN_ONES[tok] !== undefined ||
      SPOKEN_SCALES[tok] !== undefined ||
      tok === 'نیم'
    );
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === '|') {
      if (currentTokens.length > 0) {
        segments.push(currentTokens.join(' ').trim());
        currentTokens = [];
      }
      continue;
    }

    if (tok === 'و') {
      const prev = tokens[i - 1] || '';
      const next = tokens[i + 1] || '';
      const next2 = tokens[i + 2] || '';
      // If prev was a scale word (میلیون/هزار) AND next is pure number/scale followed by currency/scale -> keep together!
      const isWithinAmount =
        SPOKEN_SCALES[prev] !== undefined &&
        isNumberOrScale(next) &&
        (SPOKEN_SCALES[next2] !== undefined || /^(تومان|تومن|ریال|نیم)?$/.test(next2));

      // Also keep "دو و نیم" together
      const isHalfJoin = next === 'نیم' && isNumberOrScale(prev);

      if (isWithinAmount || isHalfJoin) {
        currentTokens.push(tok);
        continue;
      }

      // If previous segment already had price OR quantity, AND next starts a quantity or new item -> split!
      const prevStr = currentTokens.join(' ');
      const hasQtyOrPrice =
        /(?:تومان|ریال|هزار|میلیون|ملیون|\d+\s*(?:تا|عدد|متر|رول|بسته|دستگاه|حلقه))/.test(prevStr);
      const nextStartsNewQty =
        isNumberOrScale(next) &&
        /^(?:تا|عدد|دونه|متر|رول|بسته|جعبه|کارتن|دستگاه|حلقه|شاخه|جفت|کیلو)?$/.test(next2);

      if (hasQtyOrPrice || nextStartsNewQty) {
        if (currentTokens.length > 0) {
          segments.push(currentTokens.join(' ').trim());
          currentTokens = [];
        }
        continue;
      }
    }

    currentTokens.push(tok);
  }

  if (currentTokens.length > 0) {
    segments.push(currentTokens.join(' ').trim());
  }

  return segments.map((s) => s.trim()).filter(Boolean);
}

/**
 * Parses a single dictated item phrase like:
 * - "5 تا دوربین دام 2 مگاپیکسل دونه ای 1 میلیون و 200 هزار تومن"
 * - "دوتا هارد 4 ترابایت هر کدوم 5 میلیون"
 * - "کابل شبکه 100 متر متری 45 هزار"
 * - "دوربین بولت جمع کل 6 میلیون تومن" (3 عدد)
 */
export function parseSpokenInvoiceItems(
  rawText: string,
  itemsCatalog: ItemRecord[],
  priceSource: 'purchase' | 'sale' = 'purchase'
): DictatedInvoiceLine[] {
  const segments = splitSpokenInvoiceClauses(rawText);
  const parsedLines: DictatedInvoiceLine[] = [];

  for (const seg of segments) {
    let working = normalizePersianText(seg)
      .replace(/تومنی/g, 'تومان')
      .replace(/تومن/g, 'تومان')
      .replace(/([۰-۹0-9]+)[/٫]([۰-۹0-9]+)/g, '$1.$2')
      .replace(/^(?:اضافه\s*کن|بزن|بنویس|ثبت\s*کن|وارد\s*کن|بذار|اینم\s*بزن|یه|یک\s*ردیف)\s+/g, '')
      .trim();

    if (!working) continue;

    // Detect whether user specified total price vs unit price
    const isTotalPriceMode = /(?:جمع\s*کل|جمعش|کلش|باهم|با\s*هم|مجموعا)/.test(working);

    // 1) Extract price phrase & remove it from working text
    const { amountToman, matchedSpan } = parseSpokenAmountToman(working);
    if (matchedSpan) {
      working = working.replace(matchedSpan, ' ').replace(/\s+/g, ' ').trim();
    }

    // 2) Extract quantity & unit
    let quantity = 1;
    let unitName: string | undefined;

    const unitPattern = '(?:تا|عدد|دونه|متر|رول|بسته|جعبه|کارتن|دستگاه|حلقه|شاخه|جفت|کیلو|گرم|لیتر)';
    // Numeric quantity e.g. "5 تا دوربین" or "دوربین 5 عدد"
    const qtyNumRegex = new RegExp(`(?:^|\\s)(\\d+(?:\\.\\d+)?)\\s*(${unitPattern})?(?=\\s|$)`);
    const qtyWordRegex = new RegExp(
      `(?:^|\\s)(یه|یک|یدونه|یکی|دو|دوتا|سه|چهار|چار|چارتا|پنج|شش|شیش|هفت|هشت|نه|ده|یازده|دوازده|بیست|سی|چهل|پنجاه|صد)\\s*(${unitPattern})(?=\\s|$)`
    );

    const mWord = working.match(qtyWordRegex);
    const mNum = working.match(qtyNumRegex);

    if (mWord) {
      const qVal = SPOKEN_ONES[mWord[1]] || 1;
      quantity = qVal;
      unitName = mWord[2] === 'تا' || mWord[2] === 'دونه' ? 'عدد' : mWord[2];
      working = working.replace(mWord[0], ' ').replace(/\s+/g, ' ').trim();
    } else if (mNum) {
      // Only treat leading or unit-attached small number (< 10000) as quantity so model numbers like "2 مگاپیکسل" or "DG75" stay intact unless explicitly followed by a unit OR at very start
      const numVal = Number(mNum[1]);
      const hasUnit = Boolean(mNum[2]);
      const isAtStart = working.trim().startsWith(mNum[1]);
      const followedByResolution = new RegExp(`^\\s*${mNum[1]}\\s*(?:مگا|مگاپیکسل|ترا|ترابایت|گیگ|کانال|پورت|ولت|آمپر)`).test(working);
      if ((hasUnit || isAtStart) && !followedByResolution && numVal > 0 && numVal < 10000) {
        quantity = numVal;
        if (mNum[2]) {
          unitName = mNum[2] === 'تا' || mNum[2] === 'دونه' ? 'عدد' : mNum[2];
        }
        working = working.replace(mNum[0], ' ').replace(/\s+/g, ' ').trim();
      }
    }

    // Remove residual price/connector words from title
    let cleanTitle = working
      .replace(/\b(?:به\s*قیمت|با\s*قیمت|قیمت\s*واحد|قیمت|دونه\s*ای|دونه‌ای|هر\s*کدوم|هر\s*عدد|هر\s*تا|فی|مبلغ|متری|جمع\s*کل|جمعش|کلش|تومنی|تومان|تومن|ریال|با)\b/g, ' ')
      .replace(/^(?:یک|یه)\s+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanTitle || cleanTitle.length < 2) continue;

    const matchedItem = findBestItemMatch(cleanTitle, itemsCatalog);
    let unitPriceToman = amountToman;
    if (isTotalPriceMode && amountToman > 0 && quantity > 1) {
      unitPriceToman = Math.round(amountToman / quantity);
    }
    if (!unitPriceToman && matchedItem) {
      const fallbackIrr =
        priceSource === 'purchase' ? matchedItem.purchasePriceIrr : matchedItem.salePriceIrr;
      unitPriceToman = fallbackIrr ? Math.round(fallbackIrr / 10) : 0;
    }

    parsedLines.push({
      itemId: matchedItem?.id,
      title: matchedItem ? matchedItem.titleFa : cleanTitle,
      quantity,
      unitName: unitName || matchedItem?.unitNameFa || 'عدد',
      unitPriceToman: unitPriceToman || 0,
    });
  }

  return parsedLines;
}

// ---------------------------------------------------------------------------
// Main Command Interpreter (100% Offline + Online Enhancement)
// ---------------------------------------------------------------------------

export async function interpretVoiceCommand(
  rawTranscript: string,
  foundationData: FoundationDataResponse | null,
  currentMode: VoiceAssistantMode
): Promise<VoiceCommandExecutionPlan> {
  const norm = normalizePersianText(rawTranscript).trim();
  const strippedPolite = norm
    .replace(/^(?:سلام\s*)?(?:لطفا|بی\s*زحمت|میشه|میتونی|یه\s*لحظه|دستیار|مهرگان)\s+/g, '')
    .replace(/\s+(?:لطفا|بی\s*زحمت|ممنون|مرسی)$/g, '')
    .trim();

  const text = strippedPolite || norm;
  const parties = foundationData?.parties || [];
  const items = foundationData?.items || [];
  const warehouses = foundationData?.warehouses || [];

  // 1) Exit active invoice dictation mode
  if (
    currentMode !== 'IDLE' &&
    /^(?:خروج|خروج\s*از\s*حالت\s*(?:فاکتور|ثبت)|تموم\s*شد|تمام\s*شد|پایان\s*فاکتور|بستن\s*فاکتور|لغو\s*حالت\s*فاکتور)$/.test(
      text
    )
  ) {
    return {
      replyFa: 'از حالت ثبت صوتی اقلام فاکتور خارج شدیم. در خدمت شما هستم.',
      speakFa: 'از حالت فاکتور خارج شدیم.',
      nextMode: 'IDLE',
      handledOffline: true,
    };
  }

  // 2) Open Person Ledger command ("حساب فلان شخص رو بیار" / "صورتحساب آقای X")
  const ledgerTriggerMatch =
    text.match(
      /^(?:حساب|صورت\s*حساب|صورتحساب|گردش\s*حساب|مانده\s*حساب|پرونده|ریز\s*حساب)\s+(?:مالی\s+)?(.+?)(?:\s+(?:رو|را)?\s*(?:بیار|باز\s*کن|نشون\s*بده|نشان\s*بده|بده|نمایش\s*بده|چقدره|چند\s*هست|ببینم))?$/
    ) ||
    text.match(/^(.+?)\s+(?:رو|را)?\s*(?:حسابش|صورتحسابش|مانده\s*حسابش)\s*(?:رو)?\s*(?:بیار|باز\s*کن|نشون\s*بده)$/);

  if (ledgerTriggerMatch && !/(?:بانک|صندوق|کل|معین|تراز)/.test(ledgerTriggerMatch[1])) {
    const candidateName = ledgerTriggerMatch[1]
      .replace(/\s+(?:رو|را|بیار|باز\s*کن|نشون\s*بده|نشان\s*بده)$/g, '')
      .trim();

    if (candidateName.length >= 2) {
      const party = findBestPartyMatch(candidateName, parties);
      if (party) {
        const net = Number(party.transactionsSummary?.netBalanceIrr || 0);
        const absToman = Math.abs(Math.round(net / 10));
        const statusStr =
          net < 0
            ? `${format3Digit(absToman)} تومان بدهکار است`
            : net > 0
            ? `${format3Digit(absToman)} تومان بستانکار است`
            : 'حساب تسویه کامل است';

        return {
          replyFa: `دفتر معین و صورتحساب «${party.fullName}» (${party.partyCode}) باز شد.\nوضعیت مالی: **${statusStr}**.`,
          speakFa: `حساب ${party.fullName} باز شد. ${statusStr}.`,
          navigateTab: 'PARTIES',
          partyAction: { action: 'OPEN_LEDGER', partyId: party.id },
          handledOffline: true,
        };
      }

      return {
        replyFa: `شخصی با نام «${candidateName}» در لیست اشخاص ثبت نشده است. صفحه اشخاص با جستجوی این نام باز شد.`,
        speakFa: `شخصی با نام ${candidateName} پیدا نشد. صفحه اشخاص را باز کردم.`,
        navigateTab: 'PARTIES',
        partyAction: { action: 'SEARCH', query: candidateName },
        handledOffline: true,
      };
    }
  }

  // 3) Purchase Invoice Start OR Live Purchase Dictation Mode
  const startsPurchaseInvoice =
    /(?:فاکتور\s*خرید\s*(?:جدید)?|خرید\s*جدید)/.test(text) &&
    (/(?:بزن|باز\s*کن|جدید|شروع|ثبت|ایجاد|برو|بنویس|بساز)/.test(text) || /^فاکتور\s*خرید/.test(text));

  if (startsPurchaseInvoice) {
    // Also inspect if user included supplier or items in the exact same utterance!
    let remainder = text
      .replace(/^.*?(?:فاکتور\s*خرید\s*(?:جدید)?|خرید\s*جدید)\s*(?:جدید|بزن|باز\s*کن|شروع\s*کن|ثبت\s*کن|ایجاد\s*کن|برو|بنویس|بساز)?\s*/i, '')
      .trim();

    let supplier: PartyRecord | null = null;
    let supplierNameExtracted: string | undefined;

    const supMatch = remainder.match(
      /(?:فروشنده|تامین\s*کننده|تأمین\s*کننده|از|برای)\s+([^\d]+?)(?=\s+(?:با|شامل|اقلام|انبار|شماره|\d|دوتا|سه|چهار|پنج|یه|یک|قیمت)|$)/
    );
    if (supMatch) {
      supplierNameExtracted = supMatch[1].trim();
      supplier = findBestPartyMatch(supplierNameExtracted, parties, 'SUPPLIER');
      remainder = remainder.replace(supMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }

    const inlineItems = remainder ? parseSpokenInvoiceItems(remainder, items, 'purchase') : [];

    return {
      replyFa:
        inlineItems.length > 0
          ? `فرم فاکتور خرید باز شد${supplier ? ` (فروشنده: ${supplier.fullName})` : supplierNameExtracted ? ` (فروشنده: ${supplierNameExtracted})` : ''} و ${inlineItems.length} ردیف کالا اضافه شد. می‌توانید اقلام بعدی را بگویید یا بگویید «ثبت کن».`
          : `فرم فاکتور خرید جدید باز شد و حالت دیکته صوتی فعال است. هر کالا را با تعداد و قیمت بگویید (مثلاً: «۵ تا دوربین دام دونه‌ای ۱ میلیون تومن»).`,
      speakFa:
        inlineItems.length > 0
          ? `فاکتور خرید باز شد و ${inlineItems.length} قلم ثبت شد. ادامه بدهید یا بگویید ثبت کن.`
          : `فاکتور خرید جدید باز شد. اقلام فاکتور را بفرمایید.`,
      nextMode: 'PURCHASE_INVOICE',
      navigateTab: 'PURCHASES',
      navigateSubTab: 'CREATE_INVOICE',
      purchaseDirective: {
        action: 'OPEN_CREATE',
        supplierId: supplier?.id,
        supplierName: supplier?.fullName || supplierNameExtracted,
        items: inlineItems.length > 0 ? inlineItems : undefined,
      },
      handledOffline: true,
    };
  }

  // 4) Sales Invoice Start (Note: check Mehregan Dedicated Invoice first!)
  if (/(?:فاکتور\s*اختصاصی|فاکتورا|فاکتور\s*مهرگان|فاکتور\s*دوربین)/.test(text)) {
    return {
      replyFa: 'افزونه فاکتور اختصاصی مهرگان (صنف دوربین مداربسته) باز شد.',
      speakFa: 'فاکتور اختصاصی مهرگان باز شد.',
      navigateTab: 'MEHREGAN_DEDICATED_INVOICE',
      handledOffline: true,
    };
  }

  const startsSalesInvoice =
    /(?:فاکتور\s*فروش\s*(?:جدید)?|فروش\s*سریع|صندوق\s*فروش)/.test(text) &&
    (/(?:بزن|باز\s*کن|جدید|شروع|ثبت|ایجاد|برو|بنویس)/.test(text) || /^(?:فاکتور\s*فروش|فروش\s*سریع)/.test(text));

  if (startsSalesInvoice) {
    let remainder = text
      .replace(/^.*?(?:فاکتور\s*فروش\s*(?:جدید)?|فروش\s*سریع|صندوق\s*فروش)\s*(?:جدید|بزن|باز\s*کن|شروع\s*کن|ثبت\s*کن|ایجاد\s*کن|برو|بنویس)?\s*/i, '')
      .trim();

    let customer: PartyRecord | null = null;
    let customerNameExtracted: string | undefined;
    const custMatch = remainder.match(
      /(?:مشتری|برای|به\s*نام)\s+([^\d]+?)(?=\s+(?:با|شامل|اقلام|\d|دوتا|سه|چهار|پنج|یه|یک|قیمت)|$)/
    );
    if (custMatch) {
      customerNameExtracted = custMatch[1].trim();
      customer = findBestPartyMatch(customerNameExtracted, parties, 'CUSTOMER');
      remainder = remainder.replace(custMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }

    const inlineItems = remainder ? parseSpokenInvoiceItems(remainder, items, 'sale') : [];

    return {
      replyFa:
        inlineItems.length > 0
          ? `صفحه فروش سریع باز شد${customer ? ` (مشتری: ${customer.fullName})` : ''} و ${inlineItems.length} قلم کالا اضافه شد. می‌توانید ادامه دهید یا بگویید «ثبت کن».`
          : `صفحه فروش سریع و صدور فاکتور فروش باز شد و حالت دیکته صوتی فعال است. اقلام فروش را بفرمایید.`,
      speakFa:
        inlineItems.length > 0
          ? `فاکتور فروش باز شد و ${inlineItems.length} قلم اضافه شد.`
          : `فاکتور فروش جدید باز شد. اقلام را بفرمایید.`,
      nextMode: 'SALES_INVOICE',
      navigateTab: 'SALES',
      navigateSubTab: 'QUICK_POS',
      salesDirective: {
        action: 'OPEN_POS',
        customerId: customer?.id,
        customerName: customer?.fullName || customerNameExtracted,
        items: inlineItems.length > 0 ? inlineItems : undefined,
      },
      handledOffline: true,
    };
  }

  // 5) Check Active Invoice Dictation Context (PURCHASE_INVOICE or SALES_INVOICE)
  // Allow explicit global navigations / queries to break out even while in invoice mode!
  const looksLikeGlobalNavOrQuery =
    /(?:^|\s)(?:داشبورد|صفحه\s*اصلی|اسکن\s*فاکتور|اسکن\s*عکس|جستجوی|پشتیبان|بکاپ|بک\s*آپ|تنظیمات|دفتر\s*(?:روزنامه|کل)|تراز\s*آزمایشی|سند\s*افتتاحیه|چک\s*ها|موجودی\s*بانک)(?:\s|$)/.test(
      text
    );

  if (currentMode === 'PURCHASE_INVOICE' && !looksLikeGlobalNavOrQuery) {
    return handlePurchaseInvoiceContextUtterance(text, parties, items, warehouses);
  }

  if (currentMode === 'SALES_INVOICE' && !looksLikeGlobalNavOrQuery) {
    return handleSalesInvoiceContextUtterance(text, parties, items, warehouses);
  }

  // 6) App-Wide Modals & System Utilities
  if (/(?:اسکن\s*(?:فاکتور|سند|عکس|تصویر)|عکس\s*فاکتور|تبدیل\s*عکس\s*به\s*فاکتور)/.test(text)) {
    return {
      replyFa: 'اسکنر هوشمند اسناد و فاکتورها باز شد.',
      speakFa: 'اسکنر هوشمند فاکتور باز شد.',
      openModal: 'AI_SCANNER',
      handledOffline: true,
    };
  }

  if (/(?:پشتیبان\s*گیری|فایل\s*پشتیبان|بکاپ|بک\s*اپ|بک\s*آپ|ذخیره\s*دیتابیس|دانلود\s*دیتابیس)/.test(text)) {
    return {
      replyFa: 'در حال آماده‌سازی و دانلود فایل پشتیبان کامل دیتابیس (JSON)...',
      speakFa: 'فایل پشتیبان دیتابیس در حال دانلود است.',
      openModal: 'DOWNLOAD_BACKUP',
      handledOffline: true,
    };
  }

  if (/(?:جستجوی\s*سراسری|سرچ\s*کن|جستجو\s*باز\s*کن)/.test(text)) {
    return {
      replyFa: 'پنجره جستجوی سراسری باز شد.',
      speakFa: 'جستجوی سراسری باز شد.',
      openModal: 'GLOBAL_SEARCH',
      handledOffline: true,
    };
  }

  // 7) Comprehensive App Navigation (All Modules & Sub-tabs)
  const navMatch = detectOfflineNavigation(text);
  if (navMatch) {
    return {
      replyFa: `صفحه «${navMatch.labelFa}» باز شد.`,
      speakFa: `${navMatch.labelFa} باز شد.`,
      navigateTab: navMatch.tab,
      navigateSubTab: navMatch.subTab,
      partyAction: navMatch.partyOpenCreate ? { action: 'OPEN_CREATE' } : undefined,
      openModal: navMatch.newItemModal ? 'NEW_ITEM' : undefined,
      handledOffline: true,
    };
  }

  // 8) Local Offline Financial Engine (`agentEngine.ts`: expenses, receipts, payments, journal, queries)
  const offlineAgent = processAgentCommand(rawTranscript, foundationData);
  if (offlineAgent.intent !== 'GENERAL_CHAT') {
    return {
      replyFa: offlineAgent.text,
      speakFa: offlineAgent.text.replace(/[*#_`~]/g, '').split('\n')[0],
      navigateTab: offlineAgent.cardAction?.navigateTab as WorkspaceTab | undefined,
      agentResult: offlineAgent,
      handledOffline: true,
    };
  }

  // 9) Online Gemini AI Fallback (when online + server key exists)
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const onlineResult = await processAgentCommandOnline(rawTranscript, foundationData);
      if (onlineResult && onlineResult.intent !== 'GENERAL_CHAT') {
        return {
          replyFa: onlineResult.text,
          speakFa: onlineResult.text.replace(/[*#_`~]/g, '').split('\n')[0],
          navigateTab: onlineResult.cardAction?.navigateTab as WorkspaceTab | undefined,
          agentResult: onlineResult,
          handledOffline: false,
        };
      }
      if (onlineResult?.text && !/خطای|عدم تنظیم|پشتیبانی/.test(onlineResult.text)) {
        return {
          replyFa: onlineResult.text,
          speakFa: onlineResult.text.replace(/[*#_`~]/g, '').split('\n')[0],
          agentResult: onlineResult,
          handledOffline: false,
        };
      }
    } catch {
      // ignore and fall through to clean offline help
    }
  }

  return {
    replyFa:
      'دستور کامل متوجه نشدم. می‌توانید بگویید:\n• «حساب آقای [نام] رو بیار»\n• «یه فاکتور خرید جدید بزن»\n• «۵۰۰ هزار تومان هزینه پیک»\n• «دریافت ۲ میلیون از [نام]»\n• «برو تراز آزمایشی / سند افتتاحیه / اسکن فاکتور / بکاپ»',
    speakFa: 'متوجه نشدم. می‌توانید بگویید حساب فلانی رو بیار یا یک فاکتور خرید جدید بزن.',
    handledOffline: true,
  };
}

function handlePurchaseInvoiceContextUtterance(
  text: string,
  parties: PartyRecord[],
  items: ItemRecord[],
  warehouses: Array<{ id: number; titleFa: string }>
): VoiceCommandExecutionPlan {
  // 1) Submit invoice
  if (/^(?:ثبت\s*کن|ثبت\s*نهایی|ذخیره\s*کن|تایید\s*و\s*ثبت|فاکتور\s*رو\s*ثبت\s*کن|ببند\s*فاکتور\s*رو|تمام|ثبت)$/.test(text)) {
    return {
      replyFa: 'در حال ثبت نهایی فاکتور خرید در سیستم و صدور رسید انبار...',
      speakFa: 'در حال ثبت نهایی فاکتور خرید.',
      nextMode: 'IDLE',
      navigateTab: 'PURCHASES',
      navigateSubTab: 'CREATE_INVOICE',
      purchaseDirective: { action: 'SUBMIT' },
      handledOffline: true,
    };
  }

  // 2) Clear all lines
  if (/(?:پاک\s*کن\s*همه|همه\s*(?:اقلام|ردیف\s*ها)\s*رو\s*(?:پاک|حذف)\s*کن|خالی\s*کن)/.test(text)) {
    return {
      replyFa: 'اقلام فاکتور خرید بازنشانی شدند.',
      speakFa: 'اقلام فاکتور پاک شد.',
      nextMode: 'PURCHASE_INVOICE',
      purchaseDirective: { action: 'CLEAR_LINES' },
      handledOffline: true,
    };
  }

  // 3) Remove last or numbered line
  const removeMatch = text.match(
    /(?:حذف|پاک)\s*(?:کن)?\s*(?:ردیف|آیتم|سطر)\s*(آخر|اخری|آخری|\d+|یک|اول|دو|دوم|سه|سوم|چهار|چهارم|پنج|پنجم)|(?:ردیف|آیتم|سطر)\s*(آخر|اخری|آخری|\d+|یک|اول|دو|دوم|سه|سوم)\s*(?:رو|را)?\s*(?:حذف|پاک)\s*کن/
  );
  if (removeMatch) {
    const token = (removeMatch[1] || removeMatch[2] || 'آخر').trim();
    const ordMap: Record<string, number> = {
      یک: 0,
      اول: 0,
      دو: 1,
      دوم: 1,
      سه: 2,
      سوم: 2,
      چهار: 3,
      چهارم: 3,
      پنج: 4,
      پنجم: 4,
    };
    let lineIndex = -1;
    if (/^\d+$/.test(token)) lineIndex = Math.max(0, Number(token) - 1);
    else if (ordMap[token] !== undefined) lineIndex = ordMap[token];

    return {
      replyFa: lineIndex === -1 ? 'آخرین ردیف از فاکتور خرید حذف شد.' : `ردیف شماره ${lineIndex + 1} حذف شد.`,
      speakFa: lineIndex === -1 ? 'ردیف آخر حذف شد.' : `ردیف ${lineIndex + 1} حذف شد.`,
      nextMode: 'PURCHASE_INVOICE',
      purchaseDirective: { action: 'REMOVE_LINE', lineIndex },
      handledOffline: true,
    };
  }

  // 4) Set Supplier
  const supMatch = text.match(/^(?:فروشنده|تامین\s*کننده|تأمین\s*کننده|طرف\s*حساب|از\s*شرکت)\s+(.+)$/);
  if (supMatch) {
    const q = supMatch[1].trim();
    const found = findBestPartyMatch(q, parties, 'SUPPLIER');
    return {
      replyFa: found
        ? `تأمین‌کننده فاکتور روی «${found.fullName}» تنظیم شد.`
        : `تأمین‌کننده «${q}» انتخاب/ایجاد می‌شود.`,
      speakFa: found ? `فروشنده ${found.fullName} انتخاب شد.` : `فروشنده ${q} تنظیم شد.`,
      nextMode: 'PURCHASE_INVOICE',
      purchaseDirective: {
        action: 'SET_SUPPLIER',
        supplierId: found?.id,
        supplierName: found?.fullName || q,
      },
      handledOffline: true,
    };
  }

  // 5) Set Warehouse
  const whMatch = text.match(/^(?:انبار|مقصد)\s+(.+)$/);
  if (whMatch) {
    const q = whMatch[1].trim();
    const foundWh = warehouses.find((w) =>
      normalizePersianText(w.titleFa).includes(q)
    );
    if (foundWh) {
      return {
        replyFa: `انبار مقصد روی «${foundWh.titleFa}» تنظیم شد.`,
        speakFa: `انبار ${foundWh.titleFa} انتخاب شد.`,
        nextMode: 'PURCHASE_INVOICE',
        purchaseDirective: { action: 'SET_WAREHOUSE', warehouseId: foundWh.id },
        handledOffline: true,
      };
    }
  }

  // 6) Freight / Discount / Invoice number / Notes metadata
  if (/^(?:تخفیف|هزینه\s*حمل|کرایه|شماره\s*فاکتور|توضیحات)/.test(text)) {
    const { amountToman } = parseSpokenAmountToman(text);
    if (/^(?:هزینه\s*حمل|کرایه)/.test(text) && amountToman > 0) {
      return {
        replyFa: `هزینه حمل و نقل برابر با ${format3Digit(amountToman)} تومان ثبت شد.`,
        speakFa: `هزینه حمل ${format3Digit(amountToman)} تومان ثبت شد.`,
        nextMode: 'PURCHASE_INVOICE',
        purchaseDirective: { action: 'SET_META', freightToman: amountToman },
        handledOffline: true,
      };
    }
    if (/^تخفیف/.test(text) && amountToman > 0) {
      const isLastLine = /(?:ردیف\s*آخر|آخری)/.test(text);
      return {
        replyFa: isLastLine
          ? `تخفیف ردیف آخر به مبلغ ${format3Digit(amountToman)} تومان ثبت شد.`
          : `تخفیف کل فاکتور به مبلغ ${format3Digit(amountToman)} تومان اعمال شد.`,
        speakFa: `تخفیف ${format3Digit(amountToman)} تومان ثبت شد.`,
        nextMode: 'PURCHASE_INVOICE',
        purchaseDirective: isLastLine
          ? { action: 'SET_META', lineDiscountToman: amountToman }
          : { action: 'SET_META', globalDiscountToman: amountToman },
        handledOffline: true,
      };
    }
    const invNumMatch = text.match(/^شماره\s*فاکتور\s+(.+)$/);
    if (invNumMatch) {
      return {
        replyFa: `شماره فاکتور فروشنده روی «${invNumMatch[1].trim()}» تنظیم شد.`,
        speakFa: `شماره فاکتور ثبت شد.`,
        nextMode: 'PURCHASE_INVOICE',
        purchaseDirective: { action: 'SET_META', supplierInvoiceNumber: invNumMatch[1].trim() },
        handledOffline: true,
      };
    }
    const noteMatch = text.match(/^توضیحات\s+(.+)$/);
    if (noteMatch) {
      return {
        replyFa: `توضیحات فاکتور ثبت شد.`,
        speakFa: `توضیحات ثبت شد.`,
        nextMode: 'PURCHASE_INVOICE',
        purchaseDirective: { action: 'SET_META', notesFa: noteMatch[1].trim() },
        handledOffline: true,
      };
    }
  }

  // 7) Parse dictated item line(s)
  const parsedItems = parseSpokenInvoiceItems(text, items, 'purchase');
  if (parsedItems.length > 0) {
    const summary = parsedItems
      .map(
        (it) =>
          `${it.quantity} ${it.unitName || 'عدد'} ${it.title}${
            it.unitPriceToman ? ` (فی ${format3Digit(it.unitPriceToman)} تومن)` : ''
          }`
      )
      .join(' و ');

    return {
      replyFa: `به فاکتور خرید اضافه شد:\n• ${summary}`,
      speakFa: `${parsedItems.length === 1 ? summary : `${parsedItems.length} قلم`} اضافه شد.`,
      nextMode: 'PURCHASE_INVOICE',
      navigateTab: 'PURCHASES',
      navigateSubTab: 'CREATE_INVOICE',
      purchaseDirective: { action: 'ADD_ITEMS', items: parsedItems },
      handledOffline: true,
    };
  }

  return {
    replyFa:
      'متوجه قلم کالا نشدم. مثال: «۵ تا دوربین دام دونه‌ای ۱ میلیون تومن»، «فروشنده شرکت پارس»، «ردیف آخر رو حذف کن» یا «ثبت کن».',
    speakFa: 'متوجه نشدم. نام کالا، تعداد و قیمت را بفرمایید یا بگویید ثبت کن.',
    nextMode: 'PURCHASE_INVOICE',
    handledOffline: true,
  };
}

function handleSalesInvoiceContextUtterance(
  text: string,
  parties: PartyRecord[],
  items: ItemRecord[],
  warehouses: Array<{ id: number; titleFa: string }>
): VoiceCommandExecutionPlan {
  if (/^(?:ثبت\s*کن|ثبت\s*نهایی|ذخیره\s*کن|تسویه\s*کن|صدور\s*فاکتور|تمام|ثبت)$/.test(text)) {
    return {
      replyFa: 'در حال ثبت نهایی فاکتور فروش...',
      speakFa: 'در حال ثبت فاکتور فروش.',
      nextMode: 'IDLE',
      navigateTab: 'SALES',
      navigateSubTab: 'QUICK_POS',
      salesDirective: { action: 'SUBMIT' },
      handledOffline: true,
    };
  }

  if (/(?:پاک\s*کن\s*همه|خالی\s*کن)/.test(text)) {
    return {
      replyFa: 'سبد فاکتور فروش خالی شد.',
      speakFa: 'سبد فروش خالی شد.',
      nextMode: 'SALES_INVOICE',
      salesDirective: { action: 'CLEAR_LINES' },
      handledOffline: true,
    };
  }

  const removeMatch = text.match(/(?:حذف|پاک)\s*(?:کن)?\s*(?:ردیف|آیتم)\s*(آخر|\d+)/);
  if (removeMatch) {
    const idx = removeMatch[1] === 'آخر' ? -1 : Math.max(0, Number(removeMatch[1]) - 1);
    return {
      replyFa: idx === -1 ? 'ردیف آخر از فاکتور فروش حذف شد.' : `ردیف ${idx + 1} حذف شد.`,
      speakFa: idx === -1 ? 'ردیف آخر حذف شد.' : `ردیف ${idx + 1} حذف شد.`,
      nextMode: 'SALES_INVOICE',
      salesDirective: { action: 'REMOVE_LINE', lineIndex: idx },
      handledOffline: true,
    };
  }

  const custMatch = text.match(/^(?:مشتری|خریدار|به\s*نام)\s+(.+)$/);
  if (custMatch) {
    const q = custMatch[1].trim();
    const found = findBestPartyMatch(q, parties, 'CUSTOMER');
    return {
      replyFa: found ? `مشتری روی «${found.fullName}» تنظیم شد.` : `مشتری «${q}» انتخاب/ثبت می‌شود.`,
      speakFa: found ? `مشتری ${found.fullName} انتخاب شد.` : `مشتری ${q} تنظیم شد.`,
      nextMode: 'SALES_INVOICE',
      salesDirective: {
        action: 'SET_CUSTOMER',
        customerId: found?.id,
        customerName: found?.fullName || q,
      },
      handledOffline: true,
    };
  }

  if (/^(?:پرداخت|روش\s*پرداخت|کارتخوان|نقدی|کارت\s*به\s*کارت|نسیه)/.test(text)) {
    let method: SalesInvoiceVoiceDirective['paymentMethod'] = 'POS';
    if (/نقد/.test(text)) method = 'CASH';
    else if (/کارت\s*به\s*کارت/.test(text)) method = 'CARD_TO_CARD';
    else if (/حواله|انتقال/.test(text)) method = 'BANK_TRANSFER';
    else if (/نسیه|بدهی/.test(text)) method = 'CREDIT_ARREARS';
    const { amountToman } = parseSpokenAmountToman(text);
    return {
      replyFa: `روش پرداخت روی «${method === 'CASH' ? 'نقدی' : method === 'CARD_TO_CARD' ? 'کارت به کارت' : method === 'CREDIT_ARREARS' ? 'نسیه' : 'کارتخوان'}» تنظیم شد.`,
      speakFa: 'روش پرداخت تنظیم شد.',
      nextMode: 'SALES_INVOICE',
      salesDirective: {
        action: 'SET_PAYMENT',
        paymentMethod: method,
        paidAmountToman: amountToman > 0 ? amountToman : undefined,
      },
      handledOffline: true,
    };
  }

  const parsedItems = parseSpokenInvoiceItems(text, items, 'sale');
  if (parsedItems.length > 0) {
    const summary = parsedItems
      .map(
        (it) =>
          `${it.quantity} ${it.unitName || 'عدد'} ${it.title}${
            it.unitPriceToman ? ` (فی ${format3Digit(it.unitPriceToman)} تومن)` : ''
          }`
      )
      .join(' و ');
    return {
      replyFa: `به فاکتور فروش اضافه شد:\n• ${summary}`,
      speakFa: `${parsedItems.length === 1 ? summary : `${parsedItems.length} قلم`} به فاکتور فروش اضافه شد.`,
      nextMode: 'SALES_INVOICE',
      navigateTab: 'SALES',
      navigateSubTab: 'QUICK_POS',
      salesDirective: { action: 'ADD_ITEMS', items: parsedItems },
      handledOffline: true,
    };
  }

  const whMatch = text.match(/^انبار\s+(.+)$/);
  if (whMatch) {
    const q = whMatch[1].trim();
    const foundWh = warehouses.find((w) => normalizePersianText(w.titleFa).includes(q));
    if (foundWh) {
      return {
        replyFa: `انبار مبدأ روی «${foundWh.titleFa}» تنظیم شد.`,
        speakFa: `انبار ${foundWh.titleFa} انتخاب شد.`,
        nextMode: 'SALES_INVOICE',
        salesDirective: { action: 'SET_WAREHOUSE', warehouseId: foundWh.id },
        handledOffline: true,
      };
    }
  }

  return {
    replyFa: 'متوجه قلم کالا نشدم. نام کالا، تعداد و قیمت را بفرمایید یا بگویید «ثبت کن».',
    speakFa: 'متوجه نشدم. کالا و تعداد را بفرمایید.',
    nextMode: 'SALES_INVOICE',
    handledOffline: true,
  };
}

function detectOfflineNavigation(text: string): {
  tab: WorkspaceTab;
  subTab?: string;
  labelFa: string;
  partyOpenCreate?: boolean;
  newItemModal?: boolean;
} | null {
  const wantsNav =
    /(?:برو|باز\s*کن|نشون\s*بده|نشان\s*بده|بیار|صفحه|بخش|منو|تایپ|مشاهده|لیست|مدیریت)/.test(text) ||
    text.split(/\s+/).length <= 4;

  if (!wantsNav) return null;

  // Accounting sub-tabs
  if (/سند\s*افتتاحیه/.test(text)) return { tab: 'ACCOUNTING', subTab: 'OPENING_BALANCE', labelFa: 'سند افتتاحیه حسابداری' };
  if (/تراز\s*آزمایشی/.test(text)) return { tab: 'ACCOUNTING', subTab: 'TRIAL_BALANCE', labelFa: 'تراز آزمایشی' };
  if (/دفتر\s*روزنامه/.test(text)) return { tab: 'ACCOUNTING', subTab: 'JOURNAL', labelFa: 'دفتر روزنامه' };
  if (/دفتر\s*کل/.test(text)) return { tab: 'ACCOUNTING', subTab: 'GENERAL_LEDGER', labelFa: 'دفتر کل حسابداری' };
  if (/سود\s*و\s*زیان/.test(text)) return { tab: 'ACCOUNTING', subTab: 'PROFITABILITY', labelFa: 'سود و زیان و ترازنامه' };
  if (/کدینگ|سرفصل/.test(text)) return { tab: 'ACCOUNTING', subTab: 'CHART', labelFa: 'کدینگ حساب‌ها' };
  if (/سند\s*حسابداری|اسناد\s*حسابداری|ثبت\s*سند/.test(text)) return { tab: 'ACCOUNTING', subTab: 'DOCUMENTS', labelFa: 'اسناد حسابداری' };
  if (/مراکز\s*هزینه/.test(text)) return { tab: 'ACCOUNTING', subTab: 'COST_CENTERS', labelFa: 'مراکز هزینه' };
  if (/دارایی\s*ثابت/.test(text)) return { tab: 'ACCOUNTING', subTab: 'FIXED_ASSETS', labelFa: 'دارایی‌های ثابت' };
  if (/دوره\s*مالی/.test(text)) return { tab: 'ACCOUNTING', subTab: 'FISCAL_PERIODS', labelFa: 'دوره‌های مالی' };
  if (/حسابداری/.test(text)) return { tab: 'ACCOUNTING', subTab: 'DOCUMENTS', labelFa: 'حسابداری دوبل و دفاتر' };

  // Treasury sub-tabs
  if (/چک\s*(?:ها|های)?/.test(text)) return { tab: 'TREASURY', subTab: 'CHEQUES', labelFa: 'مدیریت چک‌ها' };
  if (/اقساط|قسط/.test(text)) return { tab: 'TREASURY', subTab: 'INSTALLMENTS', labelFa: 'مدیریت اقساط' };
  if (/لیست\s*هزینه|ثبت\s*هزینه|هزینه\s*های\s*جاری|بخش\s*هزینه/.test(text)) return { tab: 'TREASURY', subTab: 'EXPENSES', labelFa: 'هزینه‌های جاری' };
  if (/تراکنش\s*ها|دریافت\s*و\s*پرداخت/.test(text)) return { tab: 'TREASURY', subTab: 'TRANSACTIONS', labelFa: 'تراکنش‌های بانکی و صندوق' };
  if (/خزانه|بانک\s*ها|صندوق\s*ها/.test(text)) return { tab: 'TREASURY', subTab: 'OVERVIEW', labelFa: 'خزانه‌داری و نقدینگی' };

  // Purchases sub-tabs
  if (/لیست\s*(?:فاکتور\s*)?خرید|فاکتور\s*های\s*خرید/.test(text)) return { tab: 'PURCHASES', subTab: 'INVOICES', labelFa: 'لیست فاکتورهای خرید' };
  if (/پیش\s*فاکتور\s*خرید/.test(text)) return { tab: 'PURCHASES', subTab: 'PROFORMAS', labelFa: 'پیش‌فاکتورهای خرید' };
  if (/تسویه\s*(?:بدهی|خرید)/.test(text)) return { tab: 'PURCHASES', subTab: 'PAYMENTS_DEBT', labelFa: 'تسویه بدهی خریدها' };
  if (/مرجوعی\s*خرید/.test(text)) return { tab: 'PURCHASES', subTab: 'RETURNS', labelFa: 'مرجوعی خرید' };
  if (/سربار|بهای\s*تمام\s*شده/.test(text)) return { tab: 'PURCHASES', subTab: 'LANDED_COST_ENGINE', labelFa: 'محاسبه‌گر سربار خرید' };
  if (/بخش\s*خرید|خرید\s*و\s*تدارکات|صفحه\s*خرید/.test(text)) return { tab: 'PURCHASES', subTab: 'INVOICES', labelFa: 'خرید و تدارکات' };

  // Sales sub-tabs
  if (/پیش\s*فاکتور\s*(?:فروش)?/.test(text)) return { tab: 'SALES', subTab: 'PROFORMAS', labelFa: 'پیش‌فاکتورهای فروش' };
  if (/مرجوعی\s*فروش/.test(text)) return { tab: 'SALES', subTab: 'RETURNS', labelFa: 'مرجوعی فروش' };
  if (/لیست\s*(?:فاکتور\s*)?فروش|فاکتور\s*های\s*فروش/.test(text)) return { tab: 'SALES', subTab: 'INVOICES', labelFa: 'لیست فاکتورهای فروش' };
  if (/فروش\s*و\s*فاکتور|صفحه\s*فروش|صندوق/.test(text)) return { tab: 'SALES', subTab: 'QUICK_POS', labelFa: 'فروش و صدور فاکتور' };

  // Inventory sub-tabs
  if (/تعریف\s*کالا|کالای\s*جدید|افزودن\s*کالا/.test(text)) return { tab: 'INVENTORY', subTab: 'ITEMS', labelFa: 'تعریف کالای جدید', newItemModal: true };
  if (/کاردکس/.test(text)) return { tab: 'INVENTORY', subTab: 'KARDEX', labelFa: 'کاردکس کالاها' };
  if (/اسناد\s*انبار|رسید\s*انبار|حواله/.test(text)) return { tab: 'INVENTORY', subTab: 'DOCUMENTS', labelFa: 'اسناد انبار' };
  if (/سریال\s*کالا/.test(text)) return { tab: 'INVENTORY', subTab: 'SERIALS', labelFa: 'رهگیری سریال کالا' };
  if (/انتقال\s*انبار/.test(text)) return { tab: 'INVENTORY', subTab: 'TRANSFERS', labelFa: 'انتقال بین انبارها' };
  if (/انبار|کالاها|موجودی\s*کل/.test(text)) return { tab: 'INVENTORY', subTab: 'ITEMS', labelFa: 'انبارداری و کالاها' };

  // Parties
  if (/تعریف\s*شخص|شخص\s*جدید|مشتری\s*جدید|فروشنده\s*جدید/.test(text)) {
    return { tab: 'PARTIES', labelFa: 'ثبت شخص جدید', partyOpenCreate: true };
  }
  if (/اشخاص|مشتریان|تامین\s*کنندگان|طرف\s*حساب\s*ها/.test(text)) {
    return { tab: 'PARTIES', labelFa: 'اشخاص و مشتریان' };
  }

  // Other Modules
  if (/نصب|پروژه\s*ها|تکنسین|نصاب/.test(text)) return { tab: 'INSTALLATION', labelFa: 'پروژه‌ها و خدمات نصب' };
  if (/تنظیمات|سلامت\s*سیستم/.test(text)) return { tab: 'SETTINGS_HEALTH', labelFa: 'تنظیمات و سلامت سیستم' };
  if (/کاربران|پرسنل/.test(text)) return { tab: 'USERS', labelFa: 'مدیریت کاربران' };
  if (/نقش\s*ها|دسترسی\s*ها/.test(text)) return { tab: 'RBAC', labelFa: 'سطوح دسترسی' };
  if (/لاگ|ممیزی|رویدادها/.test(text)) return { tab: 'AUDIT', labelFa: 'لاگ ممیزی' };
  if (/داشبورد|صفحه\s*اصلی|خانه/.test(text)) return { tab: 'DASHBOARD', labelFa: 'داشبورد مدیریتی' };

  return null;
}
