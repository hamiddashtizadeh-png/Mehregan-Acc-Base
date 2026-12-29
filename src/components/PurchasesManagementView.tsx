import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FoundationDataResponse,
  PurchaseInvoiceRecord,
  PurchaseProformaRecord,
  PurchasePaymentRecord,
  PurchaseReturnRecord,
  ForeignCurrencyCode,
  CostAllocationMethod,
  PurchasePaymentMethod,
  PartyRecord,
  resolveIndustryUiLabels,
} from '../types/foundation';
import {
  ShoppingBag,
  FileText,
  DollarSign,
  Truck,
  RotateCcw,
  Calculator,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Building2,
  Clock,
  Layers,
  CreditCard,
  X,
  Trash2,
  Eye,
  Filter,
  Package,
  Calendar,
  Sparkles,
  Wallet,
  FileSpreadsheet,
  Download,
  Printer,
  Edit2,
  ArrowRight,
  Check,
  Percent,
  Upload,
  Barcode,
} from 'lucide-react';
import {
  printHtmlContent,
  downloadInvoiceHtml,
  escapePrintHtml,
  buildPrintHeaderHtml,
  buildPrintSignaturesHtml,
  buildPrintFooterHtml,
} from '../utils/printUtils';
import { exportToExcel } from '../utils/exportUtils';
import { InvoiceTabsBar, InvoiceTabChip } from './InvoiceTabsBar';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
  formatCounterUnitEquivalent,
} from '../utils/currencyUtils';
import {
  exportPurchaseInvoicesForTransfer,
  downloadPurchaseExcelTemplate,
  parsePurchaseInvoicesExcelFile,
  ImportedPurchaseInvoicePayload,
} from '../utils/invoiceExcelUtils';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { PriceInput } from './PriceInput';
import { PurchaseItemCombobox, getPurchaseItemStockMeta } from './purchases/PurchaseItemCombobox';
import { QuickCreateItemModal } from './purchases/QuickCreateItemModal';
import { useColumnResizable } from '../hooks/useColumnResizable';
import { ResizableTh } from './ui/ResizableTh';
import { getTodayJalali, addJalaliMonths, normalizeJalaliDateString } from '../utils/jalaliDate';
import {
  Button,
  Card,
  Input,
  FeedbackDialog,
  Select,
  Badge,
  QuantityStepper,
  CollapsibleReportSummary,
  JalaliDatePicker,
} from './ui';
import { showToast } from './ui/ToastProvider';
import {
  ItemPriceHistoryContextMenu,
  ItemPriceHistoryMenuState,
} from './shared/ItemPriceHistoryContextMenu';
import {
  PARTY_ACTION_EVENT,
  PartyActionPayload,
  consumePendingPartyAction,
  OPEN_PARTY_PROFILE_EVENT,
} from '../utils/partyActionBridge';
import { WorkspaceTab } from './layout/types';
import { ReturnToPartyBanner } from './shared/ReturnToPartyBanner';

interface PurchasesManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

type TabType = 'INVOICES' | 'PROFORMAS' | 'LANDED_COST_ENGINE' | 'CREATE_INVOICE' | 'PAYMENTS_DEBT' | 'RETURNS';

