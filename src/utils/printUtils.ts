/**
 * Print Utilities for Mehregan ERP
 * Provides unified executive corporate print styling and rock-solid printing
 * across desktop browsers, iframes, and HTML export downloads.
 */
import { getDisplayCurrencyMode, getCurrencyLabel, irrToDisplayAmount } from './currencyUtils';

export function escapePrintHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintHeaderHtml(options: {
  companyName?: string;
  title: string;
  subtitle?: string;
  companyMeta?: string;
  metaRows?: Array<{ label: string; value: string; mono?: boolean }>;
  accentColor?: string;
  logoHtml?: string;
}): string {
  const {
    companyName = 'سامانه حسابداری مهرگان',
    title,
    subtitle,
    companyMeta,
    metaRows = [],
    accentColor = '#0f172a',
    logoHtml = '',
  } = options;

  const metaHtml = metaRows
    .filter((r) => r && r.value !== undefined && r.value !== '')
    .map(
      (r) =>
        `<div class="mrpt-meta-row"><span class="mrpt-meta-lbl">${escapePrintHtml(r.label)}:</span> <strong class="${
          r.mono ? 'mrpt-ltr mrpt-mono' : ''
        }">${escapePrintHtml(r.value)}</strong></div>`
    )
    .join('');

  return `
    <div class="mrpt-header" style="border-bottom-color: ${accentColor};">
      <div class="mrpt-brand-wrap">
        ${logoHtml ? `<div class="mrpt-logo">${logoHtml}</div>` : ''}
        <div>
          <div class="mrpt-brand" style="color: ${accentColor};">${escapePrintHtml(companyName)}</div>
          <div class="mrpt-title">${escapePrintHtml(title)}</div>
          ${subtitle ? `<div class="mrpt-subtitle">${escapePrintHtml(subtitle)}</div>` : ''}
          ${companyMeta ? `<div class="mrpt-company-meta">${escapePrintHtml(companyMeta)}</div>` : ''}
        </div>
      </div>
      ${metaHtml ? `<div class="mrpt-meta">${metaHtml}</div>` : ''}
    </div>
  `;
}

export function buildPrintSignaturesHtml(
  labels: Array<{ title: string; subtitle?: string }>
): string {
  if (!labels || labels.length === 0) return '';
  const boxes = labels
    .map(
      (item) => `
      <div class="mrpt-sig-box">
        <div class="mrpt-sig-line">
          <div class="mrpt-sig-title">${escapePrintHtml(item.title)}</div>
          ${item.subtitle ? `<div class="mrpt-sig-sub">${escapePrintHtml(item.subtitle)}</div>` : ''}
        </div>
      </div>
    `
    )
    .join('');
  return `<div class="mrpt-sigs">${boxes}</div>`;
}

export function buildPrintFooterHtml(text?: string): string {
  const safeText = escapePrintHtml(
    text || 'این گزارش به‌صورت رسمی از سامانه جامع حسابداری و مدیریت مالی مهرگان صادر شده است.'
  );
  return `<div class="mrpt-footer">${safeText}</div>`;
}

