import { FoundationDataResponse, MehreganInvoiceAddonState, SystemSettingsRecord } from '../types/foundation';
import {
  readFactoraFromLocalStorage,
  writeFactoraToLocalStorage,
} from '../addons/mehregan-invoice/utils/factoraStorageSync';
import { saveOfflineFoundationSnapshot } from './offlineFoundationFallback';

export interface OfflineBackupSummary {
  companyName: string;
  exportedAt: string;
  partiesCount: number;
  itemsCount: number;
  salesInvoicesCount: number;
  purchaseInvoicesCount: number;
  accountingDocumentsCount: number;
  treasuryTransactionsCount: number;
  bankAccountsCount: number;
  cashBoxesCount: number;
  warehousesCount: number;
  usersCount: number;
  mehreganInvoicesCount: number;
  suspiciousTenXInvoicesCount: number;
  suspiciousTenXInvoiceNumbers: string[];
}

function toAsciiDigits(v: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  let out = v;
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(fa[i], 'g'), String(i)).replace(new RegExp(ar[i], 'g'), String(i));
  }
  return out;
}

function detectTenXInvoices(stateLike: Record<string, unknown>): Set<number> {
  const flaggedIds = new Set<number>();
  const invs = Array.isArray(stateLike.purchaseInvoices) ? (stateLike.purchaseInvoices as any[]) : [];
  for (const inv of invs) {
    const notes = typeof inv?.notesFa === 'string' ? toAsciiDigits(inv.notesFa) : '';
    const totalIrr = Number(inv?.totalInvoicePayableToSupplierIrr || 0);
    if (!notes.includes('ثبت هوشمند از روی تصویر فاکتور') || totalIrr <= 0) continue;
    const matches = [...notes.matchAll(/(\d[\d,]{5,})\s*(تومان|ریال)?/g)];
    for (const m of matches) {
      const notedNum = Number(String(m[1]).replace(/,/g, ''));
      if (Number.isFinite(notedNum) && notedNum > 100_000) {
        const ratio = totalIrr / notedNum;
        if (ratio >= 9.5 && ratio <= 10.5) {
          flaggedIds.add(Number(inv.id));
          break;
        }
      }
    }
  }
  return flaggedIds;
}

export function buildOfflineDatabaseBackup(foundationData: FoundationDataResponse) {
  const exportedAt = new Date().toISOString();
  const cloned = JSON.parse(JSON.stringify(foundationData)) as Record<string, any>;
  if (!cloned.mehreganInvoiceData) {
    cloned.mehreganInvoiceData = readFactoraFromLocalStorage();
  }
  const summary = {
    companyName: cloned.settings?.companyName || 'حسابداری مهرگان',
    exportedAt,
    partiesCount: Array.isArray(cloned.parties) ? cloned.parties.length : 0,
    itemsCount: Array.isArray(cloned.items) ? cloned.items.length : 0,
    salesInvoicesCount: Array.isArray(cloned.salesInvoices) ? cloned.salesInvoices.length : 0,
    purchaseInvoicesCount: Array.isArray(cloned.purchaseInvoices) ? cloned.purchaseInvoices.length : 0,
    accountingDocumentsCount: Array.isArray(cloned.accountingDocuments) ? cloned.accountingDocuments.length : 0,
    treasuryTransactionsCount: Array.isArray(cloned.treasuryTransactions) ? cloned.treasuryTransactions.length : 0,
    bankAccountsCount: Array.isArray(cloned.bankAccounts) ? cloned.bankAccounts.length : 0,
    cashBoxesCount: Array.isArray(cloned.cashBoxes) ? cloned.cashBoxes.length : 0,
    warehousesCount: Array.isArray(cloned.warehouses) ? cloned.warehouses.length : 0,
    usersCount: Array.isArray(cloned.users) ? cloned.users.length : 0,
    mehreganInvoicesCount: Array.isArray(cloned.mehreganInvoiceData?.invoices)
      ? cloned.mehreganInvoiceData.invoices.length
      : 0,
  };

  return {
    format: 'MEHREGAN_ERP_BACKUP',
    schemaVersion: 1,
    exportedAt,
    companyName: summary.companyName,
    summary,
    data: cloned,
  };
}