export function PurchasesManagementView({ foundationData, onRefresh, onNavigateTab }: PurchasesManagementViewProps) {
  const industryProfile = foundationData.industryProfile;
  const profileCode = industryProfile?.code || 'CCTV_SECURITY';
  const enableInstallersRole = industryProfile?.features?.enableInstallersRole ?? true;
  const uiLabels = resolveIndustryUiLabels(industryProfile);
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const [activeTab, setActiveTab] = useState<TabType>('INVOICES');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Excel Transfer Import State
  const purchaseExcelInputRef = useRef<HTMLInputElement>(null);
  const [excelImportModalOpen, setExcelImportModalOpen] = useState(false);
  const [excelImportInvoices, setExcelImportInvoices] = useState<ImportedPurchaseInvoicePayload[]>([]);
  const [excelImportErrors, setExcelImportErrors] = useState<string[]>([]);
  const [excelDetectedUnit, setExcelDetectedUnit] = useState<string>('تومان');
  const [excelSkipDuplicates, setExcelSkipDuplicates] = useState(true);
  const [excelRecordTreasury, setExcelRecordTreasury] = useState(false);
  const [excelSourceBankId, setExcelSourceBankId] = useState<number>(
    foundationData.bankAccounts?.[0]?.id || 1
  );
  const [isImportingExcel, setIsImportingExcel] = useState(false);

  // Resizable columns
  const { columnWidths: purchaseInvColWidths, startResizing: startPurchaseInvResize } = useColumnResizable({
    invoiceNumber: 140,
    supplier: 160,
    warehouse: 130,
    date: 110,
    currency: 100,
    baseVal: 130,
    landed: 120,
    debt: 120,
    status: 100,
    actions: 160,
  });

  const { columnWidths: purchasePoColWidths, startResizing: startPurchasePoResize } = useColumnResizable({
    poNumber: 140,
    supplier: 180,
    date: 130,
    currency: 120,
    total: 140,
    status: 120,
  });

  // Modals & Selected Records
  const [selectedInvoice, setSelectedInvoice] = useState<PurchaseInvoiceRecord | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<PurchaseInvoiceRecord | null>(null);
  const [paymentSupplierId, setPaymentSupplierId] = useState<number | null>(null);
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [quickMasterRole, setQuickMasterRole] = useState<'CUSTOMER' | 'SUPPLIER' | 'INSTALLER' | 'OTHER'>('SUPPLIER');

  // Editing mode for purchase invoice
  const [editingInvoiceId, setEditingInvoiceId] = useState<number | null>(null);
  const [editingInvoiceNumber, setEditingInvoiceNumber] = useState<string | null>(null);

  // Notifications / Alert State
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<PurchaseInvoiceRecord | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form State for Payment
  const defaultBank = foundationData.bankAccounts?.[0];
  const defaultCash = foundationData.cashBoxes?.[0];
  const [payAmountIrr, setPayAmountIrr] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PurchasePaymentMethod>('SATNA_PAYA');
  const [paySourceSelection, setPaySourceSelection] = useState<string>(
    defaultBank ? `BANK:${defaultBank.id}` : defaultCash ? `CASH:${defaultCash.id}` : 'CUSTOM'
  );
  const [payCustomSource, setPayCustomSource] = useState<string>(
    defaultBank ? `${defaultBank.bankNameFa} (${defaultBank.accountNumber})` : ''
  );
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payDateJalali, setPayDateJalali] = useState(() => getTodayJalali());
  const [payChequeDueDateJalali, setPayChequeDueDateJalali] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [payChequeAccountNumber, setPayChequeAccountNumber] = useState('');
  const [payChequeBankName, setPayChequeBankName] = useState('');

  // Quick Create Item Modal State (directly inside Purchase Invoice)
  const [isQuickCreateItemOpen, setIsQuickCreateItemOpen] = useState(false);
  const [quickCreateItemSeed, setQuickCreateItemSeed] = useState('');
  const [quickCreateTargetLineIdx, setQuickCreateTargetLineIdx] = useState<number | null>(null);

  // Purchase Invoice Cheque Terms (single or multi-cheque / 4-installment terms)
  const [invoicePaymentTermsMode, setInvoicePaymentTermsMode] = useState<'CREDIT' | 'CHEQUES'>('CREDIT');
  const [chequeTermsCount, setChequeTermsCount] = useState<number>(4);
  const [chequeTermsFirstDueDate, setChequeTermsFirstDueDate] = useState<string>(() => addJalaliMonths(getTodayJalali(), 1));
  const [chequeTermsRows, setChequeTermsRows] = useState<
    Array<{
      chequeNumber: string;
      bankNameFa: string;
      accountNumber: string;
      amountIrr: number;
      issueDateJalali: string;
      dueDateJalali: string;
      notesFa: string;
    }>
  >([]);

  // Form State for Create Invoice
  const [formSupplierId, setFormSupplierId] = useState<number>(
    foundationData.parties?.find((p) => p.primaryType === 'SUPPLIER' || p.roles?.includes('SUPPLIER'))?.id || 0
  );
  const [formWarehouseId, setFormWarehouseId] = useState<number>(
    foundationData.warehouses?.find((w) => w.isDefault)?.id || foundationData.warehouses?.[0]?.id || 1
  );
  const [formCurrency, setFormCurrency] = useState<ForeignCurrencyCode>(
    () =>
      foundationData.settings?.defaultPurchaseCurrencyCode ||
      foundationData.settings?.displayCurrencyCode ||
      'IRT'
  );
  const [formExchangeRate, setFormExchangeRate] = useState<number>(1);
  const [formAllocationMethod, setFormAllocationMethod] = useState<CostAllocationMethod>('BY_VALUE');
  const [formSupplierInvNum, setFormSupplierInvNum] = useState('');
  const [formDateJalali, setFormDateJalali] = useState(() => getTodayJalali());
  const [formDueDateJalali, setFormDueDateJalali] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [formNotes, setFormNotes] = useState('');

  // Landed costs inputs
  const [landedFreight, setLandedFreight] = useState<number>(0);
  const [landedInsurance, setLandedInsurance] = useState<number>(0);
  const [landedPackaging, setLandedPackaging] = useState<number>(0);
  const [landedCustoms, setLandedCustoms] = useState<number>(0);
  const [landedNonRefundableTax, setLandedNonRefundableTax] = useState<number>(0);
  const [landedOther, setLandedOther] = useState<number>(0);

  // Quick Item Search Bar State for Purchase Invoice Creation
  const [purchaseItemSearch, setPurchaseItemSearch] = useState('');
  const [purchaseItemHighlightIdx, setPurchaseItemHighlightIdx] = useState(0);
  const [purchaseCategoryFilter, setPurchaseCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [quickAddFeedbackFa, setQuickAddFeedbackFa] = useState<string | null>(null);
  const purchaseSearchInputRef = useRef<HTMLInputElement>(null);

  // Lines for New Invoice
  const [invoiceLines, setInvoiceLines] = useState<
    Array<{
      itemId: number;
      quantity: number;
      unitPriceForeign: number;
      discountIrr: number;
      vatAmountIrr: number;
      serialNumbersText: string;
      macAddressesText: string;
      notesFa: string;
    }>
  >(() => [
    {
      itemId: 0,
      quantity: 1,
      unitPriceForeign: 0,
      discountIrr: 0,
      vatAmountIrr: 0,
      serialNumbersText: '',
      macAddressesText: '',
      notesFa: '',
    },
  ]);
  const [salePriceOverrides, setSalePriceOverrides] = useState<
    Record<number, { newSalePriceIrr: number; marginPct: number; applyOnSave: boolean }>
  >({});

  // --------------------------------------------------------------------------
  // CONCURRENT MULTI-TAB PURCHASE INVOICES (ثبت چند فاکتور خرید هم‌زمان)
  // --------------------------------------------------------------------------
  type PurchaseLineDraft = {
    itemId: number;
    quantity: number;
    unitPriceForeign: number;
    discountIrr: number;
    vatAmountIrr: number;
    serialNumbersText: string;
    macAddressesText: string;
    notesFa: string;
  };
  type PurchaseChequeTermDraft = {
    chequeNumber: string;
    bankNameFa: string;
    accountNumber: string;
    amountIrr: number;
    issueDateJalali: string;
    dueDateJalali: string;
    notesFa: string;
  };
  interface PurchaseInvoiceDraftTab {
    id: string;
    seq: number;
    editingInvoiceId: number | null;
    editingInvoiceNumber: string | null;
    formSupplierId: number;
    formWarehouseId: number;
    formCurrency: ForeignCurrencyCode;
    formExchangeRate: number;
    formAllocationMethod: CostAllocationMethod;
    formSupplierInvNum: string;
    formDateJalali: string;
    formDueDateJalali: string;
    formNotes: string;
    landedFreight: number;
    landedInsurance: number;
    landedPackaging: number;
    landedCustoms: number;
    landedNonRefundableTax: number;
    landedOther: number;
    invoiceLines: PurchaseLineDraft[];
    salePriceOverrides: Record<number, { newSalePriceIrr: number; marginPct: number; applyOnSave: boolean }>;
    invoicePaymentTermsMode: 'CREDIT' | 'CHEQUES';
    chequeTermsCount: number;
    chequeTermsFirstDueDate: string;
    chequeTermsRows: PurchaseChequeTermDraft[];
  }

  const PURCHASE_TABS_STORAGE_KEY = 'mehregan_purchase_invoice_tabs_v1';

  const makeBlankPurchaseLine = (): PurchaseLineDraft => ({
    itemId: 0,
    quantity: 1,
    unitPriceForeign: 0,
    discountIrr: 0,
    vatAmountIrr: 0,
    serialNumbersText: '',
    macAddressesText: '',
    notesFa: '',
  });

  const makeBlankPurchaseTab = (seq: number): PurchaseInvoiceDraftTab => ({
    id: `ptab-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 5)}`,
    seq,
    editingInvoiceId: null,
    editingInvoiceNumber: null,
    formSupplierId:
      foundationData.parties?.find((p) => p.primaryType === 'SUPPLIER' || p.roles?.includes('SUPPLIER'))?.id || 0,
    formWarehouseId:
      foundationData.warehouses?.find((w) => w.isDefault)?.id || foundationData.warehouses?.[0]?.id || 1,
    formCurrency:
      foundationData.settings?.defaultPurchaseCurrencyCode ||
      foundationData.settings?.displayCurrencyCode ||
      'IRT',
    formExchangeRate: 1,
    formAllocationMethod: 'BY_VALUE',
    formSupplierInvNum: '',
    formDateJalali: getTodayJalali(),
    formDueDateJalali: addJalaliMonths(getTodayJalali(), 1),
    formNotes: '',
    landedFreight: 0,
    landedInsurance: 0,
    landedPackaging: 0,
    landedCustoms: 0,
    landedNonRefundableTax: 0,
    landedOther: 0,
    invoiceLines: [makeBlankPurchaseLine()],
    salePriceOverrides: {},
    invoicePaymentTermsMode: 'CREDIT',
    chequeTermsCount: 4,
    chequeTermsFirstDueDate: addJalaliMonths(getTodayJalali(), 1),
    chequeTermsRows: [],
  });

  const [purchaseInvoiceTabs, setPurchaseInvoiceTabs] = useState<PurchaseInvoiceDraftTab[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(PURCHASE_TABS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.tabs) && parsed.tabs.length > 0) {
            return parsed.tabs as PurchaseInvoiceDraftTab[];
          }
        }
      } catch {
        // ignore invalid cache
      }
    }
    return [makeBlankPurchaseTab(1)];
  });

  const [activePurchaseTabId, setActivePurchaseTabId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(PURCHASE_TABS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.activeTabId === 'string') return parsed.activeTabId;
        }
      } catch {
        // ignore
      }
    }
    return purchaseInvoiceTabs[0]?.id || 'ptab-init';
  });

  const purchaseTabsHydratedRef = useRef(false);

  const captureCurrentPurchaseTabFields = (
    existing: PurchaseInvoiceDraftTab
  ): PurchaseInvoiceDraftTab => ({
    ...existing,
    editingInvoiceId,
    editingInvoiceNumber,
    formSupplierId,
    formWarehouseId,
    formCurrency,
    formExchangeRate,
    formAllocationMethod,
    formSupplierInvNum,
    formDateJalali,
    formDueDateJalali,
    formNotes,
    landedFreight,
    landedInsurance,
    landedPackaging,
    landedCustoms,
    landedNonRefundableTax,
    landedOther,
    invoiceLines: invoiceLines.map((l) => ({ ...l })),
    salePriceOverrides: { ...salePriceOverrides },
    invoicePaymentTermsMode,
    chequeTermsCount,
    chequeTermsFirstDueDate,
    chequeTermsRows: chequeTermsRows.map((c) => ({ ...c })),
  });

  const applyPurchaseTabToForm = (tab: PurchaseInvoiceDraftTab) => {
    setEditingInvoiceId(tab.editingInvoiceId ?? null);
    setEditingInvoiceNumber(tab.editingInvoiceNumber ?? null);
    setFormSupplierId(tab.formSupplierId || 0);
    setFormWarehouseId(tab.formWarehouseId || foundationData.warehouses?.[0]?.id || 1);
    setFormCurrency(tab.formCurrency || 'IRR');
    setFormExchangeRate(tab.formExchangeRate || 1);
    setFormAllocationMethod(tab.formAllocationMethod || 'BY_VALUE');
    setFormSupplierInvNum(tab.formSupplierInvNum || '');
    setFormDateJalali(normalizeJalaliDateString(tab.formDateJalali) || getTodayJalali());
    setFormDueDateJalali(
      normalizeJalaliDateString(tab.formDueDateJalali) || addJalaliMonths(getTodayJalali(), 1)
    );
    setFormNotes(tab.formNotes || '');
    setLandedFreight(tab.landedFreight || 0);
    setLandedInsurance(tab.landedInsurance || 0);
    setLandedPackaging(tab.landedPackaging || 0);
    setLandedCustoms(tab.landedCustoms || 0);
    setLandedNonRefundableTax(tab.landedNonRefundableTax || 0);
    setLandedOther(tab.landedOther || 0);
    setInvoiceLines(
      tab.invoiceLines && tab.invoiceLines.length > 0
        ? tab.invoiceLines.map((l) => ({ ...l }))
        : [makeBlankPurchaseLine()]
    );
    setSalePriceOverrides(tab.salePriceOverrides || {});
    setInvoicePaymentTermsMode(tab.invoicePaymentTermsMode || 'CREDIT');
    setChequeTermsCount(tab.chequeTermsCount || 4);
    setChequeTermsFirstDueDate(
      normalizeJalaliDateString(tab.chequeTermsFirstDueDate) || addJalaliMonths(getTodayJalali(), 1)
    );
    setChequeTermsRows((tab.chequeTermsRows || []).map((c) => ({ ...c })));
  };

  useEffect(() => {
    if (purchaseTabsHydratedRef.current) return;
    purchaseTabsHydratedRef.current = true;
    const initial =
      purchaseInvoiceTabs.find((t) => t.id === activePurchaseTabId) || purchaseInvoiceTabs[0];
    if (
      initial &&
      (initial.editingInvoiceId ||
        initial.invoiceLines.some((l) => l.itemId > 0) ||
        initial.formNotes ||
        initial.formSupplierInvNum)
    ) {
      applyPurchaseTabToForm(initial);
    } else if (initial && initial.id !== activePurchaseTabId) {
      setActivePurchaseTabId(initial.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!purchaseTabsHydratedRef.current) return;
    setPurchaseInvoiceTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === activePurchaseTabId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = captureCurrentPurchaseTabFields(next[idx]);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            PURCHASE_TABS_STORAGE_KEY,
            JSON.stringify({ activeTabId: activePurchaseTabId, tabs: next })
          );
        } catch {
          // ignore quota error
        }
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editingInvoiceId,
    editingInvoiceNumber,
    formSupplierId,
    formWarehouseId,
    formCurrency,
    formExchangeRate,
    formAllocationMethod,
    formSupplierInvNum,
    formDateJalali,
    formDueDateJalali,
    formNotes,
    landedFreight,
    landedInsurance,
    landedPackaging,
    landedCustoms,
    landedNonRefundableTax,
    landedOther,
    invoiceLines,
    salePriceOverrides,
    invoicePaymentTermsMode,
    chequeTermsCount,
    chequeTermsFirstDueDate,
    chequeTermsRows,
    activePurchaseTabId,
  ]);

  const handleSelectPurchaseTab = (targetId: string) => {
    if (targetId === activePurchaseTabId) return;
    const target = purchaseInvoiceTabs.find((t) => t.id === targetId);
    if (!target) return;
    setPurchaseInvoiceTabs((prev) =>
      prev.map((t) => (t.id === activePurchaseTabId ? captureCurrentPurchaseTabFields(t) : t))
    );
    setActivePurchaseTabId(targetId);
    applyPurchaseTabToForm(target);
  };

  const handleCreatePurchaseTab = () => {
    if (purchaseInvoiceTabs.length >= 12) return;
    const maxSeq = purchaseInvoiceTabs.reduce((m, t) => Math.max(m, t.seq || 1), 0);
    const newTab = makeBlankPurchaseTab(maxSeq + 1);
    setPurchaseInvoiceTabs((prev) => [
      ...prev.map((t) => (t.id === activePurchaseTabId ? captureCurrentPurchaseTabFields(t) : t)),
      newTab,
    ]);
    setActivePurchaseTabId(newTab.id);
    applyPurchaseTabToForm(newTab);
  };

  const handleClosePurchaseTab = (tabId: string) => {
    if (purchaseInvoiceTabs.length <= 1) {
      const fresh = makeBlankPurchaseTab(1);
      setPurchaseInvoiceTabs([fresh]);
      setActivePurchaseTabId(fresh.id);
      applyPurchaseTabToForm(fresh);
      return;
    }
    const idx = purchaseInvoiceTabs.findIndex((t) => t.id === tabId);
    const remaining = purchaseInvoiceTabs.filter((t) => t.id !== tabId);
    setPurchaseInvoiceTabs(remaining);
    if (tabId === activePurchaseTabId) {
      const nextTab = remaining[Math.max(0, idx - 1)] || remaining[0];
      setActivePurchaseTabId(nextTab.id);
      applyPurchaseTabToForm(nextTab);
    }
  };

  const purchaseTabChips: InvoiceTabChip[] = useMemo(
    () =>
      purchaseInvoiceTabs.map((t) => {
        const isCurrent = t.id === activePurchaseTabId;
        const lines = isCurrent ? invoiceLines : t.invoiceLines;
        const validCount = lines.filter((l) => l.itemId > 0).length;
        const editNum = isCurrent ? editingInvoiceNumber : t.editingInvoiceNumber;
        const supId = isCurrent ? formSupplierId : t.formSupplierId;
        const supName = (foundationData.parties || []).find((p) => p.id === supId)?.fullName;
        const hasExtra = isCurrent
          ? Boolean(formNotes.trim() || formSupplierInvNum.trim())
          : Boolean(t.formNotes?.trim() || t.formSupplierInvNum?.trim());
        return {
          id: t.id,
          label: editNum
            ? `ویرایش ${editNum}`
            : `فاکتور خرید ${(t.seq || 1).toLocaleString('fa-IR')}`,
          subLabel: supName || undefined,
          itemCount: validCount,
          isDirty: validCount > 0 || Boolean(editNum) || hasExtra,
          isEditing: Boolean(editNum),
        };
      }),
    [
      purchaseInvoiceTabs,
      activePurchaseTabId,
      invoiceLines,
      editingInvoiceNumber,
      formSupplierId,
      formNotes,
      formSupplierInvNum,
      foundationData.parties,
    ]
  );

  // Landed Cost Engine Interactive Calculator State
  const [calcMethod, setCalcMethod] = useState<CostAllocationMethod>('BY_VALUE');
  const [calcFreight, setCalcFreight] = useState<number>(15000000);
  const [calcInsurance, setCalcInsurance] = useState<number>(5000000);
  const [calcCustoms, setCalcCustoms] = useState<number>(35000000);
  const [calcTax, setCalcTax] = useState<number>(15000000);
  const [calcLines, setCalcLines] = useState<
    Array<{ itemId: number; quantity: number; unitPriceIrr: number }>
  >([
    { itemId: 1, quantity: 10, unitPriceIrr: 40000000 },
    { itemId: 3, quantity: 4, unitPriceIrr: 120000000 },
  ]);

  // Derived Lists
  const invoices = foundationData.purchaseInvoices || [];
  const proformas = foundationData.purchaseProformas || [];
  const payments = foundationData.purchasePayments || [];
  const returns = foundationData.purchaseReturns || [];
  const suppliers =
    foundationData.parties?.filter(
      (p) => p.primaryType === 'SUPPLIER' || (p.roles && p.roles.includes('SUPPLIER'))
    ) || [];

  const [priceHistoryMenu, setPriceHistoryMenu] = useState<ItemPriceHistoryMenuState | null>(null);
  const invoicesRef = useRef<PurchaseInvoiceRecord[]>(invoices);
  invoicesRef.current = invoices;
  const openItemPriceHistoryMenu = (e: React.MouseEvent, itemId: number) => {
    if (!itemId) return;
    e.preventDefault();
    e.stopPropagation();
    setPriceHistoryMenu({ itemId, x: e.clientX, y: e.clientY });
  };

  // Last & average purchase price per item (from non-cancelled purchase invoices)
  const purchaseHistoryStatsByItemId = useMemo(() => {
    const map = new Map<
      number,
      { lastUnitPriceIrr: number; lastDateJalali: string; avgUnitPriceIrr: number; count: number }
    >();
    const totals = new Map<number, { sumCost: number; sumQty: number; count: number }>();
    const sorted = [...invoices]
      .filter((inv) => inv.status !== 'CANCELLED')
      .sort((a, b) => (b.id || 0) - (a.id || 0));

    for (const inv of sorted) {
      for (const l of inv.lines || []) {
        const itemId = Number(l.itemId || 0);
        const qty = Number(l.quantity || 0);
        const unitIrr = Number(l.unitPriceIrr || 0);
        if (!itemId || qty <= 0 || unitIrr <= 0) continue;

        const agg = totals.get(itemId) || { sumCost: 0, sumQty: 0, count: 0 };
        agg.sumCost += unitIrr * qty;
        agg.sumQty += qty;
        agg.count += 1;
        totals.set(itemId, agg);

        if (!map.has(itemId)) {
          map.set(itemId, {
            lastUnitPriceIrr: unitIrr,
            lastDateJalali: inv.dateJalali || '',
            avgUnitPriceIrr: unitIrr,
            count: 1,
          });
        }
      }
    }

    for (const [itemId, stats] of map.entries()) {
      const agg = totals.get(itemId);
      if (agg && agg.sumQty > 0) {
        stats.avgUnitPriceIrr = Math.round(agg.sumCost / agg.sumQty);
        stats.count = agg.count;
      }
    }
    return map;
  }, [invoices]);

  const handleApplyItemSalePriceUpdate = async (itemId: number, newSalePriceIrr: number, newPurchasePriceIrr?: number) => {
    const targetItem = (foundationData.items || []).find((i) => i.id === itemId);
    if (!targetItem || newSalePriceIrr <= 0) return false;
    try {
      const res = await fetch(`/api/inventory/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salePriceIrr: Math.round(newSalePriceIrr),
          ...(newPurchasePriceIrr && newPurchasePriceIrr > 0
            ? { purchasePriceIrr: Math.round(newPurchasePriceIrr) }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در به‌روزرسانی قیمت فروش.');
      return true;
    } catch {
      return false;
    }
  };

  const handleAutoSuggestLowStockItems = () => {
    const allItems = foundationData.items || [];
    const lowItems = allItems.filter((it) => {
      const stock = Number(it.totalStock ?? it.inventoryOnHand ?? 0);
      const minAlert = Number(it.minStockAlert || 0);
      return minAlert > 0 && stock <= minAlert;
    });

    if (lowItems.length === 0) {
      showToast({
        variant: 'info',
        title: 'کسری موجودی یافت نشد',
        message: 'همه کالاهای دارای نقطه سفارش، موجودی کافی دارند.',
      });
      return;
    }

    let addedCount = 0;
    setInvoiceLines((prev) => {
      const next = prev.filter((l) => l.itemId > 0);
      for (const it of lowItems) {
        if (next.some((l) => l.itemId === it.id)) continue;
        const stock = Math.max(0, Number(it.totalStock ?? it.inventoryOnHand ?? 0));
        const minAlert = Number(it.minStockAlert || 0);
        const target = Math.max(minAlert * 2, Number(it.maxStockLevel || 0));
        const suggestedQty = Math.max(1, Math.round(target - stock));
        const unitPrice =
          formCurrency === 'IRR'
            ? Number(it.purchasePriceIrr || 0)
            : formExchangeRate > 0
            ? Number(((it.purchasePriceIrr || 0) / formExchangeRate).toFixed(2))
            : 0;
        next.push({
          itemId: it.id,
          quantity: suggestedQty,
          unitPriceForeign: unitPrice,
          discountIrr: 0,
          vatAmountIrr: 0,
          serialNumbersText: '',
          macAddressesText: '',
          notesFa: `پیشنهاد خرید خودکار (موجودی فعلی: ${stock} · نقطه سفارش: ${minAlert})`,
        });
        addedCount += 1;
      }
      return next.length > 0 ? next : prev;
    });

    if (addedCount > 0) {
      showToast({
        variant: 'success',
        title: 'پیشنهاد خرید اضافه شد',
        message: `${addedCount.toLocaleString('fa-IR')} کالای زیر نقطه سفارش به فاکتور خرید افزوده شد.`,
      });
    } else {
      showToast({
        variant: 'info',
        title: 'موارد تکراری',
        message: 'همه کالاهای دارای کسری هم‌اکنون در لیست فاکتور هستند.',
      });
    }
  };

  const findPartyById = (partyId: number): PartyRecord | undefined =>
    foundationData.parties?.find((p) => p.id === partyId);

  const [hoveredDebtPopup, setHoveredDebtPopup] = useState<{
    party: PartyRecord;
    top: number;
    left: number;
    placeBelow: boolean;
  } | null>(null);

  const handleSupplierMouseEnter = (
    e: React.MouseEvent<HTMLElement>,
    party: PartyRecord | undefined
  ) => {
    if (!party) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const popupWidth = 256;
    const left = Math.min(
      Math.max(12, rect.right - popupWidth),
      window.innerWidth - popupWidth - 12
    );
    const placeBelow = rect.top < 150;
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;
    setHoveredDebtPopup({ party, top, left, placeBelow });
  };

  const renderSupplierDebtCard = (party: PartyRecord) => {
    const netBalance = party.transactionsSummary?.netBalanceIrr || 0;
    const totalPurchases = party.transactionsSummary?.totalPurchasesIrr || 0;
    const totalPayments = party.transactionsSummary?.totalPaymentsIrr || 0;
    const isWeOwe = netBalance > 0;
    const isTheyOwe = netBalance < 0;

    return (
      <>
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
          <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100 truncate">
            {party.fullName}
          </span>
          <span className="text-[10px] font-mono text-slate-400 shrink-0">
            {party.partyCode}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              {isWeOwe
                ? 'بدهی کلی ما (بستانکار):'
                : isTheyOwe
                ? 'طلب کلی ما (بدهکار):'
                : 'وضعیت حساب کل:'}
            </span>
          </div>
          <div
            className={`font-mono font-black text-sm px-2.5 py-1.5 rounded-xl border ${
              isWeOwe
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                : isTheyOwe
                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {netBalance === 0
              ? 'تسویه شده (۰)'
              : formatIrrDisplay(Math.abs(netBalance), displayCurrency)}
          </div>
          {(totalPurchases > 0 || totalPayments > 0) && (
            <div className="pt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              <span>خرید: {formatIrrDisplay(totalPurchases, displayCurrency, { withUnit: false })}</span>
              <span>پرداخت: {formatIrrDisplay(totalPayments, displayCurrency, { withUnit: false })}</span>
            </div>
          )}
        </div>
      </>
    );
  };

  const renderSupplierDebtPopup = (party: PartyRecord | undefined, placeBelow = false) => {
    if (!party) return null;
    return (
      <div
        className={`pointer-events-none absolute right-0 z-50 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 text-right opacity-0 invisible translate-y-1 group-hover/debt:opacity-100 group-hover/debt:visible group-hover/debt:translate-y-0 transition-all duration-150 ${
          placeBelow ? 'top-full mt-2' : 'bottom-full mb-2'
        }`}
      >
        {renderSupplierDebtCard(party)}
      </div>
    );
  };

  // Filtered Invoices
  const filteredInvoices = invoices.filter((inv) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      (inv.invoiceNumber || '').toLowerCase().includes(q) ||
      (inv.supplierTitleFa || '').toLowerCase().includes(q) ||
      (inv.supplierInvoiceNumber && inv.supplierInvoiceNumber.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate Total Metrics
  const totalPurchasesIrr = invoices.reduce((acc, i) => acc + i.totalInvoicePayableToSupplierIrr, 0);
  const totalRemainingDebtIrr = invoices.reduce((acc, i) => acc + i.remainingDebtIrr, 0);
  const totalLandedCostsAllocatedIrr = invoices.reduce(
    (acc, i) => acc + i.landedCosts.totalLandedCostsIrr,
    0
  );
  const totalPaidIrr = payments.reduce((acc, p) => acc + p.amountIrr, 0);

  // Live Calculations for Create Invoice Form
  const totalLandedCostsFormIrr =
    Number(landedFreight || 0) +
    Number(landedInsurance || 0) +
    Number(landedPackaging || 0) +
    Number(landedCustoms || 0) +
    Number(landedNonRefundableTax || 0) +
    Number(landedOther || 0);

  const formGrossSubtotalIrr = invoiceLines.reduce(
    (sum, l) => sum + (Number(l.quantity || 0) * Number(l.unitPriceForeign || 0) * Number(formExchangeRate || 1)),
    0
  );
  const formTotalDiscountsIrr = invoiceLines.reduce((sum, l) => sum + Number(l.discountIrr || 0), 0);
  const formTotalVatIrr = invoiceLines.reduce((sum, l) => sum + Number(l.vatAmountIrr || 0), 0);
  const formNetItemsPayableIrr = Math.max(0, formGrossSubtotalIrr - formTotalDiscountsIrr + formTotalVatIrr);
  const formFinalPayableToSupplierIrr = formNetItemsPayableIrr;
  const formTotalInventoryValuationIrr = formNetItemsPayableIrr + totalLandedCostsFormIrr;

  const generateChequeTermsSchedule = (count: number, totalIrr: number, firstDueDate?: string) => {
    const safeCount = Math.max(1, Math.min(24, Math.trunc(Number(count) || 1)));
    const safeTotal = Math.max(0, Math.round(Number(totalIrr) || 0));
    const baseAmt = Math.floor(safeTotal / safeCount);
    const remainder = safeTotal - baseAmt * safeCount;
    const issueDate = formDateJalali || getTodayJalali();
    const startDue = firstDueDate || chequeTermsFirstDueDate || addJalaliMonths(issueDate, 1);

    setChequeTermsCount(safeCount);
    setChequeTermsRows(
      Array.from({ length: safeCount }, (_, idx) => ({
        chequeNumber: '',
        bankNameFa: '',
        accountNumber: '',
        amountIrr: idx === safeCount - 1 ? baseAmt + remainder : baseAmt,
        issueDateJalali: issueDate,
        dueDateJalali: addJalaliMonths(startDue, idx),
        notesFa: '',
      }))
    );
  };

  const totalChequeTermsIrr = chequeTermsRows.reduce((sum, c) => sum + Math.max(0, Number(c.amountIrr) || 0), 0);

  const normalizePurchaseSearchToken = (text: string) => {
    const faDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arDigits = '٠١٢٣٤٥٦٧٨٩';
    let out = (text || '').trim().toLowerCase();
    for (let i = 0; i < 10; i++) {
      out = out.replace(new RegExp(faDigits[i], 'g'), String(i)).replace(new RegExp(arDigits[i], 'g'), String(i));
    }
    return out.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ');
  };

  const filteredPurchaseSearchItems = React.useMemo(() => {
    const allItems = foundationData.items || [];
    const byCat =
      purchaseCategoryFilter === 'ALL'
        ? allItems
        : allItems.filter((it) => it.categoryId === purchaseCategoryFilter);

    const q = normalizePurchaseSearchToken(purchaseItemSearch);
    if (!q) {
      return purchaseCategoryFilter === 'ALL' ? [] : byCat.slice(0, 18);
    }

    const tokens = q.split(' ').filter(Boolean);
    const matches = byCat.filter((item) => {
      const hay = normalizePurchaseSearchToken(
        [
          item.titleFa,
          item.itemCode,
          item.model,
          item.barcode || '',
          item.categoryNameFa || '',
          item.brandName || '',
        ].join(' ')
      );
      return tokens.every((t) => hay.includes(t));
    });

    matches.sort((a, b) => {
      const aExact =
        normalizePurchaseSearchToken(a.barcode || '') === q ||
        normalizePurchaseSearchToken(a.itemCode) === q
          ? 1
          : 0;
      const bExact =
        normalizePurchaseSearchToken(b.barcode || '') === q ||
        normalizePurchaseSearchToken(b.itemCode) === q
          ? 1
          : 0;
      return bExact - aExact;
    });

    return matches.slice(0, 15);
  }, [foundationData.items, purchaseItemSearch, purchaseCategoryFilter]);

  const handleQuickAddPurchaseItem = (item: NonNullable<FoundationDataResponse['items']>[number]) => {
    const defaultPrice =
      formCurrency === 'IRR'
        ? Number(item.purchasePriceIrr || 0)
        : formExchangeRate > 0
        ? Number(((item.purchasePriceIrr || 0) / formExchangeRate).toFixed(2))
        : 0;

    let actionNote = `کالای «${item.titleFa}» به فاکتور خرید اضافه شد.`;
    setInvoiceLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.itemId === item.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const nextQty = Number(updated[existingIdx].quantity || 0) + 1;
        updated[existingIdx] = { ...updated[existingIdx], quantity: nextQty };
        actionNote = `تعداد «${item.titleFa}» به ${nextQty.toLocaleString('fa-IR')} ${item.unitNameFa || 'عدد'} افزایش یافت.`;
        return updated;
      }

      const emptyIdx = prev.findIndex((l) => !l.itemId || l.itemId <= 0);
      const newLine = {
        itemId: item.id,
        quantity: 1,
        unitPriceForeign: defaultPrice,
        discountIrr: 0,
        vatAmountIrr: 0,
        serialNumbersText: '',
        macAddressesText: '',
        notesFa: '',
      };

      if (emptyIdx >= 0) {
        const updated = [...prev];
        updated[emptyIdx] = newLine;
        return updated;
      }

      return [...prev, newLine];
    });

    setQuickAddFeedbackFa(actionNote);
    setPurchaseItemSearch('');
    setPurchaseItemHighlightIdx(0);
    setTimeout(() => purchaseSearchInputRef.current?.focus(), 10);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'CREATE_INVOICE') return;
      if (e.key === 'F2') {
        e.preventDefault();
        purchaseSearchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  // Handle Add Item Line in Form
  const handleAddLine = () => {
    setInvoiceLines((prev) => [
      ...prev,
      {
        itemId: 0,
        quantity: 1,
        unitPriceForeign: 0,
        discountIrr: 0,
        vatAmountIrr: 0,
        serialNumbersText: '',
        macAddressesText: '',
        notesFa: '',
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (invoiceLines.length === 1) return;
    setInvoiceLines(invoiceLines.filter((_, i) => i !== index));
  };

  const openPaymentModal = (inv: PurchaseInvoiceRecord | null, amountIrr: number, fallbackSupplierId?: number) => {
    setPaymentInvoice(inv);
    setPaymentSupplierId(inv?.supplierId || fallbackSupplierId || null);
    setPayAmountIrr(amountIrr);
    setActionError(null);
    const banks = foundationData.bankAccounts || [];
    const cashes = foundationData.cashBoxes || [];
    if (payMethod === 'CASH' && cashes.length > 0) {
      setPaySourceSelection(`CASH:${cashes[0].id}`);
    } else if (banks.length > 0) {
      setPaySourceSelection(`BANK:${banks[0].id}`);
    } else if (cashes.length > 0) {
      setPaySourceSelection(`CASH:${cashes[0].id}`);
    } else {
      setPaySourceSelection('CUSTOM');
    }
    setIsPaymentModalOpen(true);
  };

  const handlePurchaseExcelSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActionError(null);
    try {
      const parsed = await parsePurchaseInvoicesExcelFile(file);
      if (!parsed.ok && parsed.invoices.length === 0) {
        setActionError(parsed.errors[0] || 'هیچ فاکتور خرید معتبری در فایل اکسل یافت نشد.');
        return;
      }
      setExcelImportInvoices(parsed.invoices);
      setExcelImportErrors(parsed.errors);
      setExcelDetectedUnit(parsed.detectedUnitLabel);
      setExcelImportModalOpen(true);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'خطا در خواندن فایل اکسل.');
    }
  };

  const handleConfirmPurchaseExcelImport = async () => {
    if (excelImportInvoices.length === 0) return;
    setIsImportingExcel(true);
    setActionError(null);
    try {
      const res = await fetch('/api/purchases/invoices/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoices: excelImportInvoices.map(({ previewTotalIrr: _pt, ...rest }) => rest),
          skipDuplicates: excelSkipDuplicates,
          recordTreasuryPayments: excelRecordTreasury,
          sourceBankAccountId: excelSourceBankId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ورود فاکتورهای خرید از اکسل.');
      }
      const errNote = Array.isArray(data.errors) && data.errors.length > 0
        ? ` (${data.errors.length} ردیف با خطا مواجه شد: ${data.errors[0]})`
        : '';
      setActionSuccess((data.messageFa || 'ورود اکسل فاکتورهای خرید با موفقیت انجام شد.') + errNote);
      setExcelImportModalOpen(false);
      setExcelImportInvoices([]);
      onRefresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'خطا در ورود فاکتورهای خرید از اکسل.');
    } finally {
      setIsImportingExcel(false);
    }
  };

  // Populate Invoice for Edit
  const handleEditInvoice = (inv: PurchaseInvoiceRecord) => {
    const today = getTodayJalali();
    const loadedDate = normalizeJalaliDateString(inv.dateJalali, today);
    const loadedDueDate = normalizeJalaliDateString(inv.dueDateJalali, addJalaliMonths(loadedDate, 1));
    setEditingInvoiceId(inv.id);
    setEditingInvoiceNumber(inv.invoiceNumber);
    setFormSupplierId(inv.supplierId);
    setFormWarehouseId(inv.targetWarehouseId);
    setFormSupplierInvNum(inv.supplierInvoiceNumber || '');
    setFormCurrency(inv.currency);
    setFormExchangeRate(inv.exchangeRateToIrr || 1);
    setFormAllocationMethod(inv.costAllocationMethod || 'BY_VALUE');
    setFormDateJalali(loadedDate);
    setFormDueDateJalali(loadedDueDate);
    setFormNotes(inv.notesFa || '');

    // Landed costs
    setLandedFreight(inv.landedCosts?.freightCostIrr || 0);
    setLandedInsurance(inv.landedCosts?.insuranceCostIrr || 0);
    setLandedPackaging(inv.landedCosts?.packagingCostIrr || 0);
    setLandedCustoms(inv.landedCosts?.customsCostIrr || 0);
    setLandedNonRefundableTax(inv.landedCosts?.nonRefundableTaxIrr || 0);
    setLandedOther(inv.landedCosts?.otherLandedCostIrr || 0);

    // Restore linked outbound cheques if any
    const linkedCheques = (foundationData.cheques || []).filter(
      (c) => c.purchaseInvoiceId === inv.id && c.chequeType === 'OUTBOUND' && c.status !== 'CANCELLED'
    );
    if (linkedCheques.length > 0) {
      setInvoicePaymentTermsMode('CHEQUES');
      setChequeTermsCount(linkedCheques.length);
      setChequeTermsFirstDueDate(
        normalizeJalaliDateString(linkedCheques[0].dueDateJalali, addJalaliMonths(loadedDate, 1))
      );
      setChequeTermsRows(
        linkedCheques.map((c) => ({
          chequeNumber: c.chequeNumber || '',
          bankNameFa: c.bankNameFa === 'ثبت‌نشده' ? '' : c.bankNameFa || '',
          accountNumber: c.accountNumber || '',
          amountIrr: Number(c.amountIrr || 0),
          issueDateJalali: normalizeJalaliDateString(c.issueDateJalali, loadedDate),
          dueDateJalali: normalizeJalaliDateString(c.dueDateJalali, addJalaliMonths(loadedDate, 1)),
          notesFa: c.notesFa || '',
        }))
      );
    } else {
      setInvoicePaymentTermsMode('CREDIT');
      setChequeTermsRows([]);
    }

    // Lines
    if (inv.lines && inv.lines.length > 0) {
      setInvoiceLines(
        inv.lines.map((l) => ({
          itemId: l.itemId,
          quantity: l.quantity,
          unitPriceForeign: l.unitPriceForeign || l.unitPriceIrr,
          discountIrr: l.discountIrr || 0,
          vatAmountIrr: l.vatAmountIrr || 0,
          serialNumbersText: l.serialNumbers?.join(', ') || '',
          macAddressesText: l.macAddresses?.join(', ') || '',
          notesFa: l.notesFa || '',
        }))
      );
    } else {
      setInvoiceLines([
        {
          itemId: 0,
          quantity: 1,
          unitPriceForeign: 0,
          discountIrr: 0,
          vatAmountIrr: 0,
          serialNumbersText: '',
          macAddressesText: '',
          notesFa: '',
        },
      ]);
    }
    setSalePriceOverrides({});
    setActiveTab('CREATE_INVOICE');
    setActionSuccess(`اطلاعات فاکتور خرید [${inv.invoiceNumber}] مورخ ${loadedDate} برای ویرایش بارگذاری شد.`);
  };

  const handleEditInvoiceRef = useRef(handleEditInvoice);
  handleEditInvoiceRef.current = handleEditInvoice;

  const handleCancelEdit = () => {
    const today = getTodayJalali();
    setEditingInvoiceId(null);
    setEditingInvoiceNumber(null);
    setFormSupplierInvNum('');
    setFormCurrency('IRR');
    setFormExchangeRate(1);
    setFormAllocationMethod('BY_VALUE');
    setFormDateJalali(today);
    setFormDueDateJalali(addJalaliMonths(today, 1));
    setFormNotes('');
    setLandedFreight(0);
    setLandedInsurance(0);
    setLandedPackaging(0);
    setLandedCustoms(0);
    setLandedNonRefundableTax(0);
    setLandedOther(0);
    setInvoicePaymentTermsMode('CREDIT');
    setChequeTermsRows([]);
    setSalePriceOverrides({});
    setPurchaseItemSearch('');
    setQuickAddFeedbackFa(null);
    setInvoiceLines([
      {
        itemId: 0,
        quantity: 1,
        unitPriceForeign: 0,
        discountIrr: 0,
        vatAmountIrr: 0,
        serialNumbersText: '',
        macAddressesText: '',
        notesFa: '',
      },
    ]);
  };

  // Submit New Purchase Invoice
  const submitPurchaseInvoiceCore = async () => {
    setActionError(null);
    setActionSuccess(null);
    setSubmitting(true);

    const validLines = invoiceLines.filter((l) => Number(l.itemId) > 0);
    if (validLines.length === 0) {
      setActionError('لطفاً حداقل یک کالا را در ردیف‌های فاکتور خرید انتخاب کنید.');
      setSubmitting(false);
      return;
    }

    try {
      const formattedLines = validLines.map((l) => ({
        itemId: l.itemId,
        quantity: Number(l.quantity),
        unitPriceForeign: Number(l.unitPriceForeign),
        discountIrr: Number(l.discountIrr) || 0,
        vatAmountIrr: Number(l.vatAmountIrr) || 0,
        serialNumbers: l.serialNumbersText
          ? l.serialNumbersText
              .split(/[\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        macAddresses: l.macAddressesText
          ? l.macAddressesText
              .split(/[\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        notesFa: l.notesFa,
      }));

      const isEditMode = Boolean(editingInvoiceId);
      const validChequeTerms =
        !isEditMode && invoicePaymentTermsMode === 'CHEQUES'
          ? chequeTermsRows
              .filter((c) => Number(c.amountIrr) > 0)
              .map((c) => ({
                chequeNumber: c.chequeNumber.trim() || undefined,
                bankNameFa: c.bankNameFa.trim() || undefined,
                accountNumber: c.accountNumber.trim() || undefined,
                amountIrr: Math.round(Number(c.amountIrr) || 0),
                issueDateJalali: c.issueDateJalali || formDateJalali || getTodayJalali(),
                dueDateJalali: c.dueDateJalali || formDateJalali || getTodayJalali(),
                notesFa: c.notesFa.trim() || undefined,
              }))
          : undefined;

      const payload = {
        supplierInvoiceNumber: formSupplierInvNum || undefined,
        supplierId: formSupplierId,
        targetWarehouseId: formWarehouseId,
        dateJalali: formDateJalali,
        dueDateJalali: formDueDateJalali,
        currency: formCurrency,
        exchangeRateToIrr: formExchangeRate,
        costAllocationMethod: formAllocationMethod,
        landedCosts: {
          freightCostIrr: landedFreight,
          insuranceCostIrr: landedInsurance,
          packagingCostIrr: landedPackaging,
          customsCostIrr: landedCustoms,
          nonRefundableTaxIrr: landedNonRefundableTax,
          otherLandedCostIrr: landedOther,
        },
        lines: formattedLines,
        notesFa: formNotes,
        chequeTerms: validChequeTerms && validChequeTerms.length > 0 ? validChequeTerms : undefined,
      };

      const url = isEditMode
        ? `/api/purchases/invoices/${editingInvoiceId}`
        : '/api/purchases/invoices';
      const res = await fetch(url, {
        method: isEditMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ثبت فاکتور خرید.');
      }

      // Apply opted-in sale price updates for items whose purchase price rose
      let updatedSalePricesCount = 0;
      const pendingOverrides = validLines
        .map((l) => ({
          line: l,
          override: salePriceOverrides[l.itemId],
          newCostIrr: Math.round(Number(l.unitPriceForeign || 0) * Number(formExchangeRate || 1)),
        }))
        .filter((x) => x.override?.applyOnSave && x.override.newSalePriceIrr > 0);
      for (const entry of pendingOverrides) {
        const ok = await handleApplyItemSalePriceUpdate(
          entry.line.itemId,
          entry.override!.newSalePriceIrr,
          entry.newCostIrr
        );
        if (ok) updatedSalePricesCount += 1;
      }

      const saleUpdateNote =
        updatedSalePricesCount > 0
          ? ` (${updatedSalePricesCount.toLocaleString('fa-IR')} قیمت فروش نیز به‌روز شد)`
          : '';
      showToast({
        variant: 'success',
        title: isEditMode ? 'فاکتور خرید ویرایش شد' : 'فاکتور خرید ثبت شد',
        message: `فاکتور [${data.invoice.invoiceNumber}] ثبت گردید.${saleUpdateNote}`,
      });
      setActionSuccess(
        isEditMode
          ? `فاکتور خرید [${data.invoice.invoiceNumber}] و رسید انبار [${data.invoice.inventoryDocNumber}] با موفقیت ویرایش شدند.${saleUpdateNote}`
          : `فاکتور خرید [${data.invoice.invoiceNumber}] و رسید انبار [${data.invoice.inventoryDocNumber}]${validChequeTerms?.length ? ` همراه با ${validChequeTerms.length} فقره چک` : ''} با موفقیت ثبت گردید.${saleUpdateNote}`
      );
      setSalePriceOverrides({});
      setEditingInvoiceId(null);
      setEditingInvoiceNumber(null);
      setInvoicePaymentTermsMode('CREDIT');
      setChequeTermsRows([]);
      onRefresh();
      setActiveTab('INVOICES');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'خطای ناشناخته در ثبت فاکتور.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPurchaseInvoiceCore();
  };

  const latestFoundationRef = useRef(foundationData);
  latestFoundationRef.current = foundationData;
  const latestWarehouseIdRef = useRef(formWarehouseId);
  latestWarehouseIdRef.current = formWarehouseId;
  const latestSubmitRef = useRef(submitPurchaseInvoiceCore);
  latestSubmitRef.current = submitPurchaseInvoiceCore;

  useEffect(() => {
    const resolveOrCreateSupplierId = async (supplierId?: number, supplierName?: string): Promise<number | null> => {
      if (supplierId) return supplierId;
      if (!supplierName) return null;
      const fd = latestFoundationRef.current;
      const existing = fd.parties?.find(
        (p) => p.fullName && (p.fullName.includes(supplierName) || supplierName.includes(p.fullName))
      );
      if (existing) return existing.id;

      try {
        const res = await fetch('/api/parties', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: supplierName,
            primaryType: 'SUPPLIER',
            roles: ['SUPPLIER'],
            mobile: `0900${String(Date.now()).slice(-7)}`,
            status: 'ACTIVE',
            allowDuplicates: true,
          }),
        });
        const data = await res.json();
        if (data.ok && data.party?.id) {
          onRefresh();
          return data.party.id;
        }
      } catch {
        // ignore network errors
      }
      return null;
    };

    const resolveOrCreateItem = async (
      itemInput: { itemId?: number; title: string; quantity: number; unitPriceToman?: number }
    ): Promise<{ itemId: number; titleFa: string; defaultPriceIrr: number }> => {
      const fd = latestFoundationRef.current;
      if (itemInput.itemId) {
        const found = fd.items?.find((i) => i.id === itemInput.itemId);
        if (found) {
          return {
            itemId: found.id,
            titleFa: found.titleFa,
            defaultPriceIrr: found.purchasePriceIrr || 0,
          };
        }
      }

      const normTitle = itemInput.title.trim();
      const matched = fd.items?.find(
        (i) => i.titleFa && (i.titleFa === normTitle || i.titleFa.includes(normTitle) || normTitle.includes(i.titleFa))
      );
      if (matched) {
        return {
          itemId: matched.id,
          titleFa: matched.titleFa,
          defaultPriceIrr: matched.purchasePriceIrr || 0,
        };
      }

      // Ensure baseline category / brand / unit exist before auto-creating spoken item
      let catId = fd.itemCategories?.[0]?.id;
      let brandId = fd.itemBrands?.[0]?.id;
      let unitId = fd.itemUnits?.[0]?.id;

      if (!catId) {
        try {
          const r = await fetch('/api/inventory/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titleFa: 'عمومی' }),
          }).then((x) => x.json());
          catId = r.category?.id || 1;
        } catch {
          catId = 1;
        }
      }
      if (!brandId) {
        try {
          const r = await fetch('/api/inventory/brands', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titleFa: 'سایر برندها' }),
          }).then((x) => x.json());
          brandId = r.brand?.id || 1;
        } catch {
          brandId = 1;
        }
      }
      if (!unitId) {
        try {
          const r = await fetch('/api/inventory/units', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titleFa: 'عدد' }),
          }).then((x) => x.json());
          unitId = r.unit?.id || 1;
        } catch {
          unitId = 1;
        }
      }

      try {
        const priceIrr = Math.max(0, (itemInput.unitPriceToman || 0) * 10);
        const res = await fetch('/api/inventory/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleFa: normTitle.slice(0, 90),
            model: `VOX-${Date.now().toString().slice(-5)}`,
            categoryId: catId,
            brandId,
            unitId,
            defaultWarehouseId: latestWarehouseIdRef.current || fd.warehouses?.[0]?.id || 1,
            purchasePriceIrr: priceIrr,
            salePriceIrr: priceIrr,
            status: 'ACTIVE',
          }),
        });
        const data = await res.json();
        if (data.ok && data.item?.id) {
          onRefresh();
          return {
            itemId: data.item.id,
            titleFa: data.item.titleFa,
            defaultPriceIrr: priceIrr,
          };
        }
      } catch {
        // fallback below
      }

      return {
        itemId: fd.items?.[0]?.id || 0,
        titleFa: normTitle,
        defaultPriceIrr: (itemInput.unitPriceToman || 0) * 10,
      };
    };

    const applyPurchaseVoiceDirective = async (cmd: any) => {
      if (!cmd || typeof cmd !== 'object') return;

      if (cmd.action === 'OPEN_CREATE') {
        setActiveTab('CREATE_INVOICE');
        setEditingInvoiceNumber(null);
        if (cmd.supplierId || cmd.supplierName) {
          const resolvedSup = await resolveOrCreateSupplierId(cmd.supplierId, cmd.supplierName);
          if (resolvedSup) setFormSupplierId(resolvedSup);
        }
        if (Array.isArray(cmd.items) && cmd.items.length > 0) {
          const built = await Promise.all(
            cmd.items.map(async (it: any) => {
              const resolved = await resolveOrCreateItem(it);
              const priceIrr =
                it.unitPriceToman && it.unitPriceToman > 0
                  ? Math.round(it.unitPriceToman * 10)
                  : resolved.defaultPriceIrr;
              return {
                itemId: resolved.itemId,
                quantity: Number(it.quantity) || 1,
                unitPriceForeign: priceIrr,
                discountIrr: Math.round((Number(it.discountToman) || 0) * 10),
                vatAmountIrr: 0,
                serialNumbersText: '',
                macAddressesText: '',
                notesFa: it.title && resolved.titleFa !== it.title ? it.title : '',
              };
            })
          );
          setInvoiceLines((prev) => {
            const isStarterBlank =
              prev.length === 1 &&
              prev[0].unitPriceForeign === 0 &&
              !prev[0].notesFa;
            return isStarterBlank ? built : [...prev, ...built];
          });
          setActionSuccess(`${built.length} قلم کالا با دستور صوتی به فاکتور خرید اضافه شد.`);
        } else {
          setActionSuccess('فرم صدور فاکتور خرید با دستور صوتی آماده دریافت اقلام است.');
        }
      } else if (cmd.action === 'SET_SUPPLIER') {
        setActiveTab('CREATE_INVOICE');
        const resolvedSup = await resolveOrCreateSupplierId(cmd.supplierId, cmd.supplierName);
        if (resolvedSup) {
          setFormSupplierId(resolvedSup);
          setActionSuccess(`تأمین‌کننده فاکتور روی «${cmd.supplierName || 'انتخاب‌شده'}» تنظیم شد.`);
        }
      } else if (cmd.action === 'SET_WAREHOUSE' && cmd.warehouseId) {
        setActiveTab('CREATE_INVOICE');
        setFormWarehouseId(Number(cmd.warehouseId));
      } else if (cmd.action === 'ADD_ITEMS' && Array.isArray(cmd.items)) {
        setActiveTab('CREATE_INVOICE');
        const built = await Promise.all(
          cmd.items.map(async (it: any) => {
            const resolved = await resolveOrCreateItem(it);
            const priceIrr =
              it.unitPriceToman && it.unitPriceToman > 0
                ? Math.round(it.unitPriceToman * 10)
                : resolved.defaultPriceIrr;
            return {
              itemId: resolved.itemId,
              quantity: Number(it.quantity) || 1,
              unitPriceForeign: priceIrr,
              discountIrr: Math.round((Number(it.discountToman) || 0) * 10),
              vatAmountIrr: 0,
              serialNumbersText: '',
              macAddressesText: '',
              notesFa: it.title && resolved.titleFa !== it.title ? it.title : '',
            };
          })
        );
        setInvoiceLines((prev) => {
          const isStarterBlank =
            prev.length === 1 &&
            prev[0].unitPriceForeign === 0 &&
            !prev[0].notesFa;
          return isStarterBlank ? built : [...prev, ...built];
        });
        setActionSuccess(`${built.length} ردیف جدید به اقلام فاکتور خرید اضافه شد.`);
      } else if (cmd.action === 'REMOVE_LINE') {
        setInvoiceLines((prev) => {
          if (prev.length <= 1) {
            return [
              {
                itemId: latestFoundationRef.current.items?.[0]?.id || 0,
                quantity: 1,
                unitPriceForeign: 0,
                discountIrr: 0,
                vatAmountIrr: 0,
                serialNumbersText: '',
                macAddressesText: '',
                notesFa: '',
              },
            ];
          }
          const idx = cmd.lineIndex === -1 || cmd.lineIndex === undefined ? prev.length - 1 : Number(cmd.lineIndex);
          return prev.filter((_, i) => i !== idx);
        });
        setActionSuccess('ردیف مورد نظر از اقلام فاکتور حذف شد.');
      } else if (cmd.action === 'CLEAR_LINES') {
        setInvoiceLines([
          {
            itemId: latestFoundationRef.current.items?.[0]?.id || 0,
            quantity: 1,
            unitPriceForeign: 0,
            discountIrr: 0,
            vatAmountIrr: 0,
            serialNumbersText: '',
            macAddressesText: '',
            notesFa: '',
          },
        ]);
        setActionSuccess('اقلام فاکتور پاک‌سازی شدند.');
      } else if (cmd.action === 'SET_META') {
        if (cmd.freightToman !== undefined) setLandedFreight(Math.round(Number(cmd.freightToman) * 10));
        if (cmd.supplierInvoiceNumber !== undefined) setFormSupplierInvNum(String(cmd.supplierInvoiceNumber));
        if (cmd.notesFa !== undefined) setFormNotes(String(cmd.notesFa));
        if (cmd.lineDiscountToman !== undefined) {
          const discIrr = Math.round(Number(cmd.lineDiscountToman) * 10);
          setInvoiceLines((prev) =>
            prev.map((l, idx) => (idx === prev.length - 1 ? { ...l, discountIrr: discIrr } : l))
          );
        } else if (cmd.globalDiscountToman !== undefined) {
          const discIrr = Math.round(Number(cmd.globalDiscountToman) * 10);
          setInvoiceLines((prev) =>
            prev.map((l, idx) => (idx === 0 ? { ...l, discountIrr: discIrr } : l))
          );
        }
      } else if (cmd.action === 'SUBMIT') {
        setTimeout(() => {
          latestSubmitRef.current();
        }, 120);
      }
    };

    const applySubTab = (detail: any) => {
      if (detail?.tab === 'PURCHASES' && detail?.subTab) {
        setActiveTab(detail.subTab as TabType);
      }
    };

    const pendingPurchase = (window as any).__mehreganPendingVoicePurchaseCmd;
    if (pendingPurchase) {
      delete (window as any).__mehreganPendingVoicePurchaseCmd;
      void applyPurchaseVoiceDirective(pendingPurchase);
    }

    const pendingSub = (window as any).__mehreganPendingVoiceSubTab;
    if (pendingSub?.tab === 'PURCHASES') {
      delete (window as any).__mehreganPendingVoiceSubTab;
      applySubTab(pendingSub);
    }

    const purchaseListener = (e: Event) => {
      if ((window as any).__mehreganPendingVoicePurchaseCmd) {
        delete (window as any).__mehreganPendingVoicePurchaseCmd;
      }
      void applyPurchaseVoiceDirective((e as CustomEvent).detail);
    };
    const subTabListener = (e: Event) => applySubTab((e as CustomEvent).detail);

    const docCommitListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.actionType === 'REGISTER_PURCHASE') {
        setActiveTab('INVOICES');
        setSearchQuery('');
        setStatusFilter('ALL');
        if (detail.messageFa) {
          setActionSuccess(detail.messageFa);
        }
        onRefresh();
      }
    };

    const pendingDocCommit = (window as any).__mehreganPendingDocCommit;
    if (
      pendingDocCommit?.actionType === 'REGISTER_PURCHASE' &&
      Date.now() - (pendingDocCommit.timestamp || 0) < 5000
    ) {
      setActiveTab('INVOICES');
      setSearchQuery('');
      setStatusFilter('ALL');
      if (pendingDocCommit.messageFa) {
        setActionSuccess(pendingDocCommit.messageFa);
      }
    }

    const applyOpenEdit = (detail: any) => {
      if (detail?.target !== 'PURCHASE_INVOICE') return;
      const target = invoicesRef.current.find(
        (inv) =>
          (detail.id && inv.id === Number(detail.id)) ||
          (detail.invoiceNumber && inv.invoiceNumber === detail.invoiceNumber)
      );
      if (target) {
        handleEditInvoiceRef.current(target);
      }
    };
    const pendingOpenEdit = (window as any).__mehreganPendingOpenEdit;
    if (pendingOpenEdit?.target === 'PURCHASE_INVOICE') {
      delete (window as any).__mehreganPendingOpenEdit;
      applyOpenEdit(pendingOpenEdit);
    }
    const openEditListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.target === 'PURCHASE_INVOICE') {
        if ((window as any).__mehreganPendingOpenEdit) delete (window as any).__mehreganPendingOpenEdit;
        applyOpenEdit(detail);
      }
    };

    const applyPartyAction = (detail: PartyActionPayload | null) => {
      if (!detail || detail.action !== 'PURCHASE') return;
      setActiveTab('CREATE_INVOICE');
      setEditingInvoiceNumber(null);
      if (detail.partyId > 0) {
        setFormSupplierId(Number(detail.partyId));
      }
      setActionSuccess(`فاکتور خرید برای تأمین‌کننده «${detail.partyNameFa}» آماده ثبت است.`);
    };
    const pendingPartyPurchase = consumePendingPartyAction(['PURCHASE']);
    if (pendingPartyPurchase) {
      applyPartyAction(pendingPartyPurchase);
    }
    const partyPurchaseListener = (e: Event) => {
      const consumed = consumePendingPartyAction(['PURCHASE']);
      applyPartyAction(consumed || ((e as CustomEvent<PartyActionPayload>).detail ?? null));
    };

    window.addEventListener('mehregan:voice-purchase-invoice', purchaseListener);
    window.addEventListener('mehregan:voice-subtab', subTabListener);
    window.addEventListener('mehregan:document-committed', docCommitListener);
    window.addEventListener('mehregan:open-edit-doc', openEditListener);
    window.addEventListener(PARTY_ACTION_EVENT, partyPurchaseListener);
    return () => {
      window.removeEventListener('mehregan:voice-purchase-invoice', purchaseListener);
      window.removeEventListener('mehregan:voice-subtab', subTabListener);
      window.removeEventListener('mehregan:document-committed', docCommitListener);
      window.removeEventListener('mehregan:open-edit-doc', openEditListener);
      window.removeEventListener(PARTY_ACTION_EVENT, partyPurchaseListener);
    };
  }, []);

  const handleDeleteInvoice = (invoice: PurchaseInvoiceRecord) => {
    setDeleteError(null);
    setInvoiceToDelete(invoice);
  };

  const handleConfirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;
    setIsDeletingInvoice(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/purchases/invoices/${invoiceToDelete.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        setActionSuccess(data.messageFa || `فاکتور خرید ${invoiceToDelete.invoiceNumber} با موفقیت حذف گردید.`);
        setInvoiceToDelete(null);
        setDeleteError(null);
        onRefresh();
      } else {
        const msg = data.messageFa || 'خطا در حذف فاکتور خرید.';
        setDeleteError(msg);
        setActionError(msg);
      }
    } catch {
      const msg = 'خطا در برقراری ارتباط با سرور هنگام حذف فاکتور خرید.';
      setDeleteError(msg);
      setActionError(msg);
    } finally {
      setIsDeletingInvoice(false);
    }
  };

  // Submit Payment
  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSupplierId = paymentInvoice?.supplierId || paymentSupplierId;
    if (!targetSupplierId) return;
    setActionError(null);
    setActionSuccess(null);
    setSubmitting(true);

    try {
      const isCheque = payMethod === 'CHEQUE';
      let sourceBankAccountId: number | undefined;
      let sourceCashBoxId: number | undefined;
      let sourceLabel = isCheque ? payChequeBankName.trim() : payCustomSource.trim();

      if (!isCheque) {
        if (paySourceSelection.startsWith('BANK:')) {
          const bId = Number(paySourceSelection.slice(5));
          const bank = (foundationData.bankAccounts || []).find((b) => b.id === bId);
          if (bank) {
            sourceBankAccountId = bank.id;
            sourceLabel = `${bank.bankNameFa} (${bank.accountNumber})`;
          }
        } else if (paySourceSelection.startsWith('CASH:')) {
          const cId = Number(paySourceSelection.slice(5));
          const cash = (foundationData.cashBoxes || []).find((c) => c.id === cId);
          if (cash) {
            sourceCashBoxId = cash.id;
            sourceLabel = `صندوق ${cash.titleFa} (${cash.boxCode})`;
          }
        }

        if (!sourceLabel) {
          throw new Error('لطفاً بانک یا صندوق مبدا پرداخت را انتخاب یا وارد نمایید.');
        }
      }

      const res = await fetch('/api/purchases/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: targetSupplierId,
          purchaseInvoiceId: paymentInvoice?.id || undefined,
          paymentDateJalali: payDateJalali || getTodayJalali(),
          amountIrr: payAmountIrr,
          paymentMethod: payMethod,
          sourceBankAccountId,
          sourceCashBoxId,
          sourceAccountOrBank: sourceLabel || undefined,
          trackingReference: payRef.trim() || undefined,
          chequeDueDateJalali: isCheque ? (payChequeDueDateJalali || payDateJalali || getTodayJalali()) : undefined,
          accountNumber: isCheque ? (payChequeAccountNumber.trim() || undefined) : undefined,
          notesFa: payNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ثبت پرداخت.');
      }

      setActionSuccess(data.messageFa);
      setIsPaymentModalOpen(false);
      setPayChequeAccountNumber('');
      setPayChequeBankName('');
      setPayRef('');
      setPayNotes('');
      onRefresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'خطا در ثبت پرداخت.');
    } finally {
      setSubmitting(false);
    }
  };

  // Print & Export Invoice Helpers
  const handlePrintPurchaseInvoice = async (inv: PurchaseInvoiceRecord) => {
    const companyName = foundationData.settings?.companyName || 'سامانه حسابداری مهرگان';
    const companyPhone = foundationData.settings?.phone || '';
    const fmt = (irr: number) => irrToDisplayAmount(irr, displayCurrency).toLocaleString('fa-IR');

    const rowsHtml = inv.lines
      .map(
        (l, idx) => `
          <tr>
            <td class="center mrpt-mono">${(idx + 1).toLocaleString('fa-IR')}</td>
            <td>
              <strong>${escapePrintHtml(l.itemTitleFa)}</strong>
              <span class="mrpt-mono mrpt-muted">(${escapePrintHtml(l.itemCode)})</span>
              ${
                l.serialNumbers && l.serialNumbers.length > 0
                  ? `<div class="mrpt-muted mrpt-ltr" style="text-align:right;">سریال: ${escapePrintHtml(l.serialNumbers.join(', '))}</div>`
                  : ''
              }
            </td>
            <td class="center mrpt-mono mrpt-bal">${Number(l.quantity).toLocaleString('fa-IR')}</td>
            <td class="num mrpt-mono">${fmt(l.unitPriceIrr)}</td>
            <td class="num mrpt-mono" style="color:#4338ca;">+${fmt(l.allocatedLandedCostPerUnitIrr)}</td>
            <td class="num mrpt-mono mrpt-bal">${fmt(l.finalLandedCostPerUnitIrr)}</td>
            <td class="num mrpt-mono mrpt-bal">${fmt(l.quantity * l.finalLandedCostPerUnitIrr)}</td>
          </tr>
        `
      )
      .join('');

    const invHtml = `
      <div class="mrpt-doc">
        ${buildPrintHeaderHtml({
          companyName,
          title: 'فاکتور رسمی خرید کالا و تجهیزات',
          companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
          accentColor: '#1e3a8a',
          metaRows: [
            { label: 'شماره فاکتور', value: inv.invoiceNumber, mono: true },
            { label: 'تاریخ سند', value: inv.dateJalali },
            { label: 'رسید انبار', value: inv.inventoryDocNumber || '—', mono: true },
            { label: 'واحد پول', value: currLabel },
          ],
        })}

        <div class="mrpt-info-box">
          <div><span class="mrpt-info-lbl">فروشنده / تأمین‌کننده:</span><strong>${escapePrintHtml(inv.supplierTitleFa)}</strong></div>
          <div><span class="mrpt-info-lbl">انبار مقصد:</span><strong>${escapePrintHtml(inv.targetWarehouseTitleFa)}</strong></div>
          <div><span class="mrpt-info-lbl">ارز و نرخ تسعیر:</span><strong class="mrpt-mono">${escapePrintHtml(inv.currency)} @ ${fmt(inv.exchangeRateToIrr)} ${escapePrintHtml(currLabel)}</strong></div>
          <div><span class="mrpt-info-lbl">شماره فاکتور فروشنده:</span><strong class="mrpt-mono mrpt-ltr">${escapePrintHtml(inv.supplierInvoiceNumber || '—')}</strong></div>
        </div>

        <table class="mrpt-table">
          <thead>
            <tr>
              <th class="center" style="width:32px;">ردیف</th>
              <th>کد و شرح کالا</th>
              <th class="center" style="width:52px;">تعداد</th>
              <th class="num" style="width:94px;">قیمت پایه (${escapePrintHtml(currLabel)})</th>
              <th class="num" style="width:88px;">سربار واحد</th>
              <th class="num" style="width:94px;">بهای تمام‌شده</th>
              <th class="num" style="width:102px;">جمع کل (${escapePrintHtml(currLabel)})</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="7" class="center mrpt-muted">ردیفی ثبت نشده است.</td></tr>'}
          </tbody>
        </table>

        <div class="mrpt-summary-box">
          <div class="mrpt-summary-row">
            <span>ارزش خالص اقلام خریداری‌شده:</span>
            <strong class="mrpt-mono">${fmt(inv.subtotalNetItemsIrr)} ${escapePrintHtml(currLabel)}</strong>
          </div>
          <div class="mrpt-summary-row" style="color:#4338ca;">
            <span>مجموع هزینه‌های سربار تخصیص‌یافته:</span>
            <strong class="mrpt-mono">+${fmt(inv.landedCosts.totalLandedCostsIrr)} ${escapePrintHtml(currLabel)}</strong>
          </div>
          <div class="mrpt-summary-row total" style="color:#1e3a8a;">
            <span>بهای تمام‌شده کل محموله وارده به انبار:</span>
            <span class="mrpt-mono">${fmt(inv.totalInventoryValuationIrr)} ${escapePrintHtml(currLabel)}</span>
          </div>
          <div class="mrpt-summary-row" style="color:#b45309; font-weight:700;">
            <span>مانده بدهی به تأمین‌کننده:</span>
            <span class="mrpt-mono">${fmt(inv.remainingDebtIrr)} ${escapePrintHtml(currLabel)}</span>
          </div>
        </div>

        ${buildPrintSignaturesHtml([
          { title: 'امضا و تأیید مسئول انبار' },
          { title: 'امضا و تأیید مدیریت تدارکات و حسابداری' },
        ])}
        ${buildPrintFooterHtml()}
      </div>
    `;

    await printHtmlContent({
      title: `فاکتور خرید ${inv.invoiceNumber}`,
      bodyHtml: invHtml,
      isThermal: false,
    });
  };

  const handleDownloadInvoiceHtmlFile = (inv: PurchaseInvoiceRecord) => {
    const invHtml = `
      <div style="font-family: 'Vazirmatn', Tahoma, sans-serif; direction: rtl; padding: 16px; color: #0f172a;">
        <h2>فاکتور رسمی خرید [${inv.invoiceNumber}]</h2>
        <p>تأمین‌کننده: ${inv.supplierTitleFa} | انبار مقصد: ${inv.targetWarehouseTitleFa} | تاریخ: ${inv.dateJalali}</p>
        <hr/>
        <p>مبلغ قابل پرداخت به فروشنده: ${(inv.totalInvoicePayableToSupplierIrr / 10).toLocaleString()} تومان</p>
        <p>بهای تمام‌شده نهایی انبار: ${(inv.totalInventoryValuationIrr / 10).toLocaleString()} تومان</p>
      </div>
    `;
    downloadInvoiceHtml(`فاکتور_خرید_${inv.invoiceNumber}`, `فاکتور خرید ${inv.invoiceNumber}`, invHtml, false);
  };

  const handleExportInvoiceItemsExcel = (inv: PurchaseInvoiceRecord) => {
    const rows = inv.lines.map((l, idx) => ({
      row: idx + 1,
      itemCode: l.itemCode,
      title: l.itemTitleFa,
      quantity: l.quantity,
      baseUnitPriceIrr: l.unitPriceIrr,
      allocatedLandedCostIrr: l.allocatedLandedCostPerUnitIrr,
      finalCostIrr: l.finalLandedCostPerUnitIrr,
      totalCostIrr: l.quantity * l.finalLandedCostPerUnitIrr,
      serials: l.serialNumbers?.join(', ') || '-',
    }));

    exportToExcel(
      `اقلام_فاکتور_خرید_${inv.invoiceNumber}`,
      'اقلام فاکتور خرید',
      [
        { header: 'ردیف', key: 'row', width: 8 },
        { header: 'کد کالا', key: 'itemCode', width: 14 },
        { header: 'شرح کالا', key: 'title', width: 30 },
        { header: 'تعداد', key: 'quantity', width: 10 },
        { header: 'قیمت پایه (ریال)', key: 'baseUnitPriceIrr', width: 18 },
        { header: 'سربار واحد (ریال)', key: 'allocatedLandedCostIrr', width: 18 },
        { header: 'بهای تمام‌شده واحد (ریال)', key: 'finalCostIrr', width: 22 },
        { header: 'جمع کل ردیف (ریال)', key: 'totalCostIrr', width: 22 },
        { header: 'شماره‌های سریال', key: 'serials', width: 30 },
      ],
      rows
    );
  };

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <ReturnToPartyBanner actions={['PURCHASE']} onNavigateTab={onNavigateTab} />
      {/* Top Header & Command Dashboard Banner */}
      <Card variant="default" padding="lg" className="bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white border-slate-800 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/90 text-white shadow-lg ring-4 ring-blue-500/20">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  {uiLabels.purchasesTabTitleFa}
                </h1>
                <Badge variant="secondary" size="sm" className="bg-blue-500/20 text-blue-300 border-blue-400/30 font-mono">
                  ERP Purchases
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {uiLabels.purchasesTabDescFa}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                handleCancelEdit();
                setActiveTab('CREATE_INVOICE');
              }}
              leftIcon={<Plus className="h-4 w-4" />}
              className="btn-primary-theme font-extrabold shadow-md border-0"
            >
              <span>ثبت فاکتور خرید جدید</span>
            </Button>
          </div>
        </div>

        {/* Global KPI Metrics Cards (Hidden by default until user checks خلاصه گزارش) */}
        <CollapsibleReportSummary
          variant="dark-banner"
          label="خلاصه گزارش"
          subtitleFa="آمار خرید دوره، بدهی تأمین‌کنندگان، سربار و پرداختی‌ها"
          className="pt-4"
          contentClassName="mt-4"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-slate-700/80 bg-slate-800/70 p-4 space-y-1.5 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>کل خریدهای دوره (ارزش پایه)</span>
              </div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums">
                {formatIrrDisplay(totalPurchasesIrr, displayCurrency, { withUnit: false })}
                <span className="text-xs font-medium text-slate-400 mr-1 font-sans">{currLabel}</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                {formatCounterUnitEquivalent(totalPurchasesIrr, displayCurrency) || `${totalPurchasesIrr.toLocaleString('fa-IR')} ریال`}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/40 p-4 space-y-1.5 shadow-2xs">
              <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>مانده بدهی به تأمین‌کنندگان</span>
              </div>
              <div className="text-base sm:text-lg font-black text-amber-200 font-mono tabular-nums">
                {formatIrrDisplay(totalRemainingDebtIrr, displayCurrency, { withUnit: false })}
                <span className="text-xs font-medium text-amber-400 mr-1 font-sans">{currLabel}</span>
              </div>
              <div className="text-[10px] text-amber-300 font-mono font-semibold">
                بستانکاری فروشندگان در سیستم
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/40 p-4 space-y-1.5 shadow-2xs">
              <div className="text-[11px] font-bold text-indigo-300 flex items-center gap-1.5">
                <Calculator className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>هزینه‌های سربار تخصیص‌یافته</span>
              </div>
              <div className="text-base sm:text-lg font-black text-indigo-200 font-mono tabular-nums">
                {formatIrrDisplay(totalLandedCostsAllocatedIrr, displayCurrency, { withUnit: false })}
                <span className="text-xs font-medium text-indigo-400 mr-1 font-sans">{currLabel}</span>
              </div>
              <div className="text-[10px] text-indigo-300 font-mono font-semibold">
                حمل، گمرک، بیمه و بسته‌بندی
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 p-4 space-y-1.5 shadow-2xs">
              <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>پرداختی‌های ثبت‌شده</span>
              </div>
              <div className="text-base sm:text-lg font-black text-emerald-200 font-mono tabular-nums">
                {formatIrrDisplay(totalPaidIrr, displayCurrency, { withUnit: false })}
                <span className="text-xs font-medium text-emerald-400 mr-1 font-sans">{currLabel}</span>
              </div>
              <div className="text-[10px] text-emerald-300 font-mono font-semibold">
                تسویه شده دفتری
              </div>
            </div>
          </div>
        </CollapsibleReportSummary>
      </Card>

      {/* Global Alerts */}
      <FeedbackDialog
        successMessage={actionSuccess}
        errorMessage={actionError}
        onClearSuccess={() => setActionSuccess(null)}
        onClearError={() => setActionError(null)}
      />

      {/* Navigation Sub-Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xs flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {[
          { key: 'INVOICES', label: 'فاکتورهای خرید', icon: FileText, count: invoices.length },
          { key: 'PROFORMAS', label: 'پیش‌فاکتورها و سفارشات', icon: ShoppingBag, count: proformas.length },
          { key: 'LANDED_COST_ENGINE', label: 'موتور بهای تمام‌شده', icon: Calculator },
          { key: 'CREATE_INVOICE', label: editingInvoiceNumber ? `ویرایش فاکتور ${editingInvoiceNumber}` : 'ثبت فاکتور خرید جدید', icon: Plus },
          { key: 'PAYMENTS_DEBT', label: 'دفتر پرداخت و بدهی', icon: CreditCard, count: suppliers.length },
          { key: 'RETURNS', label: 'برگشت از خرید', icon: RotateCcw, count: returns.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as TabType)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                isActive
                  ? 'btn-primary-theme shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.count.toLocaleString('fa-IR')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PURCHASE INVOICES LIST */}
      {activeTab === 'INVOICES' && (
        <div className="space-y-4">
          <Card variant="default" padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[260px]">
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جست‌وجو بر اساس شماره فاکتور، فاکتور فروشنده یا نام تأمین‌کننده..."
                leftIcon={<Search className="h-4 w-4 text-slate-400" />}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[180px]">
                <Select
                  label=""
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  leftIcon={<Filter className="h-4 w-4 text-slate-400" />}
                >
                  <option value="ALL">همه وضعیت‌ها</option>
                  <option value="CONFIRMED">تاییدشده (پرداخت‌نشده)</option>
                  <option value="PARTIALLY_PAID">پرداخت جزئی</option>
                  <option value="PAID">تسویه‌شده کامل</option>
                </Select>
              </div>

              <input
                ref={purchaseExcelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handlePurchaseExcelSelected}
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportPurchaseInvoicesForTransfer(filteredInvoices, displayCurrency)}
                disabled={filteredInvoices.length === 0}
                leftIcon={<FileSpreadsheet className="h-4 w-4 text-emerald-600" />}
                title="خروجی اکسل کامل دو‌شیتی فاکتورها و اقلام جهت انتقال بین دو نرم‌افزار مهرگان"
              >
                خروجی اکسل انتقال ({filteredInvoices.length})
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => purchaseExcelInputRef.current?.click()}
                leftIcon={<Upload className="h-4 w-4 text-blue-600" />}
                title="ورود گروهی فاکتورهای خرید از فایل اکسل"
              >
                ورود اکسل فاکتورها
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => downloadPurchaseExcelTemplate(displayCurrency)}
                leftIcon={<Download className="h-4 w-4 text-slate-500" />}
                title="دانلود فایل نمونه استاندارد برای ورود فاکتورهای خرید"
              >
                قالب اکسل
              </Button>
            </div>
          </Card>

          {/* Desktop Table View */}
          <Card variant="default" padding="none" className="hidden md:block overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <ResizableTh colKey="invoiceNumber" width={purchaseInvColWidths.invoiceNumber} onStartResize={startPurchaseInvResize}>شماره فاکتور</ResizableTh>
                    <ResizableTh colKey="supplier" width={purchaseInvColWidths.supplier} onStartResize={startPurchaseInvResize}>تأمین‌کننده</ResizableTh>
                    <ResizableTh colKey="warehouse" width={purchaseInvColWidths.warehouse} onStartResize={startPurchaseInvResize}>انبار مقصد</ResizableTh>
                    <ResizableTh colKey="date" width={purchaseInvColWidths.date} onStartResize={startPurchaseInvResize}>تاریخ / سررسید</ResizableTh>
                    <ResizableTh colKey="currency" width={purchaseInvColWidths.currency} onStartResize={startPurchaseInvResize}>ارز / نرخ</ResizableTh>
                    <ResizableTh colKey="baseVal" width={purchaseInvColWidths.baseVal} onStartResize={startPurchaseInvResize}>ارزش پایه اقلام</ResizableTh>
                    <ResizableTh colKey="landed" width={purchaseInvColWidths.landed} onStartResize={startPurchaseInvResize}>هزینه سربار</ResizableTh>
                    <ResizableTh colKey="debt" width={purchaseInvColWidths.debt} onStartResize={startPurchaseInvResize}>مانده بدهی</ResizableTh>
                    <ResizableTh colKey="status" width={purchaseInvColWidths.status} onStartResize={startPurchaseInvResize} className="text-center">وضعیت</ResizableTh>
                    <ResizableTh colKey="actions" width={purchaseInvColWidths.actions} onStartResize={startPurchaseInvResize} className="text-center">عملیات</ResizableTh>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-slate-400">
                        <Package className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                        <span className="font-bold block">هیچ فاکتور خریدی یافت نشد.</span>
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-blue-700 dark:text-blue-400 dir-ltr text-right">
                          {inv.invoiceNumber}
                          {inv.supplierInvoiceNumber && (
                            <span className="block text-[10px] text-slate-500 font-normal mt-0.5">
                              فروشنده: {inv.supplierInvoiceNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                          <span
                            className="inline-block border-b border-dotted border-slate-400/80 hover:border-amber-500 transition-colors cursor-help"
                            onMouseEnter={(e) =>
                              handleSupplierMouseEnter(e, findPartyById(inv.supplierId))
                            }
                            onMouseLeave={() => setHoveredDebtPopup(null)}
                          >
                            {inv.supplierTitleFa}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {inv.targetWarehouseTitleFa}
                          {inv.inventoryDocNumber && (
                            <span className="block text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                              رسید: {inv.inventoryDocNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                          <div>{inv.dateJalali}</div>
                          <div className="text-[10px] text-slate-400">تا: {inv.dueDateJalali}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                          <Badge variant="subtle" size="sm" className="font-bold">
                            {inv.currency}
                          </Badge>
                          {inv.currency !== 'IRR' && (
                            <span className="block text-[10px] text-slate-500 mt-0.5">
                              نرخ: {inv.exchangeRateToIrr.toLocaleString('fa-IR')}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatIrrDisplay(inv.subtotalNetItemsIrr, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">
                          +{formatIrrDisplay(inv.landedCosts.totalLandedCostsIrr, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 font-mono font-extrabold text-amber-700 dark:text-amber-400">
                          {formatIrrDisplay(inv.remainingDebtIrr, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {inv.status === 'PAID' && (
                            <Badge variant="emerald" size="sm">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              تسویه‌شده
                            </Badge>
                          )}
                          {inv.status === 'PARTIALLY_PAID' && (
                            <Badge variant="warning" size="sm">
                              <Clock className="h-3 w-3 mr-1" />
                              پرداخت جزئی
                            </Badge>
                          )}
                          {inv.status === 'CONFIRMED' && (
                            <Badge variant="subtle" size="sm">
                              تاییدشده
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedInvoice(inv)}
                              className="p-1 h-7 text-xs font-bold"
                              title="مشاهده جزئیات فاکتور"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handlePrintPurchaseInvoice(inv)}
                              className="p-1 h-7 text-xs font-bold text-blue-600"
                              title="چاپ رسمی فاکتور خرید"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditInvoice(inv)}
                              className="p-1 h-7 text-xs font-bold text-amber-600"
                              title="ویرایش فاکتور خرید"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>

                            {inv.remainingDebtIrr > 0 && (
                              <Button
                                type="button"
                                variant="success"
                                size="sm"
                                onClick={() => openPaymentModal(inv, inv.remainingDebtIrr)}
                                className="px-2 h-7 text-xs font-bold"
                                title="ثبت پرداخت وجه فاکتور"
                              >
                                تسویه
                              </Button>
                            )}

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteInvoice(inv)}
                              className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 h-7 w-7"
                              title="حذف فاکتور خرید"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card-Based List */}
          <div className="block md:hidden space-y-3">
            {filteredInvoices.length === 0 ? (
              <Card variant="default" padding="lg" className="text-center text-slate-400">
                <Package className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                <span className="font-bold block text-xs">هیچ فاکتور خریدی یافت نشد.</span>
              </Card>
            ) : (
              filteredInvoices.map((inv) => (
                <Card key={inv.id} variant="default" padding="md" className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-400 text-sm dir-ltr">
                        #{inv.invoiceNumber}
                      </span>
                      {inv.supplierInvoiceNumber && (
                        <span className="text-[10px] text-slate-500 font-mono">
                          ({inv.supplierInvoiceNumber})
                        </span>
                      )}
                    </div>
                    <div>
                      {inv.status === 'PAID' && <Badge variant="emerald" size="sm">تسویه‌شده</Badge>}
                      {inv.status === 'PARTIALLY_PAID' && <Badge variant="warning" size="sm">پرداخت جزئی</Badge>}
                      {inv.status === 'CONFIRMED' && <Badge variant="subtle" size="sm">تاییدشده</Badge>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-slate-700 dark:text-slate-300">
                    <div>
                      <span className="text-slate-400 text-[10px] block">تأمین‌کننده:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{inv.supplierTitleFa}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">انبار مقصد:</span>
                      <span className="font-bold">{inv.targetWarehouseTitleFa}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">تاریخ ثبت:</span>
                      <span className="font-mono font-semibold">{inv.dateJalali}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">ارزش پایه اقلام:</span>
                      <span className="font-mono font-bold">{formatIrrDisplay(inv.subtotalNetItemsIrr, displayCurrency)}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between font-mono">
                    <div>
                      <span className="text-slate-400 text-[10px] block font-sans">مانده بدهی:</span>
                      <span className="font-black text-amber-700 dark:text-amber-400 text-sm">
                        {formatIrrDisplay(inv.remainingDebtIrr, displayCurrency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2 h-7"
                      >
                        جزئیات
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handlePrintPurchaseInvoice(inv)}
                        className="p-1 h-7 text-blue-600"
                        title="چاپ"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditInvoice(inv)}
                        className="p-1 h-7 text-amber-600"
                        title="ویرایش"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      {inv.remainingDebtIrr > 0 && (
                        <Button
                          type="button"
                          variant="success"
                          size="sm"
                          onClick={() => openPaymentModal(inv, inv.remainingDebtIrr)}
                          className="px-2 h-7"
                        >
                          تسویه
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROFORMAS */}
      {activeTab === 'PROFORMAS' && (
        <Card variant="default" padding="md" className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-blue-600" />
              <span>پیش‌فاکتورها و سفارشات خرید ارزی (Purchase Orders & Proformas)</span>
            </h3>
            <Badge variant="primary" size="sm">{proformas.length} سند</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                <tr>
                  <ResizableTh colKey="poNumber" width={purchasePoColWidths.poNumber} onStartResize={startPurchasePoResize}>شماره سفارش</ResizableTh>
                  <ResizableTh colKey="supplier" width={purchasePoColWidths.supplier} onStartResize={startPurchasePoResize}>تأمین‌کننده</ResizableTh>
                  <ResizableTh colKey="date" width={purchasePoColWidths.date} onStartResize={startPurchasePoResize}>تاریخ / اعتبار</ResizableTh>
                  <ResizableTh colKey="currency" width={purchasePoColWidths.currency} onStartResize={startPurchasePoResize}>ارز / نرخ تبدیل</ResizableTh>
                  <ResizableTh colKey="total" width={purchasePoColWidths.total} onStartResize={startPurchasePoResize}>مبلغ کل ({currLabel})</ResizableTh>
                  <ResizableTh colKey="status" width={purchasePoColWidths.status} onStartResize={startPurchasePoResize} className="text-center">وضعیت</ResizableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {proformas.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-bold text-blue-700 dark:text-blue-400 dir-ltr text-right">
                      {p.proformaNumber}
                    </td>
                    <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">{p.supplierTitleFa}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {p.dateJalali} تا {p.validUntilJalali}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="subtle" size="sm" className="mr-1">{p.currency}</Badge>
                      @ {p.exchangeRateToIrr.toLocaleString('fa-IR')}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                      {formatIrrDisplay(p.subtotalIrr, displayCurrency)}
                    </td>
                    <td className="px-4 py-3 text-center font-sans">
                      {p.status === 'CONVERTED' ? (
                        <Badge variant="emerald" size="sm">تبدیل‌شده به فاکتور</Badge>
                      ) : (
                        <Badge variant="primary" size="sm">تاییدشده</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: LANDED COST ALLOCATION CALCULATOR ENGINE */}
      {activeTab === 'LANDED_COST_ENGINE' && (
        <div className="space-y-6">
          <Card variant="default" padding="md" className="border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 space-y-3">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-black text-sm">
              <Calculator className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>موتور محاسباتی بهای تمام‌شده و تخصیص هزینه‌های سربار (Landed Cost Engine)</span>
            </div>
            <p className="text-xs text-indigo-950 dark:text-indigo-300 leading-relaxed font-medium">
              هزینه‌های سربار خرید شامل **حمل و نقل، بیمه، بسته‌بندی، حقوق گمرکی و مالیات غیرقابل استرداد** طبق دو روش رسمی **«بر اساس ارزش اقلام (BY_VALUE)»** یا **«بر اساس تعداد/تراژ کالا (BY_QUANTITY)»** به بهای پایه خرید اضافه می‌شوند. تمام مبالغ بر حسب **{currLabel}** وارد و نمایش داده می‌شوند.
            </p>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Input Controls */}
            <Card variant="default" padding="md" className="space-y-4">
              <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                ۱. تنظیم هزینه‌های سربار محموله
              </h4>

              <div className="space-y-3.5 text-xs">
                <Select
                  label="روش تخصیص هزینه سربار:"
                  value={calcMethod}
                  onChange={(e) => setCalcMethod(e.target.value as CostAllocationMethod)}
                >
                  <option value="BY_VALUE">بر اساس ارزش اقلام (BY_VALUE)</option>
                  <option value="BY_QUANTITY">بر اساس تعداد کالاها (BY_QUANTITY)</option>
                </Select>

                <div>
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
                    هزینه حمل بار ({currLabel}):
                  </label>
                  <PriceInput
                    value={irrToDisplayAmount(calcFreight, displayCurrency)}
                    onChange={(val) => setCalcFreight(displayAmountToIrr(val, displayCurrency))}
                    className="w-full"
                    unit={currLabel}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
                    بیمه محموله ({currLabel}):
                  </label>
                  <PriceInput
                    value={irrToDisplayAmount(calcInsurance, displayCurrency)}
                    onChange={(val) => setCalcInsurance(displayAmountToIrr(val, displayCurrency))}
                    className="w-full"
                    unit={currLabel}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
                    حقوق و عوارض گمرک ({currLabel}):
                  </label>
                  <PriceInput
                    value={irrToDisplayAmount(calcCustoms, displayCurrency)}
                    onChange={(val) => setCalcCustoms(displayAmountToIrr(val, displayCurrency))}
                    className="w-full"
                    unit={currLabel}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
                    مالیات غیرقابل استرداد ({currLabel}):
                  </label>
                  <PriceInput
                    value={irrToDisplayAmount(calcTax, displayCurrency)}
                    onChange={(val) => setCalcTax(displayAmountToIrr(val, displayCurrency))}
                    className="w-full"
                    unit={currLabel}
                  />
                </div>
              </div>
            </Card>

            {/* Live Result Table */}
            <Card variant="default" padding="md" className="md:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 gap-2">
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">
                  ۲. خروجی تفکیکی بهای تمام‌شده نهایی هر واحد
                </h4>
                <Badge variant="primary" size="sm" className="font-mono">
                  مجموع سربار: {formatIrrDisplay(calcFreight + calcInsurance + calcCustoms + calcTax, displayCurrency)}
                </Badge>
              </div>

              {(() => {
                const totalExtra = calcFreight + calcInsurance + calcCustoms + calcTax;
                const totalBaseNet = calcLines.reduce((acc, l) => acc + l.quantity * l.unitPriceIrr, 0);
                const totalQty = calcLines.reduce((acc, l) => acc + l.quantity, 0);

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                        <tr>
                          <th className="px-3 py-2.5">کالا</th>
                          <th className="px-3 py-2.5 text-center">تعداد</th>
                          <th className="px-3 py-2.5">قیمت پایه ({currLabel})</th>
                          <th className="px-3 py-2.5">سهم سربار هر واحد</th>
                          <th className="px-3 py-2.5">بهای تمام‌شده نهایی واحد</th>
                          <th className="px-3 py-2.5">جمع کل ردیف (انبار)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                        {calcLines.map((line, idx) => {
                          const item = foundationData.items?.find((i) => i.id === line.itemId);
                          const lineNet = line.quantity * line.unitPriceIrr;
                          let extraPerUnit = 0;
                          if (calcMethod === 'BY_VALUE' && totalBaseNet > 0) {
                            const share = lineNet / totalBaseNet;
                            extraPerUnit = Math.round((totalExtra * share) / line.quantity);
                          } else if (calcMethod === 'BY_QUANTITY' && totalQty > 0) {
                            extraPerUnit = Math.round(totalExtra / totalQty);
                          }
                          const finalUnitCost = line.unitPriceIrr + extraPerUnit;
                          const totalLineValuation = line.quantity * finalUnitCost;

                          return (
                            <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                              <td className="px-3 py-2.5 font-sans font-bold text-slate-900 dark:text-slate-100">
                                {item?.titleFa || `کالا ${line.itemId}`}
                              </td>
                              <td className="px-3 py-2.5 text-center font-bold">{line.quantity}</td>
                              <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                                {formatIrrDisplay(line.unitPriceIrr, displayCurrency, { withUnit: false })}
                              </td>
                              <td className="px-3 py-2.5 font-bold text-indigo-600 dark:text-indigo-400">
                                +{formatIrrDisplay(extraPerUnit, displayCurrency, { withUnit: false })}
                              </td>
                              <td className="px-3 py-2.5 font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/40">
                                {formatIrrDisplay(finalUnitCost, displayCurrency, { withUnit: false })}
                              </td>
                              <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-slate-100">
                                {formatIrrDisplay(totalLineValuation, displayCurrency, { withUnit: false })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: CREATE / EDIT PURCHASE INVOICE FORM */}
      {activeTab === 'CREATE_INVOICE' && (
        <form onSubmit={handleSubmitInvoice} className="space-y-4">
          <InvoiceTabsBar
            tabs={purchaseTabChips}
            activeTabId={activePurchaseTabId}
            onSelectTab={handleSelectPurchaseTab}
            onCreateTab={handleCreatePurchaseTab}
            onCloseTab={handleClosePurchaseTab}
            accent="blue"
            newTabLabel="فاکتور خرید جدید"
          />
          <Card variant="default" padding="md" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    {editingInvoiceNumber
                      ? `ویرایش و اصلاح فاکتور خرید [${editingInvoiceNumber}] — مورخ ${formDateJalali || '—'}`
                      : 'ثبت فاکتور قطعی خرید و صدور خودکار رسید انبار'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {editingInvoiceNumber
                      ? `تاریخ فاکتور: ${formDateJalali || '—'} | سررسید: ${formDueDateJalali || '—'} — تمام اقلام، هزینه‌های جانبی و چک‌های مرتبط بارگذاری شدند.`
                      : 'تولید سند حسابداری دوبل، ورود قطعی کالا به کاردکس انبار و ثبت مطالبات تأمین‌کننده'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {editingInvoiceNumber && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCancelEdit}
                    className="text-xs font-bold"
                  >
                    انصراف از ویرایش
                  </Button>
                )}
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  <kbd className="font-mono">F2</kbd>
                  <span>جستجوی سریع کالا</span>
                </span>
                <Badge variant="primary" size="sm" className="font-mono">
                  Inventory & Accounting Sync
                </Badge>
              </div>
            </div>

            {/* Header Form Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="min-w-0 space-y-1.5 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between gap-1 flex-wrap mb-1">
                  <label className="font-extrabold text-slate-800 dark:text-slate-200 text-xs">
                    انتخاب تأمین‌کننده (فروشنده):
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQuickMasterRole('SUPPLIER');
                      setQuickMasterType('PARTY');
                    }}
                    leftIcon={<Plus className="w-3 h-3 text-emerald-600" />}
                    className="text-[10px] text-emerald-700 dark:text-emerald-400 p-1 h-6"
                  >
                    تأمین‌کننده جدید
                  </Button>
                </div>
                <div className="flex items-center gap-1.5 min-w-0 w-full">
                  <div className="relative flex-1 min-w-0 group/debt">
                    <Select
                      value={formSupplierId}
                      onChange={(e) => setFormSupplierId(Number(e.target.value))}
                      required
                    >
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.partyCode}) {s.mobile ? `· ${s.mobile}` : ''}
                        </option>
                      ))}
                    </Select>
                    {renderSupplierDebtPopup(findPartyById(formSupplierId), true)}
                  </div>
                  <div className="shrink-0">
                    <QuickAddButton
                      onClick={() => {
                        setQuickMasterRole('SUPPLIER');
                        setQuickMasterType('PARTY');
                      }}
                      title="افزودن سریع تأمین‌کننده جدید"
                    />
                  </div>
                </div>
                {(() => {
                  const sup = suppliers.find((s) => s.id === formSupplierId);
                  if (!sup) return null;
                  const netBal = Number(sup.transactionsSummary?.netBalanceIrr || 0);
                  const lastPur = (foundationData.purchaseInvoices || [])
                    .filter((inv) => inv.supplierId === sup.id && inv.status !== 'CANCELLED')
                    .sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || '') || b.id - a.id)[0];
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/60 px-2.5 py-1.5 text-[10px] tabular-nums">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-600 dark:text-slate-300">
                        <span>
                          مانده:{' '}
                          <strong
                            className={
                              netBal < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : netBal > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-700 dark:text-slate-200'
                            }
                          >
                            {netBal === 0
                              ? 'تسویه'
                              : `${formatIrrDisplay(Math.abs(netBal), displayCurrency)} ${netBal < 0 ? 'بد' : 'بس'}`}
                          </strong>
                        </span>
                        {lastPur && (
                          <span className="text-slate-500 dark:text-slate-400">
                            آخرین خرید: <strong className="text-slate-700 dark:text-slate-200">{lastPur.dateJalali}</strong> ({formatIrrDisplay(lastPur.totalInvoicePayableToSupplierIrr, displayCurrency)})
                          </span>
                        )}
                      </div>
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateTab('PARTIES');
                            window.setTimeout(() => {
                              window.dispatchEvent(
                                new CustomEvent(OPEN_PARTY_PROFILE_EVENT, {
                                  detail: {
                                    sourceTab: 'PARTIES',
                                    partyId: sup.id,
                                    partyNameFa: sup.fullName,
                                    timestamp: Date.now(),
                                  },
                                })
                              );
                            }, 80);
                          }}
                          className="font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer shrink-0"
                        >
                          مشاهده حساب ←
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="min-w-0 space-y-1.5 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between gap-1 flex-wrap mb-1">
                  <label className="font-extrabold text-slate-800 dark:text-slate-200 text-xs">
                    انبار مقصد جهت ورود کالا:
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuickMasterType('WAREHOUSE')}
                    leftIcon={<Plus className="w-3 h-3 text-blue-600" />}
                    className="text-[10px] text-blue-700 dark:text-blue-400 p-1 h-6"
                  >
                    انبار جدید
                  </Button>
                </div>
                <div className="flex items-center gap-1.5 min-w-0 w-full">
                  <Select
                    value={formWarehouseId}
                    onChange={(e) => setFormWarehouseId(Number(e.target.value))}
                    required
                  >
                    {foundationData.warehouses?.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.titleFa} ({w.warehouseCode})
                      </option>
                    ))}
                  </Select>
                  <div className="shrink-0">
                    <QuickAddButton
                      onClick={() => setQuickMasterType('WAREHOUSE')}
                      title="افزودن سریع انبار جدید"
                    />
                  </div>
                </div>
              </div>

              <div className="min-w-0 space-y-1.5 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <Input
                  label="شماره فاکتور فروشنده:"
                  type="text"
                  value={formSupplierInvNum}
                  onChange={(e) => setFormSupplierInvNum(e.target.value)}
                  placeholder="مثلاً INV-PARS-9912"
                  className="font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <JalaliDatePicker
                  label="تاریخ ثبت فاکتور:"
                  value={formDateJalali}
                  onChange={setFormDateJalali}
                  required
                />
                <JalaliDatePicker
                  label="تاریخ سررسید تسویه:"
                  value={formDueDateJalali}
                  onChange={setFormDueDateJalali}
                  required
                />
              </div>

              <Select
                label="ارز فاکتور:"
                value={formCurrency}
                onChange={(e) => {
                  const curr = e.target.value as ForeignCurrencyCode;
                  setFormCurrency(curr);
                  if (curr === 'USD') setFormExchangeRate(920000);
                  else if (curr === 'AED') setFormExchangeRate(250000);
                  else if (curr === 'EUR') setFormExchangeRate(1000000);
                  else setFormExchangeRate(1);
                }}
              >
                <option value="IRR">ریال ایران (IRR)</option>
                <option value="AED">درهم امارات (AED)</option>
                <option value="USD">دلار آمریکا (USD)</option>
                <option value="EUR">یورو (EUR)</option>
              </Select>

              <div>
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
                  نرخ تبدیل ارز به ریال:
                </label>
                <PriceInput
                  value={formExchangeRate}
                  onChange={(val) => setFormExchangeRate(val)}
                  className="w-full font-bold"
                  unit="ریال"
                />
                {formCurrency !== 'IRR' && formExchangeRate > 1 && (
                  <p className="text-[10px] text-slate-500 mt-1 font-mono">
                    {formatCounterUnitEquivalent(formExchangeRate, 'IRT')}
                  </p>
                )}
              </div>

              <Select
                label="روش تخصیص هزینه سربار به اقلام:"
                value={formAllocationMethod}
                onChange={(e) => setFormAllocationMethod(e.target.value as CostAllocationMethod)}
              >
                <option value="BY_VALUE">بر اساس ارزش اقلام (BY_VALUE)</option>
                <option value="BY_QUANTITY">بر اساس تعداد کالاها (BY_QUANTITY)</option>
              </Select>

              <div className="md:col-span-2">
                <Input
                  label="یادداشت و توضیحات فاکتور خرید:"
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="توضیحات تکمیلی سند، شرایط تحویل یا گارانتی محموله..."
                />
              </div>
            </div>

            {/* Landed Costs Inputs */}
            <Card variant="default" padding="md" className="border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
              <div className="flex items-center justify-between border-b border-indigo-100 dark:border-indigo-800/60 pb-2">
                <h4 className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                  <Truck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>هزینه‌های سربار و بهای تمام‌شده خرید ({currLabel})</span>
                </h4>
                <Badge variant="primary" size="sm" className="font-mono">
                  جمع کل سربار: {formatIrrDisplay(totalLandedCostsFormIrr, displayCurrency)}
                </Badge>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">حمل و نقل ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedFreight, displayCurrency)}
                    onChange={(val) => setLandedFreight(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">بیمه محموله ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedInsurance, displayCurrency)}
                    onChange={(val) => setLandedInsurance(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">بسته‌بندی ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedPackaging, displayCurrency)}
                    onChange={(val) => setLandedPackaging(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">گمرک و ترخیص ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedCustoms, displayCurrency)}
                    onChange={(val) => setLandedCustoms(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">مالیات غیرقابل‌استرداد ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedNonRefundableTax, displayCurrency)}
                    onChange={(val) => setLandedNonRefundableTax(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">سایر هزینه‌ها ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(landedOther, displayCurrency)}
                    onChange={(val) => setLandedOther(displayAmountToIrr(val, displayCurrency))}
                    unit={currLabel}
                    className="w-full"
                  />
                </div>
              </div>
            </Card>

            {/* Item Lines Builder — Fast Search Bar + Clean Compact Table */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">
                    اقلام فاکتور خرید
                  </h4>
                  <Badge variant="primary" size="sm" className="font-mono">
                    {invoiceLines.filter((l) => l.itemId > 0).length.toLocaleString('fa-IR')} کالا ({invoiceLines.length.toLocaleString('fa-IR')} ردیف)
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAutoSuggestLowStockItems}
                    leftIcon={<Sparkles className="h-4 w-4 text-amber-600" />}
                    className="border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100"
                    title="افزودن خودکار همه کالاهایی که موجودی آن‌ها زیر نقطه سفارش است"
                  >
                    پیشنهاد خرید کسری موجودی
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setQuickCreateItemSeed(purchaseItemSearch.trim());
                      setQuickCreateTargetLineIdx(null);
                      setIsQuickCreateItemOpen(true);
                    }}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    تعریف کالای جدید
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddLine}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    افزودن ردیف خالی
                  </Button>
                </div>
              </div>

              {/* Fast Search / Barcode Bar for Rapid Purchase Entry */}
              <div className="rounded-2xl border border-blue-200/90 dark:border-blue-800/70 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                    <Barcode className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>افزودن سریع کالا با جستجو یا اسکن بارکد (نام، کد کالا، مدل یا دسته‌بندی)</span>
                  </label>
                  {quickAddFeedbackFa && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-lg">
                      ✓ {quickAddFeedbackFa}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                    <input
                      ref={purchaseSearchInputRef}
                      type="text"
                      value={purchaseItemSearch}
                      onChange={(e) => {
                        setPurchaseItemSearch(e.target.value);
                        setPurchaseItemHighlightIdx(0);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          if (filteredPurchaseSearchItems.length === 0) return;
                          e.preventDefault();
                          setPurchaseItemHighlightIdx((prev) =>
                            prev < filteredPurchaseSearchItems.length - 1 ? prev + 1 : 0
                          );
                        } else if (e.key === 'ArrowUp') {
                          if (filteredPurchaseSearchItems.length === 0) return;
                          e.preventDefault();
                          setPurchaseItemHighlightIdx((prev) =>
                            prev > 0 ? prev - 1 : filteredPurchaseSearchItems.length - 1
                          );
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const raw = normalizePurchaseSearchToken(purchaseItemSearch);
                          if (!raw) return;
                          const allItems = foundationData.items || [];
                          const exactMatch = allItems.find(
                            (it) =>
                              (it.barcode && normalizePurchaseSearchToken(it.barcode) === raw) ||
                              normalizePurchaseSearchToken(it.itemCode) === raw
                          );
                          if (exactMatch) {
                            handleQuickAddPurchaseItem(exactMatch);
                            return;
                          }
                          const picked =
                            filteredPurchaseSearchItems[purchaseItemHighlightIdx] ||
                            filteredPurchaseSearchItems[0];
                          if (picked) {
                            handleQuickAddPurchaseItem(picked);
                          }
                        } else if (e.key === 'Escape') {
                          setPurchaseItemSearch('');
                          setPurchaseItemHighlightIdx(0);
                        }
                      }}
                      placeholder="نام کالا، کد کالا، مدل یا بارکد را تایپ/اسکن کنید (↑↓ انتخاب · Enter افزودن)..."
                      className="w-full pr-9 pl-8 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                    {purchaseItemSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setPurchaseItemSearch('');
                          setPurchaseItemHighlightIdx(0);
                          purchaseSearchInputRef.current?.focus();
                        }}
                        className="absolute left-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                        title="پاک کردن جستجو"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="sm:w-52 shrink-0">
                    <Select
                      value={purchaseCategoryFilter === 'ALL' ? 'ALL' : String(purchaseCategoryFilter)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPurchaseCategoryFilter(val === 'ALL' ? 'ALL' : Number(val));
                        setPurchaseItemHighlightIdx(0);
                      }}
                    >
                      <option value="ALL">فیلتر دسته: همه کالاها</option>
                      {(foundationData.itemCategories || []).map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.nameFa || cat.titleFa}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Live Search Results List with Stock & Price */}
                {filteredPurchaseSearchItems.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto shadow-lg">
                    <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>{filteredPurchaseSearchItems.length.toLocaleString('fa-IR')} کالا یافت شد (برای افزودن کلیک کنید یا Enter بزنید)</span>
                      <span className="text-blue-600 dark:text-blue-400 font-mono">موجودی فعلی انبار نمایش داده می‌شود</span>
                    </div>
                    {filteredPurchaseSearchItems.map((item, idx) => {
                      const isHighlighted = idx === purchaseItemHighlightIdx;
                      const stockMeta = getPurchaseItemStockMeta(item, formWarehouseId);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleQuickAddPurchaseItem(item)}
                          onContextMenu={(e) => openItemPriceHistoryMenu(e, item.id)}
                          onMouseEnter={() => setPurchaseItemHighlightIdx(idx)}
                          title="کلیک چپ: افزودن | راست‌کلیک: سابقه خرید و ۳ فروش آخر"
                          className={`w-full text-right px-3.5 py-2 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-blue-50 dark:bg-blue-950/50 border-r-4 border-blue-600'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                              {item.titleFa} {item.isSerialized ? '★' : ''}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                              کد: {item.itemCode}
                              {item.model ? ` | مدل: ${item.model}` : ''}
                              {item.barcode ? ` | بارکد: ${item.barcode}` : ''}
                              {item.categoryNameFa ? ` | ${item.categoryNameFa}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                                stockMeta.isZero
                                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                  : stockMeta.isLow
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              }`}
                            >
                              موجودی: {stockMeta.activeStock.toLocaleString('fa-IR')} {stockMeta.unit}
                              {stockMeta.warehouseStock !== null &&
                                stockMeta.warehouseStock !== stockMeta.totalStock && (
                                  <span className="opacity-75">
                                    {' '}
                                    (کل: {stockMeta.totalStock.toLocaleString('fa-IR')})
                                  </span>
                                )}
                            </span>

                            <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 hidden sm:inline">
                              {formatIrrDisplay(item.purchasePriceIrr || 0, displayCurrency)}
                            </span>

                            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-600 text-white">
                              + افزودن
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {purchaseItemSearch.trim() && filteredPurchaseSearchItems.length === 0 && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <span>کالایی با عبارت «{purchaseItemSearch}» یافت نشد.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickCreateItemSeed(purchaseItemSearch.trim());
                        setQuickCreateTargetLineIdx(null);
                        setIsQuickCreateItemOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>تعریف کالای جدید «{purchaseItemSearch.trim()}»</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-visible shadow-2xs">
                {/* Shared Desktop Header Row */}
                <div className="hidden lg:grid lg:grid-cols-12 gap-2 px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 rounded-t-2xl">
                  <div className="col-span-1 text-center">#</div>
                  <div className="col-span-3">شرح کالا (جستجو + موجودی)</div>
                  <div className="col-span-1 text-center">تعداد</div>
                  <div className="col-span-2">قیمت واحد ({formCurrency === 'IRR' ? currLabel : formCurrency})</div>
                  <div className="col-span-2">تخفیف ({currLabel})</div>
                  <div className="col-span-2">مالیات ارزش‌افزوده ({currLabel})</div>
                  <div className="col-span-1 text-left">جمع / حذف</div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {invoiceLines.map((line, idx) => {
                    const selectedItem = foundationData.items?.find((i) => i.id === line.itemId);
                    const lineGrossIrr =
                      Number(line.quantity || 0) * Number(line.unitPriceForeign || 0) * Number(formExchangeRate || 1);
                    const lineNetIrr = Math.max(
                      0,
                      lineGrossIrr - Number(line.discountIrr || 0) + Number(line.vatAmountIrr || 0)
                    );
                    const enteredSerialCount = line.serialNumbersText
                      ? line.serialNumbersText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).length
                      : 0;

                    return (
                      <div
                        key={idx}
                        onContextMenu={(e) => {
                          if (selectedItem) openItemPriceHistoryMenu(e, selectedItem.id);
                        }}
                        className="p-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors space-y-2.5 text-xs"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                          {/* Row Number */}
                          <div className="lg:col-span-1 flex items-center justify-between lg:justify-center gap-2">
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                              {(idx + 1).toLocaleString('fa-IR')}
                            </span>
                            {selectedItem?.isSerialized && (
                              <Badge variant="warning" size="sm" className="lg:hidden">سریال‌دار</Badge>
                            )}
                          </div>

                          {/* Searchable Item Selector with Stock */}
                          <div className="lg:col-span-3 min-w-0">
                            <label className="lg:hidden block text-[11px] font-bold text-slate-500 mb-1">شرح کالا:</label>
                            <PurchaseItemCombobox
                              items={foundationData.items || []}
                              selectedItemId={line.itemId}
                              warehouseId={formWarehouseId}
                              displayCurrency={displayCurrency}
                              onSelectItem={(nextItem) => {
                                const newLines = [...invoiceLines];
                                const prevItemId = newLines[idx].itemId;
                                newLines[idx].itemId = nextItem.id;
                                if (prevItemId !== nextItem.id || !newLines[idx].unitPriceForeign) {
                                  newLines[idx].unitPriceForeign =
                                    formCurrency === 'IRR'
                                      ? Number(nextItem.purchasePriceIrr || 0)
                                      : formExchangeRate > 0
                                      ? Number(((nextItem.purchasePriceIrr || 0) / formExchangeRate).toFixed(2))
                                      : 0;
                                }
                                setInvoiceLines(newLines);
                              }}
                              onCreateNewItem={(seed) => {
                                setQuickCreateItemSeed(seed);
                                setQuickCreateTargetLineIdx(idx);
                                setIsQuickCreateItemOpen(true);
                              }}
                            />
                          </div>

                          {/* Quantity */}
                          <div className="lg:col-span-1">
                            <label className="lg:hidden block text-[11px] font-bold text-slate-500 mb-1">تعداد:</label>
                            <QuantityStepper
                              value={line.quantity}
                              onChange={(val) => {
                                const newLines = [...invoiceLines];
                                newLines[idx].quantity = val;
                                setInvoiceLines(newLines);
                              }}
                              min={1}
                              size="sm"
                            />
                          </div>

                          {/* Unit Price */}
                          <div className="lg:col-span-2">
                            <label className="lg:hidden block text-[11px] font-bold text-slate-500 mb-1">
                              قیمت واحد ({formCurrency === 'IRR' ? currLabel : formCurrency}):
                            </label>
                            <PriceInput
                              value={formCurrency === 'IRR' ? irrToDisplayAmount(line.unitPriceForeign, displayCurrency) : line.unitPriceForeign}
                              onChange={(val) => {
                                const newLines = [...invoiceLines];
                                newLines[idx].unitPriceForeign =
                                  formCurrency === 'IRR' ? displayAmountToIrr(val, displayCurrency) : val;
                                setInvoiceLines(newLines);
                              }}
                              className="w-full"
                              unit={formCurrency === 'IRR' ? currLabel : formCurrency}
                            />
                          </div>

                          {/* Discount */}
                          <div className="lg:col-span-2">
                            <label className="lg:hidden block text-[11px] font-bold text-slate-500 mb-1">تخفیف ({currLabel}):</label>
                            <PriceInput
                              value={irrToDisplayAmount(line.discountIrr, displayCurrency)}
                              onChange={(val) => {
                                const newLines = [...invoiceLines];
                                newLines[idx].discountIrr = displayAmountToIrr(val, displayCurrency);
                                setInvoiceLines(newLines);
                              }}
                              className="w-full"
                              unit={currLabel}
                            />
                          </div>

                          {/* VAT */}
                          <div className="lg:col-span-2">
                            <div className="flex items-center justify-between mb-1 lg:hidden">
                              <label className="text-[11px] font-bold text-slate-500">مالیات ({currLabel}):</label>
                            </div>
                            <div className="flex items-center gap-1">
                              <PriceInput
                                value={irrToDisplayAmount(line.vatAmountIrr, displayCurrency)}
                                onChange={(val) => {
                                  const newLines = [...invoiceLines];
                                  newLines[idx].vatAmountIrr = displayAmountToIrr(val, displayCurrency);
                                  setInvoiceLines(newLines);
                                }}
                                className="w-full"
                                unit={currLabel}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const baseForTax = Math.max(0, lineGrossIrr - Number(line.discountIrr || 0));
                                  const tax10 = Math.round(baseForTax * 0.1);
                                  const newLines = [...invoiceLines];
                                  newLines[idx].vatAmountIrr = tax10;
                                  setInvoiceLines(newLines);
                                }}
                                className="shrink-0 px-1.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-[10px] cursor-pointer"
                                title="محاسبه ۱۰٪ مالیات قانونی ارزش افزوده"
                              >
                                ۱۰٪
                              </button>
                            </div>
                          </div>

                          {/* Net Total & Delete */}
                          <div className="lg:col-span-1 flex items-center justify-between lg:justify-end gap-1.5">
                            <span
                              className="font-mono font-extrabold text-[11px] text-slate-800 dark:text-slate-200 truncate"
                              title={`جمع خالص ردیف: ${formatIrrDisplay(lineNetIrr, displayCurrency)}`}
                            >
                              {formatIrrDisplay(lineNetIrr, displayCurrency, { withUnit: false })} <span className="text-[9px] text-slate-400 font-sans">{currShort}</span>
                            </span>
                            {invoiceLines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveLine(idx)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                                title="حذف این ردیف"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Last & Average Purchase Price + Sale Price Rise Prompt */}
                        {selectedItem && (() => {
                          const hist = purchaseHistoryStatsByItemId.get(selectedItem.id);
                          const refLastIrr = hist?.lastUnitPriceIrr || Number(selectedItem.purchasePriceIrr || 0);
                          const avgIrr = hist?.avgUnitPriceIrr || refLastIrr;
                          const currentUnitIrr = Math.round(
                            Number(line.unitPriceForeign || 0) * Number(formExchangeRate || 1)
                          );
                          const hasIncrease = refLastIrr > 0 && currentUnitIrr > refLastIrr;
                          const diffPct =
                            refLastIrr > 0 && currentUnitIrr > 0
                              ? Math.round(((currentUnitIrr - refLastIrr) / refLastIrr) * 100)
                              : 0;
                          const currentSaleIrr = Number(selectedItem.salePriceIrr || 0);
                          const baseMarginPct =
                            refLastIrr > 0 && currentSaleIrr > refLastIrr
                              ? Math.round(((currentSaleIrr - refLastIrr) / refLastIrr) * 100)
                              : 20;
                          const override = salePriceOverrides[selectedItem.id] || {
                            newSalePriceIrr: Math.round(currentUnitIrr * (1 + baseMarginPct / 100)),
                            marginPct: baseMarginPct,
                            applyOnSave: false,
                          };

                          return (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono tabular-nums">
                                  آخرین خرید: {refLastIrr > 0 ? formatIrrDisplay(refLastIrr, displayCurrency) : 'ثبت‌نشده'}
                                  {hist?.lastDateJalali ? ` (${hist.lastDateJalali})` : ''}
                                </span>
                                {avgIrr > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono tabular-nums">
                                    میانگین خرید: {formatIrrDisplay(avgIrr, displayCurrency)}
                                  </span>
                                )}
                                {diffPct !== 0 && currentUnitIrr > 0 && refLastIrr > 0 && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md font-mono tabular-nums ${
                                      diffPct > 0
                                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                    }`}
                                  >
                                    {diffPct > 0 ? `+${diffPct.toLocaleString('fa-IR')}٪ افزایش خرید` : `${diffPct.toLocaleString('fa-IR')}٪ کاهش خرید`}
                                  </span>
                                )}
                              </div>

                              {hasIncrease && (
                                <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-amber-300/90 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 text-[11px]">
                                  <span className="font-extrabold text-amber-900 dark:text-amber-200">
                                    قیمت خرید بالاتر رفته — اصلاح قیمت فروش:
                                  </span>
                                  <div className="inline-flex items-center gap-1">
                                    <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">سود٪:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={500}
                                      value={override.marginPct}
                                      onChange={(e) => {
                                        const pct = Math.max(0, Number(e.target.value) || 0);
                                        setSalePriceOverrides((prev) => ({
                                          ...prev,
                                          [selectedItem.id]: {
                                            marginPct: pct,
                                            newSalePriceIrr: Math.round(currentUnitIrr * (1 + pct / 100)),
                                            applyOnSave: prev[selectedItem.id]?.applyOnSave ?? true,
                                          },
                                        }));
                                      }}
                                      className="w-14 px-1.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-center font-mono font-bold text-[11px] tabular-nums"
                                    />
                                  </div>
                                  <div className="w-36">
                                    <PriceInput
                                      value={irrToDisplayAmount(override.newSalePriceIrr, displayCurrency)}
                                      onChange={(val) => {
                                        const newIrr = displayAmountToIrr(val, displayCurrency);
                                        const pct =
                                          currentUnitIrr > 0
                                            ? Math.round(((newIrr - currentUnitIrr) / currentUnitIrr) * 100)
                                            : 0;
                                        setSalePriceOverrides((prev) => ({
                                          ...prev,
                                          [selectedItem.id]: {
                                            newSalePriceIrr: newIrr,
                                            marginPct: pct,
                                            applyOnSave: prev[selectedItem.id]?.applyOnSave ?? true,
                                          },
                                        }));
                                      }}
                                      unit={currShort}
                                      className="py-1 px-2 text-[11px] font-mono font-bold bg-white dark:bg-slate-900"
                                    />
                                  </div>
                                  <label className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={override.applyOnSave}
                                      onChange={(e) =>
                                        setSalePriceOverrides((prev) => ({
                                          ...prev,
                                          [selectedItem.id]: {
                                            ...override,
                                            applyOnSave: e.target.checked,
                                          },
                                        }))
                                      }
                                      className="rounded border-amber-400 text-amber-600"
                                    />
                                    اعمال هنگام ثبت فاکتور
                                  </label>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await handleApplyItemSalePriceUpdate(
                                        selectedItem.id,
                                        override.newSalePriceIrr,
                                        currentUnitIrr
                                      );
                                      if (ok) {
                                        showToast({
                                          variant: 'success',
                                          title: 'قیمت فروش به‌روز شد',
                                          message: `قیمت فروش جدید «${selectedItem.titleFa}» ذخیره گردید.`,
                                        });
                                        onRefresh();
                                      } else {
                                        showToast({
                                          variant: 'error',
                                          title: 'خطا در به‌روزرسانی قیمت فروش',
                                          message: 'لطفاً دسترسی مدیریت کالا را بررسی کنید.',
                                        });
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                                  >
                                    اعمال فوری
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Compact Inline Serial Input (Only when item is serialized) */}
                        {selectedItem?.isSerialized && (
                          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/50 dark:bg-amber-950/25 px-3 py-2">
                            <span className="font-bold text-amber-900 dark:text-amber-300 text-[11px] shrink-0">
                              سریال‌ها ({enteredSerialCount}/{line.quantity}):
                            </span>
                            <input
                              type="text"
                              value={line.serialNumbersText}
                              onChange={(e) => {
                                const newLines = [...invoiceLines];
                                newLines[idx].serialNumbersText = e.target.value;
                                setInvoiceLines(newLines);
                              }}
                              placeholder="شماره سریال‌ها را با کاما ( , ) جدا کنید: SN-101, SN-102, ..."
                              className="flex-1 min-w-[220px] rounded-lg border border-amber-300 dark:border-amber-700 px-2.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 dir-ltr text-left outline-none"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Persistent Bottom Row Add Bar right below items */}
                <div className="px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddLine}
                    leftIcon={<Plus className="h-4 w-4 text-blue-600" />}
                    className="border-dashed border-blue-400 dark:border-blue-600 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-extrabold"
                  >
                    + افزودن ردیف کالا به فاکتور
                  </Button>
                  <span className="text-[11px] font-bold text-slate-500">
                    جمع اقلام ({invoiceLines.length.toLocaleString('fa-IR')} ردیف):{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {formatIrrDisplay(formNetItemsPayableIrr, displayCurrency)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Cheque Terms Section (Single / Multi-cheque Installment Terms e.g. 4 Cheques) */}
            {!editingInvoiceId && (
              <Card variant="default" padding="md" className="border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/30 dark:bg-amber-950/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                      شرایط پرداخت فاکتور خرید (نسیه یا چک اقساطی)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInvoicePaymentTermsMode('CREDIT')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        invoicePaymentTermsMode === 'CREDIT'
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      نسیه / ثبت در حساب تأمین‌کننده
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInvoicePaymentTermsMode('CHEQUES');
                        if (chequeTermsRows.length === 0) {
                          generateChequeTermsSchedule(chequeTermsCount || 4, formFinalPayableToSupplierIrr, chequeTermsFirstDueDate);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        invoicePaymentTermsMode === 'CHEQUES'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                      }`}
                    >
                      شرایط چک (تک یا چند فقره / اقساطی)
                    </button>
                  </div>
                </div>

                {invoicePaymentTermsMode === 'CHEQUES' && (
                  <div className="space-y-3 pt-2 border-t border-amber-200/70 dark:border-amber-800/60 text-xs">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="flex flex-wrap items-end gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            تعداد چک‌ها:
                          </label>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 6].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => generateChequeTermsSchedule(cnt, formFinalPayableToSupplierIrr, chequeTermsFirstDueDate)}
                                className={`w-8 h-8 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                                  chequeTermsCount === cnt
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                }`}
                              >
                                {cnt.toLocaleString('fa-IR')}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={1}
                              max={24}
                              value={chequeTermsCount}
                              onChange={(e) => {
                                const c = Math.max(1, Math.min(24, Number(e.target.value) || 1));
                                generateChequeTermsSchedule(c, formFinalPayableToSupplierIrr, chequeTermsFirstDueDate);
                              }}
                              className="w-14 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono text-xs"
                            />
                          </div>
                        </div>

                        <div className="w-40">
                          <JalaliDatePicker
                            label="سررسید چک اول:"
                            value={chequeTermsFirstDueDate}
                            onChange={(val) => {
                              setChequeTermsFirstDueDate(val);
                              generateChequeTermsSchedule(chequeTermsCount, formFinalPayableToSupplierIrr, val);
                            }}
                          />
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => generateChequeTermsSchedule(chequeTermsCount, formFinalPayableToSupplierIrr, chequeTermsFirstDueDate)}
                      >
                        تقسیم مساوی مبلغ فاکتور بین چک‌ها
                      </Button>
                    </div>

                    <div className="text-[11px] text-amber-900 dark:text-amber-200 font-semibold">
                      ثبت این چک‌ها بدون بررسی موجودی بانک انجام می‌شود و جمع کل چک‌ها بلافاصله از مانده بدهی فاکتور و حساب تأمین‌کننده کسر می‌گردد.
                    </div>

                    <div className="space-y-2">
                      {chequeTermsRows.map((chq, cIdx) => (
                        <div
                          key={cIdx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-slate-700 items-end"
                        >
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              مبلغ چک {(cIdx + 1).toLocaleString('fa-IR')} ({currLabel})
                            </label>
                            <PriceInput
                              value={irrToDisplayAmount(chq.amountIrr, displayCurrency)}
                              onChange={(val) => {
                                const irr = displayAmountToIrr(val, displayCurrency);
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, amountIrr: irr } : row))
                                );
                              }}
                              className="w-full text-[11px] font-mono font-bold px-2 py-1.5"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <JalaliDatePicker
                              label="تاریخ صدور/پرداخت"
                              value={chq.issueDateJalali}
                              onChange={(val) =>
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, issueDateJalali: val } : row))
                                )
                              }
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <JalaliDatePicker
                              label="تاریخ سررسید"
                              value={chq.dueDateJalali}
                              onChange={(val) =>
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, dueDateJalali: val } : row))
                                )
                              }
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              بانک (اختیاری)
                            </label>
                            <input
                              type="text"
                              value={chq.bankNameFa}
                              onChange={(e) =>
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, bankNameFa: e.target.value } : row))
                                )
                              }
                              placeholder="بانک ملت"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              شماره حساب (اختیاری)
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={chq.accountNumber}
                              onChange={(e) =>
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, accountNumber: e.target.value } : row))
                                )
                              }
                              placeholder="شماره حساب"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] font-mono"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              صیادی (اختیاری)
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={chq.chequeNumber}
                              onChange={(e) =>
                                setChequeTermsRows((prev) =>
                                  prev.map((row, rIdx) => (rIdx === cIdx ? { ...row, chequeNumber: e.target.value } : row))
                                )
                              }
                              placeholder="خودکار"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] font-mono"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/70 dark:border-amber-800/60 font-mono">
                      <span className="text-slate-700 dark:text-slate-300 font-sans font-bold">
                        مجموع چک‌های ثبت‌شده ({chequeTermsRows.length.toLocaleString('fa-IR')} فقره):{' '}
                        <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                          {formatIrrDisplay(totalChequeTermsIrr, displayCurrency)}
                        </strong>
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 font-sans">
                        مانده حساب پس از کسر چک‌ها:{' '}
                        <strong className="font-mono text-amber-700 dark:text-amber-400">
                          {formatIrrDisplay(Math.max(0, formFinalPayableToSupplierIrr - totalChequeTermsIrr), displayCurrency)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </Card>
            )}

            {/* Comprehensive Invoice Financial Summary Panel */}
            <Card variant="default" padding="md" className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-blue-600" />
                  خلاصه صورت‌حساب مالی و بهای تمام‌شده انبار
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {invoiceLines.length} قلم کالا
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                <div className="space-y-1">
                  <span className="text-slate-400 font-sans block text-[11px]">جمع ناخالص اقلام:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm block">
                    {formatIrrDisplay(formGrossSubtotalIrr, displayCurrency, { withUnit: false })}
                    <span className="text-[10px] text-slate-400 font-sans mr-1">{currLabel}</span>
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-sans block text-[11px]">مجموع تخفیفات:</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400 text-sm block">
                    -{formatIrrDisplay(formTotalDiscountsIrr, displayCurrency, { withUnit: false })}
                    <span className="text-[10px] text-slate-400 font-sans mr-1">{currLabel}</span>
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-sans block text-[11px]">مالیات بر ارزش افزوده:</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400 text-sm block">
                    +{formatIrrDisplay(formTotalVatIrr, displayCurrency, { withUnit: false })}
                    <span className="text-[10px] text-slate-400 font-sans mr-1">{currLabel}</span>
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 font-sans block text-[11px]">مجموع هزینه‌های سربار:</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 text-sm block">
                    +{formatIrrDisplay(totalLandedCostsFormIrr, displayCurrency, { withUnit: false })}
                    <span className="text-[10px] text-slate-400 font-sans mr-1">{currLabel}</span>
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-slate-500 font-bold block">
                    مبلغ قابل پرداخت به فروشنده (بدهی ما):
                  </span>
                  <span className="text-base sm:text-lg font-black text-amber-700 dark:text-amber-400 font-mono">
                    {formatIrrDisplay(formFinalPayableToSupplierIrr, displayCurrency)}
                  </span>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {formatCounterUnitEquivalent(formFinalPayableToSupplierIrr, displayCurrency)}
                  </div>
                </div>

                <div className="space-y-1 text-left">
                  <span className="text-xs text-slate-500 font-bold block">
                    بهای تمام‌شده کل محموله در انبار:
                  </span>
                  <span className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono">
                    {formatIrrDisplay(formTotalInventoryValuationIrr, displayCurrency)}
                  </span>
                </div>
              </div>
            </Card>

            {/* Sticky Floating Bottom Action Bar */}
            <div className="sticky bottom-2 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-2xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={handleAddLine}
                  leftIcon={<Plus className="h-4 w-4 text-blue-600" />}
                  className="font-bold"
                >
                  افزودن ردیف کالا
                </Button>
                <span className="hidden sm:inline text-xs text-slate-500 font-mono">
                  قابل پرداخت:{' '}
                  <strong className="text-slate-900 dark:text-slate-100 font-black">
                    {formatIrrDisplay(formFinalPayableToSupplierIrr, displayCurrency)}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {editingInvoiceNumber && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={handleCancelEdit}
                  >
                    انصراف
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={submitting}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  className="font-black px-6"
                >
                  <span>
                    {editingInvoiceNumber
                      ? 'ذخیره تغییرات و صدور مجدد رسید انبار'
                      : 'ثبت قطعی فاکتور خرید و صدور رسید انبار'}
                  </span>
                </Button>
              </div>
            </div>
          </Card>
        </form>
      )}

      {/* TAB 5: PAYMENTS & SUPPLIER DEBT LEDGER */}
      {activeTab === 'PAYMENTS_DEBT' && (
        <div className="space-y-6">
          {/* Supplier Balances Summary Table */}
          <Card variant="default" padding="md" className="space-y-4">
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-600" />
              <span>دفتر حساب و وضعیت بدهی به تأمین‌کنندگان (بستانکاری فروشندگان)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-4 py-3">کد / نام تأمین‌کننده</th>
                    <th className="px-4 py-3">تلفن و شهر</th>
                    <th className="px-4 py-3">جمع کل خریدهای ثبت‌شده</th>
                    <th className="px-4 py-3">جمع کل پرداختی‌ها</th>
                    <th className="px-4 py-3">مانده صافی حساب (بدهی ما)</th>
                    <th className="px-4 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {suppliers.map((s) => {
                    const netBalance = s.transactionsSummary?.netBalanceIrr || 0;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">
                          {s.fullName} ({s.partyCode})
                        </td>
                        <td className="px-4 py-3 font-sans text-slate-600 dark:text-slate-300">
                          {s.city} · {s.mobile}
                        </td>
                        <td className="px-4 py-3 text-slate-900 dark:text-slate-100 font-bold">
                          {formatIrrDisplay(s.transactionsSummary?.totalPurchasesIrr || 0, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 text-emerald-700 dark:text-emerald-400 font-bold">
                          {formatIrrDisplay(s.transactionsSummary?.totalPaymentsIrr || 0, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-amber-700 dark:text-amber-400">
                          {formatIrrDisplay(netBalance, displayCurrency)}
                        </td>
                        <td className="px-4 py-3 text-center font-sans">
                          <Button
                            type="button"
                            variant="success"
                            size="sm"
                            onClick={() => {
                              const inv = invoices.find(
                                (i) => i.supplierId === s.id && i.remainingDebtIrr > 0
                              );
                              if (inv) {
                                openPaymentModal(inv, inv.remainingDebtIrr, s.id);
                              } else {
                                openPaymentModal(null, netBalance > 0 ? netBalance : 10000000, s.id);
                              }
                            }}
                          >
                            پرداخت وجه
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Payment Records History */}
          <Card variant="default" padding="md" className="space-y-4">
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              <span>تاریخچه پرداخت‌های ثبت‌شده به تأمین‌کنندگان</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-4 py-3">شماره رسید پرداخت</th>
                    <th className="px-4 py-3">تأمین‌کننده</th>
                    <th className="px-4 py-3">فاکتور مربوطه</th>
                    <th className="px-4 py-3">تاریخ</th>
                    <th className="px-4 py-3">روش و حساب مبدا</th>
                    <th className="px-4 py-3">شماره پیگیری</th>
                    <th className="px-4 py-3">مبلغ ({currLabel})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3 font-bold text-emerald-700 dark:text-emerald-400">{p.paymentNumber}</td>
                      <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">
                        {p.supplierTitleFa}
                      </td>
                      <td className="px-4 py-3 text-blue-700 dark:text-blue-400 font-bold">
                        {p.invoiceNumber || 'پرداخت علی‌الحساب'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{p.paymentDateJalali}</td>
                      <td className="px-4 py-3 font-sans text-slate-700 dark:text-slate-300">
                        {p.paymentMethod} · {p.sourceAccountOrBank}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-200">{p.trackingReference}</td>
                      <td className="px-4 py-3 font-extrabold text-emerald-800 dark:text-emerald-300">
                        {formatIrrDisplay(p.amountIrr, displayCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 6: RETURNS */}
      {activeTab === 'RETURNS' && (
        <Card variant="default" padding="md" className="space-y-4">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-rose-600" />
            <span>اسناد برگشت از خرید به تأمین‌کنندگان (Purchase Returns)</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="px-4 py-3">شماره برگشتی</th>
                  <th className="px-4 py-3">عطف به فاکتور خرید</th>
                  <th className="px-4 py-3">تأمین‌کننده</th>
                  <th className="px-4 py-3">انبار خروج</th>
                  <th className="px-4 py-3">تاریخ</th>
                  <th className="px-4 py-3">مبلغ بستانکاری ({currLabel})</th>
                  <th className="px-4 py-3">رسید انبار خروج</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {returns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400 font-sans font-bold">
                      هیچ سند برگشت از خریدی تاکنون ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  returns.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3 font-bold text-rose-700 dark:text-rose-400">{r.returnNumber}</td>
                      <td className="px-4 py-3 font-bold text-blue-700 dark:text-blue-400">{r.invoiceNumber}</td>
                      <td className="px-4 py-3 font-sans font-bold text-slate-900 dark:text-slate-100">
                        {r.supplierTitleFa}
                      </td>
                      <td className="px-4 py-3 font-sans text-slate-700 dark:text-slate-300">
                        {r.sourceWarehouseTitleFa}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{r.dateJalali}</td>
                      <td className="px-4 py-3 font-extrabold text-rose-800 dark:text-rose-300">
                        {formatIrrDisplay(r.totalReturnCreditIrr, displayCurrency)}
                      </td>
                      <td className="px-4 py-3 text-emerald-600 font-bold">{r.inventoryDocNumber}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL 1: INVOICE DETAIL VIEW WITH PRINT & EXCEL */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <Card variant="default" padding="lg" className="w-full max-w-4xl max-h-[92vh] overflow-y-auto space-y-5 text-xs shadow-2xl">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <h3 className="font-black text-sm text-slate-900 dark:text-slate-100">
                  جزئیات فاکتور قطعی خرید [{selectedInvoice.invoiceNumber}]
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintPurchaseInvoice(selectedInvoice)}
                  leftIcon={<Printer className="h-3.5 w-3.5 text-blue-600" />}
                >
                  چاپ A4 فاکتور
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadInvoiceHtmlFile(selectedInvoice)}
                  leftIcon={<Download className="h-3.5 w-3.5 text-slate-600" />}
                >
                  دانلود HTML
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportInvoiceItemsExcel(selectedInvoice)}
                  leftIcon={<FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                >
                  اکسل
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedInvoice(null)}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl font-mono border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-400 font-sans block text-[10px]">تأمین‌کننده:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 font-sans">
                  {selectedInvoice.supplierTitleFa}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-sans block text-[10px]">انبار ورود:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 font-sans">
                  {selectedInvoice.targetWarehouseTitleFa}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-sans block text-[10px]">ارز و نرخ:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {selectedInvoice.currency} @ {selectedInvoice.exchangeRateToIrr.toLocaleString('fa-IR')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-sans block text-[10px]">رسید انبار صادرشده:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {selectedInvoice.inventoryDocNumber}
                </span>
              </div>
            </div>

            {/* Landed cost summary breakdown */}
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3.5 space-y-1.5">
              <span className="font-bold text-indigo-900 dark:text-indigo-200 block text-xs">
                تفکیک هزینه‌های سربار بهای تمام‌شده (Landed Costs):
              </span>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 font-mono text-[11px] text-indigo-950 dark:text-indigo-300">
                <div>حمل: {formatIrrDisplay(selectedInvoice.landedCosts.freightCostIrr, displayCurrency, { withUnit: false })}</div>
                <div>بیمه: {formatIrrDisplay(selectedInvoice.landedCosts.insuranceCostIrr, displayCurrency, { withUnit: false })}</div>
                <div>گمرک: {formatIrrDisplay(selectedInvoice.landedCosts.customsCostIrr, displayCurrency, { withUnit: false })}</div>
                <div>مالیات: {formatIrrDisplay(selectedInvoice.landedCosts.nonRefundableTaxIrr, displayCurrency, { withUnit: false })}</div>
                <div>بسته‌بندی: {formatIrrDisplay(selectedInvoice.landedCosts.packagingCostIrr, displayCurrency, { withUnit: false })}</div>
                <div className="font-black text-indigo-900 dark:text-indigo-200">
                  جمع: {formatIrrDisplay(selectedInvoice.landedCosts.totalLandedCostsIrr, displayCurrency)}
                </div>
              </div>
            </div>

            {/* Lines table */}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <thead className="bg-slate-100 dark:bg-slate-800 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">کالا</th>
                    <th className="px-3 py-2.5 text-center">تعداد</th>
                    <th className="px-3 py-2.5">قیمت پایه ({currLabel})</th>
                    <th className="px-3 py-2.5">سهم سربار واحد</th>
                    <th className="px-3 py-2.5">بهای تمام‌شده واحد</th>
                    <th className="px-3 py-2.5">شماره‌های سریال</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {selectedInvoice.lines.map((line) => (
                    <tr key={line.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-2.5 font-sans font-bold text-slate-900 dark:text-slate-100">
                        {line.itemTitleFa} ({line.itemCode})
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold">{line.quantity}</td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                        {formatIrrDisplay(line.unitPriceIrr, displayCurrency, { withUnit: false })}
                      </td>
                      <td className="px-3 py-2.5 text-indigo-600 dark:text-indigo-400 font-bold">
                        +{formatIrrDisplay(line.allocatedLandedCostPerUnitIrr, displayCurrency, { withUnit: false })}
                      </td>
                      <td className="px-3 py-2.5 font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/40">
                        {formatIrrDisplay(line.finalLandedCostPerUnitIrr, displayCurrency, { withUnit: false })}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-500">
                        {line.serialNumbers?.join(', ') || 'بدون سریال'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between pt-2 gap-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const inv = selectedInvoice;
                  setSelectedInvoice(null);
                  handleEditInvoice(inv);
                }}
                leftIcon={<Edit2 className="h-3.5 w-3.5" />}
              >
                ویرایش و بارگذاری در فرم
              </Button>

              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => setSelectedInvoice(null)}
              >
                بستن
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* MODAL 2: REGISTER PAYMENT */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <Card variant="default" padding="lg" className="w-full max-w-lg shadow-2xl">
            <form onSubmit={handleSubmitPayment} className="space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="font-black text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-emerald-600" />
                  <span>ثبت پرداخت وجه و تسویه بدهی تأمین‌کننده</span>
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {paymentInvoice && (
                <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/40 p-3.5 space-y-1 font-mono">
                  <span className="font-bold font-sans text-blue-900 dark:text-blue-200 block">
                    عطف به فاکتور خرید: {paymentInvoice.invoiceNumber}
                  </span>
                  <span className="block text-slate-700 dark:text-slate-300 font-sans">
                    تأمین‌کننده: {paymentInvoice.supplierTitleFa}
                  </span>
                  <span className="block text-amber-700 dark:text-amber-400 font-extrabold mt-1">
                    مانده بدهی این فاکتور: {formatIrrDisplay(paymentInvoice.remainingDebtIrr, displayCurrency)}
                  </span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      مبلغ پرداختی ({currLabel}):
                    </label>
                    {paymentInvoice && paymentInvoice.remainingDebtIrr > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayAmountIrr(paymentInvoice.remainingDebtIrr)}
                        className="text-[10px] text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
                      >
                        تسویه کامل مانده فاکتور
                      </button>
                    )}
                  </div>
                  <PriceInput
                    value={irrToDisplayAmount(payAmountIrr, displayCurrency)}
                    onChange={(val) => setPayAmountIrr(displayAmountToIrr(val, displayCurrency))}
                    className="w-full"
                    unit={currLabel}
                    required
                  />
                  {payAmountIrr > 0 && (
                    <p className="text-[10px] text-slate-500 mt-1 font-mono">
                      {formatCounterUnitEquivalent(payAmountIrr, displayCurrency)}
                    </p>
                  )}
                </div>

                <Select
                  label="روش پرداخت:"
                  value={payMethod}
                  onChange={(e) => {
                    const nextMethod = e.target.value as PurchasePaymentMethod;
                    setPayMethod(nextMethod);
                    const banks = foundationData.bankAccounts || [];
                    const cashes = foundationData.cashBoxes || [];
                    if (nextMethod === 'CASH' && cashes.length > 0 && !paySourceSelection.startsWith('CASH:')) {
                      setPaySourceSelection(`CASH:${cashes[0].id}`);
                    } else if (nextMethod !== 'CASH' && banks.length > 0 && paySourceSelection.startsWith('CASH:')) {
                      setPaySourceSelection(`BANK:${banks[0].id}`);
                    }
                  }}
                >
                  <option value="SATNA_PAYA">حواله ساتنا / پایا</option>
                  <option value="BANK_TRANSFER">حواله کارت به کارت / حساب</option>
                  <option value="CHEQUE">چک صیادی بانکی</option>
                  <option value="POS">کارتخوان / پوز</option>
                  <option value="CASH">نقد و صندوق</option>
                </Select>

                <JalaliDatePicker
                  label={payMethod === 'CHEQUE' ? 'تاریخ پرداخت / صدور چک:' : 'تاریخ پرداخت:'}
                  value={payDateJalali}
                  onChange={(val) => setPayDateJalali(val)}
                />

                {payMethod === 'CHEQUE' ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2.5">
                    <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      ثبت چک صیادی نیازی به بررسی موجودی بانک ندارد و مبلغ آن بلافاصله از بدهی فاکتور و حساب تأمین‌کننده کسر می‌شود.
                    </div>
                    <JalaliDatePicker
                      label="تاریخ سررسید چک:"
                      value={payChequeDueDateJalali}
                      onChange={(val) => setPayChequeDueDateJalali(val)}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        label="نام بانک صادرکننده (اختیاری):"
                        type="text"
                        value={payChequeBankName}
                        onChange={(e) => setPayChequeBankName(e.target.value)}
                        placeholder="مثلاً: بانک ملت"
                      />
                      <Input
                        label="شماره حساب (اختیاری):"
                        type="text"
                        dir="ltr"
                        value={payChequeAccountNumber}
                        onChange={(e) => setPayChequeAccountNumber(e.target.value)}
                        placeholder="مثلاً: 1234567890"
                        className="font-mono"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        بانک / حساب مبدا پرداخت ({(foundationData.bankAccounts || []).length} بانک، {(foundationData.cashBoxes || []).length} صندوق):
                      </label>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setQuickMasterType('BANK_ACCOUNT')}
                          className="text-[10px] text-indigo-600 dark:text-indigo-400 p-0.5 h-5"
                        >
                          + بانک
                        </Button>
                        <span className="text-slate-300">|</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setQuickMasterType('CASH_BOX')}
                          className="text-[10px] text-amber-600 dark:text-amber-400 p-0.5 h-5"
                        >
                          + صندوق
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0">
                        <Select
                          value={paySourceSelection}
                          onChange={(e) => setPaySourceSelection(e.target.value)}
                          required
                        >
                          {(foundationData.bankAccounts || []).length > 0 && (
                            <optgroup label="حساب‌های بانکی">
                              {(foundationData.bankAccounts || []).map((b) => (
                                <option key={`bank-${b.id}`} value={`BANK:${b.id}`}>
                                  🏦 {b.bankNameFa} — {b.accountNumber} (موجودی: {formatIrrDisplay(b.balanceIrr || 0, displayCurrency, { shortUnit: true })})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {(foundationData.cashBoxes || []).length > 0 && (
                            <optgroup label="صندوق‌های نقد">
                              {(foundationData.cashBoxes || []).map((c) => (
                                <option key={`cash-${c.id}`} value={`CASH:${c.id}`}>
                                  💵 صندوق {c.titleFa} ({c.boxCode}) (موجودی: {formatIrrDisplay(c.balanceIrr || 0, displayCurrency, { shortUnit: true })})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <option value="CUSTOM">ورود دستی نام بانک / حساب دیگر...</option>
                        </Select>
                      </div>
                      <QuickAddButton
                        onClick={() => setQuickMasterType(payMethod === 'CASH' ? 'CASH_BOX' : 'BANK_ACCOUNT')}
                        title="افزودن حساب بانکی یا صندوق جدید"
                      />
                    </div>
                    {paySourceSelection === 'CUSTOM' && (
                      <Input
                        type="text"
                        value={payCustomSource}
                        onChange={(e) => setPayCustomSource(e.target.value)}
                        placeholder="نام بانک یا شماره حساب پرداختی را بنویسید..."
                        required
                      />
                    )}
                  </div>
                )}

                <Input
                  label={payMethod === 'CHEQUE' ? 'شماره صیادی ۱۶ رقمی (اختیاری):' : 'شماره پیگیری / فیش:'}
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder={payMethod === 'CHEQUE' ? 'در صورت خالی بودن خودکار ثبت می‌شود' : 'مثلاً PAYA-991823'}
                  className="font-mono"
                  required={payMethod !== 'CHEQUE'}
                />

                <Input
                  label="توضیحات و بابت (اختیاری):"
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="توضیحات تکمیلی سند پرداخت"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsPaymentModalOpen(false)}
                >
                  انصراف
                </Button>
                <Button
                  type="submit"
                  variant="success"
                  size="md"
                  isLoading={submitting}
                >
                  ثبت قطعی پرداخت
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* EXCEL IMPORT PREVIEW MODAL */}
      {excelImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <Card variant="default" padding="lg" className="w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-blue-600" />
                <h3 className="font-black text-sm text-slate-900 dark:text-slate-100">
                  پیش‌نمایش ورود فاکتورهای خرید از اکسل ({excelImportInvoices.length.toLocaleString('fa-IR')} فاکتور)
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setExcelImportModalOpen(false)}
                className="h-8 w-8 p-0"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-3 flex flex-wrap items-center justify-between gap-2 text-blue-900 dark:text-blue-200">
              <span>واحد مبالغ تشخیص‌داده‌شده در فایل اکسل: <strong>{excelDetectedUnit}</strong> (تبدیل خودکار به سیستم انجام شد)</span>
              <span className="font-mono font-bold">
                جمع کل: {formatIrrDisplay(excelImportInvoices.reduce((s, i) => s + i.previewTotalIrr, 0), displayCurrency)}
              </span>
            </div>

            {excelImportErrors.length > 0 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-bold">هشدارهای خواندن فایل اکسل:</div>
                {excelImportErrors.slice(0, 5).map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2">شماره فاکتور مبدأ</th>
                    <th className="px-3 py-2">تأمین‌کننده</th>
                    <th className="px-3 py-2">تاریخ</th>
                    <th className="px-3 py-2 text-center">تعداد ردیف</th>
                    <th className="px-3 py-2">مبلغ ({currLabel})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {excelImportInvoices.slice(0, 12).map((inv, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-bold text-blue-700 dark:text-blue-400">{inv.invoiceNumber || `ردیف ${idx + 1}`}</td>
                      <td className="px-3 py-2 font-sans font-bold">{inv.supplierName}</td>
                      <td className="px-3 py-2">{inv.dateJalali}</td>
                      <td className="px-3 py-2 text-center">{inv.lines.length}</td>
                      <td className="px-3 py-2 font-bold">{formatIrrDisplay(inv.previewTotalIrr, displayCurrency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-200 dark:border-slate-700">
              <label className="flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={excelSkipDuplicates}
                  onChange={(e) => setExcelSkipDuplicates(e.target.checked)}
                />
                <span>رد کردن فاکتورهای تکراری (در صورت وجود شماره فاکتور مشابه در سیستم)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={excelRecordTreasury}
                  onChange={(e) => setExcelRecordTreasury(e.target.checked)}
                />
                <span>کسر همزمان مبالغ پرداخت‌شده از موجودی حساب بانکی در خزانه</span>
              </label>

              {excelRecordTreasury && (foundationData.bankAccounts || []).length > 0 && (
                <div className="pt-1">
                  <Select
                    label="حساب بانکی مبدا پرداخت:"
                    value={excelSourceBankId}
                    onChange={(e) => setExcelSourceBankId(Number(e.target.value))}
                  >
                    {(foundationData.bankAccounts || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankNameFa} — {b.accountNumber} ({formatIrrDisplay(b.balanceIrr || 0, displayCurrency)})
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="outline" size="md" onClick={() => setExcelImportModalOpen(false)}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                isLoading={isImportingExcel}
                onClick={handleConfirmPurchaseExcelImport}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                ثبت نهایی {excelImportInvoices.length.toLocaleString('fa-IR')} فاکتور خرید در سیستم
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* QUICK MASTER CREATION MODAL */}
      <QuickMasterModal
        isOpen={quickMasterType !== null}
        onClose={() => setQuickMasterType(null)}
        type={quickMasterType || 'PARTY'}
        defaultPartyRole={quickMasterRole}
        enableInstallersRole={enableInstallersRole}
        displayCurrency={displayCurrency}
        onSuccess={(result) => {
          if (result.type === 'PARTY') {
            setFormSupplierId(result.id);
          } else if (result.type === 'WAREHOUSE') {
            setFormWarehouseId(result.id);
          } else if (result.type === 'BANK_ACCOUNT') {
            setPaySourceSelection(`BANK:${result.id}`);
          } else if (result.type === 'CASH_BOX') {
            setPaySourceSelection(`CASH:${result.id}`);
          }
          setActionSuccess(`«${result.title}» با موفقیت ثبت و بلافاصله انتخاب گردید.`);
        }}
        onRefresh={onRefresh}
      />

      {/* QUICK CREATE NEW ITEM MODAL */}
      <QuickCreateItemModal
        isOpen={isQuickCreateItemOpen}
        initialTitle={quickCreateItemSeed}
        defaultWarehouseId={formWarehouseId}
        foundationData={foundationData}
        displayCurrency={displayCurrency}
        onClose={() => {
          setIsQuickCreateItemOpen(false);
          setQuickCreateTargetLineIdx(null);
        }}
        onCreated={async (newItem) => {
          const defaultPrice =
            formCurrency === 'IRR'
              ? Number(newItem.purchasePriceIrr || 0)
              : formExchangeRate > 0
              ? Number(((newItem.purchasePriceIrr || 0) / formExchangeRate).toFixed(2))
              : 0;
          if (quickCreateTargetLineIdx !== null) {
            setInvoiceLines((prev) =>
              prev.map((row, idx) =>
                idx === quickCreateTargetLineIdx
                  ? { ...row, itemId: newItem.id, unitPriceForeign: defaultPrice }
                  : row
              )
            );
          } else {
            handleQuickAddPurchaseItem(newItem);
          }
          setPurchaseItemSearch('');
          setActionSuccess(`کالای جدید «${newItem.titleFa}» تعریف و به فاکتور خرید اضافه شد.`);
          await onRefresh();
        }}
      />

      {/* CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={invoiceToDelete !== null}
        title="تایید حذف فاکتور خرید"
        message={`آیا از حذف دائمی فاکتور خرید «${invoiceToDelete?.invoiceNumber}» اطمینان دارید؟`}
        details={`این عملیات کالاها را از انبار خارج و مانده حساب تأمین‌کننده را تعدیل خواهد کرد.\nمبلغ فاکتور: ${formatIrrDisplay(invoiceToDelete?.totalInvoicePayableToSupplierIrr || 0, displayCurrency)}`}
        errorMessage={deleteError}
        confirmText="حذف فاکتور خرید"
        cancelText="انصراف"
        isLoading={isDeletingInvoice}
        isDestructive={true}
        onConfirm={handleConfirmDeleteInvoice}
        onClose={() => {
          setInvoiceToDelete(null);
          setDeleteError(null);
        }}
      />

      {hoveredDebtPopup && (
        <div
          className={`fixed z-[100] pointer-events-none w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 text-right ${
            hoveredDebtPopup.placeBelow ? '' : '-translate-y-full'
          }`}
          style={{
            top: hoveredDebtPopup.top,
            left: hoveredDebtPopup.left,
          }}
        >
          {renderSupplierDebtCard(hoveredDebtPopup.party)}
        </div>
      )}
      <ItemPriceHistoryContextMenu
        menu={priceHistoryMenu}
        onClose={() => setPriceHistoryMenu(null)}
        items={foundationData.items || []}
        salesInvoices={foundationData.salesInvoices || []}
        purchaseInvoices={invoices}
        displayCurrency={displayCurrency}
      />
    </div>
  );
}
