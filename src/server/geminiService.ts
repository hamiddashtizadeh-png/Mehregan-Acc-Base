import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;
let audioAiClient: GoogleGenAI | null = null;
let cachedAudioApiKey: string | undefined;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!aiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
export function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!audioAiClient || cachedAudioApiKey !== apiKey) {
    cachedAudioApiKey = apiKey;
    audioAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return audioAiClient;
}

export interface ExtractedDocumentData {
  analysisEngine: 'GEMINI_VISION' | 'LOCAL_OCR_NEEDED';
  missingApiKey?: boolean;
  documentType: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'BANK_RECEIPT' | 'EXPENSE_BILL' | 'CHECK_PAPER' | 'GENERAL_DOCUMENT';
  documentTypeFa: string;
  summaryFa: string;
  suggestedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REGISTER_EXPENSE' | 'REGISTER_CHECK' | 'GENERAL_ACTION';
  suggestedActionFa: string;
  partyName?: string;
  sellerName?: string;
  buyerName?: string;
  partyNationalId?: string;
  partyPhone?: string;
  dateJalali?: string;
  refNumber?: string;
  detectedCurrency?: 'IRR' | 'IRT' | 'UNKNOWN';
  subtotalToman?: number;
  discountAmountToman?: number;
  taxAmountToman?: number;
  totalAmountToman?: number;
  paidAmountToman?: number;
  items?: Array<{
    title: string;
    quantity: number;
    unitPriceToman: number;
    totalPriceToman: number;
  }>;
  bankTitle?: string;
  accountOrCard?: string;
  categoryFa?: string;
  notesFa?: string;
  rawTranscriptFa?: string;
  confidence: number;
}

function normalizeDigits(str: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  let out = str;
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(persian[i], 'g'), String(i));
    out = out.replace(new RegExp(arabic[i], 'g'), String(i));
  }
  return out;
}