export const SHARED_PRINT_REPORT_CSS = `
  .mrpt-doc {
    direction: rtl;
    text-align: right;
    color: #0f172a;
    font-family: 'Vazirmatn', system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif;
    font-size: 10.5px;
    line-height: 1.5;
    width: 100%;
    box-sizing: border-box;
    font-variant-numeric: tabular-nums;
  }
  .mrpt-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    padding-bottom: 11px;
    margin-bottom: 13px;
    border-bottom: 2.5px solid #0f172a;
  }
  .mrpt-brand-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .mrpt-logo {
    flex-shrink: 0;
  }
  .mrpt-brand {
    font-family: 'Estedad', 'Vazirmatn', sans-serif;
    font-size: 16px;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.25;
  }
  .mrpt-title {
    font-family: 'Estedad', 'Vazirmatn', sans-serif;
    font-size: 12.5px;
    font-weight: 800;
    color: #334155;
    margin-top: 2px;
  }
  .mrpt-subtitle {
    font-size: 10px;
    font-weight: 600;
    color: #475569;
    margin-top: 2px;
  }
  .mrpt-company-meta {
    font-size: 9.5px;
    color: #64748b;
    margin-top: 2px;
  }
  .mrpt-meta {
    flex-shrink: 0;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 7px 11px;
    font-size: 9.5px;
    color: #334155;
    line-height: 1.7;
    text-align: right;
    min-width: 170px;
  }
  .mrpt-meta-row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    white-space: nowrap;
  }
  .mrpt-meta-lbl {
    color: #64748b;
    font-weight: 600;
  }
  .mrpt-info-box {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px 14px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 9px 12px;
    margin-bottom: 12px;
    font-size: 10.5px;
    color: #1e293b;
  }
  .mrpt-info-box.cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .mrpt-info-box .span-2 {
    grid-column: span 2;
  }
  .mrpt-info-box .span-full {
    grid-column: 1 / -1;
  }
  .mrpt-info-lbl {
    color: #64748b;
    font-weight: 600;
    margin-left: 4px;
  }
  .mrpt-kpis {
    display: table;
    width: 100%;
    table-layout: fixed;
    border-spacing: 8px 0;
    margin: 0 -8px 13px -8px;
    break-inside: avoid;
  }
  .mrpt-kpi {
    display: table-cell;
    vertical-align: top;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 8px 11px;
    background: #f8fafc;
    border-top: 3px solid #334155;
  }
  .mrpt-kpi.tone-slate { background: #f8fafc; border-color: #cbd5e1; border-top-color: #0f172a; }
  .mrpt-kpi.tone-blue { background: #f0f9ff; border-color: #bae6fd; border-top-color: #0369a1; }
  .mrpt-kpi.tone-emerald { background: #ecfdf5; border-color: #a7f3d0; border-top-color: #047857; }
  .mrpt-kpi.tone-rose { background: #fff1f2; border-color: #fecdd3; border-top-color: #be123c; }
  .mrpt-kpi.tone-amber { background: #fffbeb; border-color: #fde68a; border-top-color: #b45309; }
  .mrpt-kpi.tone-indigo { background: #eef2ff; border-color: #c7d2fe; border-top-color: #4338ca; }
  .mrpt-kpi-lbl {
    font-size: 9.5px;
    font-weight: 700;
    color: #475569;
  }
  .mrpt-kpi-val {
    font-family: 'Estedad', 'Vazirmatn', monospace;
    font-size: 13.5px;
    font-weight: 900;
    color: #0f172a;
    margin-top: 3px;
    font-variant-numeric: tabular-nums;
  }
  .mrpt-kpi.tone-emerald .mrpt-kpi-val { color: #065f46; }
  .mrpt-kpi.tone-rose .mrpt-kpi-val { color: #9f1239; }
  .mrpt-kpi.tone-blue .mrpt-kpi-val { color: #075985; }
  .mrpt-kpi.tone-amber .mrpt-kpi-val { color: #92400e; }
  .mrpt-kpi.tone-indigo .mrpt-kpi-val { color: #3730a3; }
  .mrpt-kpi-sub {
    font-size: 9px;
    color: #64748b;
    margin-top: 2px;
  }
  .mrpt-section {
    font-family: 'Estedad', 'Vazirmatn', sans-serif;
    font-size: 11px;
    font-weight: 800;
    color: #0f172a;
    margin: 12px 0 6px 0;
    padding: 4px 10px;
    background: #f1f5f9;
    border-right: 3px solid #0f172a;
    border-radius: 4px 0 0 4px;
  }
  .mrpt-table {
    width: 100%;
    border-collapse: collapse;
    margin: 0 0 12px 0;
    font-size: 9.8px;
    font-variant-numeric: tabular-nums;
  }
  .mrpt-table thead {
    display: table-header-group;
  }
  .mrpt-table th {
    background: #0f172a !important;
    color: #ffffff !important;
    font-family: 'Estedad', 'Vazirmatn', sans-serif;
    font-weight: 700;
    font-size: 9.5px;
    padding: 7px 6px;
    border: 1px solid #0f172a;
    text-align: right;
    white-space: nowrap;
  }
  .mrpt-table th.center, .mrpt-table td.center { text-align: center; }
  .mrpt-table th.num, .mrpt-table td.num { text-align: left; }
  .mrpt-table td {
    border: 1px solid #cbd5e1;
    padding: 6px 6px;
    text-align: right;
    color: #0f172a;
    vertical-align: middle;
  }
  .mrpt-table tbody tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .mrpt-table tbody tr:nth-child(even) td {
    background: #f8fafc;
  }
  .mrpt-table tbody tr.mrpt-row-prior td {
    background: #fef3c7 !important;
    font-weight: 700;
    color: #78350f;
  }
  .mrpt-table tfoot td {
    background: #e2e8f0 !important;
    font-weight: 900;
    border: 1px solid #94a3b8;
    border-top: 2px solid #0f172a;
    padding: 7px 6px;
    color: #0f172a;
  }
  .mrpt-summary-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px 14px;
    margin: 10px 0 12px 0;
    font-size: 10.5px;
    line-height: 1.9;
    break-inside: avoid;
  }
  .mrpt-summary-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 2px 0;
  }
  .mrpt-summary-row.total {
    border-top: 1.5px solid #0f172a;
    margin-top: 5px;
    padding-top: 6px;
    font-size: 12px;
    font-weight: 900;
    color: #0f172a;
  }
  .mrpt-note-box {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 9px 12px;
    margin: 8px 0 12px 0;
    font-size: 10px;
    line-height: 1.7;
    color: #1e293b;
    break-inside: avoid;
  }
  .mrpt-tag {
    display: inline-block;
    padding: 1px 7px;
    border-radius: 4px;
    font-size: 9px;
    font-weight: 800;
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
  }
  .mrpt-tag.debt { background: #fff1f2; border-color: #fecdd3; color: #be123c; }
  .mrpt-tag.credit { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
  .mrpt-tag.neutral { background: #f1f5f9; border-color: #cbd5e1; color: #475569; }
  .mrpt-tag.warn { background: #fffbeb; border-color: #fde68a; color: #b45309; }
  .mrpt-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  .mrpt-ltr { direction: ltr; unicode-bidi: embed; }
  .mrpt-in { color: #047857; font-weight: 700; }
  .mrpt-out { color: #be123c; font-weight: 700; }
  .mrpt-bal { color: #0f172a; font-weight: 800; }
  .mrpt-muted { color: #64748b; font-size: 9px; }
  .mrpt-sigs {
    display: table;
    width: 100%;
    table-layout: fixed;
    margin-top: 30px;
    text-align: center;
    font-size: 10px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .mrpt-sig-box {
    display: table-cell;
    padding: 0 14px;
    vertical-align: top;
  }
  .mrpt-sig-line {
    border-top: 1px dashed #64748b;
    margin-top: 34px;
    padding-top: 6px;
  }
  .mrpt-sig-title {
    font-weight: 800;
    color: #1e293b;
  }
  .mrpt-sig-sub {
    font-size: 9px;
    color: #64748b;
    margin-top: 2px;
  }
  .mrpt-footer {
    margin-top: 18px;
    border-top: 1px solid #cbd5e1;
    padding-top: 7px;
    text-align: center;
    font-size: 9px;
    color: #64748b;
    break-inside: avoid;
  }
`;

