export interface ParsedOcrDocument {
  documentType: 'purchase_invoice' | 'sales_invoice' | 'expense_receipt' | 'bank_transfer' | 'cheque' | 'general_document';
  recommendedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_EXPENSE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REVIEW_ONLY';
  title: string;
  summary: string;
  partyName: string;
  partyPhone: string;
  documentNumber: string;
  documentDate: string;
  items: Array<{
    title: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  totalAmount: number;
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
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .replace(/٬/g, ',');

  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(PERSIAN_DIGITS[i], 'g'), String(i));
    out = out.replace(new RegExp(ARABIC_DIGITS[i], 'g'), String(i));
  }
  return out;
}

function parseAmountToken(token: string): number {
  const cleaned = normalizePersianText(token).replace(/[,.\s/\\_-]/g, '');
  if (!/^\d+$/.test(cleaned)) return 0;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : 0;
}

function extractNumbersFromLine(line: string): number[] {
  const norm = normalizePersianText(line);
  // Match formatted numbers like 1,250,000 or plain numbers (including single-digit quantities)
  const matches = norm.match(/\d{1,3}(?:[,.\s]\d{3})+|\d+/g) || [];
  return matches
    .map((m) => parseAmountToken(m))
    .filter((n) => n > 0 && n < 1000000000000);
}