function parseNum(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
  if (typeof val === 'string') {
    const cleaned = normalizeDigits(val).replace(/[,،\s٬]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

function normalizeJalaliDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const s = normalizeDigits(String(raw)).trim().replace(/[-.]/g, '/');
  // Handle YYYY/MM/DD
  let m = s.match(/(13\d{2}|14\d{2})\/(\d{1,2})\/(\d{1,2})/);
  if (m) {
    return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
  }
  // Handle reversed DD/MM/YYYY
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(13\d{2}|14\d{2})/);
  if (m) {
    return `${m[3]}/${m[2].padStart(2, '0')}/${m[1].padStart(2, '0')}`;
  }
  return s || undefined;
}

export interface AnalyzeDocumentOptions {
  industryContextFa?: string;
  companyTitle?: string;
  extractedPdfText?: string;
  additionalImages?: Array<{ base64: string; mimeType?: string }>;
}

/**
 * Analyzes an uploaded document (printed computer invoice, PDF, handwritten Persian invoice,
 * POS receipt, cheque, bill) using Gemini 4 multimodal vision when GEMINI_API_KEY is available.
 * If GEMINI_API_KEY is not available or cloud call fails, returns LOCAL_OCR_NEEDED so the client
 * runs high-precision local PDF/OCR extraction.
 */
export async function analyzeDocumentImage(
  base64Data: string,
  mimeType: string,
  industryContextOrOptions?: string | AnalyzeDocumentOptions
): Promise<ExtractedDocumentData> {
  const ai = getGeminiClient();
  const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');

  const opts: AnalyzeDocumentOptions =
    typeof industryContextOrOptions === 'string'
      ? { industryContextFa: industryContextOrOptions }
      : industryContextOrOptions || {};

  if (!ai) {
    return {
      analysisEngine: 'LOCAL_OCR_NEEDED',
      missingApiKey: true,
      documentType: 'GENERAL_DOCUMENT',
      documentTypeFa: 'نیازمند پردازش محلی',
      summaryFa: 'کلید سرویس ابری تنظیم نشده است؛ تحلیل با موتور محلی انجام می‌شود.',
      suggestedAction: 'REGISTER_PURCHASE',
      suggestedActionFa: 'تحلیل محلی تصویر',
      confidence: 0,
    };
  }

  const companyLine = opts.companyTitle
    ? `نام کسب‌وکار/شرکت ما در نرم‌افزار: «${opts.companyTitle}»`
    : 'نام کسب‌وکار ما مشخص نشده است.';

  const pdfTextHint =
    opts.extractedPdfText && opts.extractedPdfText.trim().length > 10
      ? `\n\nمتن خام استخراج‌شده از لایه متنی PDF (جهت تطبیق اعداد و نام‌ها — در صورت هرگونه تفاوت، تصویر صفحه ارجحیت مطلق دارد):\n"""\n${opts.extractedPdfText.slice(0, 12000)}\n"""`
      : '';

  const prompt = `شما متخصص ارشد حسابداری ایران و سامانه بینایی ماشین (OCR مالی دقیق) در نرم‌افزار حسابداری مهرگان هستید.
صنف فعال: ${opts.industryContextFa || 'عمومی و بازرگانی'}.
${companyLine}

مأموریت شما استخراج ۱۰۰٪ دقیق و تراز شده از این سند مالی است (PDF چاپی، فاکتور رسمی یا فروشگاهی، عکس مانیتور، فاکتور دست‌نویس، فیش بانکی موبایل/کارتخوان، سند گمرکی/انگلیسی/عربی یا قبض هزینه):

قواعد حیاتی دقت در استخراج:
۱. تفکیک ستون‌های جدول (بسیار مهم):
   - در فاکتورهای کامپیوتری ایران، ستون سمت راست معمولاً «ردیف» (۱، ۲، ۳...) و ستون بعدی گاهی «کد کالا» (مثلاً 01010415020 یا 155056) است. **هرگز شماره ردیف یا کد کالا را به عنوان تعداد یا قیمت اشتباه نگیرید!**
   - هر ردیف کالا شامل: نام دقیق کالا/خدمت، تعداد واقعی، قیمت واحد (فی) و مبلغ کل ردیف است.
   - اگر ارقام لبه جدول به خطوط عمودی جدول چسبیده یا کمی بریده شده‌اند، با کنترل ریاضی «تعداد × قیمت واحد ≈ مبلغ کل ردیف» و مطابقت با «جمع کل / قابل پرداخت» رقم دقیق را بازیابی کن.

۲. تشخیص دقیق واحد پول (ریال در برابر تومان) و مالیات (حیاتی — هرگز اشتباه نشود):
   - تمام جدول‌ها، هدر ستون‌ها («جمع (ریال)» یا «تومان»)، جمع کل و **مبلغ به حروف** پایین فاکتور را بررسی کن.
   - **قانون طلایی نرم‌افزارهای حسابداری ایران (هلو، پرنس، سپیدار، قیاس و...)**: بسیاری از فاکتورهای کامپیوتری ایران کلمه «ریال» را روی ستون چاپ نمی‌کنند؛ اما اگر قیمت‌های کالاها ده‌ها یا صدها میلیون باشد (مثلاً چشمی یا دزدگیر 21,500,000 یا 158,500,000 و جمع کل بالای 100,000,000 یا به حروف دارای «میلیارد» و مثلاً «... و ده» باشد)، سند قطعاً به **ریال** است!
   - اگر سند به **ریال** است (یا با توجه به نوع کالا قطعاً ریال است): حتماً detectedCurrency = "IRR" قرار بده و **همه مبالغ (قیمت واحد، مبلغ کل ردیف‌ها، تخفیف، مالیات، جمع کل، مبلغ پرداختی) را دقیقاً بر ۱۰ تقسیم کن** تا بر حسب **تومان** برگردانده شوند (مثلاً «1,292,500,010» ریال -> «129,250,001» تومان، «158,500,000» ریال -> «15,850,000» تومان).
   - اگر جمع کل سند ۹٪ یا ۱۰٪ بیشتر از جمع کل ردیف‌هاست (مالیات ارزش افزوده حتی اگر برچسب ردیف آن خالی باشد)، اختلاف را در taxAmountToman قرار بده.
   - اگر سند به **تومان** است (detectedCurrency = "IRT"): مبالغ را مستقیم بر حسب **تومان** قرار بده و هرگز یک عدد تومانی را دوباره بر ۱۰ تقسیم نکن.
   - در summaryFa هم همیشه مبلغ نهایی را شفاف با ذکر «تومان» بنویس.

۳. تفکیک فروشنده و خریدار و نوع عملیات:
   - در فاکتورهای چاپی که دو بخش «مشخصات فروشنده» و «مشخصات خریدار» دارند (و هر دو دارای فیلد «نام شخص حقیقی/حقوقی» هستند): فروشنده را در sellerName و خریدار را در buyerName بنویس. تبلیغات پایین برگه (مثل نام نرم‌افزار حسابداری یا فروشگاه کامپیوتر چاپ‌شده در حاشیه پایین) را نادیده بگیر!
   - اگر نام کسب‌وکار ما («${opts.companyTitle || ''}») در بخش فروشنده است -> SALES_INVOICE و REGISTER_SALE و partyName = buyerName.
   - در غیر این صورت برای فاکتورهای خرید -> PURCHASE_INVOICE و REGISTER_PURCHASE و partyName = sellerName || buyerName.
   - **فیش بانکی / اسکرین‌شات انتقال وجه (مثل بانک رفاه، ملت، ملی، تجارت، مسکن و...)**:
     * واترمارک کمرنگ وسط صفحه (مثل کلمه سبز «موفق») را نادیده بگیر و عدد مبلغ را از هدر و سطر «مبلغ» دقیق بخوان.
     * «نام واریز کننده» / مبدا و «نام دارنده کارت» / مقصد، نام بانک و شماره پیگیری را دقیق استخراج کن. documentType = "BANK_RECEIPT"، suggestedAction = "REGISTER_PAYMENT" (یا در صورت واریز به ما "REGISTER_RECEIPT")، مبلغ به تومان (اگر به ریال است ÷ ۱۰)، و یک ردیف در items با شرح انتقال و شماره پیگیری بساز.
   - **اسناد تجاری و بازرگانی دوزبانه انگلیسی/عربی (Certificate of Origin / Commercial Invoice / EXPORTER / CONSIGNEE)**:
     * EXPORTER / المصدر -> sellerName، CONSIGNEE / المستورد -> buyerName، INV. NO -> refNumber، INV. DATE -> dateJalali، INV. VALUE -> totalAmountToman (و در notesFa یادداشت کن ارز سند خارجی/دلار یا درهم است)، ردیف کالا مثل "car spare parts" با تعداد بسته (مثلاً 23 BUNDLE).

۴. شماره سند و تاریخ:
   - «شماره فاکتور / شماره صورتحساب / شماره پیگیری / INV. NO» را در refNumber بنویس (نه کد اقتصادی، موبایل، Factor ID فوتر یا شماره کارت/ترمینال کارتخوان!).
   - تاریخ شمسی را به فرمت YYYY/MM/DD (و تاریخ میلادی اسناد بین‌المللی را همان YYYY/MM/DD) دقیق برگردان.

۵. قواعد ویژه اسناد ایران:
   - الف) عکس از صفحه مانیتور/لپ‌تاپ: نوار ابزار و کیبورد را نادیده بگیر؛ اگر کلمات لبه تصویر بریده‌اند («م مشتری»، «ماره فاکتور») کامل بخوان؛ اعداد حروفی به‌هم‌چسبیده را دقیق تبدیل کن.
   - ب) فاکتور دست‌نویس کاغذی (Iran Faktor با اختصار -/- یا - -): مقیاس ستون‌ها را با ضرب تعداد × قیمت واحد و تطبیق با جمع کل پایین فاکتور قفل کن تا تمام ردیف‌ها و جمع کل دقیقاً هم‌مقیاس و تراز شوند.

۶. متن کامل خوانده‌شده را خط به خط در rawTranscriptFa قرار بده.${pdfTextHint}`;

  const parts: any[] = [
    {
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    },
  ];

  if (Array.isArray(opts.additionalImages)) {
    for (const extra of opts.additionalImages.slice(0, 3)) {
      const cleaned = (extra.base64 || '').replace(/^data:[^;]+;base64,/, '');
      if (cleaned) {
        parts.push({
          inlineData: {
            mimeType: extra.mimeType || 'image/jpeg',
            data: cleaned,
          },
        });
      }
    }
  }

  parts.push({ text: prompt });

  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let responseText = '';

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentType: {
                type: Type.STRING,
                description: 'One of: SALES_INVOICE, PURCHASE_INVOICE, BANK_RECEIPT, EXPENSE_BILL, CHECK_PAPER, GENERAL_DOCUMENT',
              },
              documentTypeFa: { type: Type.STRING, description: 'عنوان فارسی نوع سند' },
              summaryFa: { type: Type.STRING, description: 'خلاصه محتوا و مشخصات استخراج شده به فارسی' },
              suggestedAction: {
                type: Type.STRING,
                description: 'One of: REGISTER_PURCHASE, REGISTER_SALE, REGISTER_PAYMENT, REGISTER_RECEIPT, REGISTER_EXPENSE, REGISTER_CHECK, GENERAL_ACTION',
              },
              suggestedActionFa: { type: Type.STRING, description: 'عنوان فارسی عملیات پیشنهادی' },
              sellerName: { type: Type.STRING, description: 'نام فروشنده یا فروشگاه صادرکننده سند' },
              buyerName: { type: Type.STRING, description: 'نام خریدار یا مشتری در صورت وجود' },
              partyName: { type: Type.STRING, description: 'نام طرف حساب اصلی برای ثبت در سیستم' },
              partyPhone: { type: Type.STRING, description: 'شماره تماس در صورت وجود' },
              partyNationalId: { type: Type.STRING, description: 'کد ملی یا شناسه ملی در صورت وجود' },
              dateJalali: { type: Type.STRING, description: 'تاریخ شمسی به فرمت YYYY/MM/DD' },
              refNumber: { type: Type.STRING, description: 'شماره فاکتور، شماره سند یا کد پیگیری' },
              detectedCurrency: { type: Type.STRING, description: 'One of: IRR, IRT, UNKNOWN' },
              subtotalToman: { type: Type.NUMBER, description: 'جمع مبلغ ردیف‌ها قبل از تخفیف و مالیات به تومان' },
              discountAmountToman: { type: Type.NUMBER, description: 'جمع تخفیف به تومان' },
              taxAmountToman: { type: Type.NUMBER, description: 'مالیات بر ارزش افزوده و عوارض به تومان' },
              totalAmountToman: { type: Type.NUMBER, description: 'مبلغ نهایی قابل پرداخت سند به تومان' },
              paidAmountToman: { type: Type.NUMBER, description: 'مبلغ پرداختی یا تسویه شده به تومان' },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'نام دقیق کالا یا خدمت' },
                    quantity: { type: Type.NUMBER, description: 'تعداد یا مقدار' },
                    unitPriceToman: { type: Type.NUMBER, description: 'قیمت واحد (فی) به تومان' },
                    totalPriceToman: { type: Type.NUMBER, description: 'مبلغ کل ردیف به تومان' },
                  },
                },
              },
              bankTitle: { type: Type.STRING, description: 'نام بانک در صورت وجود' },
              accountOrCard: { type: Type.STRING, description: 'شماره کارت یا حساب' },
              categoryFa: { type: Type.STRING, description: 'دسته‌بندی موضوعی' },
              notesFa: { type: Type.STRING, description: 'توضیحات تکمیلی' },
              rawTranscriptFa: { type: Type.STRING, description: 'متن کامل خوانده‌شده از سند خط به خط' },
              confidence: { type: Type.NUMBER, description: 'درجه اطمینان از 0 تا 1' },
            },
            required: ['documentType', 'documentTypeFa', 'summaryFa', 'suggestedAction', 'suggestedActionFa'],
          },
        },
      });

      if (response && response.text) {
        responseText = response.text;
        break;
      }
    } catch (err) {
      console.warn(`Vision model ${model} failed:`, err);
    }
  }

  if (!responseText) {
    return {
      analysisEngine: 'LOCAL_OCR_NEEDED',
      documentType: 'GENERAL_DOCUMENT',
      documentTypeFa: 'نیازمند پردازش محلی',
      summaryFa: 'سرویس ابری در دسترس نیست؛ تحلیل از طریق موتور محلی انجام می‌شود.',
      suggestedAction: 'REGISTER_PURCHASE',
      suggestedActionFa: 'تحلیل محلی تصویر',
      confidence: 0,
    };
  }

  const cleanedJson = responseText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');

  try {
    const parsed = JSON.parse(cleanedJson);
    let items = Array.isArray(parsed.items)
      ? parsed.items
          .map((it: any) => {
            const qty = parseNum(it.quantity) || 1;
            let unit = parseNum(it.unitPriceToman);
            let tot = parseNum(it.totalPriceToman);
            if (!tot && unit > 0) tot = Math.round(qty * unit);
            if (!unit && tot > 0 && qty > 0) unit = Math.round(tot / qty);
            return {
              title: String(it.title || '').trim() || 'ردیف کالا / خدمت',
              quantity: qty,
              unitPriceToman: unit,
              totalPriceToman: tot,
            };
          })
          .filter((it: any) => it.title || it.totalPriceToman > 0)
      : [];

    let discountToman = parseNum(parsed.discountAmountToman);
    let taxToman = parseNum(parsed.taxAmountToman);
    let totalToman = parseNum(parsed.totalAmountToman);
    let subtotalToman = parseNum(parsed.subtotalToman);
    let paidToman = parseNum(parsed.paidAmountToman);
    const itemsSum = items.reduce((s: number, it: any) => s + it.totalPriceToman, 0);

    // Arithmetic Rial/Toman self-consistency check:
    // If itemsSum is ~10x totalToman (within 15% allowing tax/discount), items weren't divided by 10
    if (totalToman > 0 && itemsSum > 0) {
      const ratio = itemsSum / totalToman;
      if (ratio >= 8.5 && ratio <= 11.5) {
        items = items.map((it: any) => ({
          ...it,
          unitPriceToman: Math.round(it.unitPriceToman / 10),
          totalPriceToman: Math.round(it.totalPriceToman / 10),
        }));
      } else if (ratio >= 0.085 && ratio <= 0.115) {
        totalToman = Math.round(totalToman / 10);
      }
    }

    if (!totalToman && items.length > 0) {
      totalToman = Math.max(0, items.reduce((s: number, it: any) => s + it.totalPriceToman, 0) - discountToman + taxToman);
    }

    let detectedCurrency: 'IRR' | 'IRT' | 'UNKNOWN' =
      parsed.detectedCurrency === 'IRR' || parsed.detectedCurrency === 'IRT'
        ? parsed.detectedCurrency
        : 'UNKNOWN';

    const transcript = normalizeDigits(String(parsed.rawTranscriptFa || ''));
    const hasExplicitRial = /ریال|rial/i.test(transcript);
    const hasExplicitToman = /تومان|تومن|toman/i.test(transcript);

    // Check if the model flagged IRR (or transcript shows Rial numbers) but forgot to divide values by 10
    const rawNumbersInTranscript = (transcript.match(/\d[\d,٬]{4,}/g) || [])
      .map((s) => Number(s.replace(/[,٬]/g, '')))
      .filter((n) => Number.isFinite(n) && n >= 10000);
    const matchesRawRialNumber =
      totalToman > 100000 && rawNumbersInTranscript.some((rawNum) => Math.abs(rawNum - totalToman) <= 5);

    const looksUnlabelledIranianRial =
      !hasExplicitToman &&
      totalToman >= 500_000_000 &&
      (detectedCurrency === 'IRR' ||
        hasExplicitRial ||
        (/میلیارد/.test(transcript) && /(?:و\s*ده|ریال)/.test(transcript)) ||
        matchesRawRialNumber);

    if (
      (hasExplicitRial && !hasExplicitToman && detectedCurrency === 'UNKNOWN') ||
      (looksUnlabelledIranianRial && matchesRawRialNumber)
    ) {
      if (matchesRawRialNumber) {
        items = items.map((it: any) => ({
          ...it,
          unitPriceToman: Math.round(it.unitPriceToman / 10),
          totalPriceToman: Math.round(it.totalPriceToman / 10),
        }));
        discountToman = Math.round(discountToman / 10);
        taxToman = Math.round(taxToman / 10);
        totalToman = Math.round(totalToman / 10);
        subtotalToman = Math.round(subtotalToman / 10);
        paidToman = Math.round(paidToman / 10);
      }
      detectedCurrency = 'IRR';
    }

    return {
      analysisEngine: 'GEMINI_VISION',
      documentType: parsed.documentType || 'PURCHASE_INVOICE',
      documentTypeFa: parsed.documentTypeFa || 'فاکتور / سند مالی',
      summaryFa: parsed.summaryFa || 'تحلیل سند با موفقیت انجام شد.',
      suggestedAction: parsed.suggestedAction || 'REGISTER_PURCHASE',
      suggestedActionFa: parsed.suggestedActionFa || 'ثبت سند',
      sellerName: parsed.sellerName || undefined,
      buyerName: parsed.buyerName || undefined,
      partyName: parsed.partyName || parsed.sellerName || parsed.buyerName || '',
      partyPhone: parsed.partyPhone ? normalizeDigits(String(parsed.partyPhone)) : parsed.accountOrCard || '',
      partyNationalId: parsed.partyNationalId ? normalizeDigits(String(parsed.partyNationalId)) : undefined,
      dateJalali: normalizeJalaliDate(parsed.dateJalali),
      refNumber: parsed.refNumber ? normalizeDigits(String(parsed.refNumber)) : undefined,
      detectedCurrency,
      subtotalToman: subtotalToman || items.reduce((s: number, it: any) => s + it.totalPriceToman, 0),
      discountAmountToman: discountToman,
      taxAmountToman: taxToman,
      totalAmountToman: totalToman,
      paidAmountToman: paidToman,
      items,
      bankTitle: parsed.bankTitle || undefined,
      accountOrCard: parsed.accountOrCard || undefined,
      categoryFa: parsed.categoryFa || undefined,
      notesFa: parsed.notesFa || undefined,
      rawTranscriptFa: parsed.rawTranscriptFa || undefined,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.94,
    };
  } catch (err) {
    console.warn('Failed to parse Gemini JSON output:', err);
    return {
      analysisEngine: 'LOCAL_OCR_NEEDED',
      documentType: 'GENERAL_DOCUMENT',
      documentTypeFa: 'سند مالی',
      summaryFa: 'تلاش برای بازخوانی محلی سند...',
      suggestedAction: 'REGISTER_PURCHASE',
      suggestedActionFa: 'بررسی و ثبت',
      rawTranscriptFa: responseText,
      confidence: 0,
    };
  }
}

