import { apiFetch } from '../../../utils/apiClient';
import type { MehreganInvoiceAddonState } from '../../../types/foundation';
import {
  defaultSettings,
  initialCustomers,
  initialInvoices,
  initialProducts,
  initialTemplates,
} from '../data/initialData';
import type {
  FactoraCustomer,
  FactoraInvoice,
  FactoraProduct,
  FactoraSettings,
  FactoraTemplate,
} from '../types';

export const FACTORA_STORAGE_KEYS = {
  invoices: 'factora_invoices',
  products: 'factora_products',
  customers: 'factora_customers',
  settings: 'factora_settings',
  templates: 'factora_templates',
} as const;

export interface NormalizedFactoraData {
  invoices: FactoraInvoice[];
  products: FactoraProduct[];
  customers: FactoraCustomer[];
  settings: FactoraSettings;
  templates: FactoraTemplate[];
}

function readKeySafe<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function hasLocalFactoraStorage(): boolean {
  try {
    return Object.values(FACTORA_STORAGE_KEYS).some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

export function normalizeFactoraData(
  raw?: Partial<MehreganInvoiceAddonState> | null
): NormalizedFactoraData {
  const settingsObj =
    raw?.settings && typeof raw.settings === 'object' ? (raw.settings as Partial<FactoraSettings>) : {};
  return {
    invoices: Array.isArray(raw?.invoices) ? (raw!.invoices as unknown as FactoraInvoice[]) : [],
    products: Array.isArray(raw?.products) ? (raw!.products as unknown as FactoraProduct[]) : [],
    customers: Array.isArray(raw?.customers) ? (raw!.customers as unknown as FactoraCustomer[]) : [],
    settings: {
      ...defaultSettings,
      ...settingsObj,
    },
    templates: Array.isArray(raw?.templates) ? (raw!.templates as unknown as FactoraTemplate[]) : [],
  };
}

export function readFactoraFromLocalStorage(): NormalizedFactoraData {
  const rawSettings = readKeySafe<Partial<FactoraSettings>>(FACTORA_STORAGE_KEYS.settings, {});
  return {
    invoices: readKeySafe<FactoraInvoice[]>(FACTORA_STORAGE_KEYS.invoices, initialInvoices),
    products: readKeySafe<FactoraProduct[]>(FACTORA_STORAGE_KEYS.products, initialProducts),
    customers: readKeySafe<FactoraCustomer[]>(FACTORA_STORAGE_KEYS.customers, initialCustomers),
    settings: {
      ...defaultSettings,
      ...rawSettings,
    },
    templates: readKeySafe<FactoraTemplate[]>(FACTORA_STORAGE_KEYS.templates, initialTemplates),
  };
}

export function writeFactoraToLocalStorage(
  state: Partial<MehreganInvoiceAddonState> | NormalizedFactoraData
): NormalizedFactoraData {
  const normalized = normalizeFactoraData(state as Partial<MehreganInvoiceAddonState>);
  try {
    localStorage.setItem(FACTORA_STORAGE_KEYS.invoices, JSON.stringify(normalized.invoices));
    localStorage.setItem(FACTORA_STORAGE_KEYS.products, JSON.stringify(normalized.products));
    localStorage.setItem(FACTORA_STORAGE_KEYS.customers, JSON.stringify(normalized.customers));
    localStorage.setItem(FACTORA_STORAGE_KEYS.settings, JSON.stringify(normalized.settings));
    localStorage.setItem(FACTORA_STORAGE_KEYS.templates, JSON.stringify(normalized.templates));
  } catch {
    // ignore localStorage quota issues
  }
  window.dispatchEvent(new CustomEvent('mehregan:factora-sync', { detail: normalized }));
  return normalized;
}

export function clearFactoraLocalStorage(): void {
  try {
    Object.values(FACTORA_STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('mehregan:factora-reset-defaults'));
}

export async function pushFactoraStateToServer(
  state: NormalizedFactoraData | MehreganInvoiceAddonState
): Promise<MehreganInvoiceAddonState | null> {
  try {
    const res = await apiFetch('/api/addons/mehregan-invoice/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.ok && json?.state ? (json.state as MehreganInvoiceAddonState) : null;
  } catch {
    return null;
  }
}

export async function ensureLocalFactoraSyncedBeforeBackup(
  serverState?: MehreganInvoiceAddonState | null
): Promise<MehreganInvoiceAddonState | null> {
  if (serverState) return serverState;
  if (!hasLocalFactoraStorage()) return null;
  const localData = readFactoraFromLocalStorage();
  return pushFactoraStateToServer(localData);
}
