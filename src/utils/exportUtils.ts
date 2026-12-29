import * as XLSX from 'xlsx';
import {
  printHtmlContent,
  escapePrintHtml,
  buildPrintHeaderHtml,
  buildPrintSignaturesHtml,
  buildPrintFooterHtml,
} from './printUtils';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

/**
 * خروجی استاندارد به فرمت اکسل (XLSX) با راست‌به‌چپ (RTL) و هدرهای فارسی
 */
export function exportToExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  data: Record<string, unknown>[]
) {
  // آماده‌سازی آرایه داده‌ها با هدرهای مشخص‌شده
  const formattedRows = data.map((item) => {
    const row: Record<string, unknown> = {};
    columns.forEach((col) => {
      row[col.header] = item[col.key] !== undefined && item[col.key] !== null ? item[col.key] : '';
    });
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);

  // تنظیم عرض ستون‌ها
  worksheet['!cols'] = columns.map((col) => ({
    wch: col.width || Math.max(col.header.length * 2, 16),
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));

  // جهت راست‌به‌چپ شیت
  if (!workbook.Workbook) {
    workbook.Workbook = {};
  }
  workbook.Workbook.Views = [{ RTL: true }];

  const cleanFilename = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, cleanFilename);
}

/**
 * چاپ و خروجی استاندارد PDF با رندرینگ کامل یونیکد، استایل راست‌به‌چپ و سربرگ تجاری یکپارچه
 */
export async function exportToPdf(
  title: string,
  columns: ExportColumn[],
  data: Record<string, unknown>[],
  metadata?: { docNumber?: string; dateJalali?: string; summaryFa?: string; companyName?: string }
) {
  const tableHeaders = columns.map((c) => `<th>${escapePrintHtml(c.header)}</th>`).join('');
  const tableRows = data
    .map((row, idx) => {
      const cells = columns
        .map((c) => {
          const val = row[c.key];
          return `<td>${val !== undefined && val !== null ? escapePrintHtml(String(val)) : '—'}</td>`;
        })
        .join('');
      return `<tr><td class="center mrpt-mono">${(idx + 1).toLocaleString('fa-IR')}</td>${cells}</tr>`;
    })
    .join('');

  const metaRows: Array<{ label: string; value: string; mono?: boolean }> = [];
  if (metadata?.docNumber) {
    metaRows.push({ label: 'شماره سند', value: metadata.docNumber, mono: true });
  }
  metaRows.push({
    label: 'تاریخ استخراج',
    value: metadata?.dateJalali || new Date().toLocaleDateString('fa-IR'),
  });
  metaRows.push({
    label: 'تعداد ردیف‌ها',
    value: `${data.length.toLocaleString('fa-IR')} مورد`,
  });

  const bodyHtml = `
    <div class="mrpt-doc">
      ${buildPrintHeaderHtml({
        companyName: metadata?.companyName || 'سامانه جامع مدیریت و حسابداری مهرگان',
        title,
        metaRows,
      })}

      ${
        metadata?.summaryFa
          ? `<div class="mrpt-note-box"><strong>خلاصه گزارش:</strong> ${escapePrintHtml(metadata.summaryFa)}</div>`
          : ''
      }

      <table class="mrpt-table">
        <thead>
          <tr>
            <th class="center" style="width: 38px;">ردیف</th>
            ${tableHeaders}
          </tr>
        </thead>
        <tbody>
          ${tableRows || `<tr><td colspan="${columns.length + 1}" class="center mrpt-muted" style="padding:16px;">هیچ داده‌ای برای نمایش یافت نشد.</td></tr>`}
        </tbody>
      </table>

      ${buildPrintSignaturesHtml([
        { title: 'تهیه‌کننده گزارش' },
        { title: 'تأیید و امضاء مدیریت' },
      ])}
      ${buildPrintFooterHtml('گزارش تولیدشده توسط سامانه جامع حسابداری، انبار و فروش مهرگان')}
    </div>
  `;

  await printHtmlContent({
    title,
    bodyHtml,
    isThermal: false,
  });
}