export async function transcribeVoiceAudio(
  audioBase64: string,
  mimeType: string = 'audio/webm'
): Promise<{ ok: boolean; transcript?: string; missingApiKey?: boolean; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      missingApiKey: true,
      error: 'کلید Gemini API در سرور تنظیم نشده است؛ از تشخیص گفتار آفلاین استفاده می‌شود.',
    };
  }

  const cleanBase64 = audioBase64.replace(/^data:audio\/[\w.+-]+;base64,/, '').trim();
  if (!cleanBase64) {
    return { ok: false, error: 'داده صوتی خالی است.' };
  }

  const modelsToTry = ['gemini-3.5-transcribe', 'gemini-4-hydrogen'];
  let lastError: unknown;
  for (const modelName of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: cleanBase64,
              },
            },
            {
              text: 'Transcribe this Persian/Farsi voice command for an accounting and ERP app accurately into plain Persian text with numbers preserved cleanly. Output ONLY the exact spoken transcript.',
            },
          ],
        },
      });
      const transcript = (response.text || '').trim();
      if (transcript) {
        return { ok: true, transcript };
      }
    } catch (err) {
      lastError = err;
      console.warn(`Voice transcription failed with model ${modelName}:`, err);
    }
  }

  return {
    ok: false,
    error: lastError instanceof Error ? lastError.message : 'خطا در تبدیل گفتار به متن.',
  };
}

