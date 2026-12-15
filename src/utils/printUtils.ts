/**
 * Print Utilities for Mehregan ERP
 * Provides multi-strategy rock-solid printing across browsers and iframe environments.
 */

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
  <title>${title}</title>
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
      font-size: ${isThermal ? '11px' : '11px'};
      line-height: 1.4;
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
      padding: ${isThermal ? '2mm' : '6mm'};
      background: #fff;
      box-sizing: border-box;
      overflow: hidden;
      word-break: break-word;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0;
    }

    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      text-align: right;
    }

    th {
      background: #f1f5f9;
      font-weight: 800;
      color: #1e293b;
    }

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
      document.title = options.title || 'چاپ فاکتور و گزارش - سامانه مهرگان';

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

      // Render print UI with an on-screen action bar (hidden in @media print)
      printMount.innerHTML = `
        <div class="mehregan-print-topbar no-print">
          <div class="print-topbar-info">
            <span class="print-badge">🖨️ حالت چاپ و صدور سند</span>
            <span class="print-title">${options.title}</span>
          </div>
          <div class="print-topbar-actions">
            <button id="mehregan-btn-do-print" class="print-btn-primary" type="button" title="کلیک کنید یا کلیدهای Ctrl+P را بفشارید">
              🖨️ چاپ مستقیم / ذخیره PDF
            </button>
            <button id="mehregan-btn-download-html" class="print-btn-secondary" type="button" title="دانلود فایل HTML سند">
              📥 دانلود فایل سند
            </button>
            <button id="mehregan-btn-close-print" class="print-btn-close" type="button" title="بستن پیش‌نمایش و بازگشت (کلید Esc)">
              ✖ بستن و بازگشت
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
      }, 200);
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
 * Uses existing #mehregan-print-mount infrastructure
 */
export async function triggerTabPrintFlow(activeTab: string, foundationData?: any): Promise<boolean> {
  const companyName = foundationData?.settings?.companyName || 'سامانه حسابداری مهرگان';
  const currentDate = new Date().toLocaleDateString('fa-IR');

  switch (activeTab) {
    case 'SALES': {
      const invoices = foundationData?.salesInvoices || [];
      const rows = invoices.slice(0, 50).map((inv: any, idx: number) => `
        <tr>
          <td style="text-align: center;">${idx + 1}</td>
          <td style="text-align: center; font-family: monospace;">${inv.invoiceNumber}</td>
          <td>${inv.customerTitleFa}</td>
          <td style="text-align: center;">${inv.dateJalali}</td>
          <td style="text-align: left; font-family: monospace;">${((inv.totalInvoiceAmountIrr || 0) / 10).toLocaleString('fa-IR')}</td>
          <td style="text-align: left; font-family: monospace;">${((inv.paidAmountIrr || 0) / 10).toLocaleString('fa-IR')}</td>
          <td style="text-align: center;">${inv.status === 'PAID' ? 'تسویه کامل' : 'در انتظار / نسیه'}</td>
        </tr>
      `).join('');

      return printHtmlContent({
        title: `گزارش فاکتورهای فروش - ${companyName}`,
        bodyHtml: `
          <div style="direction: rtl; font-family: 'Vazirmatn', sans-serif; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 15px;">
              <div>
                <h2 style="margin: 0; color: #0369a1; font-size: 16px;">گزارش رسمی فروش و صورت‌حساب‌ها</h2>
                <div style="color: #64748b; font-size: 11px; margin-top: 4px;">${companyName}</div>
              </div>
              <div style="text-align: left; font-size: 11px; color: #475569;">
                <div>تاریخ چاپ: ${currentDate}</div>
                <div>تعداد فاکتورها: ${invoices.length}</div>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 35px; text-align: center;">ردیف</th>
                  <th style="text-align: center;">شماره فاکتور</th>
                  <th>نام خریدار / مشتری</th>
                  <th style="text-align: center;">تاریخ</th>
                  <th style="text-align: left;">مبلغ کل (تومان)</th>
                  <th style="text-align: left;">دریافتی (تومان)</th>
                  <th style="text-align: center;">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="7" style="text-align: center; padding: 12px;">هیچ فاکتوری ثبت نشده است.</td></tr>'}
              </tbody>
            </table>
          </div>
        `,
      });
    }

    case 'INVENTORY': {
      const items = foundationData?.items || [];
      const rows = items.slice(0, 60).map((item: any, idx: number) => `
        <tr>
          <td style="text-align: center;">${idx + 1}</td>
          <td style="text-align: center; font-family: monospace;">${item.itemCode}</td>
          <td>${item.titleFa}</td>
          <td>${item.model || '—'}</td>
          <td style="text-align: center; font-family: monospace; font-weight: bold;">${(item.totalStock ?? 0).toLocaleString('fa-IR')}</td>
          <td style="text-align: left; font-family: monospace;">${((item.salePriceIrr || 0) / 10).toLocaleString('fa-IR')}</td>
        </tr>
      `).join('');

      return printHtmlContent({
        title: `کاتالوگ و موجودی انبار - ${companyName}`,
        bodyHtml: `
          <div style="direction: rtl; font-family: 'Vazirmatn', sans-serif; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #059669; padding-bottom: 10px; margin-bottom: 15px;">
              <div>
                <h2 style="margin: 0; color: #047857; font-size: 16px;">فهرست موجودی انبار و کاتالوگ اقلام</h2>
                <div style="color: #64748b; font-size: 11px; margin-top: 4px;">${companyName}</div>
              </div>
              <div style="text-align: left; font-size: 11px; color: #475569;">
                <div>تاریخ چاپ: ${currentDate}</div>
                <div>تعداد اقلام: ${items.length}</div>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 35px; text-align: center;">ردیف</th>
                  <th style="text-align: center;">کد کالا</th>
                  <th>عنوان و شرح کالا</th>
                  <th>مدل سخت‌افزاری</th>
                  <th style="text-align: center;">موجودی</th>
                  <th style="text-align: left;">قیمت فروش (تومان)</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="6" style="text-align: center; padding: 12px;">کالایی ثبت نشده است.</td></tr>'}
              </tbody>
            </table>
          </div>
        `,
      });
    }

    case 'PARTIES': {
      const parties = foundationData?.parties || [];
      const rows = parties.slice(0, 50).map((p: any, idx: number) => `
        <tr>
          <td style="text-align: center;">${idx + 1}</td>
          <td style="text-align: center; font-family: monospace;">${p.partyCode}</td>
          <td><strong>${p.fullName}</strong> ${p.companyTitle ? `(${p.companyTitle})` : ''}</td>
          <td style="text-align: center; font-family: monospace;">${p.mobile || '—'}</td>
          <td style="text-align: center;">${p.city || '—'}</td>
          <td style="text-align: left; font-family: monospace;">${((p.transactionsSummary?.netBalanceIrr || 0) / 10).toLocaleString('fa-IR')}</td>
        </tr>
      `).join('');

      return printHtmlContent({
        title: `دفتر اشخاص و طرفین تجاری - ${companyName}`,
        bodyHtml: `
          <div style="direction: rtl; font-family: 'Vazirmatn', sans-serif; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #7c3aed; padding-bottom: 10px; margin-bottom: 15px;">
              <div>
                <h2 style="margin: 0; color: #6d28d9; font-size: 16px;">دفتر تفصیلی اشخاص و طرف‌های تجاری</h2>
                <div style="color: #64748b; font-size: 11px; margin-top: 4px;">${companyName}</div>
              </div>
              <div style="text-align: left; font-size: 11px; color: #475569;">
                <div>تاریخ چاپ: ${currentDate}</div>
                <div>تعداد اشخاص: ${parties.length}</div>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 35px; text-align: center;">ردیف</th>
                  <th style="text-align: center;">کد حساب</th>
                  <th>نام شخص / شرکت</th>
                  <th style="text-align: center;">موبایل</th>
                  <th style="text-align: center;">شهر</th>
                  <th style="text-align: left;">تراز مانده (تومان)</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="6" style="text-align: center; padding: 12px;">طرف تجاری یافت نشد.</td></tr>'}
              </tbody>
            </table>
          </div>
        `,
      });
    }

    default: {
      // General view print fallback: clone visible main or render standard printable summary
      const mainEl = document.querySelector('main');
      if (mainEl) {
        return printHtmlContent({
          title: `گزارش چاپی سامانه مهرگان - ${activeTab}`,
          bodyHtml: `
            <div style="direction: rtl; font-family: 'Vazirmatn', sans-serif; font-size: 11px;">
              <div style="border-bottom: 2px solid #0284c7; padding-bottom: 8px; margin-bottom: 14px; display: flex; justify-content: space-between;">
                <div>
                  <h2 style="margin: 0; color: #0284c7; font-size: 15px;">${companyName}</h2>
                  <div style="color: #64748b; font-size: 10px; margin-top: 3px;">بخش: ${activeTab}</div>
                </div>
                <div style="text-align: left; font-size: 10px; color: #64748b;">
                  <div>تاریخ چاپ: ${currentDate}</div>
                </div>
              </div>
              <div>${mainEl.innerHTML}</div>
            </div>
          `,
        });
      }
      window.print();
      return true;
    }
  }
}
