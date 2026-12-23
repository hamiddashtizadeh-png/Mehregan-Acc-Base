export interface InvoicePrintTemplateConfig {
  showLogo: boolean;
  showStampAndSignature: boolean;
  showBuyerSignature: boolean;
  showBankInfo: boolean;
  bankName: string;
  accountHolder: string;
  cardNumber: string;
  iban: string;
  footerNote: string;
}

export const DEFAULT_INVOICE_PRINT_TEMPLATE: InvoicePrintTemplateConfig = {
  showLogo: true,
  showStampAndSignature: true,
  showBuyerSignature: true,
  showBankInfo: false,
  bankName: '',
  accountHolder: '',
  cardNumber: '',
  iban: '',
  footerNote: 'با تشکر از خرید و اعتماد شما — لطفاً هنگام واریز، شماره فاکتور را در شرح تراکنش درج فرمایید.',
};

const STORAGE_KEY = 'mehregan_invoice_print_template_v1';
export const PRINT_TEMPLATE_CHANGED_EVENT = 'mehregan:print-template-changed';

export function escapePrintHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function loadInvoicePrintTemplate(): InvoicePrintTemplateConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_INVOICE_PRINT_TEMPLATE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INVOICE_PRINT_TEMPLATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_INVOICE_PRINT_TEMPLATE,
      ...(typeof parsed === 'object' && parsed ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_INVOICE_PRINT_TEMPLATE };
  }
}

export function saveInvoicePrintTemplate(next: InvoicePrintTemplateConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PRINT_TEMPLATE_CHANGED_EVENT, { detail: next }));
  } catch {
    // ignore storage quota errors
  }
}

export function buildBankInfoPrintHtml(tpl: InvoicePrintTemplateConfig): string {
  if (!tpl.showBankInfo) return '';
  const hasAny = tpl.bankName.trim() || tpl.accountHolder.trim() || tpl.cardNumber.trim() || tpl.iban.trim();
  if (!hasAny) return '';

  const parts: string[] = [];
  if (tpl.bankName.trim()) parts.push(`<span><strong>بانک:</strong> ${escapePrintHtml(tpl.bankName.trim())}</span>`);
  if (tpl.accountHolder.trim()) parts.push(`<span><strong>به نام:</strong> ${escapePrintHtml(tpl.accountHolder.trim())}</span>`);
  if (tpl.cardNumber.trim()) parts.push(`<span dir="ltr" style="font-family:monospace;font-weight:700;">شماره کارت: ${escapePrintHtml(tpl.cardNumber.trim())}</span>`);
  if (tpl.iban.trim()) parts.push(`<span dir="ltr" style="font-family:monospace;font-weight:700;">شبا: ${escapePrintHtml(tpl.iban.trim())}</span>`);

  return `
    <div style="margin-top:10px;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-size:10px;color:#1e293b;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;justify-content:center;">
      <strong style="color:#0f172a;">اطلاعات واریز وجه:</strong>
      ${parts.join('')}
    </div>
  `;
}

export const LAST_MANUAL_BACKUP_STORAGE_KEY = 'mehregan_last_manual_backup_at_v1';
export const BACKUP_OVERDUE_THRESHOLD_DAYS_KEY = 'mehregan_backup_overdue_days_v1';
export const BACKUP_ON_CLOSE_PROMPT_KEY = 'mehregan_backup_on_close_v1';

export function recordManualBackupTimestamp(isoString?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_MANUAL_BACKUP_STORAGE_KEY, isoString || new Date().toISOString());
    window.dispatchEvent(new CustomEvent('mehregan:auto-backup-updated'));
  } catch {
    // ignore
  }
}

export function getLatestBackupIso(serverLastBackupAt?: string | null): string | null {
  let localTs: string | null = null;
  if (typeof window !== 'undefined') {
    try {
      localTs = window.localStorage.getItem(LAST_MANUAL_BACKUP_STORAGE_KEY);
    } catch {
      localTs = null;
    }
  }
  const serverMs = serverLastBackupAt ? new Date(serverLastBackupAt).getTime() : 0;
  const localMs = localTs ? new Date(localTs).getTime() : 0;
  const bestMs = Math.max(Number.isFinite(serverMs) ? serverMs : 0, Number.isFinite(localMs) ? localMs : 0);
  if (bestMs <= 0) return null;
  return new Date(bestMs).toISOString();
}

export function getBackupOverdueThresholdDays(): number {
  if (typeof window === 'undefined') return 3;
  try {
    const val = Number(window.localStorage.getItem(BACKUP_OVERDUE_THRESHOLD_DAYS_KEY));
    return Number.isFinite(val) && val >= 1 && val <= 30 ? Math.floor(val) : 3;
  } catch {
    return 3;
  }
}

export function setBackupOverdueThresholdDays(days: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Math.max(1, Math.min(30, Math.floor(days)));
    window.localStorage.setItem(BACKUP_OVERDUE_THRESHOLD_DAYS_KEY, String(safe));
    window.dispatchEvent(new CustomEvent('mehregan:auto-backup-updated'));
  } catch {
    // ignore
  }
}

export function getBackupOnCloseEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(BACKUP_ON_CLOSE_PROMPT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBackupOnCloseEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BACKUP_ON_CLOSE_PROMPT_KEY, String(Boolean(enabled)));
  } catch {
    // ignore
  }
}