// In-memory LRU-like cache for recent TTS clips to make replay instant
const ttsServerCache = new Map<string, { audioBase64: string; mimeType: string; expiresAt: number }>();

export async function synthesizePersianSpeech(
  rawText: string,
  voiceName: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir' = 'Kore'
): Promise<{
  ok: boolean;
  audioBase64?: string;
  mimeType?: string;
  missingApiKey?: boolean;
  error?: string;
}> {
  const audioAi = getAudioGeminiClient();
  if (!audioAi) {
    return {
      ok: false,
      missingApiKey: true,
      error: 'کلید Gemini API در سرور تنظیم نشده است.',
    };
  }

  const cleaned = String(rawText || '')
    .replace(/[*#_`~|•«»]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);

  if (!cleaned) {
    return { ok: false, error: 'متن برای خواندن خالی است.' };
  }

  const cacheKey = `${voiceName}:${cleaned}`;
  const now = Date.now();
  const cached = ttsServerCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { ok: true, audioBase64: cached.audioBase64, mimeType: cached.mimeType };
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleaned,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Clear, warm, natural Iranian Persian business assistant voice, well-paced and articulate',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'fa-IR',
            voice: voiceName,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (audio?.data) {
      const mimeType = audio.mime_type || 'audio/wav';
      // Evict old entries if cache grows beyond 40 items
      if (ttsServerCache.size >= 40) {
        const firstKey = ttsServerCache.keys().next().value;
        if (firstKey) ttsServerCache.delete(firstKey);
      }
      ttsServerCache.set(cacheKey, {
        audioBase64: audio.data,
        mimeType,
        expiresAt: now + 30 * 60 * 1000,
      });
      return { ok: true, audioBase64: audio.data, mimeType };
    }

    return { ok: false, error: 'خروجی صوتی از سرویس تولید نشد.' };
  } catch (err) {
    console.warn('Persian TTS generation failed:', err instanceof Error ? err.message : String(err));
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطا در تولید صدای فارسی.',
    };
  }
}

