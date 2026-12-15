import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '../../../utils/apiClient';
import type { MehreganInvoiceAddonState } from '../../../types/foundation';
import {
  initialInvoices,
  initialProducts,
  initialCustomers,
  defaultSettings,
  initialTemplates,
} from '../data/initialData';
import {
  FACTORA_STORAGE_KEYS,
  normalizeFactoraData,
  pushFactoraStateToServer,
  readFactoraFromLocalStorage,
  type NormalizedFactoraData,
} from '../utils/factoraStorageSync';
import {
  FactoraCustomer,
  FactoraInvoice,
  FactoraProduct,
  FactoraSettings,
  FactoraTab,
  FactoraTemplate,
  InvoiceDraftFromWizard,
} from '../types';

interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

interface ToastState {
  message: string;
  tone: 'info' | 'error' | 'success';
}

interface FactoraContextValue {
  invoices: FactoraInvoice[];
  products: FactoraProduct[];
  customers: FactoraCustomer[];
  settings: FactoraSettings;
  templates: FactoraTemplate[];
  setTemplates: React.Dispatch<React.SetStateAction<FactoraTemplate[]>>;
  currentTab: FactoraTab;
  setCurrentTab: React.Dispatch<React.SetStateAction<FactoraTab>>;
  isInvoiceModalOpen: boolean;
  setIsInvoiceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeInvoiceModal: () => void;
  editingInvoice: FactoraInvoice | InvoiceDraftFromWizard | null;
  setEditingInvoice: React.Dispatch<React.SetStateAction<FactoraInvoice | InvoiceDraftFromWizard | null>>;
  isWizardOpen: boolean;
  setIsWizardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isPrintModalOpen: boolean;
  setIsPrintModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  printingInvoice: FactoraInvoice | null;
  addInvoice: (newInv: FactoraInvoice) => void;
  updateInvoice: (updatedInv: FactoraInvoice) => void;
  deleteInvoice: (id: string) => void;
  duplicateInvoice: (inv: FactoraInvoice) => void;
  getNextInvoiceNumber: () => string;
  openNewInvoice: () => void;
  openDirectNewInvoice: () => void;
  startInvoiceFromWizard: (wizardInvoiceData: InvoiceDraftFromWizard) => void;
  openEditInvoice: (inv: FactoraInvoice) => void;
  openPrintInvoice: (inv: FactoraInvoice) => void;
  addTemplate: (tpl: FactoraTemplate) => void;
  updateTemplate: (updated: FactoraTemplate) => void;
  deleteTemplate: (id: string) => void;
  addProduct: (prod: FactoraProduct) => void;
  updateProduct: (updated: FactoraProduct) => void;
  deleteProduct: (id: string) => void;
  addCustomer: (cust: FactoraCustomer) => void;
  updateCustomer: (updated: FactoraCustomer) => void;
  deleteCustomer: (id: string) => void;
  updateSettings: (newSet: FactoraSettings) => void;
  pendingConfirm: ConfirmRequest | null;
  requestConfirm: (req: ConfirmRequest) => void;
  dismissConfirm: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

const FactoraContext = createContext<FactoraContextValue | null>(null);

function serializeFactoraSnapshot(data: NormalizedFactoraData): string {
  return JSON.stringify({
    invoices: data.invoices,
    products: data.products,
    customers: data.customers,
    settings: data.settings,
    templates: data.templates,
  });
}

function persistLocalFactoraSnapshot(data: NormalizedFactoraData): void {
  try {
    localStorage.setItem(FACTORA_STORAGE_KEYS.invoices, JSON.stringify(data.invoices));
    localStorage.setItem(FACTORA_STORAGE_KEYS.products, JSON.stringify(data.products));
    localStorage.setItem(FACTORA_STORAGE_KEYS.customers, JSON.stringify(data.customers));
    localStorage.setItem(FACTORA_STORAGE_KEYS.settings, JSON.stringify(data.settings));
    localStorage.setItem(FACTORA_STORAGE_KEYS.templates, JSON.stringify(data.templates));
  } catch {
    // ignore storage quota errors
  }
}

export interface FactoraProviderProps {
  children: React.ReactNode;
  serverState?: MehreganInvoiceAddonState | null;
  onServerStateSynced?: (next: MehreganInvoiceAddonState) => void;
}

export const FactoraProvider: React.FC<FactoraProviderProps> = ({
  children,
  serverState,
  onServerStateSynced,
}) => {
  const initialSnapshotRef = useRef<NormalizedFactoraData | null>(null);
  if (!initialSnapshotRef.current) {
    initialSnapshotRef.current = serverState
      ? normalizeFactoraData(serverState)
      : readFactoraFromLocalStorage();
  }

  const [invoices, setInvoices] = useState<FactoraInvoice[]>(initialSnapshotRef.current.invoices);
  const [products, setProducts] = useState<FactoraProduct[]>(initialSnapshotRef.current.products);
  const [customers, setCustomers] = useState<FactoraCustomer[]>(initialSnapshotRef.current.customers);
  const [settings, setSettings] = useState<FactoraSettings>(initialSnapshotRef.current.settings);
  const [templates, setTemplates] = useState<FactoraTemplate[]>(initialSnapshotRef.current.templates);

  const lastSyncedSnapshotRef = useRef<string>(
    serializeFactoraSnapshot(initialSnapshotRef.current)
  );
  const serverHydratedRef = useRef<boolean>(Boolean(serverState));
  const onServerStateSyncedRef = useRef(onServerStateSynced);
  onServerStateSyncedRef.current = onServerStateSynced;

  const [currentTab, setCurrentTab] = useState<FactoraTab>('invoices');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<
    FactoraInvoice | InvoiceDraftFromWizard | null
  >(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printingInvoice, setPrintingInvoice] = useState<FactoraInvoice | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'error' | 'success' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const requestConfirm = useCallback((req: ConfirmRequest) => {
    setPendingConfirm(req);
  }, []);

  const dismissConfirm = useCallback(() => {
    setPendingConfirm(null);
  }, []);

  const applyNormalizedSnapshot = useCallback((normalized: NormalizedFactoraData) => {
    const serialized = serializeFactoraSnapshot(normalized);
    if (serialized === lastSyncedSnapshotRef.current) {
      persistLocalFactoraSnapshot(normalized);
      return;
    }
    lastSyncedSnapshotRef.current = serialized;
    persistLocalFactoraSnapshot(normalized);
    setInvoices(normalized.invoices);
    setProducts(normalized.products);
    setCustomers(normalized.customers);
    setSettings(normalized.settings);
    setTemplates(normalized.templates);
  }, []);

  // Hydrate from serverState prop when available or updated externally (restore / reset)
  useEffect(() => {
    if (serverState) {
      serverHydratedRef.current = true;
      applyNormalizedSnapshot(normalizeFactoraData(serverState));
    }
  }, [serverState, applyNormalizedSnapshot]);

  // Initial server bootstrap check if serverState wasn't already populated
  useEffect(() => {
    let cancelled = false;
    if (serverState) {
      persistLocalFactoraSnapshot(normalizeFactoraData(serverState));
      return;
    }
    (async () => {
      try {
        const res = await apiFetch(`/api/addons/mehregan-invoice/state?_t=${Date.now()}`);
        if (cancelled || !res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        if (json?.ok && json.state) {
          serverHydratedRef.current = true;
          const normalized = normalizeFactoraData(json.state);
          applyNormalizedSnapshot(normalized);
          onServerStateSyncedRef.current?.(json.state as MehreganInvoiceAddonState);
        } else if (json?.ok && json.state === null) {
          // Server has never persisted addon state yet -> seed server with initial local snapshot
          serverHydratedRef.current = true;
          const localSnapshot = readFactoraFromLocalStorage();
          persistLocalFactoraSnapshot(localSnapshot);
          const pushed = await pushFactoraStateToServer(localSnapshot);
          if (!cancelled && pushed) {
            lastSyncedSnapshotRef.current = serializeFactoraSnapshot(localSnapshot);
            onServerStateSyncedRef.current?.(pushed);
          }
        }
      } catch {
        // offline/transient fallback to localStorage
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [serverState, applyNormalizedSnapshot]);

  // Listen to global restore/reset sync events even while mounted
  useEffect(() => {
    const handleSyncEvent = (e: Event) => {
      const detail = (e as CustomEvent<MehreganInvoiceAddonState | NormalizedFactoraData>).detail;
      if (detail && typeof detail === 'object') {
        serverHydratedRef.current = true;
        applyNormalizedSnapshot(normalizeFactoraData(detail));
      }
    };
    const handleResetDefaults = () => {
      serverHydratedRef.current = false;
      const defaults: NormalizedFactoraData = {
        invoices: initialInvoices,
        products: initialProducts,
        customers: initialCustomers,
        settings: defaultSettings,
        templates: initialTemplates,
      };
      applyNormalizedSnapshot(defaults);
    };
    window.addEventListener('mehregan:factora-sync', handleSyncEvent);
    window.addEventListener('mehregan:factora-reset-defaults', handleResetDefaults);
    return () => {
      window.removeEventListener('mehregan:factora-sync', handleSyncEvent);
      window.removeEventListener('mehregan:factora-reset-defaults', handleResetDefaults);
    };
  }, [applyNormalizedSnapshot]);

  // Persist local mutations to both localStorage and backend database
  useEffect(() => {
    const currentSnapshot: NormalizedFactoraData = {
      invoices,
      products,
      customers,
      settings,
      templates,
    };
    persistLocalFactoraSnapshot(currentSnapshot);
    const serialized = serializeFactoraSnapshot(currentSnapshot);
    if (serialized === lastSyncedSnapshotRef.current) {
      return;
    }

    const timer = setTimeout(async () => {
      const pushed = await pushFactoraStateToServer(currentSnapshot);
      if (pushed) {
        lastSyncedSnapshotRef.current = serialized;
        onServerStateSyncedRef.current?.(pushed);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [invoices, products, customers, settings, templates]);

  const getNextInvoiceNumber = () => {
    const numbers = invoices.map((i) => {
      const match = (i.number || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const maxNum = numbers.length > 0 ? Math.max(...numbers) : 0;
    return `INV-${maxNum + 1}`;
  };

  const addInvoice = (newInv: FactoraInvoice) => {
    setInvoices((prev) => [newInv, ...prev]);
    showToast('فاکتور با موفقیت ثبت شد.');
  };

  const updateInvoice = (updatedInv: FactoraInvoice) => {
    setInvoices((prev) => prev.map((inv) => (inv.id === updatedInv.id ? updatedInv : inv)));
    showToast('تغییرات فاکتور ذخیره شد.');
  };

  const deleteInvoice = (id: string) => {
    requestConfirm({
      title: 'حذف فاکتور',
      message: 'آیا از حذف این فاکتور اطمینان دارید؟ این عمل قابل بازگشت نیست.',
      confirmLabel: 'حذف فاکتور',
      onConfirm: () => {
        setInvoices((prev) => prev.filter((inv) => inv.id !== id));
        showToast('فاکتور حذف شد.', 'info');
      },
    });
  };

  const duplicateInvoice = (inv: FactoraInvoice) => {
    const nextNum = getNextInvoiceNumber();
    const duplicated: FactoraInvoice = {
      ...inv,
      id: nextNum,
      number: nextNum,
      date: inv.date,
      items: inv.items.map((it) => ({
        ...it,
        id: 'item-' + Math.random().toString(36).slice(2, 11),
      })),
    };
    setInvoices((prev) => [duplicated, ...prev]);
    showToast(`نسخه کپی با شماره ${nextNum} ایجاد شد.`);
  };

  const openNewInvoice = () => {
    setEditingInvoice(null);
    setIsWizardOpen(true);
  };

  const openDirectNewInvoice = () => {
    setEditingInvoice(null);
    setIsInvoiceModalOpen(true);
  };

  const closeInvoiceModal = () => {
    setIsInvoiceModalOpen(false);
    setEditingInvoice(null);
  };

  const startInvoiceFromWizard = (wizardInvoiceData: InvoiceDraftFromWizard) => {
    setEditingInvoice({
      ...wizardInvoiceData,
      isNewFromWizard: true,
    });
    setIsWizardOpen(false);
    setIsInvoiceModalOpen(true);
  };

  const openEditInvoice = (inv: FactoraInvoice) => {
    setEditingInvoice(inv);
    setIsInvoiceModalOpen(true);
  };

  const openPrintInvoice = (inv: FactoraInvoice) => {
    setPrintingInvoice(inv);
    setIsPrintModalOpen(true);
  };

  const addTemplate = (tpl: FactoraTemplate) => {
    setTemplates((prev) => [...prev, tpl]);
    showToast('الگوی جدید ذخیره شد.');
  };

  const updateTemplate = (updated: FactoraTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast('الگو به‌روزرسانی شد.');
  };

  const deleteTemplate = (id: string) => {
    requestConfirm({
      title: 'حذف الگوی پروژه',
      message: 'آیا از حذف این الگوی پروژه اطمینان دارید؟',
      confirmLabel: 'حذف الگو',
      onConfirm: () => {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        showToast('الگو حذف شد.', 'info');
      },
    });
  };

  const addProduct = (prod: FactoraProduct) => {
    setProducts((prev) => [prod, ...prev]);
    showToast('کالا / خدمت اضافه شد.');
  };

  const updateProduct = (updated: FactoraProduct) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showToast('کالا / خدمت ویرایش شد.');
  };

  const deleteProduct = (id: string) => {
    requestConfirm({
      title: 'حذف کالا یا خدمت',
      message: 'آیا از حذف این کالا اطمینان دارید؟',
      confirmLabel: 'حذف',
      onConfirm: () => {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        showToast('آیتم حذف شد.', 'info');
      },
    });
  };

  const addCustomer = (cust: FactoraCustomer) => {
    setCustomers((prev) => [cust, ...prev]);
  };

  const updateCustomer = (updated: FactoraCustomer) => {
    setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    showToast('اطلاعات شخص به‌روزرسانی شد.');
  };

  const deleteCustomer = (id: string) => {
    requestConfirm({
      title: 'حذف شخص',
      message: 'آیا از حذف این شخص اطمینان دارید؟',
      confirmLabel: 'حذف',
      onConfirm: () => {
        setCustomers((prev) => prev.filter((c) => c.id !== id));
        showToast('شخص حذف شد.', 'info');
      },
    });
  };

  const updateSettings = (newSet: FactoraSettings) => {
    setSettings(newSet);
  };

  return (
    <FactoraContext.Provider
      value={{
        invoices,
        products,
        customers,
        settings,
        templates,
        setTemplates,
        currentTab,
        setCurrentTab,
        isInvoiceModalOpen,
        setIsInvoiceModalOpen,
        closeInvoiceModal,
        editingInvoice,
        setEditingInvoice,
        isWizardOpen,
        setIsWizardOpen,
        isPrintModalOpen,
        setIsPrintModalOpen,
        printingInvoice,
        addInvoice,
        updateInvoice,
        deleteInvoice,
        duplicateInvoice,
        getNextInvoiceNumber,
        openNewInvoice,
        openDirectNewInvoice,
        startInvoiceFromWizard,
        openEditInvoice,
        openPrintInvoice,
        addTemplate,
        updateTemplate,
        deleteTemplate,
        addProduct,
        updateProduct,
        deleteProduct,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        updateSettings,
        pendingConfirm,
        requestConfirm,
        dismissConfirm,
        toast,
        showToast,
      }}
    >
      {children}
    </FactoraContext.Provider>
  );
};

export function useFactora(): FactoraContextValue {
  const ctx = useContext(FactoraContext);
  if (!ctx) {
    throw new Error('useFactora must be used inside FactoraProvider');
  }
  return ctx;
}
