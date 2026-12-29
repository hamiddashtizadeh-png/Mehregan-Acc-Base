import { PartyRecord } from '../types/foundation';
import { DisplayCurrencyMode, formatIrrDisplay } from './currencyUtils';

export function normalizeIranPhoneForWhatsApp(phone?: string | null): string {
  if (!phone) return '';
  const ascii = phone
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d+]/g, '');
  const digits = ascii.replace(/\+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0098')) return digits.slice(2);
  if (digits.startsWith('98') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `98${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 10) return `98${digits}`;
  return digits;
}

export function normalizeIranPhoneForSms(phone?: string | null): string {
  if (!phone) return '';
  return phone
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d+]/g, '');
}

export function buildPartyShareMessage(opts: {
  companyName?: string;
  party: Pick<PartyRecord, 'fullName' | 'partyCode'>;
  netBalanceIrr: number; // <0 debtor (party owes us), >0 creditor (we owe party)
  displayCurrency: DisplayCurrencyMode;
  openInvoicesCount?: number;
  pendingChequesCount?: number;
  pendingChequesIrr?: number;
  recentLines?: Array<{ dateJalali?: string; titleFa: string; debitIrr: number; creditIrr: number }>;
  dateJalali?: string;
  includeDetails?: boolean;
}): string {
  const {
    companyName,
    party,
    netBalanceIrr,
    displayCurrency,
    openInvoicesCount = 0,
    pendingChequesCount = 0,
    pendingChequesIrr = 0,
    recentLines = [],
    dateJalali,
    includeDetails = false,
  } = opts;

  const balTxt = formatIrrDisplay(Math.abs(netBalanceIrr), displayCurrency);
  const header = `با سلام و احترام، جناب/سرکار ${party.fullName}`;
  const sig = companyName ? `\nبا سپاس — ${companyName}` : '\nبا سپاس';
  const dateLine = dateJalali ? `\nتاریخ گزارش: ${dateJalali}` : '';

  let body = '';
  if (netBalanceIrr < 0) {
    body = `\nیادآوری محترمانه وضعیت حساب شما:\nمانده بدهی فعلی: ${balTxt}`;
    if (openInvoicesCount > 0) {
      body += `\nتعداد فاکتورهای باز: ${openInvoicesCount.toLocaleString('fa-IR')} فقره`;
    }
    if (pendingChequesCount > 0) {
      body += `\nچک‌های در جریان: ${pendingChequesCount.toLocaleString('fa-IR')} فقره (${formatIrrDisplay(pendingChequesIrr, displayCurrency)})`;
    }
    body += '\nلطفاً جهت هماهنگی و تسویه حساب اقدام فرمایید.';
  } else if (netBalanceIrr > 0) {
    body = `\nگزارش وضعیت حساب شما:\nمانده بستانکار (طلب شما): ${balTxt}`;
    if (pendingChequesCount > 0) {
      body += `\nچک‌های در جریان: ${pendingChequesCount.toLocaleString('fa-IR')} فقره (${formatIrrDisplay(pendingChequesIrr, displayCurrency)})`;
    }
    body += '\nدر صورت نیاز به تسویه یا هماهنگی در خدمتیم.';
  } else {
    body = '\nبدین‌وسیله اعلام می‌گردد حساب شما در حال حاضر کاملاً تسویه بوده و مانده آن صفر است.';
  }

  let details = '';
  if (includeDetails && recentLines.length > 0) {
    details = '\n\nآخرین گردش‌ها:';
    for (const ln of recentLines.slice(-5)) {
      const amt = ln.debitIrr > 0
        ? `بدهکار ${formatIrrDisplay(ln.debitIrr, displayCurrency)}`
        : ln.creditIrr > 0
        ? `بستانکار ${formatIrrDisplay(ln.creditIrr, displayCurrency)}`
        : '';
      details += `\n• ${ln.dateJalali || '-'} | ${ln.titleFa}${amt ? ` (${amt})` : ''}`;
    }
  }

  return `${header}${dateLine}${body}${details}${sig}`;
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const norm = normalizeIranPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return norm ? `https://wa.me/${norm}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildSmsUrl(phone: string | null | undefined, message: string): string {
  const norm = normalizeIranPhoneForSms(phone);
  const encoded = encodeURIComponent(message);
  return norm ? `sms:${norm}?body=${encoded}` : `sms:?body=${encoded}`;
}