export function previewOrRestoreOfflineBackup(
  payload: unknown,
  options: { previewOnly?: boolean; fixTenXScanInflation?: boolean },
  currentFoundationData: FoundationDataResponse
): {
  ok: boolean;
  preview: boolean;
  messageFa: string;
  summary: OfflineBackupSummary;
  foundationData?: FoundationDataResponse;
} {
  let normalizedPayload = payload;
  if (typeof normalizedPayload === 'string') {
    const cleaned = normalizedPayload.replace(/^\uFEFF/, '').trim();
    if (!cleaned || cleaned.startsWith('<')) {
      throw new Error('فایل انتخاب‌شده ساختار JSON معتبر ندارد (محتوای HTML دریافت شد).');
    }
    normalizedPayload = JSON.parse(cleaned);
  }

  if (!normalizedPayload || typeof normalizedPayload !== 'object') {
    throw new Error('فایل پشتیبان انتخاب‌شده معتبر نیست یا ساختار JSON آن خالی است.');
  }

  const rawObj = normalizedPayload as Record<string, unknown>;
  const candidateData =
    rawObj.format === 'MEHREGAN_ERP_BACKUP' && rawObj.data && typeof rawObj.data === 'object'
      ? (rawObj.data as Record<string, unknown>)
      : rawObj;

  if (
    !candidateData ||
    typeof candidateData.settings !== 'object' ||
    !Array.isArray(candidateData.users) ||
    candidateData.users.length === 0 ||
    (!Array.isArray(candidateData.parties) && !Array.isArray(candidateData.items))
  ) {
    throw new Error(
      'ساختار فایل انتخاب‌شده با فرمت بکاپ سامانه مهرگان مطابقت ندارد (اطلاعات کاربران، تنظیمات یا جداول پایه یافت نشد).'
    );
  }

  const suspiciousIds = detectTenXInvoices(candidateData);
  const suspiciousNumbers = (
    Array.isArray(candidateData.purchaseInvoices) ? (candidateData.purchaseInvoices as any[]) : []
  )
    .filter((inv) => suspiciousIds.has(Number(inv.id)))
    .map((inv) => String(inv.invoiceNumber || inv.supplierInvoiceNumber || inv.id));

  const candidateMehregan =
    (candidateData.mehreganInvoiceData as Record<string, unknown> | undefined) ??
    (rawObj.mehreganInvoiceData as Record<string, unknown> | undefined);

  const exportedAt = typeof rawObj.exportedAt === 'string' ? rawObj.exportedAt : new Date().toISOString();
  const settingsObj = candidateData.settings as Record<string, unknown>;

  const summary: OfflineBackupSummary = {
    companyName: String(settingsObj.companyName || rawObj.companyName || 'حسابداری مهرگان'),
    exportedAt,
    partiesCount: Array.isArray(candidateData.parties) ? candidateData.parties.length : 0,
    itemsCount: Array.isArray(candidateData.items) ? candidateData.items.length : 0,
    salesInvoicesCount: Array.isArray(candidateData.salesInvoices) ? candidateData.salesInvoices.length : 0,
    purchaseInvoicesCount: Array.isArray(candidateData.purchaseInvoices)
      ? candidateData.purchaseInvoices.length
      : 0,
    accountingDocumentsCount: Array.isArray(candidateData.accountingDocuments)
      ? candidateData.accountingDocuments.length
      : 0,
    treasuryTransactionsCount: Array.isArray(candidateData.treasuryTransactions)
      ? candidateData.treasuryTransactions.length
      : 0,
    bankAccountsCount: Array.isArray(candidateData.bankAccounts) ? candidateData.bankAccounts.length : 0,
    cashBoxesCount: Array.isArray(candidateData.cashBoxes) ? candidateData.cashBoxes.length : 0,
    warehousesCount: Array.isArray(candidateData.warehouses) ? candidateData.warehouses.length : 0,
    usersCount: Array.isArray(candidateData.users) ? candidateData.users.length : 0,
    mehreganInvoicesCount: Array.isArray(candidateMehregan?.invoices)
      ? candidateMehregan.invoices.length
      : 0,
    suspiciousTenXInvoicesCount: suspiciousIds.size,
    suspiciousTenXInvoiceNumbers: suspiciousNumbers,
  };

  if (options.previewOnly) {
    return {
      ok: true,
      preview: true,
      summary,
      messageFa: `فایل بکاپ معتبر است (حالت آفلاین): ${summary.companyName} — ${summary.partiesCount} شخص، ${summary.itemsCount} کالا، ${summary.salesInvoicesCount} فاکتور فروش، ${summary.purchaseInvoicesCount} فاکتور خرید${summary.mehreganInvoicesCount > 0 ? ` و ${summary.mehreganInvoicesCount} فاکتور اختصاصی` : ''}.`,
    };
  }

  const clonedData = JSON.parse(JSON.stringify(candidateData)) as Record<string, any>;
  if (options.fixTenXScanInflation && suspiciousIds.size > 0) {
    const div10 = (v: unknown) => Math.round(Number(v || 0) / 10);
    for (const inv of clonedData.purchaseInvoices || []) {
      if (!suspiciousIds.has(Number(inv.id))) continue;
      for (const line of inv.lines || []) {
        line.unitPriceForeign = div10(line.unitPriceForeign);
        line.unitPriceIrr = div10(line.unitPriceIrr);
        line.discountIrr = div10(line.discountIrr);
        line.vatAmountIrr = div10(line.vatAmountIrr);
        line.netPriceIrr = div10(line.netPriceIrr);
        line.allocatedLandedCostPerUnitIrr = div10(line.allocatedLandedCostPerUnitIrr);
        line.finalLandedCostPerUnitIrr = div10(line.finalLandedCostPerUnitIrr);
        line.totalLandedCostIrr = div10(line.totalLandedCostIrr);
      }
      inv.subtotalNetItemsIrr = div10(inv.subtotalNetItemsIrr);
      inv.totalDiscountIrr = div10(inv.totalDiscountIrr);
      inv.totalVatIrr = div10(inv.totalVatIrr);
      inv.totalInvoicePayableToSupplierIrr = div10(inv.totalInvoicePayableToSupplierIrr);
      inv.totalInventoryValuationIrr = div10(inv.totalInventoryValuationIrr);
      if (Number(inv.paidAmountIrr || 0) > inv.totalInvoicePayableToSupplierIrr) {
        inv.paidAmountIrr = div10(inv.paidAmountIrr);
      }
      inv.remainingDebtIrr = Math.max(0, inv.totalInvoicePayableToSupplierIrr - Number(inv.paidAmountIrr || 0));
    }
  }

  const normalizedMehregan: MehreganInvoiceAddonState = {
    invoices: Array.isArray(candidateMehregan?.invoices) ? (candidateMehregan!.invoices as any[]) : [],
    products: Array.isArray(candidateMehregan?.products) ? (candidateMehregan!.products as any[]) : [],
    customers: Array.isArray(candidateMehregan?.customers) ? (candidateMehregan!.customers as any[]) : [],
    settings:
      candidateMehregan?.settings && typeof candidateMehregan.settings === 'object'
        ? (candidateMehregan.settings as Record<string, unknown>)
        : {},
    templates: Array.isArray(candidateMehregan?.templates) ? (candidateMehregan!.templates as any[]) : [],
    updatedAt: new Date().toISOString(),
  };

  const nextFoundationData: FoundationDataResponse = {
    ...currentFoundationData,
    ...clonedData,
    activeUser: currentFoundationData.activeUser,
    connection: currentFoundationData.connection,
    industryProfile: currentFoundationData.industryProfile,
    settings: {
      ...currentFoundationData.settings,
      ...(clonedData.settings as Partial<SystemSettingsRecord>),
    },
    mehreganInvoiceData: normalizedMehregan,
  };

  writeFactoraToLocalStorage(normalizedMehregan);
  saveOfflineFoundationSnapshot(nextFoundationData);

  return {
    ok: true,
    preview: false,
    summary,
    foundationData: nextFoundationData,
    messageFa: `اطلاعات فایل پشتیبان در محیط آفلاین دسکتاپ با موفقیت بازگردانی شد (${summary.partiesCount} شخص، ${summary.itemsCount} کالا، ${summary.salesInvoicesCount} فاکتور فروش، ${summary.purchaseInvoicesCount} فاکتور خرید).`,
  };
}