export function parsePersianDocumentText(rawOcrText: string): ParsedOcrDocument {
  const normText = normalizePersianText(rawOcrText || '');
  const lines = normText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const joinedLower = normText.toLowerCase();

  // 1. Detect Rial vs Toman
  const mentionsRial = /ریال|rial|irr/i.test(normText);
  const mentionsToman = /تومان|تومن|toman|irt/i.test(normText);
  const convertRialToToman = mentionsRial && !mentionsToman;

  const toToman = (val: number): number => {
    if (!val || val <= 0) return 0;
    if (convertRialToToman && val >= 1000) {
      return Math.round(val / 10);
    }
    return val;
  };

  // 2. Detect document type and recommended action
  let documentType: ParsedOcrDocument['documentType'] = 'purchase_invoice';
  let recommendedAction: ParsedOcrDocument['recommendedAction'] = 'REGISTER_PURCHASE';
  let title = 'سند مالی (استخراج محلی OCR)';

  const isBankReceipt = /تراکنش|کارتخوان|پوز|pos|پیگیری|شبا|بانک|ملت|ملی|صادرات|تجارت|سامان|پاسارگاد|سپه|پارسیان|واریز|کارت به کارت|مبلغ تراکنش/i.test(normText);
  const isCheque = /چک|صیاد|صیادی|در وجه|حواله کرد/i.test(normText);
  const isExpense = /قبض|برق|آب|گاز|تلفن|کرایه|حمل|باربری|اسنپ|تپسی|بنزین|سوخت|هزینه|تنخواه/i.test(normText);
  const isSales = /فاکتور فروش|صورتحساب فروش|فروش به|خریدار/i.test(normText);
  const isPurchase = /فاکتور خرید|صورتحساب خرید|فروشنده|تامین/i.test(normText);

  if (isCheque) {
    documentType = 'cheque';
    recommendedAction = /دریافت/.test(normText) ? 'REGISTER_RECEIPT' : 'REGISTER_PAYMENT';
    title = 'تصویر چک / سند بانکی';
  } else if (isBankReceipt) {
    documentType = 'bank_transfer';
    recommendedAction = /واریز به حساب شما|دریافت|بستانکار/.test(normText) ? 'REGISTER_RECEIPT' : 'REGISTER_PAYMENT';
    title = 'فیش بانکی / رسید کارتخوان';
  } else if (isExpense && !isSales && !isPurchase) {
    documentType = 'expense_receipt';
    recommendedAction = 'REGISTER_EXPENSE';
    title = 'قبض یا رسید هزینه';
  } else if (isSales && !isPurchase) {
    documentType = 'sales_invoice';
    recommendedAction = 'REGISTER_SALE';
    title = 'فاکتور فروش';
  } else {
    documentType = 'purchase_invoice';
    recommendedAction = 'REGISTER_PURCHASE';
    title = 'فاکتور خرید / سند کالا';
  }

  // 3. Extract Jalali Date (140x/xx/xx or 139x/xx/xx) — put 2-digit alternatives first
  const dateMatch = normText.match(/(?:139\d|140\d|141\d)[/\-.](?:1[0-2]|0?[1-9])[/\-.](?:3[01]|[12]\d|0?[1-9])/);
  const fallbackJalali = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const documentDate = dateMatch ? dateMatch[0].replace(/-/g, '/') : normalizePersianText(fallbackJalali);

  // 4. Extract Phone Number
  const phoneMatch = normText.match(/09\d{9}|0[1-8]\d{9}/);
  const partyPhone = phoneMatch ? phoneMatch[0] : '';

  // 5. Extract Invoice / Reference / Tracking Number
  let documentNumber = '';
  const refRegex = /(?:شماره فاکتور|شماره پیگیری|کد رهگیری|شماره سند|سریال|شماره|پیگیری|رهگیری|فاکتور|no\.?|ref\.?)[\s:：#-]*([a-zA-Z0-9\-/]{3,20})/i;
  const refMatch = normText.match(refRegex);
  if (refMatch && refMatch[1]) {
    documentNumber = refMatch[1];
  }

  // 6. Extract Party Name (explicit counterparty labels first, then store/company headers)
  let partyName = '';
  const explicitPartyRegex = /(?:نام خریدار|نام فروشنده|خریدار|مشتری|فروشنده|طرف حساب|به نام|در وجه|آقای|خانم)[\s:：-]+(.{2,45})/;
  const headerPartyRegex = /(?:فروشگاه|شرکت|بازرگانی|موسسه)[\s:：-]+(.{2,45})/;

  for (const regex of [explicitPartyRegex, headerPartyRegex]) {
    if (partyName) break;
    for (const line of lines) {
      const partyMatch = line.match(regex);
      if (partyMatch && partyMatch[1]) {
        const candidate = partyMatch[1]
          .replace(/(?:شماره|تلفن|موبایل|تاریخ|آدرس).*$/g, '')
          .replace(/^[\s:：-]+|[\s:：-]+$/g, '')
          .trim();
        if (candidate.length >= 2) {
          partyName = candidate;
          break;
        }
      }
    }
  }
  if (!partyName && lines.length > 0) {
    // Use first descriptive Persian header line if no keyword matched
    const headerLine = lines.find((l) => /[\u0600-\u06FF]{3,}/.test(l) && !/فاکتور|صورتحساب|تاریخ|شماره/.test(l));
    if (headerLine) {
      partyName = headerLine.slice(0, 40);
    }
  }

  // 7. Extract Total Amount
  let totalAmount = 0;
  for (const line of lines) {
    if (/جمع کل|قابل پرداخت|مبلغ کل|جمع نهایی|مبلغ تراکنش|جمع فاکتور|کل مبلغ|مبلغ/i.test(line)) {
      const nums = extractNumbersFromLine(line).filter((n) => n >= 1000 && !(n >= 1390 && n <= 1420));
      if (nums.length > 0) {
        const maxInLine = Math.max(...nums);
        totalAmount = Math.max(totalAmount, toToman(maxInLine));
      }
    }
  }

  // 8. Extract Line Items from rows containing Persian text + numbers
  const items: ParsedOcrDocument['items'] = [];
  for (const line of lines) {
    if (/جمع کل|قابل پرداخت|مبلغ کل|جمع نهایی|تخفیف|مالیات|تاریخ|شماره|تلفن|کد ملی|آدرس|کد پستی/i.test(line)) {
      continue;
    }
    const nums = extractNumbersFromLine(line).filter((n) => n < 10000000000 && !(n >= 1395 && n <= 1415));
    const textPart = line
      .replace(/\d{1,3}(?:[,.\s]\d{3})+|\d+/g, '')
      .replace(/[|،,.\-_:()[\]]+/g, ' ')
      .trim();

    if (textPart.length >= 2 && /[\u0600-\u06FFa-zA-Z]{2,}/.test(textPart) && nums.some((n) => n >= 500)) {
      const priceCandidates = nums.filter((n) => n >= 500).map(toToman);
      const smallQty = nums.find((n) => n >= 1 && n <= 200);
      const quantity = smallQty || 1;
      const lineTotal = Math.max(...priceCandidates);
      const unitPrice = quantity > 1 && priceCandidates.length >= 2
        ? Math.min(...priceCandidates)
        : Math.round(lineTotal / quantity);

      items.push({
        title: textPart.slice(0, 60),
        quantity,
        unitPrice,
        totalPrice: lineTotal,
      });
    }
  }

  if (totalAmount === 0 && items.length > 0) {
    totalAmount = items.reduce((sum, it) => sum + it.totalPrice, 0);
  }

  if (totalAmount === 0) {
    // Fallback: largest plausible monetary number anywhere in document
    const allNums = lines
      .flatMap(extractNumbersFromLine)
      .filter((n) => n >= 1000 && !String(n).startsWith('09') && !(n >= 1390 && n <= 1420));
    if (allNums.length > 0) {
      totalAmount = toToman(Math.max(...allNums));
    }
  }

  if (items.length === 0) {
    items.push({
      title: title,
      quantity: 1,
      unitPrice: totalAmount,
      totalPrice: totalAmount,
    });
  }

  const summary =
    lines.length > 0
      ? `متن فارسی استخراج شد (${lines.length} خط) — ${title}${totalAmount > 0 ? ` به مبلغ ${totalAmount.toLocaleString('fa-IR')} تومان` : ''}`
      : 'تصویر بررسی شد اما متن خوانایی یافت نشد؛ لطفاً مقادیر را دستی وارد کنید.';

  return {
    documentType,
    recommendedAction,
    title,
    summary,
    partyName,
    partyPhone,
    documentNumber,
    documentDate,
    items,
    totalAmount,
    isRialConverted: convertRialToToman,
    rawText: normText,
    confidence: lines.length > 0 ? 0.78 : 0.3,
  };
}
