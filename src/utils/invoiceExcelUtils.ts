import * as XLSX from 'xlsx';
import type {
  CostAllocationMethod,
  ForeignCurrencyCode,
  PurchaseInvoiceRecord,
  PurchaseLandedCosts,
  SalesInvoiceRecord,
  SalesInvoiceType,
  SalesPaymentMethod,
} from '../types/foundation';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
  irrToDisplayAmount,
} from './currencyUtils';

export interface ImportedPurchaseLinePayload {
  itemCode?: string;
  itemTitleFa: string;
  quantity: number;
  unitPriceForeign: number;
  discountIrr?: number;
  vatAmountIrr?: number;
  serialNumbers?: string[];
  notesFa?: string;
}

export interface ImportedPurchaseInvoicePayload {
  invoiceNumber?: string;
  supplierInvoiceNumber?: string;
  supplierName: string;
  supplierPhone?: string;
  warehouseName?: string;
  dateJalali?: string;
  dueDateJalali?: string;
  currency?: ForeignCurrencyCode;
  exchangeRateToIrr?: number;
  costAllocationMethod?: CostAllocationMethod;
  landedCosts?: Partial<PurchaseLandedCosts>;
  paidAmountIrr?: number;
  notesFa?: string;
  lines: ImportedPurchaseLinePayload[];
  previewTotalIrr: number;
}

export interface ImportedSalesLinePayload {
  itemCode?: string;
  itemTitleFa: string;
  quantity: number;
  unitPriceIrr: number;
  discountIrr?: number;
  vatAmountIrr?: number;
  notesFa?: string;
}

export interface ImportedSalesInvoicePayload {
  invoiceNumber?: string;
  saleType?: SalesInvoiceType;
  customerName: string;
  customerPhone?: string;
  warehouseName?: string;
  dateJalali?: string;
  dueDateJalali?: string;
  paidAmountIrr?: number;
  paymentMethod?: SalesPaymentMethod;
  notesFa?: string;
  lines: ImportedSalesLinePayload[];
  previewTotalIrr: number;
}

export interface ExcelParseResult<T> {
  ok: boolean;
  invoices: T[];
  errors: string[];
  detectedUnitLabel: string;
}

function normalizeDigitsAndText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim();
}

function parseExcelNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const s = normalizeDigitsAndText(raw)
    .replace(/[,٬،\s]/g, '')
    .replace(/[^\d.-]/g, '');
  if (!s || s === '-' || s === '.') return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function detectUnitModeFromValueOrHeaders(
  explicitUnitVal: unknown,
  headers: string[]
): DisplayCurrencyMode {
  const unitText = normalizeDigitsAndText(explicitUnitVal).toUpperCase();
  if (unitText === 'IRR' || /ریال|RIAL/.test(unitText)) return 'IRR';
  if (unitText === 'IRT' || /تومان|تومن|TOMAN/.test(unitText)) return 'IRT';

  const joinedHeaders = headers.map((h) => normalizeDigitsAndText(h)).join(' ');
  if (/ریال|IRR/i.test(joinedHeaders) && !/تومان|IRT/i.test(joinedHeaders)) {
    return 'IRR';
  }
  return 'IRT';
}

function getRowField(row: Record<string, unknown>, candidates: string[]): unknown {
  for (const key of candidates) {
    if (key in row && row[key] !== undefined && row[key] !== '') {
      return row[key];
    }
  }
  const entries = Object.entries(row);
  for (const [k, v] of entries) {
    if (v === undefined || v === '') continue;
    const normK = normalizeDigitsAndText(k).replace(/\s+/g, ' ').toLowerCase();
    for (const c of candidates) {
      const normC = normalizeDigitsAndText(c).replace(/\s+/g, ' ').toLowerCase();
      if (normK === normC || normK.startsWith(`${normC} (`) || normK.includes(normC)) {
        return v;
      }
    }
  }
  return '';
}

function applyRtlAndWidths(ws: XLSX.WorkSheet, widths: number[]) {
  ws['!cols'] = widths.map((wch) => ({ wch }));
  if (!ws['!views']) ws['!views'] = [{}];
  (ws['!views'][0] as any).rightToLeft = true;
}

// ============================================================================
// PURCHASE INVOICE EXCEL EXPORT / TEMPLATE / IMPORT
// ============================================================================