export interface CatalogPdfExtractedEntry {
  model: string;
  priceRaw: number;
  isCallPrice: boolean;
  currency: 'IRR' | 'IRT' | 'UNKNOWN';
  categoryName?: string;
  brandName?: string;
  /** [ymin, xmin, ymax, xmax] normalized 0..1000 */
  imageBox?: [number, number, number, number];
}

export async function parseCatalogPdfPageWithGemini(
  pageImageBase64: string,
  mimeType: string = 'image/jpeg'
): Promise<{
  ok: boolean;
  missingApiKey?: boolean;
  items: CatalogPdfExtractedEntry[];
  detectedCurrency?: 'IRR' | 'IRT' | 'UNKNOWN';
  detectedBrand?: string;
  error?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      missingApiKey: true,
      items: [],
      error: 'کلید Gemini در سرور تنظیم نشده است.',
    };
  }

  const cleanBase64 = pageImageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    return { ok: false, items: [], error: 'تصویر صفحه ارسال نشده است.' };
  }

  const prompt = `شما استخراج‌کننده هوشمند کاتالوگ و لیست قیمت PDF برای سیستم انبار هستید.
از این صفحه کاتالوگ/لیست فروش، فقط محصولات را با این فیلدها استخراج کن:
۱. model: کد مدل یا Part Number دقیق محصول (اگر زیر کد اصلی یک خط Spec هست مثل TC-C321N و زیرش Spec:I3/E/Y/2.8mm، آن‌ها را به شکل «TC-C321N (I3/E/Y/2.8mm)» ترکیب کن تا مدل‌ها یکتا بمانند).
۲. priceRaw: مبلغ عددی دقیق قیمت بدون تبدیل (اگر «Call» یا «تماس» نوشته شده عدد 0 و isCallPrice = true بگذار).
۳. currency: اگر کنار قیمت یا صفحه «ریال» نوشته شده "IRR"، اگر «تومان» نوشته شده "IRT" وگرنه "UNKNOWN".
۴. categoryName و brandName: در صورت وجود در هدر صفحه (مثلاً Tiandy و 2MP Bullet یا NVR).
۵. imageBox: باکس دقیق تصویر خود محصول [ymin, xmin, ymax, xmax] در مقیاس 0 تا 1000 (فقط عکس سخت‌افزار محصول، بدون آیکون‌های کوچک میکروفن/اسپیکر/SD یا دکمه‌های پایین و بدون لوگو).`;

  const models = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
  for (const modelName of models) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedCurrency: { type: Type.STRING },
              detectedBrand: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    model: { type: Type.STRING },
                    priceRaw: { type: Type.NUMBER },
                    isCallPrice: { type: Type.BOOLEAN },
                    currency: { type: Type.STRING },
                    categoryName: { type: Type.STRING },
                    brandName: { type: Type.STRING },
                    imageBox: {
                      type: Type.ARRAY,
                      items: { type: Type.NUMBER },
                    },
                  },
                  required: ['model', 'priceRaw', 'isCallPrice'],
                },
              },
            },
            required: ['items'],
          },
        },
      });

      const txt = (response.text || '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
      if (!txt) continue;
      const parsed = JSON.parse(txt);
      const items: CatalogPdfExtractedEntry[] = Array.isArray(parsed.items)
        ? parsed.items
            .map((it: any) => {
              const rawBox = Array.isArray(it.imageBox) && it.imageBox.length === 4
                ? (it.imageBox.map((n: any) => Math.max(0, Math.min(1000, Number(n) || 0))) as [number, number, number, number])
                : undefined;
              const priceRaw = parseNum(it.priceRaw);
              const isCall = Boolean(it.isCallPrice) || priceRaw === 0;
              return {
                model: String(it.model || '').trim(),
                priceRaw,
                isCallPrice: isCall,
                currency:
                  it.currency === 'IRR' || it.currency === 'IRT'
                    ? it.currency
                    : parsed.detectedCurrency === 'IRR' || parsed.detectedCurrency === 'IRT'
                    ? parsed.detectedCurrency
                    : 'UNKNOWN',
                categoryName: it.categoryName ? String(it.categoryName).trim() : undefined,
                brandName: it.brandName ? String(it.brandName).trim() : parsed.detectedBrand ? String(parsed.detectedBrand).trim() : undefined,
                imageBox: rawBox,
              };
            })
            .filter((it: CatalogPdfExtractedEntry) => it.model.length > 0)
        : [];

      return {
        ok: true,
        items,
        detectedCurrency:
          parsed.detectedCurrency === 'IRR' || parsed.detectedCurrency === 'IRT'
            ? parsed.detectedCurrency
            : 'UNKNOWN',
        detectedBrand: parsed.detectedBrand ? String(parsed.detectedBrand).trim() : undefined,
      };
    } catch (err) {
      console.warn(`PDF catalog Gemini vision (${modelName}) failed:`, err);
    }
  }

  return {
    ok: false,
    items: [],
    error: 'امکان تحلیل تصویری صفحه PDF با سرویس ابری فراهم نشد.',
  };
}