export function generatePrintDocumentHtml(options: {
  title: string;
  bodyHtml: string;
  isThermal?: boolean;
}): string {
  const { title, bodyHtml, isThermal = false } = options;
  const resolveFontUrl = (fileName: string): string => {
    try {
      if (typeof window !== 'undefined' && window.location?.href) {
        return new URL(`fonts/${fileName}`, window.location.href).href;
      }
    } catch {
      // fallback to relative path
    }
    return `./fonts/${fileName}`;
  };

  return `<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
  <meta charset="utf-8">
  <title>${escapePrintHtml(title)}</title>
  <style>
    @font-face {
      font-family: 'Vazirmatn';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${resolveFontUrl('vazirmatn-arabic-wght-normal.woff2')}') format('woff2');
    }
    @font-face {
      font-family: 'Vazirmatn';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${resolveFontUrl('vazirmatn-latin-wght-normal.woff2')}') format('woff2');
    }
    @font-face {
      font-family: 'Estedad';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${resolveFontUrl('estedad-arabic-wght-normal.woff2')}') format('woff2');
    }
    @font-face {
      font-family: 'Estedad';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${resolveFontUrl('estedad-latin-wght-normal.woff2')}') format('woff2');
    }

    @page {
      size: ${isThermal ? '80mm auto' : 'A4 portrait'};
      margin: ${isThermal ? '0mm' : '8mm'};
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      direction: rtl;
      font-family: 'Vazirmatn', system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif;
      font-size: 11px;
      line-height: 1.45;
      overflow-x: hidden;
      font-synthesis: none;
    }

    h1, h2, h3, h4, h5, h6, th {
      font-family: 'Estedad', 'Vazirmatn', sans-serif;
      letter-spacing: 0;
    }

    .printable-sheet {
      width: ${isThermal ? '72mm' : '100%'};
      max-width: ${isThermal ? '72mm' : '210mm'};
      margin: 0 auto;
      padding: ${isThermal ? '2mm' : '4mm'};
      background: #fff;
      box-sizing: border-box;
      overflow: hidden;
      word-break: break-word;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      text-align: right;
    }

    th {
      background: #0f172a;
      font-weight: 700;
      color: #ffffff;
    }

    ${SHARED_PRINT_REPORT_CSS}

    .no-print {
      display: none !important;
    }
  </style>
</head>
<body>
  <div class="printable-sheet">
    ${bodyHtml}
  </div>
</body>
</html>`;
}