export function buildPurchaseInvoicesWorkbook(
  invoices: PurchaseInvoiceRecord[],
  mode: DisplayCurrencyMode
): XLSX.WorkBook {
  const unitLabel = getCurrencyLabel(mode);
  const unitCode = mode;

  const headerRows = invoices.map((inv) => ({
    'شماره فاکتور': inv.invoiceNumber,
    'شماره فاکتور تأمین‌کننده': inv.supplierInvoiceNumber || '',
    'نام تأمین‌کننده': inv.supplierTitleFa,
    'انبار مقصد': inv.targetWarehouseTitleFa,
    'تاریخ فاکتور': inv.dateJalali,
    'تاریخ سررسید': inv.dueDateJalali,
    'ارز سند': inv.currency || 'IRR',
    'نرخ تسعیر (ریال)': inv.exchangeRateToIrr || 1,
    'روش تسهیم سربار': inv.costAllocationMethod || 'BY_VALUE',
    'واحد مبلغ': unitCode,
    [`مبلغ کل قابل پرداخت (${unitLabel})`]: irrToDisplayAmount(inv.totalInvoicePayableToSupplierIrr, mode),
    [`مبلغ پرداخت‌شده (${unitLabel})`]: irrToDisplayAmount(inv.paidAmountIrr, mode),
    [`هزینه حمل (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.freightCostIrr || 0, mode),
    [`بیمه (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.insuranceCostIrr || 0, mode),
    [`بسته‌بندی (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.packagingCostIrr || 0, mode),
    [`گمرک (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.customsCostIrr || 0, mode),
    [`مالیات غیرقابل استرداد (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.nonRefundableTaxIrr || 0, mode),
    [`سایر هزینه‌های سربار (${unitLabel})`]: irrToDisplayAmount(inv.landedCosts?.otherLandedCostIrr || 0, mode),
    'وضعیت': inv.status,
    'توضیحات': inv.notesFa || '',
  }));

  const lineRows: Record<string, unknown>[] = [];
  for (const inv of invoices) {
    const isForeign = inv.currency && inv.currency !== 'IRR';
    for (const ln of inv.lines || []) {
      lineRows.push({
        'شماره فاکتور': inv.invoiceNumber,
        'کد کالا': ln.itemCode || '',
        'نام کالا / خدمت': ln.itemTitleFa || ln.notesFa || 'کالا',
        'تعداد': ln.quantity,
        'واحد مبلغ': isForeign ? inv.currency : unitCode,
        [`قیمت واحد (${isForeign ? inv.currency : unitLabel})`]: isForeign
          ? ln.unitPriceForeign
          : irrToDisplayAmount(ln.unitPriceIrr, mode),
        [`تخفیف هر واحد (${unitLabel})`]: irrToDisplayAmount(ln.discountIrr || 0, mode),
        [`مالیات ردیف (${unitLabel})`]: irrToDisplayAmount(ln.vatAmountIrr || 0, mode),
        'شماره سریال‌ها (با کاما)': Array.isArray(ln.serialNumbers) ? ln.serialNumbers.join(', ') : '',
        'توضیحات ردیف': ln.notesFa || '',
      });
    }
  }

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const wsHeaders = XLSX.utils.json_to_sheet(headerRows);
  applyRtlAndWidths(wsHeaders, [18, 22, 26, 20, 14, 14, 10, 16, 16, 12, 22, 20, 18, 16, 16, 16, 22, 20, 14, 30]);
  XLSX.utils.book_append_sheet(wb, wsHeaders, 'فاکتورها');

  const wsLines = XLSX.utils.json_to_sheet(lineRows);
  applyRtlAndWidths(wsLines, [18, 16, 30, 10, 12, 20, 18, 18, 28, 26]);
  XLSX.utils.book_append_sheet(wb, wsLines, 'اقلام فاکتور');

  return wb;
}

export function exportPurchaseInvoicesForTransfer(
  invoices: PurchaseInvoiceRecord[],
  mode: DisplayCurrencyMode
): void {
  const wb = buildPurchaseInvoicesWorkbook(invoices, mode);
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `mehregan-purchase-invoices-${dateTag}.xlsx`);
}

export function downloadPurchaseExcelTemplate(mode: DisplayCurrencyMode): void {
  const sample: PurchaseInvoiceRecord = {
    id: 1,
    invoiceNumber: 'PI-SAMPLE-1001',
    supplierInvoiceNumber: 'F-9045',
    supplierId: 1,
    supplierTitleFa: 'بازرگانی نمونه تهران',
    targetWarehouseId: 1,
    targetWarehouseTitleFa: 'انبار مرکزی',
    dateJalali: '1405/09/01',
    dueDateJalali: '1405/10/01',
    currency: 'IRR',
    exchangeRateToIrr: 1,
    costAllocationMethod: 'BY_VALUE',
    landedCosts: {
      freightCostIrr: 0,
      insuranceCostIrr: 0,
      packagingCostIrr: 0,
      customsCostIrr: 0,
      nonRefundableTaxIrr: 0,
      otherLandedCostIrr: 0,
      totalLandedCostsIrr: 0,
    },
    lines: [
      {
        id: 1,
        itemId: 1,
        itemCode: 'ITM-10001',
        itemTitleFa: 'دوربین مداربسته نمونه',
        quantity: 2,
        unitPriceForeign: 15000000,
        unitPriceIrr: 15000000,
        discountIrr: 0,
        vatAmountIrr: 0,
        netPriceIrr: 30000000,
        allocatedLandedCostPerUnitIrr: 0,
        finalLandedCostPerUnitIrr: 15000000,
        totalLandedCostIrr: 30000000,
        notesFa: 'نمونه ردیف اول',
      },
    ],
    subtotalNetItemsIrr: 30000000,
    totalDiscountIrr: 0,
    totalVatIrr: 0,
    totalInvoicePayableToSupplierIrr: 30000000,
    totalInventoryValuationIrr: 30000000,
    paidAmountIrr: 0,
    remainingDebtIrr: 30000000,
    status: 'CONFIRMED',
    actorUserId: 1,
    createdAt: '',
    updatedAt: '',
    notesFa: 'قالب استاندارد انتقال فاکتور خرید',
  };
  const wb = buildPurchaseInvoicesWorkbook([sample], mode);
  XLSX.writeFile(wb, 'mehregan-purchase-import-template.xlsx');
}

export function parsePurchaseInvoicesWorkbook(
  wb: XLSX.WorkBook
): ExcelParseResult<ImportedPurchaseInvoicePayload> {
  const sheetNames = wb.SheetNames || [];
  if (sheetNames.length === 0) {
    return { ok: false, invoices: [], errors: ['فایل اکسل خالی است و هیچ شیتی ندارد.'], detectedUnitLabel: 'نامشخص' };
  }

  const headerSheetName =
    sheetNames.find((n) => /فاکتورها|invoices|headers/i.test(normalizeDigitsAndText(n))) || sheetNames[0];
  const linesSheetName = sheetNames.find((n) => /اقلام|lines|items/i.test(normalizeDigitsAndText(n)));

  const headerRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[headerSheetName], { defval: '' });
  const headerKeys = headerRows.length > 0 ? Object.keys(headerRows[0]) : [];
  const errors: string[] = [];

  // Mode 1: Two-sheet structured transfer workbook ("فاکتورها" + "اقلام فاکتور")
  if (linesSheetName && linesSheetName !== headerSheetName) {
    const lineRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[linesSheetName], { defval: '' });
    const lineKeys = lineRows.length > 0 ? Object.keys(lineRows[0]) : [];

    const linesByInv = new Map<string, ImportedPurchaseLinePayload[]>();
    const invoiceCurrencyMap = new Map<string, ForeignCurrencyCode>();

    for (const hRow of headerRows) {
      const invNo = normalizeDigitsAndText(getRowField(hRow, ['شماره فاکتور', 'invoiceNumber', 'کد فاکتور']));
      const currRaw = normalizeDigitsAndText(getRowField(hRow, ['ارز سند', 'ارز', 'currency'])).toUpperCase();
      const curr: ForeignCurrencyCode =
        currRaw === 'USD' || currRaw === 'AED' || currRaw === 'EUR' ? currRaw : 'IRR';
      if (invNo) invoiceCurrencyMap.set(invNo, curr);
    }

    let detectedUnit: DisplayCurrencyMode = 'IRT';

    lineRows.forEach((lRow, idx) => {
      const invNo = normalizeDigitsAndText(getRowField(lRow, ['شماره فاکتور', 'invoiceNumber', 'کد فاکتور']));
      if (!invNo) {
        errors.push(`ردیف ${idx + 2} در شیت «اقلام فاکتور» فاقد شماره فاکتور است.`);
        return;
      }

      const lineUnitRaw = getRowField(lRow, ['واحد مبلغ', 'واحد پول', 'unit']);
      const rowUnitMode = detectUnitModeFromValueOrHeaders(lineUnitRaw, lineKeys);
      if (rowUnitMode === 'IRR') detectedUnit = 'IRR';

      const invCurrency = invoiceCurrencyMap.get(invNo) || 'IRR';
      const isForeign = invCurrency !== 'IRR';

      const qty = Math.max(1, parseExcelNumber(getRowField(lRow, ['تعداد', 'quantity', 'qty'])));
      const rawPrice = parseExcelNumber(getRowField(lRow, ['قیمت واحد', 'فی', 'unitPrice']));
      const rawDisc = parseExcelNumber(getRowField(lRow, ['تخفیف هر واحد', 'تخفیف', 'discount']));
      const rawVat = parseExcelNumber(getRowField(lRow, ['مالیات ردیف', 'مالیات', 'vat']));
      const serialText = normalizeDigitsAndText(getRowField(lRow, ['شماره سریال‌ها', 'سریال', 'serialNumbers']));
      const serialNumbers = serialText
        ? serialText
            .split(/[,،\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

      const list = linesByInv.get(invNo) || [];
      list.push({
        itemCode: normalizeDigitsAndText(getRowField(lRow, ['کد کالا', 'itemCode'])),
        itemTitleFa: normalizeDigitsAndText(getRowField(lRow, ['نام کالا / خدمت', 'نام کالا', 'شرح کالا', 'itemTitleFa'])) || 'کالای انتقالی',
        quantity: qty,
        unitPriceForeign: isForeign ? rawPrice : displayAmountToIrr(rawPrice, rowUnitMode),
        discountIrr: displayAmountToIrr(rawDisc, rowUnitMode),
        vatAmountIrr: displayAmountToIrr(rawVat, rowUnitMode),
        serialNumbers,
        notesFa: normalizeDigitsAndText(getRowField(lRow, ['توضیحات ردیف', 'توضیحات', 'notesFa'])),
      });
      linesByInv.set(invNo, list);
    });

    const invoices: ImportedPurchaseInvoicePayload[] = [];
    headerRows.forEach((hRow, idx) => {
      const invNo = normalizeDigitsAndText(getRowField(hRow, ['شماره فاکتور', 'invoiceNumber', 'کد فاکتور']));
      const supName = normalizeDigitsAndText(getRowField(hRow, ['نام تأمین‌کننده', 'تأمین‌کننده', 'فروشنده', 'supplierName']));
      if (!supName && !invNo) return;

      const hUnitMode = detectUnitModeFromValueOrHeaders(
        getRowField(hRow, ['واحد مبلغ', 'واحد پول', 'unit']),
        headerKeys
      );
      if (hUnitMode === 'IRR') detectedUnit = 'IRR';

      const currRaw = normalizeDigitsAndText(getRowField(hRow, ['ارز سند', 'ارز', 'currency'])).toUpperCase();
      const currency: ForeignCurrencyCode =
        currRaw === 'USD' || currRaw === 'AED' || currRaw === 'EUR' ? currRaw : 'IRR';
      const exchangeRateToIrr = parseExcelNumber(getRowField(hRow, ['نرخ تسعیر', 'exchangeRate'])) || 1;

      const lines = (invNo ? linesByInv.get(invNo) : undefined) || [];
      if (lines.length === 0) {
        errors.push(`فاکتور خرید ردیف ${idx + 2} (${invNo || supName}) در شیت اقلام فاقد ردیف کالا است.`);
        return;
      }

      const freight = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['هزینه حمل', 'freight'])), hUnitMode);
      const insurance = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['بیمه', 'insurance'])), hUnitMode);
      const packaging = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['بسته‌بندی', 'packaging'])), hUnitMode);
      const customs = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['گمرک', 'customs'])), hUnitMode);
      const nonRefTax = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['مالیات غیرقابل استرداد', 'nonRefundableTax'])), hUnitMode);
      const otherLanded = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['سایر هزینه‌های سربار', 'otherLanded'])), hUnitMode);

      const paidIrr = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['مبلغ پرداخت‌شده', 'پرداخت‌شده', 'paidAmount'])), hUnitMode);
      const linesTotalIrr = lines.reduce((sum, l) => {
        const unitIrr = currency === 'IRR' ? l.unitPriceForeign : Math.round(l.unitPriceForeign * exchangeRateToIrr);
        return sum + Math.max(0, (unitIrr - (l.discountIrr || 0)) * l.quantity + (l.vatAmountIrr || 0));
      }, 0);

      const allocRaw = normalizeDigitsAndText(getRowField(hRow, ['روش تسهیم سربار', 'costAllocationMethod'])).toUpperCase();
      const costAllocationMethod: CostAllocationMethod =
        allocRaw === 'BY_QUANTITY' ? 'BY_QUANTITY' : 'BY_VALUE';

      invoices.push({
        invoiceNumber: invNo || undefined,
        supplierInvoiceNumber: normalizeDigitsAndText(getRowField(hRow, ['شماره فاکتور تأمین‌کننده', 'supplierInvoiceNumber'])) || undefined,
        supplierName: supName || 'تأمین‌کننده انتقالی',
        supplierPhone: normalizeDigitsAndText(getRowField(hRow, ['تلفن تأمین‌کننده', 'موبایل', 'supplierPhone'])) || undefined,
        warehouseName: normalizeDigitsAndText(getRowField(hRow, ['انبار مقصد', 'انبار', 'warehouseName'])) || undefined,
        dateJalali: normalizeDigitsAndText(getRowField(hRow, ['تاریخ فاکتور', 'تاریخ', 'dateJalali'])) || '1405/09/01',
        dueDateJalali: normalizeDigitsAndText(getRowField(hRow, ['تاریخ سررسید', 'سررسید', 'dueDateJalali'])) || undefined,
        currency,
        exchangeRateToIrr,
        costAllocationMethod,
        landedCosts: {
          freightCostIrr: freight,
          insuranceCostIrr: insurance,
          packagingCostIrr: packaging,
          customsCostIrr: customs,
          nonRefundableTaxIrr: nonRefTax,
          otherLandedCostIrr: otherLanded,
        },
        paidAmountIrr: paidIrr,
        notesFa: normalizeDigitsAndText(getRowField(hRow, ['توضیحات', 'notesFa'])) || undefined,
        lines,
        previewTotalIrr: linesTotalIrr,
      });
    });

    return {
      ok: invoices.length > 0,
      invoices,
      errors,
      detectedUnitLabel: getCurrencyLabel(detectedUnit),
    };
  }

  // Mode 2: Flat single-sheet table (group rows by شماره فاکتور)
  const grouped = new Map<string, ImportedPurchaseInvoicePayload>();
  let detectedUnit: DisplayCurrencyMode = 'IRT';

  headerRows.forEach((row, idx) => {
    const invNo = normalizeDigitsAndText(getRowField(row, ['شماره فاکتور', 'invoiceNumber'])) || `IMP-PI-${idx + 1}`;
    const supName = normalizeDigitsAndText(getRowField(row, ['نام تأمین‌کننده', 'تأمین‌کننده', 'فروشنده', 'supplierName']));
    const itemTitle = normalizeDigitsAndText(getRowField(row, ['نام کالا / خدمت', 'نام کالا', 'شرح کالا', 'itemTitleFa']));
    if (!supName && !itemTitle) return;

    const uMode = detectUnitModeFromValueOrHeaders(getRowField(row, ['واحد مبلغ', 'واحد پول', 'unit']), headerKeys);
    if (uMode === 'IRR') detectedUnit = 'IRR';

    const qty = Math.max(1, parseExcelNumber(getRowField(row, ['تعداد', 'quantity', 'qty'])));
    const unitPriceIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['قیمت واحد', 'فی', 'unitPrice'])), uMode);
    const discountIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['تخفیف هر واحد', 'تخفیف', 'discount'])), uMode);
    const vatAmountIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['مالیات ردیف', 'مالیات', 'vat'])), uMode);
    const paidIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['مبلغ پرداخت‌شده', 'پرداخت‌شده', 'paidAmount'])), uMode);

    const existing = grouped.get(invNo);
    const line: ImportedPurchaseLinePayload = {
      itemCode: normalizeDigitsAndText(getRowField(row, ['کد کالا', 'itemCode'])) || undefined,
      itemTitleFa: itemTitle || 'کالای انتقالی',
      quantity: qty,
      unitPriceForeign: unitPriceIrr,
      discountIrr,
      vatAmountIrr,
    };
    const lineNet = Math.max(0, (unitPriceIrr - discountIrr) * qty + vatAmountIrr);

    if (existing) {
      existing.lines.push(line);
      existing.previewTotalIrr += lineNet;
    } else {
      grouped.set(invNo, {
        invoiceNumber: invNo,
        supplierName: supName || 'تأمین‌کننده انتقالی',
        warehouseName: normalizeDigitsAndText(getRowField(row, ['انبار مقصد', 'انبار', 'warehouseName'])) || undefined,
        dateJalali: normalizeDigitsAndText(getRowField(row, ['تاریخ فاکتور', 'تاریخ', 'dateJalali'])) || '1405/09/01',
        currency: 'IRR',
        exchangeRateToIrr: 1,
        paidAmountIrr: paidIrr,
        notesFa: normalizeDigitsAndText(getRowField(row, ['توضیحات', 'notesFa'])) || undefined,
        lines: [line],
        previewTotalIrr: lineNet,
      });
    }
  });

  const flatInvoices = Array.from(grouped.values());
  return {
    ok: flatInvoices.length > 0,
    invoices: flatInvoices,
    errors,
    detectedUnitLabel: getCurrencyLabel(detectedUnit),
  };
}

export async function parsePurchaseInvoicesExcelFile(
  file: File
): Promise<ExcelParseResult<ImportedPurchaseInvoicePayload>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  return parsePurchaseInvoicesWorkbook(wb);
}

// ============================================================================
// SALES INVOICE EXCEL EXPORT / TEMPLATE / IMPORT
// ============================================================================

export function buildSalesInvoicesWorkbook(
  invoices: SalesInvoiceRecord[],
  mode: DisplayCurrencyMode
): XLSX.WorkBook {
  const unitLabel = getCurrencyLabel(mode);
  const unitCode = mode;

  const headerRows = invoices.map((inv) => ({
    'شماره فاکتور': inv.invoiceNumber,
    'نوع فروش': inv.saleType || 'STANDARD_SALE',
    'نام مشتری': inv.customerTitleFa,
    'انبار خروج': inv.sourceWarehouseTitleFa,
    'تاریخ فاکتور': inv.dateJalali,
    'تاریخ سررسید': inv.dueDateJalali,
    'واحد مبلغ': unitCode,
    [`مبلغ کل فاکتور (${unitLabel})`]: irrToDisplayAmount(inv.totalInvoiceAmountIrr, mode),
    [`مبلغ دریافت‌شده (${unitLabel})`]: irrToDisplayAmount(inv.paidAmountIrr, mode),
    [`مانده بدهی (${unitLabel})`]: irrToDisplayAmount(inv.remainingBalanceIrr, mode),
    'روش پرداخت': inv.paymentDetails?.paymentMethod || 'POS',
    'وضعیت': inv.status,
    'توضیحات': inv.notesFa || '',
  }));

  const lineRows: Record<string, unknown>[] = [];
  for (const inv of invoices) {
    for (const ln of inv.lines || []) {
      lineRows.push({
        'شماره فاکتور': inv.invoiceNumber,
        'کد کالا': ln.itemCode || '',
        'نام کالا / خدمت': ln.itemTitleFa || ln.notesFa || 'کالا',
        'تعداد': ln.quantity,
        'واحد مبلغ': unitCode,
        [`قیمت واحد (${unitLabel})`]: irrToDisplayAmount(ln.unitPriceIrr, mode),
        [`تخفیف هر واحد (${unitLabel})`]: irrToDisplayAmount(ln.discountIrr || 0, mode),
        [`مالیات ردیف (${unitLabel})`]: irrToDisplayAmount(ln.vatAmountIrr || 0, mode),
        'توضیحات ردیف': ln.notesFa || '',
      });
    }
  }

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const wsHeaders = XLSX.utils.json_to_sheet(headerRows);
  applyRtlAndWidths(wsHeaders, [18, 16, 26, 20, 14, 14, 12, 20, 20, 18, 16, 14, 30]);
  XLSX.utils.book_append_sheet(wb, wsHeaders, 'فاکتورها');

  const wsLines = XLSX.utils.json_to_sheet(lineRows);
  applyRtlAndWidths(wsLines, [18, 16, 30, 10, 12, 20, 18, 18, 26]);
  XLSX.utils.book_append_sheet(wb, wsLines, 'اقلام فاکتور');

  return wb;
}

export function exportSalesInvoicesForTransfer(
  invoices: SalesInvoiceRecord[],
  mode: DisplayCurrencyMode
): void {
  const wb = buildSalesInvoicesWorkbook(invoices, mode);
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `mehregan-sales-invoices-${dateTag}.xlsx`);
}

export function downloadSalesExcelTemplate(mode: DisplayCurrencyMode): void {
  const sample: SalesInvoiceRecord = {
    id: 1,
    invoiceNumber: 'INV-SAMPLE-1001',
    saleType: 'STANDARD_SALE',
    customerId: 1,
    customerTitleFa: 'مشتری نمونه',
    sourceWarehouseId: 1,
    sourceWarehouseTitleFa: 'انبار مرکزی',
    dateJalali: '1405/09/01',
    dueDateJalali: '1405/10/01',
    lines: [
      {
        id: 1,
        itemId: 1,
        itemCode: 'ITM-10001',
        itemTitleFa: 'دوربین مداربسته نمونه',
        quantity: 2,
        unitPriceIrr: 20000000,
        discountIrr: 0,
        vatAmountIrr: 0,
        netPriceIrr: 40000000,
        unitCogsIrr: 15000000,
        totalCogsIrr: 30000000,
        notesFa: 'نمونه ردیف اول',
      },
    ],
    subtotalNetItemsIrr: 40000000,
    totalDiscountIrr: 0,
    totalVatIrr: 0,
    totalInvoiceAmountIrr: 40000000,
    totalCogsIrr: 30000000,
    paidAmountIrr: 40000000,
    remainingBalanceIrr: 0,
    status: 'PAID',
    paymentDetails: { paymentMethod: 'POS' },
    notesFa: 'قالب استاندارد انتقال فاکتور فروش',
    actorUserId: 1,
    createdAt: '',
    updatedAt: '',
  };
  const wb = buildSalesInvoicesWorkbook([sample], mode);
  XLSX.writeFile(wb, 'mehregan-sales-import-template.xlsx');
}

export function parseSalesInvoicesWorkbook(
  wb: XLSX.WorkBook
): ExcelParseResult<ImportedSalesInvoicePayload> {
  const sheetNames = wb.SheetNames || [];
  if (sheetNames.length === 0) {
    return { ok: false, invoices: [], errors: ['فایل اکسل خالی است و هیچ شیتی ندارد.'], detectedUnitLabel: 'نامشخص' };
  }

  const headerSheetName =
    sheetNames.find((n) => /فاکتورها|invoices|headers/i.test(normalizeDigitsAndText(n))) || sheetNames[0];
  const linesSheetName = sheetNames.find((n) => /اقلام|lines|items/i.test(normalizeDigitsAndText(n)));

  const headerRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[headerSheetName], { defval: '' });
  const headerKeys = headerRows.length > 0 ? Object.keys(headerRows[0]) : [];
  const errors: string[] = [];

  if (linesSheetName && linesSheetName !== headerSheetName) {
    const lineRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[linesSheetName], { defval: '' });
    const lineKeys = lineRows.length > 0 ? Object.keys(lineRows[0]) : [];
    const linesByInv = new Map<string, ImportedSalesLinePayload[]>();
    let detectedUnit: DisplayCurrencyMode = 'IRT';

    lineRows.forEach((lRow, idx) => {
      const invNo = normalizeDigitsAndText(getRowField(lRow, ['شماره فاکتور', 'invoiceNumber', 'کد فاکتور']));
      if (!invNo) {
        errors.push(`ردیف ${idx + 2} در شیت «اقلام فاکتور» فاقد شماره فاکتور است.`);
        return;
      }

      const rowUnitMode = detectUnitModeFromValueOrHeaders(
        getRowField(lRow, ['واحد مبلغ', 'واحد پول', 'unit']),
        lineKeys
      );
      if (rowUnitMode === 'IRR') detectedUnit = 'IRR';

      const qty = Math.max(1, parseExcelNumber(getRowField(lRow, ['تعداد', 'quantity', 'qty'])));
      const unitPriceIrr = displayAmountToIrr(parseExcelNumber(getRowField(lRow, ['قیمت واحد', 'فی', 'unitPrice'])), rowUnitMode);
      const discountIrr = displayAmountToIrr(parseExcelNumber(getRowField(lRow, ['تخفیف هر واحد', 'تخفیف', 'discount'])), rowUnitMode);
      const vatAmountIrr = displayAmountToIrr(parseExcelNumber(getRowField(lRow, ['مالیات ردیف', 'مالیات', 'vat'])), rowUnitMode);

      const list = linesByInv.get(invNo) || [];
      list.push({
        itemCode: normalizeDigitsAndText(getRowField(lRow, ['کد کالا', 'itemCode'])),
        itemTitleFa: normalizeDigitsAndText(getRowField(lRow, ['نام کالا / خدمت', 'نام کالا', 'شرح کالا', 'itemTitleFa'])) || 'کالای انتقالی',
        quantity: qty,
        unitPriceIrr,
        discountIrr,
        vatAmountIrr,
        notesFa: normalizeDigitsAndText(getRowField(lRow, ['توضیحات ردیف', 'توضیحات', 'notesFa'])),
      });
      linesByInv.set(invNo, list);
    });

    const invoices: ImportedSalesInvoicePayload[] = [];
    headerRows.forEach((hRow, idx) => {
      const invNo = normalizeDigitsAndText(getRowField(hRow, ['شماره فاکتور', 'invoiceNumber', 'کد فاکتور']));
      const custName = normalizeDigitsAndText(getRowField(hRow, ['نام مشتری', 'مشتری', 'خریدار', 'customerName']));
      if (!custName && !invNo) return;

      const hUnitMode = detectUnitModeFromValueOrHeaders(
        getRowField(hRow, ['واحد مبلغ', 'واحد پول', 'unit']),
        headerKeys
      );
      if (hUnitMode === 'IRR') detectedUnit = 'IRR';

      const lines = (invNo ? linesByInv.get(invNo) : undefined) || [];
      if (lines.length === 0) {
        errors.push(`فاکتور فروش ردیف ${idx + 2} (${invNo || custName}) در شیت اقلام فاقد ردیف کالا است.`);
        return;
      }

      const paidIrr = displayAmountToIrr(parseExcelNumber(getRowField(hRow, ['مبلغ دریافت‌شده', 'دریافت‌شده', 'paidAmount'])), hUnitMode);
      const saleTypeRaw = normalizeDigitsAndText(getRowField(hRow, ['نوع فروش', 'saleType'])).toUpperCase();
      const saleType: SalesInvoiceType =
        saleTypeRaw === 'QUICK_POS_SALE' || saleTypeRaw === 'PROFORMA_CONVERTED' ? saleTypeRaw : 'STANDARD_SALE';

      const payRaw = normalizeDigitsAndText(getRowField(hRow, ['روش پرداخت', 'paymentMethod'])).toUpperCase();
      const paymentMethod: SalesPaymentMethod =
        payRaw === 'CASH' || payRaw === 'BANK_TRANSFER' || payRaw === 'CHEQUE' || payRaw === 'CREDIT'
          ? payRaw
          : 'POS';

      const linesTotalIrr = lines.reduce(
        (sum, l) => sum + Math.max(0, (l.unitPriceIrr - (l.discountIrr || 0)) * l.quantity + (l.vatAmountIrr || 0)),
        0
      );

      invoices.push({
        invoiceNumber: invNo || undefined,
        saleType,
        customerName: custName || 'مشتری انتقالی',
        customerPhone: normalizeDigitsAndText(getRowField(hRow, ['تلفن مشتری', 'موبایل', 'customerPhone'])) || undefined,
        warehouseName: normalizeDigitsAndText(getRowField(hRow, ['انبار خروج', 'انبار', 'warehouseName'])) || undefined,
        dateJalali: normalizeDigitsAndText(getRowField(hRow, ['تاریخ فاکتور', 'تاریخ', 'dateJalali'])) || '1405/09/01',
        dueDateJalali: normalizeDigitsAndText(getRowField(hRow, ['تاریخ سررسید', 'سررسید', 'dueDateJalali'])) || undefined,
        paidAmountIrr: paidIrr,
        paymentMethod,
        notesFa: normalizeDigitsAndText(getRowField(hRow, ['توضیحات', 'notesFa'])) || undefined,
        lines,
        previewTotalIrr: linesTotalIrr,
      });
    });

    return {
      ok: invoices.length > 0,
      invoices,
      errors,
      detectedUnitLabel: getCurrencyLabel(detectedUnit),
    };
  }

  // Single-sheet flat fallback
  const grouped = new Map<string, ImportedSalesInvoicePayload>();
  let detectedUnit: DisplayCurrencyMode = 'IRT';

  headerRows.forEach((row, idx) => {
    const invNo = normalizeDigitsAndText(getRowField(row, ['شماره فاکتور', 'invoiceNumber'])) || `IMP-INV-${idx + 1}`;
    const custName = normalizeDigitsAndText(getRowField(row, ['نام مشتری', 'مشتری', 'خریدار', 'customerName']));
    const itemTitle = normalizeDigitsAndText(getRowField(row, ['نام کالا / خدمت', 'نام کالا', 'شرح کالا', 'itemTitleFa']));
    if (!custName && !itemTitle) return;

    const uMode = detectUnitModeFromValueOrHeaders(getRowField(row, ['واحد مبلغ', 'واحد پول', 'unit']), headerKeys);
    if (uMode === 'IRR') detectedUnit = 'IRR';

    const qty = Math.max(1, parseExcelNumber(getRowField(row, ['تعداد', 'quantity', 'qty'])));
    const unitPriceIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['قیمت واحد', 'فی', 'unitPrice'])), uMode);
    const discountIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['تخفیف هر واحد', 'تخفیف', 'discount'])), uMode);
    const vatAmountIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['مالیات ردیف', 'مالیات', 'vat'])), uMode);
    const paidIrr = displayAmountToIrr(parseExcelNumber(getRowField(row, ['مبلغ دریافت‌شده', 'دریافت‌شده', 'paidAmount'])), uMode);

    const existing = grouped.get(invNo);
    const line: ImportedSalesLinePayload = {
      itemCode: normalizeDigitsAndText(getRowField(row, ['کد کالا', 'itemCode'])) || undefined,
      itemTitleFa: itemTitle || 'کالای انتقالی',
      quantity: qty,
      unitPriceIrr,
      discountIrr,
      vatAmountIrr,
    };
    const lineNet = Math.max(0, (unitPriceIrr - discountIrr) * qty + vatAmountIrr);

    if (existing) {
      existing.lines.push(line);
      existing.previewTotalIrr += lineNet;
    } else {
      grouped.set(invNo, {
        invoiceNumber: invNo,
        saleType: 'STANDARD_SALE',
        customerName: custName || 'مشتری انتقالی',
        warehouseName: normalizeDigitsAndText(getRowField(row, ['انبار خروج', 'انبار', 'warehouseName'])) || undefined,
        dateJalali: normalizeDigitsAndText(getRowField(row, ['تاریخ فاکتور', 'تاریخ', 'dateJalali'])) || '1405/09/01',
        paidAmountIrr: paidIrr,
        paymentMethod: 'POS',
        notesFa: normalizeDigitsAndText(getRowField(row, ['توضیحات', 'notesFa'])) || undefined,
        lines: [line],
        previewTotalIrr: lineNet,
      });
    }
  });

  const flatInvoices = Array.from(grouped.values());
  return {
    ok: flatInvoices.length > 0,
    invoices: flatInvoices,
    errors,
    detectedUnitLabel: getCurrencyLabel(detectedUnit),
  };
}

export async function parseSalesInvoicesExcelFile(
  file: File
): Promise<ExcelParseResult<ImportedSalesInvoicePayload>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  return parseSalesInvoicesWorkbook(wb);
}
