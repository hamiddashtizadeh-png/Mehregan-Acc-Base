import { FoundationDataResponse } from '../types/foundation';
import { readFactoraFromLocalStorage } from '../addons/mehregan-invoice/utils/factoraStorageSync';

const OFFLINE_SNAPSHOT_STORAGE_KEY = 'mehregan_offline_foundation_snapshot_v1';

export function saveOfflineFoundationSnapshot(data: FoundationDataResponse): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(OFFLINE_SNAPSHOT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadOfflineFoundationSnapshot(): FoundationDataResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(OFFLINE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FoundationDataResponse;
    if (parsed && parsed.activeUser && parsed.settings) {
      const localFactora = readFactoraFromLocalStorage();
      if (localFactora) {
        parsed.mehreganInvoiceData = localFactora;
      }
      return parsed;
    }
  } catch {
    // ignore malformed snapshot
  }
  return null;
}

export function createStandaloneOfflineFoundationFallback(): FoundationDataResponse {
  const cached = loadOfflineFoundationSnapshot();
  if (cached) return cached;

  const localFactora = readFactoraFromLocalStorage() || {
    invoices: [],
    products: [],
    customers: [],
    settings: {},
    templates: [],
  };

  const nowIso = new Date().toISOString();
  return {
    activeUser: {
      id: 1,
      username: 'admin',
      fullName: 'کاربر آفلاین دسکتاپ',
      jobTitle: 'مدیر سیستم',
      email: null,
      status: 'ACTIVE',
      isInitialAdmin: false,
      assignedRoles: ['SUPER_ADMIN', 'ADMIN'],
      createdAt: nowIso,
    },
    settings: {
      companyName: 'سامانه حسابداری مهرگان (حالت آفلاین)',
      economicCode: '',
      nationalId: '',
      phone: '',
      addressFa: '',
      baseCurrencyCode: 'IRR',
      displayCurrencyCode: 'IRT',
      inventoryCostingMethod: 'SPECIFIC_OR_FIFO',
      landedCostAllocationDefault: 'BY_VALUE',
      activeFiscalYearCode: '1405',
      allowNegativeInventory: false,
      enableDoubleEntryAccounting: true,
      industryProfileCode: 'CCTV_SECURITY',
      updatedAt: nowIso,
    },
    industryProfile: {
      code: 'CCTV_SECURITY',
      titleFa: 'دوربین مداربسته و سیستم‌های حفاظتی',
      descriptionFa: 'محیط آفلاین مستقل مهرگان',
      badgeLabelFa: 'نسخه مستقل آفلاین',
      features: {
        enableInstallationServices: true,
        enableHardwareMacTracking: true,
        enableInstallersRole: true,
        enableWarrantyTracking: true,
        enableBarcodeScanQuickPos: true,
      },
    },
    users: [],
    roles: [],
    permissions: [],
    rolePermissions: [],
    userRoleAssignments: [],
    userPermissionOverrides: [],
    migrations: [],
    auditLogs: [],
    connection: {
      setupWizardCompleted: true,
      connectionStatus: 'OFFLINE_STANDALONE',
      activeProfile: {
        mode: 'LOCAL',
        host: '127.0.0.1',
        port: 5432,
        database: 'mehregan_offline',
        username: 'offline',
        passwordMasked: '****',
        tlsEnabled: false,
      },
    },
    parties: [],
    items: [],
    warehouses: [{ id: 1, warehouseCode: 'WH-01', titleFa: 'انبار مرکزی', isDefault: true } as any],
    itemCategories: [],
    itemBrands: [],
    itemUnits: [],
    purchaseInvoices: [],
    purchaseProformas: [],
    purchasePayments: [],
    purchaseReturns: [],
    salesInvoices: [],
    salesProformas: [],
    salesReceipts: [],
    salesReturns: [],
    installationJobs: [],
    cashBoxes: [{ id: 1, boxCode: 'CSH-01', titleFa: 'صندوق اصلی', balanceIrr: 0 } as any],
    bankAccounts: [],
    cheques: [],
    treasuryTransactions: [],
    installments: [],
    operationalExpenses: [],
    operationalIncomes: [],
    itemSerials: [],
    accountsChart: [],
    accountingDocuments: [],
    fiscalYears: [],
    accountingPeriods: [],
    costCenters: [],
    projects: [],
    projectRequisitions: [],
    fixedAssets: [],
    depreciationEntries: [],
    openingBalanceDoc: null,
    mehreganInvoiceData: localFactora,
  };
}