export function printHtmlContent(options: {
  title: string;
  bodyHtml: string;
  isThermal?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      let printMount = document.getElementById('mehregan-print-mount');
      if (!printMount) {
        printMount = document.createElement('div');
        printMount.id = 'mehregan-print-mount';
        document.body.appendChild(printMount);
      }

      const prevTitle = document.title;
      document.title = options.title || 'چاپ گزارش - سامانه مهرگان';

      const cleanup = () => {
        document.body.classList.remove('mehregan-printing');
        if (printMount) {
          printMount.innerHTML = '';
        }
        document.title = prevTitle;
        window.removeEventListener('afterprint', cleanup);
        window.removeEventListener('keydown', handleKeyDown);
        resolve(true);
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          cleanup();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('afterprint', cleanup);

      // Render print UI with a crisp on-screen action bar (hidden in @media print)
      printMount.innerHTML = `
        <div class="mehregan-print-topbar no-print">
          <div class="print-topbar-info">
            <span class="print-badge">پیش‌نمایش چاپ</span>
            <span class="print-title">${escapePrintHtml(options.title)}</span>
          </div>
          <div class="print-topbar-actions">
            <button id="mehregan-btn-do-print" class="print-btn-primary" type="button" title="کلیک کنید یا کلیدهای Ctrl+P را بفشارید">
              چاپ مستقیم / ذخیره PDF
            </button>
            <button id="mehregan-btn-download-html" class="print-btn-secondary" type="button" title="دانلود فایل HTML سند">
              دانلود فایل سند
            </button>
            <button id="mehregan-btn-close-print" class="print-btn-close" type="button" title="بستن پیش‌نمایش و بازگشت (کلید Esc)">
              بستن و بازگشت
            </button>
          </div>
        </div>
        <div class="mehregan-print-viewport">
          <div class="printable-sheet ${options.isThermal ? 'is-thermal' : 'is-a4'}">
            ${options.bodyHtml}
          </div>
        </div>
      `;

      // Wire topbar buttons
      document.getElementById('mehregan-btn-close-print')?.addEventListener('click', cleanup);
      document.getElementById('mehregan-btn-download-html')?.addEventListener('click', () => {
        downloadInvoiceHtml(options.title || 'document', options.title, options.bodyHtml, options.isThermal);
      });
      document.getElementById('mehregan-btn-do-print')?.addEventListener('click', () => {
        try {
          window.focus();
          window.print();
        } catch (e) {
          console.warn('Direct print invocation error:', e);
        }
      });

      // Activate print mode in DOM
      document.body.classList.add('mehregan-printing');

      // Attempt immediate print trigger after layout settles
      setTimeout(() => {
        try {
          window.focus();
          window.print();
        } catch (err) {
          console.warn('Initial window.print notice:', err);
        }
      }, 220);
    } catch (err) {
      console.error('Failed to prepare print mount:', err);
      try {
        window.print();
      } catch {
        // ignore
      }
      resolve(true);
    }
  });
}

