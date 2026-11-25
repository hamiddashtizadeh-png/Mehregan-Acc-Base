import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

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

export interface ExtractedDocumentData {
  analysisEngine: 'GEMINI_VISION' | 'LOCAL_OCR_NEEDED';
  documentType: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'BANK_RECEIPT' | 'EXPENSE_BILL' | 'CHECK_PAPER' | 'GENERAL_DOCUMENT';
  documentTypeFa: string;
  summaryFa: string;
  suggestedAction: 'REGISTER_PURCHASE' | 'REGISTER_SALE' | 'REGISTER_PAYMENT' | 'REGISTER_RECEIPT' | 'REGISTER_EXPENSE' | 'REGISTER_CHECK' | 'GENERAL_ACTION';
  suggestedActionFa: string;
  partyName?: string;
  partyNationalId?: string;
  partyPhone?: string;
  dateJalali?: string;
  refNumber?: string;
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
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = normalizeDigits(val).replace(/[,،\s]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/**
 * Analyzes an uploaded image (printed or handwritten Persian invoice, POS receipt, cheque, bill)
 * using multimodal Gemini 3.8 Flash model when GEMINI_API_KEY is available.
 * If GEMINI_API_KEY is not available, returns LOCAL_OCR_NEEDED so the client executes real local OCR.
 */
export async function analyzeDocumentImage(
  base64Data: string,
  mimeType: string,
  industryContextFa?: string
): Promise<ExtractedDocumentData> {
  const ai = getGeminiClient();
  const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');

  if (!ai) {
    return {
      analysisEngine: 'LOCAL_OCR_NEEDED',
      documentType: 'GENERAL_DOCUMENT',
      documentTypeFa: 'نیازمند پردازش OCR محلی',
      summaryFa: 'سرویس ابری فعال نیست؛ تحلیل از طریق موتور OCR محلی مرورگر انجام می‌شود.',
      suggestedAction: 'REGISTER_PURCHASE',
      suggestedActionFa: 'تحلیل محلی تصویر',
      confidence: 0,
    };
  }

  const prompt = `شما یک متخصص حسابداری و سامانه بینایی ماشین (Vision OCR) مسلط به زبان فارسی، فاکتورهای چاپی و **متون دست‌نویس فارسی و خط شکسته تحریری** در سامانه حسابداری مهرگان هستید.
صنف و زمینه کسب‌وکار فعال: ${industryContextFa || 'عمومی و بازرگانی'}.

مأموریت دقیق شما خواندن کامل متن این تصویر (چه چاپی باشد، چه دست‌نویس با خودکار یا مداد، چه زاویه‌دار یا کم‌نور، چه فیش کارتخوان POS و چه چک صیادی) است:

۱. بازخوانی دقیق متن و دست‌خط فارسی (Printed & Handwritten Persian OCR):
   - خط به خط تمام نوشته‌های تصویر (سربرگ، نام فروشگاه، نام خریدار/فروشنده، تاریخ، شماره فاکتور، ردیف‌های جدول و جمع کل) را بخوان و در فیلد rawTranscriptFa بنویس.
   - اگر سند **دست‌نویس** با خودکار/مداد یا فاکتور دستی بازار است، حروف شکسته و ارقام دست‌نویس (۰ تا ۹ فارسی یا لاتین) را با توجه به بافت مالی و کلمات اطراف رمزگشایی کن.
   - اعداد حروفی (مانند «دو میلیون و پانصد هزار تومان») را به عدد صحیح تبدیل کن.

۲. تشخیص واحد پول و تبدیل دقیق ریال به تومان:
   - در ایران بسیاری از فاکتورهای رسمی، قبض‌ها و فیش‌های کارتخوان POS مبالغ را به «ریال» چاپ می‌کنند. اگر واحد سند «ریال» است، حتماً همه مبالغ را بر ۱۰ تقسیم کن تا در خروجی دقیقاً بر حسب «تومان» ثبت شوند.
   - اگر واحد سند «تومان» است یا بدون واحد در بازار عادی نوشته شده (مثلاً ۲۵۰/۰۰۰ یا ۲۵۰ ت)، مبلغ را مستقیم بر حسب «تومان» قرار بده.

۳. تفکیک دقیق عملیات حسابداری:
   - فاکتور فروش / صورت‌حساب فروش -> REGISTER_SALE
   - فاکتور خرید / سیاهه خرید کالا -> REGISTER_PURCHASE
   - رسید واریز وجه به حساب ما / بستانکاری دریافتی -> REGISTER_RECEIPT
   - فیش انتقال وجه / پرداخت به فروشنده -> REGISTER_PAYMENT
   - قبض آب/برق/گاز، کرایه بار، بنزین، ناهار، هزینه مغازه -> REGISTER_EXPENSE

۴. ردیف‌های کالا یا خدمات:
   - هر ردیف را جداگانه با عنوان فارسی دقیق، تعداد، قیمت واحد (تومان) و قیمت کل (تومان) استخراج کن.

خروجی را صرفاً در قالب JSON معتبر مطابق اسکیما برگردان.`;

  const models = ['gemini-3.8-flash', 'gemini-flash-latest'];
  let responseText = '';

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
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
              partyName: { type: Type.STRING, description: 'نام طرف حساب، فروشنده، خریدار یا واریزکننده' },
              partyPhone: { type: Type.STRING, description: 'شماره تماس در صورت وجود' },
              partyNationalId: { type: Type.STRING, description: 'کد ملی یا شناسه اقتصادی' },
              dateJalali: { type: Type.STRING, description: 'تاریخ شمسی به صورت 1405/02/10' },
              refNumber: { type: Type.STRING, description: 'شماره فاکتور، پیگیری یا سند' },
              totalAmountToman: { type: Type.NUMBER, description: 'مبلغ کل سند به تومان' },
              paidAmountToman: { type: Type.NUMBER, description: 'مبلغ پرداختی یا تسویه شده به تومان' },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'نام کالا یا خدمت' },
                    quantity: { type: Type.NUMBER, description: 'تعداد' },
                    unitPriceToman: { type: Type.NUMBER, description: 'قیمت واحد به تومان' },
                    totalPriceToman: { type: Type.NUMBER, description: 'قیمت کل به تومان' },
                  },
                },
              },
              bankTitle: { type: Type.STRING, description: 'نام بانک در صورت وجود' },
              accountOrCard: { type: Type.STRING, description: 'شماره کارت یا حساب' },
              categoryFa: { type: Type.STRING, description: 'دسته‌بندی موضوعی' },
              notesFa: { type: Type.STRING, description: 'توضیحات تکمیلی' },
              rawTranscriptFa: { type: Type.STRING, description: 'متن کامل خوانده‌شده از تصویر خط به خط' },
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
      documentTypeFa: 'نیازمند پردازش OCR محلی',
      summaryFa: 'سرویس ابری در دسترس نیست؛ تحلیل از طریق موتور OCR محلی انجام می‌شود.',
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
    const items = Array.isArray(parsed.items)
      ? parsed.items.map((it: any) => {
          const qty = parseNum(it.quantity) || 1;
          const unit = parseNum(it.unitPriceToman);
          const tot = parseNum(it.totalPriceToman) || qty * unit;
          return {
            title: String(it.title || 'ردیف کالا / خدمت'),
            quantity: qty,
            unitPriceToman: unit || (qty > 0 ? Math.round(tot / qty) : 0),
            totalPriceToman: tot,
          };
        })
      : [];

    const totalToman = parseNum(parsed.totalAmountToman) || items.reduce((s: number, it: any) => s + it.totalPriceToman, 0);

    return {
      analysisEngine: 'GEMINI_VISION',
      documentType: parsed.documentType || 'PURCHASE_INVOICE',
      documentTypeFa: parsed.documentTypeFa || 'فاکتور / سند مالی',
      summaryFa: parsed.summaryFa || 'تحلیل تصویر با موفقیت انجام شد.',
      suggestedAction: parsed.suggestedAction || 'REGISTER_PURCHASE',
      suggestedActionFa: parsed.suggestedActionFa || 'ثبت سند',
      partyName: parsed.partyName || '',
      partyPhone: parsed.partyPhone || parsed.accountOrCard || '',
      partyNationalId: parsed.partyNationalId || undefined,
      dateJalali: parsed.dateJalali ? normalizeDigits(String(parsed.dateJalali)) : undefined,
      refNumber: parsed.refNumber ? normalizeDigits(String(parsed.refNumber)) : undefined,
      totalAmountToman: totalToman,
      paidAmountToman: parseNum(parsed.paidAmountToman),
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
      summaryFa: 'تلاش برای بازخوانی محلی تصویر...',
      suggestedAction: 'REGISTER_PURCHASE',
      suggestedActionFa: 'بررسی و ثبت',
      rawTranscriptFa: responseText,
      confidence: 0,
    };
  }
}
