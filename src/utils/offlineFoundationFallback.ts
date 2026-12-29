import { FoundationDataResponse } from '../types/foundation';
import { readFactoraFromLocalStorage } from '../addons/mehregan-invoice/utils/factoraStorageSync';

const OFFLINE_SNAPSHOT_STORAGE_KEY = 'mehregan_offline_foundation_snapshot_v1';
const OFFLINE_IDB_NAME = 'mehregan_offline_vault';
const OFFLINE_IDB_STORE = 'snapshots';
const OFFLINE_IDB_KEY = 'primary_foundation_state';

let memorySnapshotCache: FoundationDataResponse | null = null;

function openOfflineIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(OFFLINE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(OFFLINE_IDB_STORE)) {
          db.createObjectStore(OFFLINE_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeSnapshotToIndexedDb(serialized: string): Promise<void> {
  const db = await openOfflineIndexedDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
      tx.objectStore(OFFLINE_IDB_STORE).put(serialized, OFFLINE_IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

async function readSnapshotFromIndexedDb(): Promise<string | null> {
  const db = await openOfflineIndexedDb();
  if (!db) return null;
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_IDB_STORE, 'readonly');
      const req = tx.objectStore(OFFLINE_IDB_STORE).get(OFFLINE_IDB_KEY);
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result : null;
        db.close();
        resolve(val);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}

function hydrateSnapshot(raw: string | null): FoundationDataResponse | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FoundationDataResponse;
    if (parsed && parsed.activeUser && parsed.settings) {
      const localFactora = readFactoraFromLocalStorage();
      if (localFactora && (!parsed.mehreganInvoiceData || (parsed.mehreganInvoiceData.invoices || []).length === 0)) {
        parsed.mehreganInvoiceData = localFactora;
      }
      memorySnapshotCache = parsed;
      return parsed;
    }
  } catch {
    // ignore malformed snapshot
  }
  return null;
}

export async function saveOfflineFoundationSnapshotAsync(data: FoundationDataResponse): Promise<void> {
  if (typeof window === 'undefined') return;
  memorySnapshotCache = data;
  let serialized = '';
  try {
    serialized = JSON.stringify(data);
  } catch {
    return;
  }

  // 1. Electron disk persistence (no 5MB quota limit)
  const desktopBridge = (window as any).mehreganDesktop;
  if (desktopBridge && typeof desktopBridge.writeOfflineDb === 'function') {
    try {
      await desktopBridge.writeOfflineDb(serialized);
    } catch {
      // ignore IPC errors
    }
  }

  // 2. IndexedDB persistence (large browser/PWA storage)
  await writeSnapshotToIndexedDb(serialized);

  // 3. localStorage quick cache (best-effort if within quota)
  try {
    localStorage.setItem(OFFLINE_SNAPSHOT_STORAGE_KEY, serialized);
  } catch {
    // ignore quota errors when snapshot exceeds localStorage limit
  }
}

export function saveOfflineFoundationSnapshot(data: FoundationDataResponse): void {
  void saveOfflineFoundationSnapshotAsync(data);
}

export function loadOfflineFoundationSnapshot(): FoundationDataResponse | null {
  if (memorySnapshotCache) return memorySnapshotCache;
  if (typeof window === 'undefined') return null;
  try {
    return hydrateSnapshot(localStorage.getItem(OFFLINE_SNAPSHOT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export async function loadOfflineFoundationSnapshotAsync(): Promise<FoundationDataResponse | null> {
  if (memorySnapshotCache) return memorySnapshotCache;
  if (typeof window === 'undefined') return null;

  // 1. Electron disk DB
  const desktopBridge = (window as any).mehreganDesktop;
  if (desktopBridge && typeof desktopBridge.readOfflineDb === 'function') {
    try {
      const diskRaw = await desktopBridge.readOfflineDb();
      const hydrated = hydrateSnapshot(diskRaw);
      if (hydrated) return hydrated;
    } catch {
      // fallback
    }
  }

  // 2. IndexedDB
  const idbRaw = await readSnapshotFromIndexedDb();
  const idbHydrated = hydrateSnapshot(idbRaw);
  if (idbHydrated) return idbHydrated;

  // 3. localStorage
  return loadOfflineFoundationSnapshot();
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
  const defaultAdmin = {
    id: 1,
    username: 'admin',
    fullName: 'مدیر سیستم (حالت مستقل آفلاین)',
    jobTitle: 'مدیر سیستم',
    email: null,
    status: 'ACTIVE' as const,
    isInitialAdmin: true,
    assignedRoles: ['SUPER_ADMIN', 'ADMIN'],
    createdAt: nowIso,
  };

  return {
    activeUser: defaultAdmin,
    settings: {
      companyName: 'سامانه حسابداری مهرگان (حالت مستقل آفلاین)',
      economicCode: '',
      nationalId: '',
      phone: '',
      addressFa: '',
      baseCurrencyCode: 'IRR',
      displayCurrencyCode: 'IRT',
      defaultPurchaseCurrencyCode: 'IRT',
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
    users: [defaultAdmin as any],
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
        port: 47831,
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
    loans: [],
    shareholders: [],
    shareholderPayouts: [],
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