export function downloadInvoiceHtml(filename: string, title: string, bodyHtml: string, isThermal: boolean = false) {
  try {
    const fullHtml = generatePrintDocumentHtml({ title, bodyHtml, isThermal });
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.html') ? filename : `${filename}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Failed to download invoice HTML:', err);
  }
}

/**
 * Trigger print flow for the currently active workspace tab
 * Uses existing #mehregan-print-mount infrastructure and unified .mrpt-* system
 */
export async function triggerTabPrintFlow(activeTab: string, foundationData?: any): Promise<boolean> {
  const companyName = foundationData?.settings?.companyName || 'سامانه حسابداری مهرگان';
  const companyPhone = foundationData?.settings?.phone || foundationData?.settings?.companyPhone || '';
  const currentDate = new Date().toLocaleDateString('fa-IR');
  const currentTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  const displayCurrency = getDisplayCurrencyMode(foundationData?.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const fmt = (irr: number) => irrToDisplayAmount(irr, displayCurrency).toLocaleString('fa-IR');

  switch (activeTab) {
    case 'SALES': {
      const invoices: any[] = foundationData?.salesInvoices || [];
      const sumTotalIrr = invoices.reduce((s, inv) => s + Number(inv.totalInvoiceAmountIrr || 0), 0);
      const sumPaidIrr = invoices.reduce((s, inv) => s + Number(inv.paidAmountIrr || 0), 0);
      const sumRemainIrr = Math.max(0, sumTotalIrr - sumPaidIrr);

      const rows = invoices
        .map((inv, idx) => {
          const isPaid = inv.status === 'PAID' || Number(inv.remainingBalanceIrr || 0) <= 0;
          return `
            <tr>
              <td class="center">${(idx + 1).toLocaleString('fa-IR')}</td>
              <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(inv.invoiceNumber)}</td>
              <td><strong>${escapePrintHtml(inv.customerTitleFa || '—')}</strong></td>
              <td class="center mrpt-mono">${escapePrintHtml(inv.dateJalali || '—')}</td>
              <td class="num mrpt-mono mrpt-bal">${fmt(inv.totalInvoiceAmountIrr || 0)}</td>
              <td class="num mrpt-mono mrpt-in">${fmt(inv.paidAmountIrr || 0)}</td>
              <td class="center">
                <span class="mrpt-tag ${isPaid ? 'credit' : 'warn'}">${isPaid ? 'تسویه کامل' : 'در انتظار / نسیه'}</span>
              </td>
            </tr>
          `;
        })
        .join('');

      return printHtmlContent({
        title: `گزارش فاکتورهای فروش - ${companyName}`,
        bodyHtml: `
          <div class="mrpt-doc">
            ${buildPrintHeaderHtml({
              companyName,
              title: 'گزارش رسمی فاکتورهای فروش و صورت‌حساب‌ها',
              companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
              accentColor: '#0369a1',
              metaRows: [
                { label: 'تاریخ چاپ', value: currentDate },
                { label: 'ساعت تهیه', value: currentTime },
                { label: 'واحد پول', value: currLabel },
                { label: 'تعداد فاکتور', value: `${invoices.length.toLocaleString('fa-IR')} فقره` },
              ],
            })}
            <div class="mrpt-kpis">
              <div class="mrpt-kpi tone-blue">
                <div class="mrpt-kpi-lbl">جمع کل فروش</div>
                <div class="mrpt-kpi-val">${fmt(sumTotalIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
              <div class="mrpt-kpi tone-emerald">
                <div class="mrpt-kpi-lbl">جمع دریافتی‌ها</div>
                <div class="mrpt-kpi-val">${fmt(sumPaidIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
              <div class="mrpt-kpi tone-rose">
                <div class="mrpt-kpi-lbl">مانده مطالبات</div>
                <div class="mrpt-kpi-val">${fmt(sumRemainIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
            </div>
            <table class="mrpt-table">
              <thead>
                <tr>
                  <th class="center" style="width:36px;">ردیف</th>
                  <th class="center" style="width:92px;">شماره فاکتور</th>
                  <th>نام خریدار / مشتری</th>
                  <th class="center" style="width:78px;">تاریخ</th>
                  <th class="num" style="width:105px;">مبلغ کل (${currLabel})</th>
                  <th class="num" style="width:105px;">دریافتی (${currLabel})</th>
                  <th class="center" style="width:86px;">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="7" class="center">هیچ فاکتوری ثبت نشده است.</td></tr>'}
              </tbody>
              ${invoices.length > 0 ? `
                <tfoot>
                  <tr>
                    <td colspan="4" style="text-align:left;">جمع کل (${currLabel}):</td>
                    <td class="num mrpt-mono">${fmt(sumTotalIrr)}</td>
                    <td class="num mrpt-mono mrpt-in">${fmt(sumPaidIrr)}</td>
                    <td class="center mrpt-out">${fmt(sumRemainIrr)}</td>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
            ${buildPrintSignaturesHtml([
              { title: 'تنظیم‌کننده گزارش فروش' },
              { title: 'تأیید مدیریت مالی' },
            ])}
            ${buildPrintFooterHtml()}
          </div>
        `,
      });
    }

    case 'INVENTORY': {
      const items: any[] = foundationData?.items || [];
      const totalStockCount = items.reduce((s, item) => s + Number(item.totalStock || 0), 0);
      const totalRetailValueIrr = items.reduce(
        (s, item) => s + Number(item.totalStock || 0) * Number(item.salePriceIrr || 0),
        0
      );

      const rows = items
        .map(
          (item, idx) => `
            <tr>
              <td class="center">${(idx + 1).toLocaleString('fa-IR')}</td>
              <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(item.itemCode || '—')}</td>
              <td><strong>${escapePrintHtml(item.titleFa || '—')}</strong></td>
              <td>${escapePrintHtml(item.model || '—')}</td>
              <td class="center mrpt-mono mrpt-bal">${Number(item.totalStock ?? 0).toLocaleString('fa-IR')}</td>
              <td class="num mrpt-mono">${fmt(item.salePriceIrr || 0)}</td>
              <td class="num mrpt-mono mrpt-bal">${fmt(Number(item.totalStock || 0) * Number(item.salePriceIrr || 0))}</td>
            </tr>
          `
        )
        .join('');

      return printHtmlContent({
        title: `کاتالوگ و موجودی انبار - ${companyName}`,
        bodyHtml: `
          <div class="mrpt-doc">
            ${buildPrintHeaderHtml({
              companyName,
              title: 'گزارش موجودی انبار و کاتالوگ اقلام',
              companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
              accentColor: '#047857',
              metaRows: [
                { label: 'تاریخ چاپ', value: currentDate },
                { label: 'ساعت تهیه', value: currentTime },
                { label: 'واحد پول', value: currLabel },
                { label: 'تعداد اقلام', value: `${items.length.toLocaleString('fa-IR')} قلم` },
              ],
            })}
            <div class="mrpt-kpis">
              <div class="mrpt-kpi tone-slate">
                <div class="mrpt-kpi-lbl">تنوع اقلام کاتالوگ</div>
                <div class="mrpt-kpi-val">${items.length.toLocaleString('fa-IR')} <span class="mrpt-muted">قلم</span></div>
              </div>
              <div class="mrpt-kpi tone-emerald">
                <div class="mrpt-kpi-lbl">جمع کل موجودی تعدادی</div>
                <div class="mrpt-kpi-val">${totalStockCount.toLocaleString('fa-IR')} <span class="mrpt-muted">واحد</span></div>
              </div>
              <div class="mrpt-kpi tone-blue">
                <div class="mrpt-kpi-lbl">ارزش فروش موجودی</div>
                <div class="mrpt-kpi-val">${fmt(totalRetailValueIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
            </div>
            <table class="mrpt-table">
              <thead>
                <tr>
                  <th class="center" style="width:36px;">ردیف</th>
                  <th class="center" style="width:82px;">کد کالا</th>
                  <th>عنوان و شرح کالا</th>
                  <th style="width:110px;">مدل / مشخصات</th>
                  <th class="center" style="width:60px;">موجودی</th>
                  <th class="num" style="width:95px;">قیمت فروش (${currLabel})</th>
                  <th class="num" style="width:105px;">ارزش کل (${currLabel})</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="7" class="center">کالایی ثبت نشده است.</td></tr>'}
              </tbody>
              ${items.length > 0 ? `
                <tfoot>
                  <tr>
                    <td colspan="4" style="text-align:left;">جمع کل موجودی انبار:</td>
                    <td class="center mrpt-mono">${totalStockCount.toLocaleString('fa-IR')}</td>
                    <td class="num mrpt-muted">—</td>
                    <td class="num mrpt-mono">${fmt(totalRetailValueIrr)}</td>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
            ${buildPrintSignaturesHtml([
              { title: 'مسئول انبار و کنترل موجودی' },
              { title: 'تأیید مدیریت بازرگانی' },
            ])}
            ${buildPrintFooterHtml()}
          </div>
        `,
      });
    }

    case 'PARTIES': {
      const parties: any[] = foundationData?.parties || [];
      let sumDebtorIrr = 0;
      let sumCreditorIrr = 0;
      const rows = parties
        .map((p, idx) => {
          const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
          if (bal < 0) sumDebtorIrr += Math.abs(bal);
          if (bal > 0) sumCreditorIrr += bal;
          const balStatus = bal < 0 ? 'بدهکار' : bal > 0 ? 'بستانکار' : 'بی‌حساب';
          const tagCls = bal < 0 ? 'debt' : bal > 0 ? 'credit' : 'neutral';
          return `
            <tr>
              <td class="center">${(idx + 1).toLocaleString('fa-IR')}</td>
              <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(p.partyCode || '—')}</td>
              <td>
                <strong>${escapePrintHtml(p.fullName || '—')}</strong>
                ${p.companyTitle ? `<div class="mrpt-muted">${escapePrintHtml(p.companyTitle)}</div>` : ''}
              </td>
              <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(p.mobile || '—')}</td>
              <td class="center">${escapePrintHtml(p.city || '—')}</td>
              <td class="num mrpt-mono mrpt-out">${bal < 0 ? fmt(Math.abs(bal)) : '۰'}</td>
              <td class="num mrpt-mono mrpt-in">${bal > 0 ? fmt(bal) : '۰'}</td>
              <td class="center"><span class="mrpt-tag ${tagCls}">${balStatus}</span></td>
            </tr>
          `;
        })
        .join('');

      const netIrr = sumDebtorIrr - sumCreditorIrr;
      return printHtmlContent({
        title: `دفتر اشخاص و طرفین تجاری - ${companyName}`,
        bodyHtml: `
          <div class="mrpt-doc">
            ${buildPrintHeaderHtml({
              companyName,
              title: 'دفتر تفصیلی اشخاص و طرف‌های تجاری',
              companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
              accentColor: '#0f172a',
              metaRows: [
                { label: 'تاریخ چاپ', value: currentDate },
                { label: 'ساعت تهیه', value: currentTime },
                { label: 'واحد پول', value: currLabel },
                { label: 'تعداد اشخاص', value: `${parties.length.toLocaleString('fa-IR')} نفر` },
              ],
            })}
            <div class="mrpt-kpis">
              <div class="mrpt-kpi tone-rose">
                <div class="mrpt-kpi-lbl">جمع بدهکاران (مطالبات ما)</div>
                <div class="mrpt-kpi-val">${fmt(sumDebtorIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
              <div class="mrpt-kpi tone-emerald">
                <div class="mrpt-kpi-lbl">جمع بستانکاران (بدهی ما)</div>
                <div class="mrpt-kpi-val">${fmt(sumCreditorIrr)} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
              <div class="mrpt-kpi tone-slate">
                <div class="mrpt-kpi-lbl">تراز خالص (${netIrr > 0 ? 'مطالبات' : netIrr < 0 ? 'بدهی' : 'متوازن'})</div>
                <div class="mrpt-kpi-val">${fmt(Math.abs(netIrr))} <span class="mrpt-muted">${currLabel}</span></div>
              </div>
            </div>
            <table class="mrpt-table">
              <thead>
                <tr>
                  <th class="center" style="width:34px;">ردیف</th>
                  <th class="center" style="width:70px;">کد حساب</th>
                  <th>نام شخص / شرکت</th>
                  <th class="center" style="width:92px;">موبایل</th>
                  <th class="center" style="width:74px;">شهر</th>
                  <th class="num" style="width:98px;">بدهکار (${currLabel})</th>
                  <th class="num" style="width:98px;">بستانکار (${currLabel})</th>
                  <th class="center" style="width:66px;">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="8" class="center">طرف تجاری یافت نشد.</td></tr>'}
              </tbody>
              ${parties.length > 0 ? `
                <tfoot>
                  <tr>
                    <td colspan="5" style="text-align:left;">جمع کل تراز اشخاص (${currLabel}):</td>
                    <td class="num mrpt-mono mrpt-out">${fmt(sumDebtorIrr)}</td>
                    <td class="num mrpt-mono mrpt-in">${fmt(sumCreditorIrr)}</td>
                    <td class="center">—</td>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
            ${buildPrintSignaturesHtml([
              { title: 'تنظیم‌کننده / حسابدار' },
              { title: 'تأیید مدیریت' },
            ])}
            ${buildPrintFooterHtml()}
          </div>
        `,
      });
    }

    default: {
      const mainEl = document.querySelector('main');
      if (mainEl) {
        return printHtmlContent({
          title: `گزارش چاپی - ${companyName}`,
          bodyHtml: `
            <div class="mrpt-doc">
              ${buildPrintHeaderHtml({
                companyName,
                title: 'گزارش چاپی صفحه جاری',
                subtitle: `بخش: ${activeTab}`,
                metaRows: [
                  { label: 'تاریخ چاپ', value: currentDate },
                  { label: 'ساعت تهیه', value: currentTime },
                ],
              })}
              <div>${mainEl.innerHTML}</div>
              ${buildPrintFooterHtml()}
            </div>
          `,
        });
      }
      window.print();
      return true;
    }
  }
}
