import { printHtmlContent } from './printUtils';
import { numberToWordsPersian } from './numberToWords';
import { getTodayJalali } from './jalaliDate';
import {
  DisplayCurrencyMode,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from './currencyUtils';
import {
  buildBankInfoPrintHtml,
  escapePrintHtml,
  loadInvoicePrintTemplate,
} from './printTemplateSettings';

export interface BalanceConfirmationPartyData {
  fullName: string;
  partyCode?: string;
  nationalId?: string | null;
  economicCode?: string | null;
  mobile?: string | null;
  addressFa?: string | null;
}

export async function printBalanceConfirmationSheet(params: {
  companyName: string;
  companyPhone?: string;
  companyAddress?: string;
  party: BalanceConfirmationPartyData;
  totalDebitIrr: number;
  totalCreditIrr: number;
  netBalanceIrr: number; // <0 debtor (بدهکار), >0 creditor (بستانکار)
  dateFrom?: string;
  dateTo?: string;
  displayCurrency: DisplayCurrencyMode;
}): Promise<void> {
  const {
    companyName,
    companyPhone,
    companyAddress,
    party,
    totalDebitIrr,
    totalCreditIrr,
    netBalanceIrr,
    dateFrom,
    dateTo,
    displayCurrency,
  } = params;

  const tpl = loadInvoicePrintTemplate();
  const currLabel = getCurrencyShortLabel(displayCurrency);
  const todayJalali = getTodayJalali();
  const absBalIrr = Math.abs(netBalanceIrr);
  const displayDebit = irrToDisplayAmount(totalDebitIrr, displayCurrency);
  const displayCredit = irrToDisplayAmount(totalCreditIrr, displayCurrency);
  const displayAbsBal = irrToDisplayAmount(absBalIrr, displayCurrency);

  const statusLabel =
    netBalanceIrr < 0
      ? 'بدهکار (بستانکاری این مجموعه)'
      : netBalanceIrr > 0
      ? 'بستانکار (طلب طرف مقابل)'
      : 'بی‌حساب (تسویه کامل)';

  const statusColor =
    netBalanceIrr < 0 ? '#be123c' : netBalanceIrr > 0 ? '#047857' : '#334155';

  const balanceWords = absBalIrr > 0 ? `${numberToWordsPersian(displayAbsBal)} ${currLabel}` : 'صفر';

  const periodText =
    dateFrom || dateTo
      ? `از تاریخ ${escapePrintHtml(dateFrom || 'ابتدا')} تا تاریخ ${escapePrintHtml(dateTo || todayJalali)}`
      : `تا تاریخ ${escapePrintHtml(todayJalali)}`;

  const bodyHtml = `
    <div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;color:#0f172a;padding:10px 6px;line-height:1.9;">
      <div style="border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:16px;">
        <div>
          <h1 style="margin:0;font-size:18px;font-weight:900;color:#0f172a;">${escapePrintHtml(companyName || 'مجموعه تجاری')}</h1>
          <div style="font-size:11px;color:#475569;margin-top:2px;">
            ${companyPhone ? `تلفن: ${escapePrintHtml(companyPhone)}` : ''}
            ${companyPhone && companyAddress ? ' · ' : ''}
            ${companyAddress ? escapePrintHtml(companyAddress) : ''}
          </div>
        </div>
        <div style="text-align:left;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 14px;font-size:11px;">
          <div style="font-weight:900;color:#0369a1;font-size:13px;">برگه رسمی تأییدیه مانده حساب</div>
          <div>تاریخ صدور: <strong style="font-variant-numeric:tabular-nums;">${escapePrintHtml(todayJalali)}</strong></div>
          <div>کد طرف حساب: <strong style="font-family:monospace;">${escapePrintHtml(party.partyCode || '-')}</strong></div>
        </div>
      </div>

      <p style="font-size:12px;margin:0 0 14px 0;text-align:justify;">
        جناب آقای / سرکار خانم / مدیریت محترم <strong>${escapePrintHtml(party.fullName)}</strong>
        ${party.nationalId ? `(کد / شناسه ملی: <span style="font-family:monospace;">${escapePrintHtml(party.nationalId)}</span>)` : ''}
        <br/>
        با سلام و احترام، بدینوسیله خلاصه وضعیت مالی و مانده حساب جناب‌عالی نزد این مجموعه در بازه <strong>${periodText}</strong> به شرح جدول زیر اعلام می‌گردد. خواهشمند است پس از بررسی، صحت مانده حساب را با امضا و مهر تأیید و عودت فرمایید.
      </p>

      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:12px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #94a3b8;padding:10px;text-align:center;">جمع کل بدهکار (${currLabel})</th>
            <th style="border:1px solid #94a3b8;padding:10px;text-align:center;">جمع کل بستانکار (${currLabel})</th>
            <th style="border:1px solid #94a3b8;padding:10px;text-align:center;">مانده نهایی حساب (${currLabel})</th>
            <th style="border:1px solid #94a3b8;padding:10px;text-align:center;">وضعیت حساب</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #94a3b8;padding:12px;text-align:center;font-weight:800;font-variant-numeric:tabular-nums;">${displayDebit.toLocaleString('fa-IR')}</td>
            <td style="border:1px solid #94a3b8;padding:12px;text-align:center;font-weight:800;font-variant-numeric:tabular-nums;">${displayCredit.toLocaleString('fa-IR')}</td>
            <td style="border:1px solid #94a3b8;padding:12px;text-align:center;font-size:14px;font-weight:900;color:${statusColor};font-variant-numeric:tabular-nums;">${displayAbsBal.toLocaleString('fa-IR')}</td>
            <td style="border:1px solid #94a3b8;padding:12px;text-align:center;font-weight:800;color:${statusColor};">${statusLabel}</td>
          </tr>
        </tbody>
      </table>

      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;font-size:12px;margin-bottom:16px;">
        <strong>مانده حساب به حروف:</strong>
        <span style="font-weight:800;color:#0f172a;">${escapePrintHtml(balanceWords)}</span>
        <span style="color:${statusColor};font-weight:800;"> — ${statusLabel}</span>
      </div>

      ${party.mobile || party.addressFa ? `
        <div style="font-size:11px;color:#475569;margin-bottom:14px;">
          ${party.mobile ? `<strong>شماره تماس طرف حساب:</strong> <span dir="ltr" style="font-family:monospace;">${escapePrintHtml(party.mobile)}</span>` : ''}
          ${party.mobile && party.addressFa ? ' · ' : ''}
          ${party.addressFa ? `<strong>نشانی:</strong> ${escapePrintHtml(party.addressFa)}` : ''}
        </div>
      ` : ''}

      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;font-size:11px;background:#ffffff;margin-bottom:18px;">
        <div style="font-weight:800;margin-bottom:4px;">بخش اعلام نظر طرف حساب:</div>
        <div style="display:flex;gap:28px;align-items:center;margin-top:6px;">
          <span>☐ مانده فوق مورد تأیید است.</span>
          <span>☐ مانده فوق مغایرت دارد (شرح مغایرت: ........................................................)</span>
        </div>
      </div>

      ${buildBankInfoPrintHtml(tpl)}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:34px;text-align:center;font-size:11px;font-weight:700;">
        <div style="border:1px dashed #64748b;border-radius:10px;padding:12px 12px 48px 12px;">
          مهر و امضای ${escapePrintHtml(companyName || 'صادرکننده')}
        </div>
        <div style="border:1px dashed #64748b;border-radius:10px;padding:12px 12px 48px 12px;">
          مهر و امضای ${escapePrintHtml(party.fullName)} (تأییدکننده)
        </div>
      </div>

      <div style="margin-top:20px;padding-top:8px;border-top:1px dashed #cbd5e1;text-align:center;font-size:10px;color:#64748b;">
        این برگه جهت تأیید حساب و تسویه فی‌مابین صادر گردیده است — قابل ذخیره به صورت PDF یا ارسال تصویری.
      </div>
    </div>
  `;

  await printHtmlContent({
    title: `تأییدیه مانده حساب - ${party.fullName}`,
    bodyHtml,
    isThermal: false,
  });
}
