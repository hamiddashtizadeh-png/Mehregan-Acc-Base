import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ShoppingCart,
  Zap,
  FileText,
  RotateCcw,
  Search,
  Plus,
  Trash2,
  Printer,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  ArrowRightLeft,
  Barcode,
  CreditCard,
  DollarSign,
  UserCheck,
  Building2,
  Package,
  Layers,
  ChevronDown,
  X,
  Eye,
  TrendingUp,
  Receipt,
  FileCheck,
  Download,
  FileSpreadsheet,
  Monitor,
  Coins,
  Percent,
  Tag,
  LayoutGrid,
  Sparkles,
  Scale,
  Wrench,
  Edit2,
  SlidersHorizontal,
  EyeOff,
  Flame,
  ClipboardPaste,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../utils/exportUtils';
import { InvoiceTabsBar, InvoiceTabChip } from './InvoiceTabsBar';
import {
  exportSalesInvoicesForTransfer,
  downloadSalesExcelTemplate,
  parseSalesInvoicesExcelFile,
  ImportedSalesInvoicePayload,
} from '../utils/invoiceExcelUtils';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
} from '../utils/currencyUtils';
import { getTodayJalali, diffJalaliDays, normalizeJalaliDateString } from '../utils/jalaliDate';
import {
  ItemPriceHistoryContextMenu,
  ItemPriceHistoryMenuState,
} from './shared/ItemPriceHistoryContextMenu';
import {
  printHtmlContent,
  downloadInvoiceHtml,
  buildPrintHeaderHtml,
  buildPrintFooterHtml,
} from '../utils/printUtils';
import {
  buildBankInfoPrintHtml,
  escapePrintHtml,
  loadInvoicePrintTemplate,
} from '../utils/printTemplateSettings';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { PriceInput } from './PriceInput';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { GoldDualLedgerView } from './GoldDualLedgerView';
import {
  PARTY_ACTION_EVENT,
  PartyActionPayload,
  consumePendingPartyAction,
  OPEN_PARTY_PROFILE_EVENT,
} from '../utils/partyActionBridge';
import { WorkspaceTab } from './layout/types';
import { ReturnToPartyBanner } from './shared/ReturnToPartyBanner';
import { MehreganTiandyPrintLogo, getMehreganTiandyLogoHtml } from './MehreganTiandyPrintLogo';
import {
  FoundationDataResponse,
  SalesInvoiceRecord,
  SalesProformaRecord,
  SalesReturnRecord,
  SalesReceiptRecord,
  SalesPaymentMethod,
  SalesSplitPaymentPayload,
  ItemRecord,
  ItemSerialRecord,
  WarehouseRecord,
  PartyRecord,
  resolveIndustryUiLabels,
} from '../types/foundation';

import { useColumnResizable } from '../hooks/useColumnResizable';
import { ResizableTh } from './ui/ResizableTh';
import {
  Button,
  Card,
  Badge,
  StatCard,
  QuantityStepper,
  Modal,
  CollapsibleReportSummary,
  FeedbackDialog,
} from './ui';
import { CustomerSelector } from './sales/CustomerSelector';
import { InvoiceItemCard } from './sales/InvoiceItemCard';
import { InvoiceSummaryPanel } from './sales/InvoiceSummaryPanel';
import { ParkedCartsBar, ParkedPosCart } from './sales/ParkedCartsBar';
import { SmartPasteOrderModal } from './sales/SmartPasteOrderModal';
import { calcSplitPaymentTotalIrr } from './sales/SplitPaymentPanel';
import { showToast } from './ui/ToastProvider';

const PARKED_CARTS_STORAGE_KEY = 'mehregan_pos_parked_carts_v1';

function createEmptySplitPayment(): SalesSplitPaymentPayload {
  return {
    cashAmountIrr: 0,
    posAmountIrr: 0,
    posTrackingRef: '',
    bankTransferAmountIrr: 0,
    bankTransferRef: '',
    cheques: [],
  };
}

interface SalesManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

type SalesSubTab = 'QUICK_POS' | 'INVOICES' | 'PROFORMAS' | 'RETURNS' | 'GOLD_COLLEAGUE';

interface CartLine {
  itemId: number;
  itemCode: string;
  itemTitleFa: string;
  unitNameFa: string;
  isSerialized: boolean;
  quantity: number;
  unitPriceIrr: number;
  discountIrr: number;
  vatAmountIrr: number;
  selectedSerials: string[];
  isService?: boolean;
  skipInventoryMovement?: boolean;
  installerId?: number | null;
  installerTitleFa?: string | null;
  installerWageIrr?: number;
  additionalExpensesIrr?: number;
}

export const SalesManagementView: React.FC<SalesManagementViewProps> = ({
  foundationData,
  onRefresh,
  onNavigateTab,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const [activeSubTab, setActiveSubTab] = useState<SalesSubTab>('QUICK_POS');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState(false);

  // Excel Transfer Import States
  const salesExcelInputRef = useRef<HTMLInputElement>(null);
  const [salesExcelImportModalOpen, setSalesExcelImportModalOpen] = useState(false);
  const [salesExcelImportInvoices, setSalesExcelImportInvoices] = useState<ImportedSalesInvoicePayload[]>([]);
  const [salesExcelImportErrors, setSalesExcelImportErrors] = useState<string[]>([]);
  const [salesExcelDetectedUnit, setSalesExcelDetectedUnit] = useState<string>('تومان');
  const [salesExcelSkipDuplicates, setSalesExcelSkipDuplicates] = useState(true);
  const [salesExcelSkipInventory, setSalesExcelSkipInventory] = useState(false);
  const [salesExcelRecordTreasury, setSalesExcelRecordTreasury] = useState(false);
  const [salesExcelBankId, setSalesExcelBankId] = useState<number>(foundationData.bankAccounts?.[0]?.id || 0);
  const [isImportingSalesExcel, setIsImportingSalesExcel] = useState(false);

  // Resizable Columns Hooks
  const { columnWidths: invColWidths, startResizing: startInvResize } = useColumnResizable({
    invoiceNumber: 130,
    saleType: 110,
    customer: 160,
    date: 100,
    total: 130,
    cogs: 130,
    paid: 120,
    debt: 120,
    docNum: 110,
    status: 100,
    actions: 120,
  });

  const { columnWidths: pfColWidths, startResizing: startPfResize } = useColumnResizable({
    proformaNumber: 140,
    customer: 180,
    date: 110,
    validUntil: 110,
    total: 140,
    status: 120,
    actions: 150,
  });

  const { columnWidths: retColWidths, startResizing: startRetResize } = useColumnResizable({
    returnNumber: 140,
    invoiceNumber: 130,
    customer: 170,
    warehouse: 140,
    date: 100,
    total: 140,
    docNum: 120,
    status: 120,
  });

  const DEFAULT_CART_COL_WIDTHS = useMemo(
    () => ({
      rowNum: 38,
      item: 196,
      unit: 58,
      qty: 106,
      unitPrice: 164,
      discount: 104,
      lineTotal: 134,
      actions: 44,
    }),
    []
  );
  const {
    columnWidths: cartColWidths,
    startResizing: startCartResize,
    setColumnWidths: setCartColWidths,
    resetWidths: resetCartWidths,
  } = useColumnResizable(DEFAULT_CART_COL_WIDTHS, {
    storageKey: 'mehregan_sales_cart_col_widths_v2',
    minWidth: 38,
    maxWidth: 520,
  });
  const DEFAULT_CART_VISIBLE_COLS = useMemo(
    () => ({
      rowNum: true,
      itemCodeMeta: true,
      unit: true,
      discount: true,
    }),
    []
  );
  const [cartVisibleCols, setCartVisibleCols] = useState<{
    rowNum: boolean;
    itemCodeMeta: boolean;
    unit: boolean;
    discount: boolean;
  }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('mehregan_sales_cart_visible_cols_v1');
        if (raw) {
          return {
            rowNum: true,
            itemCodeMeta: true,
            unit: true,
            discount: true,
            ...JSON.parse(raw),
          };
        }
      } catch {
        // ignore
      }
    }
    return {
      rowNum: true,
      itemCodeMeta: true,
      unit: true,
      discount: true,
    };
  });
  const [showCartColumnSettings, setShowCartColumnSettings] = useState(false);

  const toggleCartColumn = (key: keyof typeof cartVisibleCols) => {
    setCartVisibleCols((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('mehregan_sales_cart_visible_cols_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  // Industry Profile Context from actual foundationData
  const industryProfile = foundationData.industryProfile;
  const profileCode = industryProfile?.code || 'CCTV_SECURITY';
  const uiLabels = resolveIndustryUiLabels(industryProfile);

  // Lists from foundationData
  const salesInvoices = foundationData.salesInvoices || [];
  const salesProformas = foundationData.salesProformas || [];
  const salesReturns = foundationData.salesReturns || [];
  const items = foundationData.items || [];
  const warehouses = foundationData.warehouses || [];
  const parties = foundationData.parties || [];

  const customers = useMemo(
    () => parties.filter((p) => p.roles?.includes('CUSTOMER') || p.primaryType === 'CUSTOMER'),
    [parties]
  );

  const walkInCustomer = useMemo(
    () => customers.find((c) => c.partyCode === 'PRT-10000') || customers[0] || null,
    [customers]
  );

  // --------------------------------------------------------------------------
  // QUICK POS STATE
  // --------------------------------------------------------------------------
  const [posWarehouseId, setPosWarehouseId] = useState<number>(warehouses[0]?.id || 1);
  const [posCustomerId, setPosCustomerId] = useState<number>(walkInCustomer?.id || 1);
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [selectedSearchIndex, setSelectedSearchIndex] = useState<number>(0);
  const [cartLines, setCartLines] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<SalesPaymentMethod>('POS');
  const [posPaidAmount, setPosPaidAmount] = useState<number>(0);
  const [posTerminalName, setPosTerminalName] = useState('کارتخوان مرکزی صندوق');
  const [posTrackingRef, setPosTrackingRef] = useState('');
  const [posNotes, setPosNotes] = useState('');
  const [posDateJalali, setPosDateJalali] = useState<string>(() => getTodayJalali());
  const [posSalespersonId, setPosSalespersonId] = useState<number | null>(null);
  const [isSubmittingPos, setIsSubmittingPos] = useState(false);
  const [splitPaymentEnabled, setSplitPaymentEnabled] = useState(false);
  const [splitPaymentValue, setSplitPaymentValue] = useState<SalesSplitPaymentPayload>(() =>
    createEmptySplitPayment()
  );
  const [showSmartPasteModal, setShowSmartPasteModal] = useState(false);
  const [smartPasteInitialText, setSmartPasteInitialText] = useState<string>('');
  const [showPaymentConfirmModal, setShowPaymentConfirmModal] = useState(false);
  const [priceHistoryMenu, setPriceHistoryMenu] = useState<ItemPriceHistoryMenuState | null>(null);
  const openItemPriceHistoryMenu = (e: React.MouseEvent, itemId: number) => {
    if (!itemId || itemId <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    setPriceHistoryMenu({ itemId, x: e.clientX, y: e.clientY });
  };
  const salesInvoicesRef = useRef(salesInvoices);
  salesInvoicesRef.current = salesInvoices;
  const lastEditLoadedTotalRef = useRef<number | null>(null);
  const [parkedCarts, setParkedCarts] = useState<ParkedPosCart[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(PARKED_CARTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [editingSalesInvoice, setEditingSalesInvoice] = useState<{
    id: number;
    invoiceNumber: string;
    dateJalali?: string;
    dueDateJalali?: string;
    saleType?: 'STANDARD_SALE' | 'QUICK_POS_SALE' | 'PROFORMA_CONVERTED';
  } | null>(null);
  const skipAutoPaidSyncRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PARKED_CARTS_STORAGE_KEY, JSON.stringify(parkedCarts));
    } catch {
      // ignore storage quota errors
    }
  }, [parkedCarts]);

  // Proforma Stock Reservation & Follow-Up Reminder States
  const [proformaFollowUpDays, setProformaFollowUpDays] = useState<number>(3);
  const [onlyFollowUpProformas, setOnlyFollowUpProformas] = useState<boolean>(false);

  // Sales Invoices Saved Views & Live Split View States
  const [invoiceSavedView, setInvoiceSavedView] = useState<'ALL' | 'TODAY' | 'TODAY_CREDIT' | 'UNPAID'>('ALL');
  const [splitInvoiceId, setSplitInvoiceId] = useState<number | null>(null);

  const todaySalesJalali = getTodayJalali();
  const displayedSalesInvoices = useMemo(() => {
    if (invoiceSavedView === 'ALL') return salesInvoices;
    return salesInvoices.filter((inv) => {
      if (invoiceSavedView === 'TODAY') return inv.dateJalali === todaySalesJalali;
      if (invoiceSavedView === 'TODAY_CREDIT') {
        return inv.dateJalali === todaySalesJalali && inv.status !== 'CANCELLED' && Number(inv.remainingBalanceIrr || 0) > 0;
      }
      if (invoiceSavedView === 'UNPAID') {
        return inv.status !== 'CANCELLED' && Number(inv.remainingBalanceIrr || 0) > 0;
      }
      return true;
    });
  }, [salesInvoices, invoiceSavedView, todaySalesJalali]);

  const activeSplitInvoice = useMemo(
    () => displayedSalesInvoices.find((inv) => inv.id === splitInvoiceId) || null,
    [displayedSalesInvoices, splitInvoiceId]
  );

  const reservedQtyByItemId = useMemo(() => {
    const map = new Map<number, number>();
    for (const pf of salesProformas) {
      if (pf.status !== 'DRAFT' && pf.status !== 'APPROVED') continue;
      for (const line of pf.lines || []) {
        const itemId = Number(line.itemId);
        const qty = Number(line.quantity || 0);
        if (itemId > 0 && qty > 0) {
          map.set(itemId, (map.get(itemId) || 0) + qty);
        }
      }
    }
    return map;
  }, [salesProformas]);

  const proformaAgeById = useMemo(() => {
    const today = getTodayJalali();
    const map = new Map<number, number>();
    for (const pf of salesProformas) {
      const days = diffJalaliDays(pf.dateJalali, today);
      map.set(pf.id, days !== null && days >= 0 ? days : 0);
    }
    return map;
  }, [salesProformas]);

  const openFollowUpProformas = useMemo(() => {
    return salesProformas
      .filter((pf) => pf.status !== 'CONVERTED' && pf.status !== 'EXPIRED' && pf.status !== 'REJECTED')
      .map((pf) => ({ ...pf, ageDays: proformaAgeById.get(pf.id) ?? 0 }))
      .filter((pf) => pf.ageDays >= proformaFollowUpDays);
  }, [salesProformas, proformaAgeById, proformaFollowUpDays]);

  const displayedProformas = useMemo(() => {
    if (!onlyFollowUpProformas) return salesProformas;
    const ids = new Set(openFollowUpProformas.map((pf) => pf.id));
    return salesProformas.filter((pf) => ids.has(pf.id));
  }, [salesProformas, onlyFollowUpProformas, openFollowUpProformas]);

  // Service Line & Merge Service Order States
  const [mergedServiceTicketIds, setMergedServiceTicketIds] = useState<number[]>([]);
  const [mergedInstallationJobIds, setMergedInstallationJobIds] = useState<number[]>([]);
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [serviceLineTitle, setServiceLineTitle] = useState('اجرت نصب، راه‌اندازی و تنظیمات');
  const [serviceLineFeeIrr, setServiceLineFeeIrr] = useState<number>(0);
  const [serviceLineAdditionalExpIrr, setServiceLineAdditionalExpIrr] = useState<number>(0);
  const [serviceLineInstallerId, setServiceLineInstallerId] = useState<string>('');
  const [serviceLineInstallerWageIrr, setServiceLineInstallerWageIrr] = useState<number>(0);
  const [serviceWageManuallyEdited, setServiceWageManuallyEdited] = useState<boolean>(false);

  const [showMergeServiceModal, setShowMergeServiceModal] = useState(false);
  const [mergeCustomerOnly, setMergeCustomerOnly] = useState<boolean>(false);
  const [selectedMergeTicketIds, setSelectedMergeTicketIds] = useState<number[]>([]);
  const [selectedMergeJobIds, setSelectedMergeJobIds] = useState<number[]>([]);
  const [mergeFallbackInstallerId, setMergeFallbackInstallerId] = useState<string>('');
  const [showQuickInstallerBar, setShowQuickInstallerBar] = useState<boolean>(false);
  const [quickInstId, setQuickInstId] = useState<string>('');
  const [quickInstTitle, setQuickInstTitle] = useState<string>('اجرت نصب و خدمات فنی');
  const [quickInstAmountIrr, setQuickInstAmountIrr] = useState<number>(0);

  const installers = useMemo(
    () => parties.filter((p) => p.roles?.includes('INSTALLER') || p.primaryType === 'INSTALLER'),
    [parties]
  );

  const openServiceTickets = useMemo(
    () => (foundationData.serviceJobTickets || []).filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && !t.invoiceId),
    [foundationData.serviceJobTickets]
  );

  const openInstallationJobs = useMemo(
    () => (foundationData.installationJobs || []).filter((j) => j.status !== 'COMPLETED' && j.status !== 'CANCELLED' && !j.salesInvoiceId),
    [foundationData.installationJobs]
  );

  const openServiceOrdersCount = openServiceTickets.length + openInstallationJobs.length;

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const focusTimerRef = useRef<NodeJS.Timeout | number | null>(null);
  const activeSubTabRef = useRef(activeSubTab);

  // Modal States
  const [selectedInvoiceForView, setSelectedInvoiceForView] = useState<SalesInvoiceRecord | null>(null);
  const [printMode, setPrintMode] = useState<'A4' | 'POS_RECEIPT' | 'FAST_SIMPLE'>('FAST_SIMPLE');
  const [showPrintModal, setShowPrintModal] = useState(false);

  const [serialPickerLineIndex, setSerialPickerLineIndex] = useState<number | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState<SalesInvoiceRecord | null>(null);
  const [showReturnModal, setShowReturnModal] = useState<SalesInvoiceRecord | null>(null);
  const [showProformaModal, setShowProformaModal] = useState(false);
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [quickMasterDefaultRole, setQuickMasterDefaultRole] = useState<'CUSTOMER' | 'SUPPLIER' | 'INSTALLER' | 'OTHER'>('CUSTOMER');

  // Return Form State
  const [returnWarehouseId, setReturnWarehouseId] = useState<number>(warehouses[0]?.id || 1);
  const [returnLines, setReturnLines] = useState<
    Array<{ itemId: number; quantity: number; unitRefundIrr: number; serialNumbers: string[]; reasonFa: string }>
  >([]);

  // Receipt Form State
  const [receiptAmount, setReceiptAmount] = useState<number>(0);
  const [receiptMethod, setReceiptMethod] = useState<SalesPaymentMethod>('POS');
  const [receiptBank, setReceiptBank] = useState('کارتخوان سامان - صندوق');
  const [receiptRef, setReceiptRef] = useState('');

  // Proforma Form State
  const [proformaCustomerId, setProformaCustomerId] = useState<number>(customers[0]?.id || 1);
  const [proformaLines, setProformaLines] = useState<
    Array<{ itemId: number; quantity: number; unitPriceIrr: number; discountIrr: number; vatAmountIrr: number }>
  >([]);

  // Retail POS UX State (Phase 4: General Retail)
  const [showCatalogShortcuts, setShowCatalogShortcuts] = useState<boolean>(false);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [posDiscountInputToman, setPosDiscountInputToman] = useState<number>(0);
  const [showInstantProfit, setShowInstantProfit] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('mehregan_sales_show_profit_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  const handleToggleInstantProfit = () => {
    setShowInstantProfit((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('mehregan_sales_show_profit_v1', next ? '1' : '0');
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  // Auto-fill default paid amount when cart total changes
  const cartGrossSubtotal = useMemo(
    () => cartLines.reduce((acc, l) => acc + l.unitPriceIrr * l.quantity, 0),
    [cartLines]
  );
  const cartTotalDiscount = useMemo(
    () => cartLines.reduce((acc, l) => acc + (l.discountIrr || 0) * l.quantity, 0),
    [cartLines]
  );
  const cartSubtotal = Math.max(0, cartGrossSubtotal - cartTotalDiscount);
  const cartVatTotal = useMemo(
    () => cartLines.reduce((acc, l) => acc + (l.vatAmountIrr || 0), 0),
    [cartLines]
  );
  const cartTotalPayable = Math.max(0, cartSubtotal + cartVatTotal);

  // Live Instant Product Profit (EXCLUDES all installation & service lines)
  const cartInstantProfitMeta = useMemo(() => {
    let productRevenueIrr = 0;
    let productCostIrr = 0;
    let missingCostCount = 0;
    for (const l of cartLines) {
      const isInstallOrService =
        Boolean(l.isService) ||
        Boolean(l.skipInventoryMovement) ||
        l.itemCode === 'SVC-INST' ||
        Boolean(l.installerId) ||
        l.itemId <= 0;
      if (isInstallOrService) continue;
      const lineRev = Math.max(0, (Number(l.unitPriceIrr) - Number(l.discountIrr || 0)) * Number(l.quantity || 0));
      const matchedItem = items.find((it) => it.id === l.itemId);
      const unitCost = Number(matchedItem?.purchasePriceIrr || 0);
      if (unitCost <= 0) missingCostCount += 1;
      productRevenueIrr += lineRev;
      productCostIrr += unitCost * Number(l.quantity || 0);
    }
    const profitIrr = productRevenueIrr - productCostIrr;
    const marginPct = productRevenueIrr > 0 ? Math.round((profitIrr / productRevenueIrr) * 100) : 0;
    return {
      productRevenueIrr,
      productCostIrr,
      profitIrr,
      marginPct,
      missingCostCount,
    };
  }, [cartLines, items]);

  // Last recorded sale price for each item to the currently selected customer
  const lastCustomerItemPrices = useMemo(() => {
    const map = new Map<number, { unitPriceIrr: number; dateJalali: string; invoiceNumber: string }>();
    if (!posCustomerId || salesInvoices.length === 0) return map;
    const sorted = [...salesInvoices]
      .filter((inv) => inv.customerId === posCustomerId && inv.status !== 'CANCELLED')
      .sort((a, b) => (b.id || 0) - (a.id || 0));
    for (const inv of sorted) {
      for (const l of inv.lines || []) {
        if (!l.itemId || l.itemId <= 0 || l.isService) continue;
        const unitPrice = Number(l.unitPriceIrr || 0);
        if (unitPrice <= 0) continue;
        if (!map.has(l.itemId)) {
          map.set(l.itemId, {
            unitPriceIrr: unitPrice,
            dateJalali: inv.dateJalali || '',
            invoiceNumber: inv.invoiceNumber || '',
          });
        }
      }
    }
    return map;
  }, [salesInvoices, posCustomerId]);

  const calcInvoiceProductProfit = (inv: SalesInvoiceRecord) => {
    let productRevenueIrr = 0;
    let productCostIrr = 0;
    let missingCostCount = 0;
    for (const l of inv.lines || []) {
      const isInstallOrService =
        Boolean(l.isService) || l.itemCode === 'SVC-INST' || Boolean(l.installationJobId) || l.itemId <= 0;
      if (isInstallOrService) continue;
      const lineRev = Math.max(0, (Number(l.unitPriceIrr) - Number(l.discountIrr || 0)) * Number(l.quantity || 0));
      const matchedItem = items.find((it) => it.id === l.itemId);
      const lineCost =
        Number(l.totalCogsIrr) > 0
          ? Number(l.totalCogsIrr)
          : Number(matchedItem?.purchasePriceIrr || 0) * Number(l.quantity || 0);
      if (lineCost <= 0) missingCostCount += 1;
      productRevenueIrr += lineRev;
      productCostIrr += lineCost;
    }
    const profitIrr = productRevenueIrr - productCostIrr;
    const marginPct = productRevenueIrr > 0 ? Math.round((profitIrr / productRevenueIrr) * 100) : 0;
    return { profitIrr, marginPct, missingCostCount };
  };

  // Change and Customer Debt Calculations
  const posChangeToReturnIrr = Math.max(0, posPaidAmount - cartTotalPayable);
  const posRemainingDebtIrr = Math.max(0, cartTotalPayable - posPaidAmount);

  useEffect(() => {
    if (customers.length > 0 && !customers.some((c) => c.id === posCustomerId)) {
      setPosCustomerId(walkInCustomer?.id || customers[0].id);
    }
  }, [customers, walkInCustomer, posCustomerId]);

  useEffect(() => {
    if (warehouses.length > 0 && !warehouses.some((w) => w.id === posWarehouseId)) {
      setPosWarehouseId(warehouses[0].id);
    }
  }, [warehouses, posWarehouseId]);

  const handleSelectPaymentMethod = (method: SalesPaymentMethod) => {
    setPaymentMethod(method);
    if (method === 'CREDIT') {
      setPosPaidAmount(0);
    } else {
      setPosPaidAmount(cartTotalPayable);
    }
  };

  useEffect(() => {
    if (skipAutoPaidSyncRef.current) {
      skipAutoPaidSyncRef.current = false;
      return;
    }
    if (editingSalesInvoice) {
      return;
    }
    if (lastEditLoadedTotalRef.current !== null && lastEditLoadedTotalRef.current === cartTotalPayable) {
      return;
    }
    lastEditLoadedTotalRef.current = null;
    if (paymentMethod !== 'CREDIT') {
      setPosPaidAmount(cartTotalPayable);
    }
  }, [cartTotalPayable, paymentMethod, editingSalesInvoice]);

  const normalizeSalesSearchToken = (text: string) => {
    const faDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arDigits = '٠١٢٣٤٥٦٧٨٩';
    let out = (text || '').trim().toLowerCase();
    for (let i = 0; i < 10; i++) {
      out = out.replace(new RegExp(faDigits[i], 'g'), String(i)).replace(new RegExp(arDigits[i], 'g'), String(i));
    }
    return out.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ');
  };

  const getSalesItemStockMeta = (item: ItemRecord) => {
    const totalStock = Number(item.totalStock ?? item.inventoryOnHand ?? 0);
    const hasWhStock =
      Boolean(item.warehouseStocks) &&
      Object.prototype.hasOwnProperty.call(item.warehouseStocks, posWarehouseId);
    const warehouseStock = hasWhStock ? Number(item.warehouseStocks![posWarehouseId] ?? 0) : null;
    const activeStock = warehouseStock !== null ? warehouseStock : totalStock;
    const reservedQty = reservedQtyByItemId.get(item.id) || 0;
    const availableAfterReserve = Math.max(0, activeStock - reservedQty);
    const minAlert = Number(item.minStockAlert || 0);
    const unit = item.unitNameFa || 'عدد';
    const isZero = activeStock <= 0;
    const isLow = !isZero && activeStock <= minAlert;
    return { totalStock, warehouseStock, activeStock, reservedQty, availableAfterReserve, unit, isZero, isLow };
  };

  // Search Items Filter: Prioritizes exact barcode matches to the very top
  const filteredSearchItems = useMemo(() => {
    const raw = itemSearchQuery.trim();
    if (!raw) return [];
    const q = normalizeSalesSearchToken(raw);
    const tokens = q.split(' ').filter(Boolean);

    const matches = items.filter((i) => {
      const hay = normalizeSalesSearchToken(
        [
          i.titleFa,
          i.itemCode,
          i.barcode || '',
          i.model || '',
          i.categoryNameFa || '',
          i.brandName || '',
        ].join(' ')
      );
      return tokens.every((t) => hay.includes(t));
    });

    matches.sort((a, b) => {
      const aExact =
        normalizeSalesSearchToken(a.barcode || '') === q ||
        normalizeSalesSearchToken(a.itemCode) === q
          ? 1
          : 0;
      const bExact =
        normalizeSalesSearchToken(b.barcode || '') === q ||
        normalizeSalesSearchToken(b.itemCode) === q
          ? 1
          : 0;
      return bExact - aExact;
    });

    return matches.slice(0, 12);
  }, [itemSearchQuery, items]);

  // Handle Add Item to Cart
  const handleAddItemToCart = (item: ItemRecord) => {
    setCartLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.itemId === item.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx].quantity += 1;
        return updated;
      } else {
        return [
          ...prev,
          {
            itemId: item.id,
            itemCode: item.itemCode,
            itemTitleFa: item.titleFa,
            unitNameFa: item.unitNameFa || 'عدد',
            isSerialized: Boolean(item.isSerialized),
            quantity: 1,
            unitPriceIrr: item.salePriceIrr || 0,
            discountIrr: 0,
            vatAmountIrr: 0,
            selectedSerials: [],
          },
        ];
      }
    });
    setItemSearchQuery('');
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    focusTimerRef.current = setTimeout(() => {
      if (activeSubTabRef.current === 'QUICK_POS' && barcodeInputRef.current) {
        barcodeInputRef.current.focus();
      }
    }, 10);
  };

  const handleRemoveFromCart = (index: number) => {
    setCartLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateCartLine = (index: number, field: keyof CartLine, val: number) => {
    setCartLines((prev) => {
      const updated = [...prev];
      (updated[index] as unknown as Record<string, number>)[field] = val;
      return updated;
    });
  };

  const handleApplyLastCustomerPrice = (rowIndex: number, unitPriceIrr: number) => {
    if (unitPriceIrr <= 0) return;
    handleUpdateCartLine(rowIndex, 'unitPriceIrr', unitPriceIrr);
    showToast({
      variant: 'info',
      title: 'آخرین قیمت مشتری اعمال شد',
      message: `${irrToDisplayAmount(unitPriceIrr, displayCurrency).toLocaleString('fa-IR')} ${currLabel}`,
    });
  };

  const handleInsertSmartPasteLines = (pasted: Array<{ item: ItemRecord; quantity: number }>) => {
    if (pasted.length === 0) return;
    setCartLines((prev) => {
      const next = [...prev];
      for (const entry of pasted) {
        const existingIdx = next.findIndex(
          (l) => l.itemId === entry.item.id && !l.isService && !l.skipInventoryMovement
        );
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + entry.quantity,
          };
        } else {
          next.push({
            itemId: entry.item.id,
            itemCode: entry.item.itemCode,
            itemTitleFa: entry.item.titleFa,
            unitNameFa: entry.item.unitNameFa || 'عدد',
            isSerialized: Boolean(entry.item.isSerialized),
            quantity: entry.quantity,
            unitPriceIrr: entry.item.salePriceIrr || 0,
            discountIrr: 0,
            vatAmountIrr: 0,
            selectedSerials: [],
          });
        }
      }
      return next;
    });
    showToast({
      variant: 'success',
      title: 'سفارش هوشمند اضافه شد',
      message: `${pasted.length.toLocaleString('fa-IR')} ردیف کالا به سبد فروش افزوده شد.`,
    });
  };

  const resetActiveCartState = () => {
    setCartLines([]);
    setPosPaidAmount(0);
    setMergedServiceTicketIds([]);
    setMergedInstallationJobIds([]);
    setPosNotes('');
    setPosTrackingRef('');
    setPosDateJalali(getTodayJalali());
    setPosSalespersonId(null);
    setSplitPaymentEnabled(false);
    setSplitPaymentValue(createEmptySplitPayment());
  };

  const buildCurrentParkedSnapshot = (): ParkedPosCart => {
    const selectedCust = customers.find((c) => c.id === posCustomerId);
    const customerNameFa = selectedCust?.fullName || 'مشتری عمومی';
    const timeStr = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    return {
      id: `park-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: `${customerNameFa} (${timeStr})`,
      parkedAtIso: new Date().toISOString(),
      customerId: posCustomerId,
      customerNameFa,
      warehouseId: posWarehouseId,
      dateJalali: posDateJalali || getTodayJalali(),
      lines: cartLines.map((l) => ({ ...l, selectedSerials: [...l.selectedSerials] })),
      paymentMethod,
      paidAmountIrr: posPaidAmount,
      terminalName: posTerminalName,
      trackingRef: posTrackingRef,
      notes: posNotes,
      mergedServiceTicketIds: [...mergedServiceTicketIds],
      mergedInstallationJobIds: [...mergedInstallationJobIds],
      totalPayableIrr: cartTotalPayable,
    };
  };

  const handleParkCurrentCart = () => {
    if (cartLines.length === 0) {
      showToast({
        variant: 'warning',
        title: 'سبد خالی است',
        message: 'برای نگه‌داشتن موقت، ابتدا حداقل یک کالا به سبد اضافه کنید.',
      });
      return;
    }
    const snapshot = buildCurrentParkedSnapshot();
    setParkedCarts((prev) => [snapshot, ...prev].slice(0, 20));
    setEditingSalesInvoice(null);
    resetActiveCartState();
    showToast({
      variant: 'success',
      title: 'سبد موقتاً پارک شد',
      message: `سبد «${snapshot.label}» ذخیره شد و می‌توانید فاکتور بعدی را ثبت کنید.`,
    });
    barcodeInputRef.current?.focus();
  };

  const handleResumeParkedCart = (cartId: string) => {
    const target = parkedCarts.find((c) => c.id === cartId);
    if (!target) return;
    setParkedCarts((prev) => {
      const remaining = prev.filter((c) => c.id !== cartId);
      if (cartLines.length > 0 && !editingSalesInvoice) {
        return [buildCurrentParkedSnapshot(), ...remaining].slice(0, 20);
      }
      return remaining;
    });
    setEditingSalesInvoice(null);
    skipAutoPaidSyncRef.current = true;
    setPosCustomerId(target.customerId);
    setPosWarehouseId(target.warehouseId);
    setPosDateJalali(target.dateJalali || getTodayJalali());
    setCartLines(target.lines.map((l) => ({ ...l, selectedSerials: [...l.selectedSerials] })));
    setPaymentMethod(target.paymentMethod);
    setPosPaidAmount(target.paidAmountIrr);
    setPosTerminalName(target.terminalName);
    setPosTrackingRef(target.trackingRef);
    setPosNotes(target.notes);
    setMergedServiceTicketIds(target.mergedServiceTicketIds || []);
    setMergedInstallationJobIds(target.mergedInstallationJobIds || []);
    setSplitPaymentEnabled(false);
    setSplitPaymentValue(createEmptySplitPayment());
    showToast({
      variant: 'info',
      title: 'سبد بازگردانی شد',
      message:
        cartLines.length > 0 && !editingSalesInvoice
          ? `سبد قبلی پارک شد و «${target.label}» بازیابی گردید.`
          : `سبد «${target.label}» آماده ادامه ثبت است.`,
    });
  };

  const handleRenameParkedCart = (cartId: string, newLabel: string) => {
    setParkedCarts((prev) => prev.map((c) => (c.id === cartId ? { ...c, label: newLabel } : c)));
  };

  const handleDeleteParkedCart = (cartId: string) => {
    const target = parkedCarts.find((c) => c.id === cartId);
    setParkedCarts((prev) => prev.filter((c) => c.id !== cartId));
    if (target) {
      showToast({
        variant: 'info',
        title: 'سبد پارک‌شده حذف شد',
        message: `سبد «${target.label}» پاک شد.`,
      });
    }
  };

  // --------------------------------------------------------------------------
  // CONCURRENT MULTI-TAB SALES INVOICES (ثبت چند فاکتور فروش هم‌زمان)
  // --------------------------------------------------------------------------
  interface SalesInvoiceDraftTab {
    id: string;
    seq: number;
    customerId: number;
    warehouseId: number;
    dateJalali: string;
    lines: CartLine[];
    paymentMethod: SalesPaymentMethod;
    paidAmountIrr: number;
    terminalName: string;
    trackingRef: string;
    notes: string;
    splitPaymentEnabled: boolean;
    splitPaymentValue: SalesSplitPaymentPayload;
    mergedServiceTicketIds: number[];
    mergedInstallationJobIds: number[];
    editingSalesInvoice: {
      id: number;
      invoiceNumber: string;
      dateJalali?: string;
      dueDateJalali?: string;
      saleType?: 'STANDARD_SALE' | 'QUICK_POS_SALE' | 'PROFORMA_CONVERTED';
    } | null;
  }

  const SALES_TABS_STORAGE_KEY = 'mehregan_sales_invoice_tabs_v1';

  const makeBlankSalesTab = (seq: number): SalesInvoiceDraftTab => ({
    id: `stab-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 5)}`,
    seq,
    customerId: walkInCustomer?.id || 1,
    warehouseId: warehouses[0]?.id || 1,
    dateJalali: getTodayJalali(),
    lines: [],
    paymentMethod: 'POS',
    paidAmountIrr: 0,
    terminalName: 'کارتخوان مرکزی صندوق',
    trackingRef: '',
    notes: '',
    splitPaymentEnabled: false,
    splitPaymentValue: createEmptySplitPayment(),
    mergedServiceTicketIds: [],
    mergedInstallationJobIds: [],
    editingSalesInvoice: null,
  });

  const [salesInvoiceTabs, setSalesInvoiceTabs] = useState<SalesInvoiceDraftTab[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(SALES_TABS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.tabs) && parsed.tabs.length > 0) {
            return parsed.tabs as SalesInvoiceDraftTab[];
          }
        }
      } catch {
        // ignore invalid cache
      }
    }
    return [makeBlankSalesTab(1)];
  });

  const [activeSalesTabId, setActiveSalesTabId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(SALES_TABS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.activeTabId === 'string') return parsed.activeTabId;
        }
      } catch {
        // ignore
      }
    }
    return salesInvoiceTabs[0]?.id || 'stab-init';
  });

  const salesTabsHydratedRef = useRef(false);

  const captureCurrentSalesTabFields = (existing: SalesInvoiceDraftTab): SalesInvoiceDraftTab => ({
    ...existing,
    customerId: posCustomerId,
    warehouseId: posWarehouseId,
    dateJalali: posDateJalali || getTodayJalali(),
    lines: cartLines.map((l) => ({ ...l, selectedSerials: [...(l.selectedSerials || [])] })),
    paymentMethod,
    paidAmountIrr: posPaidAmount,
    terminalName: posTerminalName,
    trackingRef: posTrackingRef,
    notes: posNotes,
    splitPaymentEnabled,
    splitPaymentValue,
    mergedServiceTicketIds: [...mergedServiceTicketIds],
    mergedInstallationJobIds: [...mergedInstallationJobIds],
    editingSalesInvoice: editingSalesInvoice ? { ...editingSalesInvoice } : null,
  });

  const applySalesTabToForm = (tab: SalesInvoiceDraftTab) => {
    skipAutoPaidSyncRef.current = true;
    lastEditLoadedTotalRef.current = tab.editingSalesInvoice
      ? tab.lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPriceIrr) || 0) - (Number(l.discountIrr) || 0) + (Number(l.vatAmountIrr) || 0), 0)
      : null;
    setEditingSalesInvoice(tab.editingSalesInvoice ? { ...tab.editingSalesInvoice } : null);
    setPosCustomerId(tab.customerId || walkInCustomer?.id || 1);
    setPosWarehouseId(tab.warehouseId || warehouses[0]?.id || 1);
    setPosDateJalali(normalizeJalaliDateString(tab.dateJalali) || getTodayJalali());
    setCartLines((tab.lines || []).map((l) => ({ ...l, selectedSerials: [...(l.selectedSerials || [])] })));
    setPaymentMethod(tab.paymentMethod || 'POS');
    setPosPaidAmount(Number(tab.paidAmountIrr) || 0);
    setPosTerminalName(tab.terminalName || 'کارتخوان مرکزی صندوق');
    setPosTrackingRef(tab.trackingRef || '');
    setPosNotes(tab.notes || '');
    setSplitPaymentEnabled(Boolean(tab.splitPaymentEnabled));
    setSplitPaymentValue(tab.splitPaymentValue || createEmptySplitPayment());
    setMergedServiceTicketIds(tab.mergedServiceTicketIds || []);
    setMergedInstallationJobIds(tab.mergedInstallationJobIds || []);
  };

  // Hydrate initial active tab once on mount if it had saved items
  useEffect(() => {
    if (salesTabsHydratedRef.current) return;
    salesTabsHydratedRef.current = true;
    const initial = salesInvoiceTabs.find((t) => t.id === activeSalesTabId) || salesInvoiceTabs[0];
    if (initial && (initial.lines.length > 0 || initial.editingSalesInvoice || initial.notes)) {
      applySalesTabToForm(initial);
    } else if (initial && initial.id !== activeSalesTabId) {
      setActiveSalesTabId(initial.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep active tab snapshot synchronized & persisted to localStorage
  useEffect(() => {
    if (!salesTabsHydratedRef.current) return;
    setSalesInvoiceTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === activeSalesTabId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = captureCurrentSalesTabFields(next[idx]);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            SALES_TABS_STORAGE_KEY,
            JSON.stringify({ activeTabId: activeSalesTabId, tabs: next })
          );
        } catch {
          // ignore quota error
        }
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    posCustomerId,
    posWarehouseId,
    posDateJalali,
    cartLines,
    paymentMethod,
    posPaidAmount,
    posTerminalName,
    posTrackingRef,
    posNotes,
    splitPaymentEnabled,
    splitPaymentValue,
    mergedServiceTicketIds,
    mergedInstallationJobIds,
    editingSalesInvoice,
    activeSalesTabId,
  ]);

  const handleSelectSalesTab = (targetId: string) => {
    if (targetId === activeSalesTabId) return;
    const target = salesInvoiceTabs.find((t) => t.id === targetId);
    if (!target) return;
    setSalesInvoiceTabs((prev) =>
      prev.map((t) => (t.id === activeSalesTabId ? captureCurrentSalesTabFields(t) : t))
    );
    setActiveSalesTabId(targetId);
    applySalesTabToForm(target);
  };

  const handleCreateSalesTab = () => {
    if (salesInvoiceTabs.length >= 12) return;
    const maxSeq = salesInvoiceTabs.reduce((m, t) => Math.max(m, t.seq || 1), 0);
    const newTab = makeBlankSalesTab(maxSeq + 1);
    setSalesInvoiceTabs((prev) => [
      ...prev.map((t) => (t.id === activeSalesTabId ? captureCurrentSalesTabFields(t) : t)),
      newTab,
    ]);
    setActiveSalesTabId(newTab.id);
    applySalesTabToForm(newTab);
  };

  const handleCloseSalesTab = (tabId: string) => {
    if (salesInvoiceTabs.length <= 1) {
      const fresh = makeBlankSalesTab(1);
      setSalesInvoiceTabs([fresh]);
      setActiveSalesTabId(fresh.id);
      applySalesTabToForm(fresh);
      return;
    }
    const idx = salesInvoiceTabs.findIndex((t) => t.id === tabId);
    const remaining = salesInvoiceTabs.filter((t) => t.id !== tabId);
    setSalesInvoiceTabs(remaining);
    if (tabId === activeSalesTabId) {
      const nextTab = remaining[Math.max(0, idx - 1)] || remaining[0];
      setActiveSalesTabId(nextTab.id);
      applySalesTabToForm(nextTab);
    }
  };

  const salesTabChips: InvoiceTabChip[] = useMemo(
    () =>
      salesInvoiceTabs.map((t) => {
        const isCurrent = t.id === activeSalesTabId;
        const lines = isCurrent ? cartLines : t.lines;
        const editing = isCurrent ? editingSalesInvoice : t.editingSalesInvoice;
        const custId = isCurrent ? posCustomerId : t.customerId;
        const custName = customers.find((c) => c.id === custId)?.fullName;
        const hasNotes = isCurrent ? Boolean(posNotes.trim()) : Boolean(t.notes?.trim());
        return {
          id: t.id,
          label: editing
            ? `ویرایش ${editing.invoiceNumber}`
            : `فاکتور فروش ${(t.seq || 1).toLocaleString('fa-IR')}`,
          subLabel: custName && custName !== 'مشتری عمومی' ? custName : undefined,
          itemCount: lines.length,
          isDirty: lines.length > 0 || Boolean(editing) || hasNotes,
          isEditing: Boolean(editing),
        };
      }),
    [salesInvoiceTabs, activeSalesTabId, cartLines, editingSalesInvoice, posCustomerId, posNotes, customers]
  );

  const handleToggleSplitPayment = () => {
    setSplitPaymentEnabled((prev) => {
      const next = !prev;
      if (next) {
        const cashBoxes = foundationData.cashBoxes || [];
        const bankAccounts = foundationData.bankAccounts || [];
        setSplitPaymentValue({
          cashAmountIrr: 0,
          cashBoxId: cashBoxes[0]?.id,
          posAmountIrr: cartTotalPayable > 0 ? cartTotalPayable : 0,
          posBankAccountId: bankAccounts[0]?.id,
          posTrackingRef: '',
          bankTransferAmountIrr: 0,
          bankTransferBankAccountId: bankAccounts[0]?.id,
          bankTransferRef: '',
          cheques: [],
        });
      }
      return next;
    });
  };

  const handlePosCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    cell: 'qty' | 'price' | 'discount'
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const order: Array<'qty' | 'price' | 'discount'> = cartVisibleCols.discount
      ? ['qty', 'price', 'discount']
      : ['qty', 'price'];
    const pos = order.indexOf(cell);
    let nextRow = rowIdx;
    let nextCell: 'qty' | 'price' | 'discount' | null = null;

    if (pos >= 0 && pos < order.length - 1) {
      nextCell = order[pos + 1];
    } else if (rowIdx + 1 < cartLines.length) {
      nextRow = rowIdx + 1;
      nextCell = 'qty';
    }

    if (nextCell) {
      const el = document.querySelector<HTMLInputElement>(
        `input[data-pos-row="${nextRow}"][data-pos-cell="${nextCell}"]`
      );
      if (el) {
        el.focus();
        el.select();
        return;
      }
    }

    // Reached end of last row → jump straight back to barcode/item search input
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
      barcodeInputRef.current.select();
    }
  };

  const handleSaveQuickProformaFromCart = async () => {
    const validLines = cartLines.filter((l) => l.itemId && l.itemId > 0 && !l.isService);
    if (validLines.length === 0) {
      showToast({
        variant: 'warning',
        title: 'کالای قابل ثبت در پیش‌فاکتور یافت نشد',
        message: 'حداقل یک کالای انباری در سبد داشته باشید.',
      });
      return;
    }
    setIsSubmittingPos(true);
    try {
      const res = await fetch('/api/sales/proformas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customers.find((c) => c.id === posCustomerId)?.id || walkInCustomer?.id || customers[0]?.id || 1,
          dateJalali: posDateJalali || getTodayJalali(),
          lines: validLines.map((l) => ({
            itemId: l.itemId,
            quantity: l.quantity,
            unitPriceIrr: l.unitPriceIrr,
            discountIrr: l.discountIrr,
            vatAmountIrr: l.vatAmountIrr,
          })),
          notesFa: posNotes || 'ثبت سریع پیش‌فاکتور از صندوق فروش',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ذخیره پیش‌فاکتور.');
      }
      resetActiveCartState();
      onRefresh();
      showToast({
        variant: 'success',
        title: 'پیش‌فاکتور ذخیره شد',
        message: `پیش‌فاکتور ${data.proforma?.proformaNumber || ''} ثبت گردید.`,
      });
    } catch (err: unknown) {
      showToast({
        variant: 'error',
        title: 'خطا در ذخیره پیش‌فاکتور',
        message: err instanceof Error ? err.message : 'عملیات ناموفق بود.',
      });
    } finally {
      setIsSubmittingPos(false);
    }
  };

  // Quick increment/decrement
  const handleQuickIncrement = (idx: number, delta: number) => {
    setCartLines((prev) => {
      const copy = [...prev];
      const target = copy[idx];
      if (!target) return prev;
      const newQty = Math.max(1, target.quantity + delta);
      copy[idx] = { ...target, quantity: newQty };
      return copy;
    });
  };

  // Global Discounts for POS Cart
  const handleApplyGlobalDiscountPercent = (percent: number) => {
    if (cartLines.length === 0 || percent <= 0) return;
    setCartLines((prev) => {
      return prev.map((l) => {
        const lineTotal = l.unitPriceIrr * l.quantity;
        const discountTotal = Math.round(lineTotal * (percent / 100));
        const unitDiscount = Math.round(discountTotal / (l.quantity || 1));
        return {
          ...l,
          discountIrr: unitDiscount,
        };
      });
    });
  };

  const handleApplyGlobalDiscountAmount = (amountDisplay: number) => {
    const totalDiscountIrr = displayAmountToIrr(amountDisplay, displayCurrency);
    if (cartLines.length === 0 || totalDiscountIrr <= 0 || cartGrossSubtotal <= 0) return;
    setCartLines((prev) => {
      return prev.map((l) => {
        const lineShare = (l.unitPriceIrr * l.quantity) / cartGrossSubtotal;
        const lineDiscountTotal = Math.min(l.unitPriceIrr * l.quantity, Math.round(totalDiscountIrr * lineShare));
        const unitDiscount = Math.round(lineDiscountTotal / (l.quantity || 1));
        return {
          ...l,
          discountIrr: unitDiscount,
        };
      });
    });
  };

  const handleClearAllDiscounts = () => {
    setCartLines((prev) => prev.map((l) => ({ ...l, discountIrr: 0 })));
    setPosDiscountInputToman(0);
  };

  // Quick Cash & Tender Shortcuts
  const handleQuickCashExact = () => {
    setPosPaidAmount(cartTotalPayable);
  };

  const handleQuickCashRoundNext = (stepToman: number) => {
    const payableToman = cartTotalPayable / 10;
    const roundedToman = Math.ceil(payableToman / stepToman) * stepToman;
    setPosPaidAmount(roundedToman * 10);
  };

  const handleAddQuickCash = (amountToman: number) => {
    setPosPaidAmount((prev) => prev + amountToman * 10);
  };

  const handleSalesExcelSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    try {
      const parsed = await parseSalesInvoicesExcelFile(file);
      if (!parsed.ok && parsed.invoices.length === 0) {
        setFeedback({
          type: 'error',
          message: parsed.errors[0] || 'هیچ فاکتور فروش معتبری در فایل اکسل یافت نشد.',
        });
        return;
      }
      setSalesExcelImportInvoices(parsed.invoices);
      setSalesExcelImportErrors(parsed.errors);
      setSalesExcelDetectedUnit(parsed.detectedUnitLabel);
      setSalesExcelImportModalOpen(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در خواندن فایل اکسل فاکتورهای فروش.',
      });
    }
  };

  const handleConfirmSalesExcelImport = async () => {
    if (salesExcelImportInvoices.length === 0) return;
    setIsImportingSalesExcel(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/sales/invoices/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoices: salesExcelImportInvoices.map(({ previewTotalIrr: _pt, ...rest }) => rest),
          skipDuplicates: salesExcelSkipDuplicates,
          skipInventoryMovement: salesExcelSkipInventory,
          recordTreasuryPayments: salesExcelRecordTreasury,
          targetBankAccountId: salesExcelBankId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ورود فاکتورهای فروش از اکسل.');
      }
      const errNote =
        Array.isArray(data.errors) && data.errors.length > 0
          ? ` (${data.errors.length} ردیف با خطا مواجه شد: ${data.errors[0]})`
          : '';
      setFeedback({
        type: 'success',
        message: (data.messageFa || 'ورود اکسل فاکتورهای فروش با موفقیت انجام شد.') + errNote,
      });
      setSalesExcelImportModalOpen(false);
      setSalesExcelImportInvoices([]);
      onRefresh();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ورود فاکتورهای فروش از اکسل.',
      });
    } finally {
      setIsImportingSalesExcel(false);
    }
  };

  // Best-selling statistics computed from actual sales invoices
  const salesStatsByItemId = useMemo(() => {
    const stats = new Map<number, { qtySold: number; invoiceCount: number }>();
    for (const inv of salesInvoices) {
      if (inv.status === 'CANCELLED') continue;
      const seenInInvoice = new Set<number>();
      for (const l of inv.lines || []) {
        if (l.isService || !l.itemId || l.itemId <= 0) continue;
        const prev = stats.get(l.itemId) || { qtySold: 0, invoiceCount: 0 };
        prev.qtySold += Number(l.quantity || 0);
        if (!seenInInvoice.has(l.itemId)) {
          seenInInvoice.add(l.itemId);
          prev.invoiceCount += 1;
        }
        stats.set(l.itemId, prev);
      }
    }
    return stats;
  }, [salesInvoices]);

  const sortedActiveItemsByBestSeller = useMemo(() => {
    return items
      .filter((i) => i.status === 'ACTIVE')
      .slice()
      .sort((a, b) => {
        const sa = salesStatsByItemId.get(a.id) || { qtySold: 0, invoiceCount: 0 };
        const sb = salesStatsByItemId.get(b.id) || { qtySold: 0, invoiceCount: 0 };
        if (sb.qtySold !== sa.qtySold) return sb.qtySold - sa.qtySold;
        if (sb.invoiceCount !== sa.invoiceCount) return sb.invoiceCount - sa.invoiceCount;
        const stockA = getSalesItemStockMeta(a).activeStock > 0 ? 1 : 0;
        const stockB = getSalesItemStockMeta(b).activeStock > 0 ? 1 : 0;
        if (stockB !== stockA) return stockB - stockA;
        return b.id - a.id;
      });
  }, [items, salesStatsByItemId, posWarehouseId]);

  const bestSellerQuickItems = useMemo(() => {
    return sortedActiveItemsByBestSeller.slice(0, 6);
  }, [sortedActiveItemsByBestSeller]);

  // Catalog shortcuts (sorted by best-sellers first)
  const catalogCategories = useMemo(() => {
    return foundationData.itemCategories || [];
  }, [foundationData.itemCategories]);

  const catalogItems = useMemo(() => {
    let list = sortedActiveItemsByBestSeller;
    if (catalogCategoryFilter !== 'ALL') {
      list = list.filter((i) => i.categoryId === catalogCategoryFilter);
    }
    if (catalogSearch.trim()) {
      const q = catalogSearch.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.titleFa.toLowerCase().includes(q) ||
          i.itemCode.toLowerCase().includes(q) ||
          (i.barcode && i.barcode.toLowerCase().includes(q)) ||
          (i.model && i.model.toLowerCase().includes(q))
      );
    }
    return list.slice(0, 20);
  }, [sortedActiveItemsByBestSeller, catalogCategoryFilter, catalogSearch]);

  const handleStartEditSalesInvoice = (inv: SalesInvoiceRecord) => {
    const normalizedInvDate = normalizeJalaliDateString(inv.dateJalali, getTodayJalali());
    const normalizedDueDate = inv.dueDateJalali
      ? normalizeJalaliDateString(inv.dueDateJalali, normalizedInvDate)
      : normalizedInvDate;
    const loadedLines = (inv.lines || []).map((l) => {
      const itemCatalog = items.find((i) => i.id === l.itemId);
      return {
        itemId: l.itemId,
        itemCode: l.itemCode || itemCatalog?.itemCode || 'ITEM',
        itemTitleFa: l.itemTitleFa || itemCatalog?.titleFa || 'کالا',
        unitNameFa: l.unitNameFa || itemCatalog?.unitNameFa || 'عدد',
        isSerialized: Boolean(itemCatalog?.isSerialized || (l.serialNumbers && l.serialNumbers.length > 0)),
        quantity: l.quantity,
        unitPriceIrr: l.unitPriceIrr,
        discountIrr: l.discountIrr || 0,
        vatAmountIrr: l.vatAmountIrr || 0,
        selectedSerials: l.serialNumbers || [],
        isService: Boolean(l.isService),
        skipInventoryMovement: Boolean(l.skipInventoryMovement ?? l.isService),
        installerId: l.installerId || null,
        installerTitleFa: l.installerTitleFa || null,
        installerWageIrr: l.installerWageIrr || 0,
        additionalExpensesIrr: l.additionalExpensesIrr || 0,
      };
    });
    const computedLoadedTotal = loadedLines.reduce(
      (sum, l) => sum + (l.unitPriceIrr - l.discountIrr) * l.quantity + l.vatAmountIrr,
      0
    );

    skipAutoPaidSyncRef.current = true;
    lastEditLoadedTotalRef.current = computedLoadedTotal;
    setEditingSalesInvoice({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      dateJalali: normalizedInvDate,
      dueDateJalali: normalizedDueDate,
      saleType: inv.saleType,
    });
    setPosCustomerId(inv.customerId);
    setPosWarehouseId(inv.sourceWarehouseId);
    const invPaid = Math.max(0, Number(inv.paidAmountIrr || 0));
    const invTotal = Math.max(0, Number(inv.totalInvoiceAmountIrr || computedLoadedTotal || 0));
    const inferredMethod: SalesPaymentMethod =
      invPaid <= 0 && invTotal > 0
        ? 'CREDIT'
        : inv.paymentDetails?.paymentMethod || 'POS';
    setPaymentMethod(inferredMethod);
    setPosPaidAmount(invPaid);
    setPosTerminalName(inv.paymentDetails?.posTerminalOrBank || 'کارتخوان مرکزی صندوق');
    setPosTrackingRef(inv.paymentDetails?.trackingReference || '');
    setPosNotes(inv.notesFa || '');
    setPosDateJalali(normalizedInvDate);
    setPosSalespersonId(inv.salespersonId ?? null);
    if (inv.paymentDetails?.splitPayments) {
      setSplitPaymentEnabled(true);
      setSplitPaymentValue({ ...createEmptySplitPayment(), ...inv.paymentDetails.splitPayments });
    } else {
      setSplitPaymentEnabled(false);
      setSplitPaymentValue(createEmptySplitPayment());
    }
    setMergedServiceTicketIds([]);
    setMergedInstallationJobIds([]);
    setCartLines(loadedLines);
    setActiveSubTab('QUICK_POS');
    setFeedback({
      type: 'success',
      message: `اطلاعات و تاریخ (${normalizedInvDate}) فاکتور فروش «${inv.invoiceNumber}» جهت ویرایش بارگذاری شد.`,
    });
  };

  const handleCancelEditSalesInvoice = () => {
    lastEditLoadedTotalRef.current = null;
    setEditingSalesInvoice(null);
    resetActiveCartState();
  };

  // Validate Quick POS Sale before opening Payment Method Confirmation Modal
  const handleCheckoutQuickPos = (skipConfirmModal = false) => {
    if (cartLines.length === 0) {
      setFeedback({ type: 'error', message: 'سبد فروش سریع خالی است.' });
      return;
    }

    // Validate serials for serialized items
    for (const l of cartLines) {
      if (l.isSerialized && !l.skipInventoryMovement && l.selectedSerials.length !== l.quantity) {
        setFeedback({
          type: 'error',
          message: `برای کالای «${l.itemTitleFa}» باید دقیقاً ${l.quantity} شماره سریال انتخاب کنید (تعداد انتخاب‌شده فعلی: ${l.selectedSerials.length}).`,
        });
        return;
      }
    }

    if (skipConfirmModal !== true) {
      setShowPaymentConfirmModal(true);
      return;
    }
    void executeCheckoutQuickPos();
  };

  // Submit Quick POS Sale (Create or Update)
  const executeCheckoutQuickPos = async () => {
    setShowPaymentConfirmModal(false);

    const isEditMode = Boolean(editingSalesInvoice);
    const useSplitPayment = !isEditMode && splitPaymentEnabled;
    const splitTotalIrr = useSplitPayment ? calcSplitPaymentTotalIrr(splitPaymentValue) : 0;

    if (useSplitPayment && cartTotalPayable > 0 && splitTotalIrr > cartTotalPayable) {
      showToast({
        variant: 'error',
        title: 'مبلغ پرداخت ترکیبی بیشتر از فاکتور است',
        message: 'جمع مبالغ نقد، کارتخوان، حواله و چک نباید از مبلغ قابل پرداخت بیشتر باشد.',
      });
      return;
    }

    setIsSubmittingPos(true);
    setFeedback(null);

    try {
      const url = isEditMode
        ? `/api/sales/invoices/${editingSalesInvoice!.id}`
        : '/api/sales/invoices';

      const res = await fetch(url, {
        method: isEditMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saleType: editingSalesInvoice?.saleType || 'QUICK_POS_SALE',
          customerId: customers.find((c) => c.id === posCustomerId)?.id || walkInCustomer?.id || customers[0]?.id || 1,
          sourceWarehouseId: posWarehouseId,
          dateJalali: posDateJalali || getTodayJalali(),
          dueDateJalali: editingSalesInvoice?.dueDateJalali || posDateJalali || getTodayJalali(),
          salespersonId: posSalespersonId || null,
          salespersonNameFa: posSalespersonId
            ? (foundationData.users || []).find((u) => u.id === posSalespersonId)?.fullName || null
            : null,
          lines: cartLines.map((l) => ({
            itemId: l.itemId,
            itemTitleFa: l.itemTitleFa,
            unitNameFa: l.unitNameFa,
            quantity: l.quantity,
            unitPriceIrr: l.unitPriceIrr,
            discountIrr: l.discountIrr,
            vatAmountIrr: l.vatAmountIrr,
            serialNumbers: l.isSerialized ? l.selectedSerials : undefined,
            isService: l.isService,
            skipInventoryMovement: l.skipInventoryMovement ?? l.isService,
            installerId: l.installerId || null,
            installerTitleFa: l.installerTitleFa || null,
            installerWageIrr: l.installerWageIrr || 0,
            additionalExpensesIrr: l.additionalExpensesIrr || 0,
          })),
          paidAmountIrr: useSplitPayment ? splitTotalIrr : Math.max(0, Number(posPaidAmount) || 0),
          paymentDetails: useSplitPayment
            ? {
                paymentMethod:
                  (splitPaymentValue.posAmountIrr || 0) > 0
                    ? 'POS'
                    : (splitPaymentValue.cashAmountIrr || 0) > 0
                    ? 'CASH'
                    : (splitPaymentValue.bankTransferAmountIrr || 0) > 0
                    ? 'BANK_TRANSFER'
                    : (splitPaymentValue.cheques || []).length > 0
                    ? 'CHEQUE'
                    : 'CREDIT',
                posTerminalOrBank: 'پرداخت ترکیبی پیشرفته',
                trackingReference:
                  splitPaymentValue.posTrackingRef ||
                  splitPaymentValue.bankTransferRef ||
                  `SPLIT-${Date.now().toString().slice(-6)}`,
                splitPayments: splitPaymentValue,
              }
            : {
                paymentMethod:
                  Math.max(0, Number(posPaidAmount) || 0) <= 0 && cartTotalPayable > 0
                    ? 'CREDIT'
                    : paymentMethod,
                posTerminalOrBank: posTerminalName,
                trackingReference: posTrackingRef || `POS-${Date.now().toString().slice(-6)}`,
              },
          splitPayments: useSplitPayment ? splitPaymentValue : undefined,
          notesFa: posNotes || (useSplitPayment ? 'فروش سریع (پرداخت ترکیبی)' : 'فروش سریع صندوق'),
          mergedServiceTicketIds,
          mergedInstallationJobIds,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ثبت فروش سریع.');
      }

      const successMsg = isEditMode
        ? `فاکتور فروش [${data.invoice.invoiceNumber}] با موفقیت ویرایش و به‌روزرسانی شد.`
        : `فاکتور فروش [${data.invoice.invoiceNumber}] با موفقیت ثبت شد.${
            data.invoice.inventoryDocNumber
              ? ` خروج انبار [${data.invoice.inventoryDocNumber}] صادر گردید.`
              : ' (فاکتور خدمات / بدون خروج انبار)'
          }`;

      showToast({
        variant: 'success',
        title: isEditMode ? 'فاکتور ویرایش شد' : 'فاکتور صادر شد',
        message: successMsg,
      });

      // Clear cart & edit state
      setEditingSalesInvoice(null);
      resetActiveCartState();

      // Refresh foundation data
      onRefresh();

      // Open print modal
      setSelectedInvoiceForView(data.invoice);
      setPrintMode(isEditMode ? 'A4' : 'POS_RECEIPT');
      setShowPrintModal(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ثبت فروش سریع.',
      });
    } finally {
      setIsSubmittingPos(false);
    }
  };

  const latestSalesFdRef = useRef(foundationData);
  latestSalesFdRef.current = foundationData;
  const latestSalesCheckoutRef = useRef(handleCheckoutQuickPos);
  latestSalesCheckoutRef.current = handleCheckoutQuickPos;

  useEffect(() => {
    const resolveOrCreateCustomer = async (customerId?: number, customerName?: string): Promise<number | null> => {
      if (customerId) return customerId;
      if (!customerName) return null;
      const fd = latestSalesFdRef.current;
      const existing = fd.parties?.find(
        (p) => p.fullName && (p.fullName.includes(customerName) || customerName.includes(p.fullName))
      );
      if (existing) return existing.id;

      try {
        const res = await fetch('/api/parties', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: customerName,
            primaryType: 'CUSTOMER',
            roles: ['CUSTOMER'],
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
        // ignore
      }
      return null;
    };

    const resolveOrCreateSaleItem = async (it: {
      itemId?: number;
      title: string;
      quantity: number;
      unitPriceToman?: number;
    }): Promise<CartLine> => {
      const fd = latestSalesFdRef.current;
      const existing =
        (it.itemId ? fd.items?.find((i) => i.id === it.itemId) : undefined) ||
        fd.items?.find(
          (i) => i.titleFa && (i.titleFa === it.title || i.titleFa.includes(it.title) || it.title.includes(i.titleFa))
        );

      if (existing) {
        const priceIrr =
          it.unitPriceToman && it.unitPriceToman > 0
            ? Math.round(it.unitPriceToman * 10)
            : existing.salePriceIrr || 0;
        return {
          itemId: existing.id,
          itemCode: existing.itemCode,
          itemTitleFa: existing.titleFa,
          unitNameFa: existing.unitNameFa || 'عدد',
          isSerialized: Boolean(existing.isSerialized),
          quantity: Number(it.quantity) || 1,
          unitPriceIrr: priceIrr,
          discountIrr: 0,
          vatAmountIrr: 0,
          selectedSerials: [],
        };
      }

      // Auto-create item so spoken sales lines can also work even on a clean catalog
      let catId = fd.itemCategories?.[0]?.id || 1;
      let brandId = fd.itemBrands?.[0]?.id || 1;
      let unitId = fd.itemUnits?.[0]?.id || 1;
      if (!fd.itemCategories?.length) {
        try {
          const r = await fetch('/api/inventory/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titleFa: 'عمومی' }) }).then((x) => x.json());
          if (r.category?.id) catId = r.category.id;
        } catch { /* ignore */ }
      }
      if (!fd.itemBrands?.length) {
        try {
          const r = await fetch('/api/inventory/brands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titleFa: 'سایر برندها' }) }).then((x) => x.json());
          if (r.brand?.id) brandId = r.brand.id;
        } catch { /* ignore */ }
      }
      if (!fd.itemUnits?.length) {
        try {
          const r = await fetch('/api/inventory/units', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titleFa: 'عدد' }) }).then((x) => x.json());
          if (r.unit?.id) unitId = r.unit.id;
        } catch { /* ignore */ }
      }

      const priceIrr = Math.round((Number(it.unitPriceToman) || 0) * 10);
      try {
        const res = await fetch('/api/inventory/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleFa: it.title.trim().slice(0, 90),
            model: `VOX-${Date.now().toString().slice(-5)}`,
            categoryId: catId,
            brandId,
            unitId,
            defaultWarehouseId: fd.warehouses?.[0]?.id || 1,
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
            itemCode: data.item.itemCode,
            itemTitleFa: data.item.titleFa,
            unitNameFa: data.item.unitNameFa || 'عدد',
            isSerialized: false,
            quantity: Number(it.quantity) || 1,
            unitPriceIrr: priceIrr,
            discountIrr: 0,
            vatAmountIrr: 0,
            selectedSerials: [],
          };
        }
      } catch {
        // fallback below
      }

      return {
        itemId: fd.items?.[0]?.id || 0,
        itemCode: 'VOICE',
        itemTitleFa: it.title,
        unitNameFa: 'عدد',
        isSerialized: false,
        quantity: Number(it.quantity) || 1,
        unitPriceIrr: priceIrr,
        discountIrr: 0,
        vatAmountIrr: 0,
        selectedSerials: [],
      };
    };

    const applySalesVoiceDirective = async (cmd: any) => {
      if (!cmd || typeof cmd !== 'object') return;

      if (cmd.action === 'OPEN_POS') {
        setActiveSubTab('QUICK_POS');
        if (cmd.customerId || cmd.customerName) {
          const cid = await resolveOrCreateCustomer(cmd.customerId, cmd.customerName);
          if (cid) setPosCustomerId(cid);
        }
        if (Array.isArray(cmd.items) && cmd.items.length > 0) {
          const newLines = await Promise.all(cmd.items.map((it: any) => resolveOrCreateSaleItem(it)));
          setCartLines((prev) => [...prev, ...newLines]);
          setFeedback({ type: 'success', message: `${newLines.length} قلم کالا با دستور صوتی به سبد فروش اضافه شد.` });
        }
      } else if (cmd.action === 'SET_CUSTOMER') {
        setActiveSubTab('QUICK_POS');
        const cid = await resolveOrCreateCustomer(cmd.customerId, cmd.customerName);
        if (cid) {
          setPosCustomerId(cid);
          setFeedback({ type: 'success', message: `مشتری فاکتور روی «${cmd.customerName || 'انتخاب‌شده'}» تنظیم شد.` });
        }
      } else if (cmd.action === 'SET_WAREHOUSE' && cmd.warehouseId) {
        setPosWarehouseId(Number(cmd.warehouseId));
      } else if (cmd.action === 'ADD_ITEMS' && Array.isArray(cmd.items)) {
        setActiveSubTab('QUICK_POS');
        const newLines = await Promise.all(cmd.items.map((it: any) => resolveOrCreateSaleItem(it)));
        setCartLines((prev) => [...prev, ...newLines]);
        setFeedback({ type: 'success', message: `${newLines.length} قلم جدید به سبد فروش اضافه شد.` });
      } else if (cmd.action === 'REMOVE_LINE') {
        setCartLines((prev) => {
          const idx = cmd.lineIndex === -1 || cmd.lineIndex === undefined ? prev.length - 1 : Number(cmd.lineIndex);
          return prev.filter((_, i) => i !== idx);
        });
      } else if (cmd.action === 'CLEAR_LINES') {
        setCartLines([]);
      } else if (cmd.action === 'SET_PAYMENT') {
        if (cmd.paymentMethod) handleSelectPaymentMethod(cmd.paymentMethod);
        if (cmd.paidAmountToman !== undefined) setPosPaidAmount(Math.round(Number(cmd.paidAmountToman) * 10));
      } else if (cmd.action === 'SUBMIT') {
        setTimeout(() => {
          void latestSalesCheckoutRef.current();
        }, 120);
      }
    };

    const applySubTab = (detail: any) => {
      if (detail?.tab === 'SALES' && detail?.subTab) {
        setActiveSubTab(detail.subTab as SalesSubTab);
      }
    };

    const pendingSales = (window as any).__mehreganPendingVoiceSalesCmd;
    if (pendingSales) {
      delete (window as any).__mehreganPendingVoiceSalesCmd;
      void applySalesVoiceDirective(pendingSales);
    }

    const pendingSub = (window as any).__mehreganPendingVoiceSubTab;
    if (pendingSub?.tab === 'SALES') {
      delete (window as any).__mehreganPendingVoiceSubTab;
      applySubTab(pendingSub);
    }

    const salesListener = (e: Event) => {
      if ((window as any).__mehreganPendingVoiceSalesCmd) {
        delete (window as any).__mehreganPendingVoiceSalesCmd;
      }
      void applySalesVoiceDirective((e as CustomEvent).detail);
    };
    const subTabListener = (e: Event) => applySubTab((e as CustomEvent).detail);
    const docCommitListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.actionType === 'REGISTER_SALE') {
        setActiveSubTab('INVOICES');
        if (detail.messageFa) {
          setFeedback({ type: 'success', message: detail.messageFa });
        }
        onRefresh();
      }
    };

    const pendingDocCommit = (window as any).__mehreganPendingDocCommit;
    if (
      pendingDocCommit?.actionType === 'REGISTER_SALE' &&
      Date.now() - (pendingDocCommit.timestamp || 0) < 5000
    ) {
      setActiveSubTab('INVOICES');
      if (pendingDocCommit.messageFa) {
        setFeedback({ type: 'success', message: pendingDocCommit.messageFa });
      }
    }

    const applyOpenEdit = (detail: any) => {
      if (detail?.target !== 'SALES_INVOICE') return;
      const target = salesInvoicesRef.current.find(
        (inv) =>
          (detail.id && inv.id === Number(detail.id)) ||
          (detail.invoiceNumber && inv.invoiceNumber === detail.invoiceNumber)
      );
      if (target) {
        handleStartEditSalesInvoice(target);
      }
    };
    const pendingOpenEdit = (window as any).__mehreganPendingOpenEdit;
    if (pendingOpenEdit?.target === 'SALES_INVOICE') {
      delete (window as any).__mehreganPendingOpenEdit;
      applyOpenEdit(pendingOpenEdit);
    }
    const openEditListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.target === 'SALES_INVOICE') {
        if ((window as any).__mehreganPendingOpenEdit) delete (window as any).__mehreganPendingOpenEdit;
        applyOpenEdit(detail);
      }
    };

    const applyDraftConvert = (detail: any) => {
      if (!detail || detail.draftType !== 'SALE_DRAFT') return;
      setActiveSubTab('QUICK_POS');
      if (detail.partyId && Number(detail.partyId) > 0) {
        setPosCustomerId(Number(detail.partyId));
      }
      if (detail.textFa && typeof detail.textFa === 'string') {
        setPosNotes((prev) =>
          prev && prev.trim() ? prev : `تبدیل از پیش‌نویس: ${detail.textFa.trim().slice(0, 140)}`
        );
        setSmartPasteInitialText(detail.textFa.trim());
        setShowSmartPasteModal(true);
      }
    };
    const pendingDraftConvert = (window as any).__mehreganPendingDraftConvert;
    if (
      pendingDraftConvert?.draftType === 'SALE_DRAFT' &&
      Date.now() - (pendingDraftConvert.timestamp || 0) < 10000
    ) {
      delete (window as any).__mehreganPendingDraftConvert;
      applyDraftConvert(pendingDraftConvert);
    }
    const draftConvertListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.draftType === 'SALE_DRAFT') {
        if ((window as any).__mehreganPendingDraftConvert) {
          delete (window as any).__mehreganPendingDraftConvert;
        }
        applyDraftConvert(detail);
      }
    };

    const applyPartyAction = (detail: PartyActionPayload | null) => {
      if (!detail || detail.action !== 'SALE') return;
      setActiveSubTab('QUICK_POS');
      if (detail.partyId > 0) {
        setPosCustomerId(Number(detail.partyId));
      }
      setFeedback({
        type: 'success',
        message: `فاکتور فروش برای «${detail.partyNameFa}» آماده ثبت است.`,
      });
    };
    const pendingPartySale = consumePendingPartyAction(['SALE']);
    if (pendingPartySale) {
      applyPartyAction(pendingPartySale);
    }
    const partySaleListener = (e: Event) => {
      const consumed = consumePendingPartyAction(['SALE']);
      applyPartyAction(consumed || ((e as CustomEvent<PartyActionPayload>).detail ?? null));
    };

    window.addEventListener('mehregan:voice-sales-invoice', salesListener);
    window.addEventListener('mehregan:voice-subtab', subTabListener);
    window.addEventListener('mehregan:document-committed', docCommitListener);
    window.addEventListener('mehregan:open-edit-doc', openEditListener);
    window.addEventListener('mehregan:convert-draft', draftConvertListener);
    window.addEventListener(PARTY_ACTION_EVENT, partySaleListener);
    return () => {
      window.removeEventListener('mehregan:voice-sales-invoice', salesListener);
      window.removeEventListener('mehregan:voice-subtab', subTabListener);
      window.removeEventListener('mehregan:document-committed', docCommitListener);
      window.removeEventListener('mehregan:open-edit-doc', openEditListener);
      window.removeEventListener('mehregan:convert-draft', draftConvertListener);
      window.removeEventListener(PARTY_ACTION_EVENT, partySaleListener);
    };
  }, []);

  // Convert Proforma To Invoice
  const handleConvertProforma = async (proformaId: number) => {
    try {
      const res = await fetch(`/api/sales/proformas/${proformaId}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceWarehouseId: 1,
          paymentDetails: {
            paymentMethod: 'POS',
            posTerminalOrBank: 'صندوق مرکزی',
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در تبدیل پیش‌فاکتور.');

      setFeedback({
        type: 'success',
        message: `پیش‌فاکتور با موفقیت به فاکتور فروش «${data.invoice.invoiceNumber}» تبدیل گردید.`,
      });
      onRefresh();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در تبدیل پیش‌فاکتور.',
      });
    }
  };

  // Cancel Invoice Modal State
  const [cancelInvoiceId, setCancelInvoiceId] = useState<number | null>(null);
  const [cancelReasonFa, setCancelReasonFa] = useState('');
  const [isCancellingInvoice, setIsCancellingInvoice] = useState(false);
  const [cancelInvoiceError, setCancelInvoiceError] = useState<string | null>(null);

  // Cancel Invoice
  const handleCancelInvoice = (invoiceId: number) => {
    setCancelInvoiceError(null);
    setCancelReasonFa('');
    setCancelInvoiceId(invoiceId);
  };

  const handleConfirmCancelInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cancelInvoiceId === null) return;
    const reason = cancelReasonFa.trim();
    if (!reason) {
      setCancelInvoiceError('لطفاً علت لغو فاکتور فروش را وارد کنید.');
      return;
    }

    setIsCancellingInvoice(true);
    setCancelInvoiceError(null);
    try {
      const res = await fetch(`/api/sales/invoices/${cancelInvoiceId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reasonFa: reason }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در لغو فاکتور.');

      setFeedback({
        type: 'success',
        message: `فاکتور فروش «${data.invoice.invoiceNumber}» لغو گردید و کالا به انبار بازگشت.`,
      });
      setCancelInvoiceId(null);
      setCancelReasonFa('');
      onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطا در لغو فاکتور.';
      setCancelInvoiceError(msg);
      setFeedback({
        type: 'error',
        message: msg,
      });
    } finally {
      setIsCancellingInvoice(false);
    }
  };

  // Delete Confirmation State
  const [deleteConfirmState, setDeleteConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    details?: string;
    errorMessage?: string | null;
    isLoading?: boolean;
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: async () => {},
  });

  // Sync activeSubTabRef and cancel pending focus timer when switching away from QUICK_POS
  useEffect(() => {
    activeSubTabRef.current = activeSubTab;
    if (activeSubTab !== 'QUICK_POS' && focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
  }, [activeSubTab]);

  // Clean up focus timer on unmount
  useEffect(() => {
    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, []);

  // Keep latest POS handlers accessible inside the keyboard shortcut listener without stale closures
  const posShortcutActionsRef = useRef({
    submitInvoice: () => {},
    saveProforma: () => {},
    parkCart: () => {},
    clearCart: () => {},
  });
  posShortcutActionsRef.current = {
    submitInvoice: () => {
      if (!isSubmittingPos && cartLines.length > 0) {
        void handleCheckoutQuickPos();
      }
    },
    saveProforma: () => {
      if (!isSubmittingPos && cartLines.length > 0) {
        void handleSaveQuickProformaFromCart();
      }
    },
    parkCart: () => handleParkCurrentCart(),
    clearCart: () => {
      if (cartLines.length > 0) {
        resetActiveCartState();
        showToast({
          variant: 'info',
          title: 'سبد فروش پاک شد',
          message: 'همه ردیف‌ها از سبد حذف شدند.',
        });
      }
    },
  };

  // POS keyboard shortcuts: F2 (search), F4/Alt+S (submit), F6/Alt+P (proforma), F8/Alt+M (paid input), F9/Alt+K (park), Shift+Del/Alt+Backspace (clear)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const hasBlockingModal = Boolean(
        quickMasterType ||
        serialPickerLineIndex !== null ||
        showPrintModal ||
        showPaymentModal ||
        showReturnModal ||
        showProformaModal ||
        showSmartPasteModal ||
        selectedInvoiceForView ||
        deleteConfirmState.isOpen ||
        cancelInvoiceId !== null
      );

      if (activeSubTab !== 'QUICK_POS' || hasBlockingModal) {
        return;
      }

      const keyLower = (e.key || '').toLowerCase();

      if (e.key === 'F2') {
        e.preventDefault();
        if (barcodeInputRef.current) {
          barcodeInputRef.current.focus();
          barcodeInputRef.current.select();
        }
        return;
      }

      if (e.key === 'F4' || (e.altKey && keyLower === 's')) {
        e.preventDefault();
        posShortcutActionsRef.current.submitInvoice();
        return;
      }

      if (e.key === 'F6' || (e.altKey && keyLower === 'p')) {
        e.preventDefault();
        posShortcutActionsRef.current.saveProforma();
        return;
      }

      if (e.key === 'F8' || (e.altKey && keyLower === 'm')) {
        e.preventDefault();
        const paidEl = document.getElementById('pos-paid-amount-input') as HTMLInputElement | null;
        if (paidEl) {
          paidEl.focus();
          paidEl.select();
        }
        return;
      }

      if (e.key === 'F9' || (e.altKey && keyLower === 'k')) {
        e.preventDefault();
        posShortcutActionsRef.current.parkCart();
        return;
      }

      if ((e.shiftKey && e.key === 'Delete') || (e.altKey && e.key === 'Backspace')) {
        e.preventDefault();
        posShortcutActionsRef.current.clearCart();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    activeSubTab,
    quickMasterType,
    serialPickerLineIndex,
    showPrintModal,
    showPaymentModal,
    showReturnModal,
    showProformaModal,
    showSmartPasteModal,
    selectedInvoiceForView,
    deleteConfirmState.isOpen,
    cancelInvoiceId,
  ]);

  // Delete Invoice Permanently
  const handleDeleteInvoice = (invoiceId: number, invoiceNumber: string) => {
    setDeleteConfirmState({
      isOpen: true,
      title: 'تایید حذف فاکتور فروش',
      message: `آیا از حذف دائمی فاکتور فروش «${invoiceNumber}» اطمینان دارید؟`,
      details: 'این عملیات کالاهای فروخته شده را به انبار بازگردانده و بدهی/مانده مشتری را کسر می‌نماید.',
      errorMessage: null,
      onConfirm: async () => {
        setDeleteConfirmState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
        try {
          const res = await fetch(`/api/sales/invoices/${invoiceId}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در حذف فاکتور فروش.');

          setFeedback({
            type: 'success',
            message: data.messageFa || `فاکتور فروش «${invoiceNumber}» با موفقیت حذف گردید.`,
          });
          setDeleteConfirmState((prev) => ({ ...prev, isOpen: false, isLoading: false, errorMessage: null }));
          onRefresh();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : 'خطا در حذف فاکتور فروش.';
          setFeedback({
            type: 'error',
            message: errMsg,
          });
          setDeleteConfirmState((prev) => ({ ...prev, isLoading: false, errorMessage: errMsg }));
        }
      },
    });
  };

  // Delete Proforma
  const handleDeleteProforma = (proformaId: number, proformaNumber: string) => {
    setDeleteConfirmState({
      isOpen: true,
      title: 'تایید حذف پیش‌فاکتور فروش',
      message: `آیا از حذف پیش‌فاکتور فروش «${proformaNumber}» اطمینان دارید؟`,
      details: 'این پیش‌فاکتور به صورت کامل از سیستم حذف خواهد شد.',
      errorMessage: null,
      onConfirm: async () => {
        setDeleteConfirmState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
        try {
          const res = await fetch(`/api/sales/proformas/${proformaId}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در حذف پیش‌فاکتور.');

          setFeedback({
            type: 'success',
            message: data.messageFa || `پیش‌فاکتور «${proformaNumber}» با موفقیت حذف گردید.`,
          });
          setDeleteConfirmState((prev) => ({ ...prev, isOpen: false, isLoading: false, errorMessage: null }));
          onRefresh();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : 'خطا در حذف پیش‌فاکتور.';
          setFeedback({
            type: 'error',
            message: errMsg,
          });
          setDeleteConfirmState((prev) => ({ ...prev, isLoading: false, errorMessage: errMsg }));
        }
      },
    });
  };

  // Submit Sales Return
  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showReturnModal) return;

    try {
      const res = await fetch('/api/sales/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salesInvoiceId: showReturnModal.id,
          targetWarehouseId: returnWarehouseId,
          lines: returnLines,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در ثبت مرجوعی فروش.');

      setFeedback({
        type: 'success',
        message: `سند برگشت از فروش «${data.salesReturn.returnNumber}» با موفقیت ثبت گردید.`,
      });
      setShowReturnModal(null);
      onRefresh();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ثبت مرجوعی.',
      });
    }
  };

  // Submit Receipt Payment
  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPaymentModal) return;

    try {
      const res = await fetch('/api/sales/receipts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: showPaymentModal.customerId,
          salesInvoiceId: showPaymentModal.id,
          amountIrr: receiptAmount,
          paymentMethod: receiptMethod,
          destinationBankOrCash: receiptBank,
          trackingReference: receiptRef || `REC-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.messageFa || 'خطا در ثبت دریافت وجه.');

      setFeedback({
        type: 'success',
        message: `رسید دریافت «${data.receipt.receiptNumber}» به مبلغ ${formatIrrDisplay(receiptAmount, displayCurrency)} با موفقیت ثبت شد.`,
      });
      setShowPaymentModal(null);
      onRefresh();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ثبت دریافت وجه.',
      });
    }
  };

  // KPI Calculations
  const kpiTotalSales = useMemo(
    () => salesInvoices.reduce((acc, i) => (i.status !== 'CANCELLED' ? acc + i.totalInvoiceAmountIrr : acc), 0),
    [salesInvoices]
  );
  const kpiTotalCogs = useMemo(
    () => salesInvoices.reduce((acc, i) => (i.status !== 'CANCELLED' ? acc + i.totalCogsIrr : acc), 0),
    [salesInvoices]
  );
  const kpiGrossProfit = kpiTotalSales - kpiTotalCogs;
  const kpiRemainingDebt = useMemo(
    () => salesInvoices.reduce((acc, i) => (i.status !== 'CANCELLED' ? acc + i.remainingBalanceIrr : acc), 0),
    [salesInvoices]
  );

  const renderSelectedCustomerChip = () => {
    const cust = customers.find((c) => c.id === posCustomerId);
    if (!cust || (walkInCustomer && cust.id === walkInCustomer.id)) return null;
    const netBal = Number(cust.transactionsSummary?.netBalanceIrr || 0);
    const lastInv = salesInvoices
      .filter((inv) => inv.customerId === cust.id && inv.status !== 'CANCELLED')
      .sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || '') || b.id - a.id)[0];
    return (
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/50 px-2.5 py-1.5 text-[11px] tabular-nums">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-300">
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
          {lastInv && (
            <span className="text-slate-500 dark:text-slate-400">
              آخرین فاکتور: <strong className="text-slate-700 dark:text-slate-200">{lastInv.dateJalali}</strong> ({formatIrrDisplay(lastInv.totalInvoiceAmountIrr, displayCurrency)})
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
                      partyId: cust.id,
                      partyNameFa: cust.fullName,
                      timestamp: Date.now(),
                    },
                  })
                );
              }, 80);
            }}
            className="text-[10px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer shrink-0"
          >
            مشاهده حساب ←
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 dir-rtl">
      <ReturnToPartyBanner actions={['SALE']} onNavigateTab={onNavigateTab} />
      {/* Top Banner & Title */}
      <Card variant="default" padding="md" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-slate-200/90 dark:border-slate-800 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ring-1 ring-black/5 dark:ring-white/10"
              style={{
                background: 'color-mix(in srgb, var(--theme-primary) 12%, transparent)',
                color: 'var(--theme-primary)',
              }}
            >
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                  {uiLabels.salesTabTitleFa}
                </h1>
                <Badge variant="primary" size="sm">
                  {uiLabels.quickSalesSubmenuTitleFa || 'صندوق و POS'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {uiLabels.salesTabDescFa || 'صدور فاکتور فروش رسمی، ثبت تسویه صندوق، پیش‌فاکتورها و مرجوعی کالا'}
              </p>
            </div>
          </div>
        </div>

        {/* SubTab Switches */}
        <div className="flex items-center gap-1.5 bg-slate-100/90 dark:bg-slate-800/90 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-xs font-bold overflow-x-auto scrollbar-none shadow-2xs">
          <Button
            type="button"
            variant={activeSubTab === 'QUICK_POS' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveSubTab('QUICK_POS')}
            leftIcon={<Zap className="w-3.5 h-3.5" />}
            className="text-xs h-8.5 px-3.5 rounded-xl font-black transition-all"
          >
            فروش سریع صندوق
          </Button>
          <Button
            type="button"
            variant={activeSubTab === 'INVOICES' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveSubTab('INVOICES')}
            leftIcon={<FileText className="w-3.5 h-3.5" />}
            className="text-xs h-8.5 px-3.5 rounded-xl font-black transition-all"
          >
            فاکتورهای رسمی ({salesInvoices.length.toLocaleString('fa-IR')})
          </Button>
          <Button
            type="button"
            variant={activeSubTab === 'PROFORMAS' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveSubTab('PROFORMAS')}
            leftIcon={<FileCheck className="w-3.5 h-3.5" />}
            className="text-xs h-8.5 px-3.5 rounded-xl font-black transition-all"
          >
            <span className="inline-flex items-center gap-1.5">
              <span>پیش‌فاکتورها ({salesProformas.length.toLocaleString('fa-IR')})</span>
              {openFollowUpProformas.length > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700/80"
                  title={`${openFollowUpProformas.length.toLocaleString('fa-IR')} پیش‌فاکتور باز نیازمند پیگیری`}
                >
                  <Clock className="w-2.5 h-2.5" />
                  {openFollowUpProformas.length.toLocaleString('fa-IR')}
                </span>
              )}
            </span>
          </Button>
          <Button
            type="button"
            variant={activeSubTab === 'RETURNS' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveSubTab('RETURNS')}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            className="text-xs h-8.5 px-3.5 rounded-xl font-black transition-all"
          >
            مرجوعی فروش ({salesReturns.length.toLocaleString('fa-IR')})
          </Button>
          {profileCode === 'GOLD_JEWELRY' && (
            <Button
              type="button"
              variant={activeSubTab === 'GOLD_COLLEAGUE' ? 'warning' : 'outline'}
              size="sm"
              onClick={() => setActiveSubTab('GOLD_COLLEAGUE')}
              leftIcon={<Scale className="w-3.5 h-3.5" />}
              className="text-xs h-8.5 px-3.5 rounded-xl font-black transition-all"
            >
              فروش همکار طلا
            </Button>
          )}
        </div>
      </Card>

      {/* Global Feedback Alert */}
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* KPI Cards (Hidden by default until user checks خلاصه گزارش) */}
      <CollapsibleReportSummary
        label="خلاصه گزارش"
        subtitleFa="جمع فروش دوره، بهای تمام‌شده، سود ناخالص و مانده طلب"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="مجموع فروش دوره"
            value={irrToDisplayAmount(kpiTotalSales, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<DollarSign className="w-5 h-5" />}
            color="blue"
            subtitle={`${salesInvoices.filter((i) => i.status !== 'CANCELLED').length.toLocaleString('fa-IR')} فاکتور رسمی ثبت‌شده`}
          />

          <StatCard
            title="بهای تمام‌شده (COGS)"
            value={irrToDisplayAmount(kpiTotalCogs, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<Package className="w-5 h-5" />}
            color="amber"
            subtitle="بهای تاریخی خروج انبار"
          />

          <StatCard
            title="سود ناخالص فروش"
            value={irrToDisplayAmount(kpiGrossProfit, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<TrendingUp className="w-5 h-5" />}
            color="emerald"
            subtitle={`حاشیه سود ناخالص: ${kpiTotalSales > 0 ? Math.round((kpiGrossProfit / kpiTotalSales) * 100) : 0}٪`}
          />

          <StatCard
            title="مانده طلب از خریداران"
            value={irrToDisplayAmount(kpiRemainingDebt, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<Receipt className="w-5 h-5" />}
            color="rose"
            subtitle="اسناد نسیه و تسویه‌نشده"
          />
        </div>
      </CollapsibleReportSummary>

      {/* SUBTAB GOLD: GOLD COLLEAGUE DUAL LEDGER & WEIGHT BARTER */}
      {activeSubTab === 'GOLD_COLLEAGUE' && (
        <GoldDualLedgerView
          foundationData={foundationData}
          onRefresh={async () => onRefresh()}
        />
      )}

      {/* SUBTAB 1: QUICK POS SALE (فروش سریع صندوق) */}
      {activeSubTab === 'QUICK_POS' && (
        <div className="space-y-4">
          <InvoiceTabsBar
            tabs={salesTabChips}
            activeTabId={activeSalesTabId}
            onSelectTab={handleSelectSalesTab}
            onCreateTab={handleCreateSalesTab}
            onCloseTab={handleCloseSalesTab}
            accent="emerald"
            newTabLabel="فاکتور فروش جدید"
          />
          {editingSalesInvoice && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
                <Edit2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  در حال ویرایش فاکتور فروش شماره{' '}
                  <strong className="font-mono px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/50 rounded-md">
                    {editingSalesInvoice.invoiceNumber}
                  </strong>
                  {' '}• تاریخ بارگذاری‌شده:{' '}
                  <strong className="font-mono px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/50 rounded-md tabular-nums">
                    {posDateJalali}
                  </strong>
                  {' '}— تغییرات پس از تایید، موجودی انبار و حساب طرف‌حساب را به‌روزرسانی می‌کنند.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelEditSalesInvoice}
                className="text-xs border-amber-300 text-amber-900 hover:bg-amber-100"
              >
                انصراف از ویرایش
              </Button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: Item Search, Best-Sellers Strip, Cart Items & Expandable Touch Catalog (8 cols) */}
          <div className="lg:col-span-8 space-y-3 min-w-0">
            {/* Search Bar */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Barcode className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
                  {profileCode === 'SUPERMARKET_GROCERY'
                    ? 'اسکن بارکد کالا / کد کالا / نام محصول'
                    : 'جستجوی سریع کالا / اسکن بارکد / کد کالا / مدل / نام'}
                </span>
                <div className="hidden xl:flex items-center gap-2 text-slate-500 dark:text-slate-400 font-normal text-[10px]">
                  <span className="inline-flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F2</kbd>
                    جستجو
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F4</kbd>
                    ثبت فاکتور
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F6</kbd>
                    پیش‌فاکتور
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F8</kbd>
                    پرداخت
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px]">F9</kbd>
                    پارک
                  </span>
                </div>
                <span className="flex xl:hidden items-center gap-1.5 text-slate-500 dark:text-slate-400 font-normal text-[11px]">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[10px] shadow-2xs">F2</kbd>
                  <span>بارکدخوان</span>
                </span>
              </label>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                <input
                  ref={barcodeInputRef}
                  type="text"
                  value={itemSearchQuery}
                  onChange={(e) => {
                    setItemSearchQuery(e.target.value);
                    setSelectedSearchIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      if (filteredSearchItems.length === 0) return;
                      e.preventDefault();
                      setSelectedSearchIndex((prev) =>
                        prev < filteredSearchItems.length - 1 ? prev + 1 : 0
                      );
                    } else if (e.key === 'ArrowUp') {
                      if (filteredSearchItems.length === 0) return;
                      e.preventDefault();
                      setSelectedSearchIndex((prev) =>
                        prev > 0 ? prev - 1 : filteredSearchItems.length - 1
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const rawQuery = itemSearchQuery.trim();
                      if (!rawQuery) return;

                      // 1. Check for single unique exact barcode match
                      const exactBarcodeMatches = items.filter(
                        (i) => i.barcode && i.barcode.trim().toLowerCase() === rawQuery.toLowerCase()
                      );

                      if (exactBarcodeMatches.length === 1) {
                        // Unique exact barcode: auto-add immediately
                        handleAddItemToCart(exactBarcodeMatches[0]);
                        setSelectedSearchIndex(0);
                        return;
                      }

                      if (exactBarcodeMatches.length > 1) {
                        // Multiple items share the exact same barcode: ambiguous! Do not auto-select.
                        setFeedback({
                          type: 'error',
                          message: `چند کالا دارای بارکد یکسان «${rawQuery}» هستند. لطفاً کالای مورد نظر را از لیست نتایج به صورت دستی انتخاب کنید.`,
                        });
                        return;
                      }

                      // 2. If no exact barcode match, fallback to keyboard-navigated search selection
                      if (filteredSearchItems.length > 0) {
                        const target = filteredSearchItems[selectedSearchIndex] || filteredSearchItems[0];
                        if (target) {
                          handleAddItemToCart(target);
                          setSelectedSearchIndex(0);
                          return;
                        }
                      } else {
                        // No match found
                        setFeedback({
                          type: 'error',
                          message: `کالایی با بارکد یا مشخصات «${rawQuery}» در سیستم یافت نشد.`,
                        });
                      }
                    } else if (e.key === 'Escape') {
                      setItemSearchQuery('');
                      setSelectedSearchIndex(0);
                    }
                  }}
                  placeholder="بارکد یا نام کالا را تایپ کنید (با دکمه‌های ↑ و ↓ انتخاب و با Enter ثبت کنید)..."
                  className="w-full pr-10 pl-9 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
                  autoFocus
                />
                {itemSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setItemSearchQuery('');
                      setSelectedSearchIndex(0);
                      if (barcodeInputRef.current) barcodeInputRef.current.focus();
                    }}
                    className="absolute left-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    title="پاک کردن کادر جستجو"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Search Suggestions Dropdown with Keyboard Navigation */}
              {filteredSearchItems.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden max-h-72 overflow-y-auto">
                  <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-700/80 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                    <span>نتایج جستجو ({filteredSearchItems.length} کالا)</span>
                    <span className="font-mono font-bold" style={{ color: 'var(--theme-primary)' }}>کلیدهای ↑ و ↓ برای پیمایش · کلید Enter جهت افزودن سریع</span>
                  </div>
                  {filteredSearchItems.map((item, idx) => {
                    const isSelected = selectedSearchIndex === idx;
                    const stockMeta = getSalesItemStockMeta(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          handleAddItemToCart(item);
                          setSelectedSearchIndex(0);
                        }}
                        onMouseEnter={() => setSelectedSearchIndex(idx)}
                        onContextMenu={(e) => openItemPriceHistoryMenu(e, item.id)}
                        className={`w-full text-right px-4 py-2.5 transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'border-r-4'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: 'var(--theme-primary)',
                                backgroundColor: 'color-mix(in srgb, var(--theme-primary) 10%, transparent)',
                              }
                            : undefined
                        }
                      >
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-bold truncate ${isSelected ? 'font-black' : 'text-slate-800 dark:text-slate-200'}`} style={isSelected ? { color: 'var(--theme-primary)' } : undefined}>
                            {item.titleFa}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            کد: <span className="font-mono">{item.itemCode}</span> {item.model ? `| مدل: ${item.model}` : ''}{' '}
                            {item.barcode ? `| بارکد: ${item.barcode}` : ''}
                          </p>
                        </div>
                        <div className="text-left shrink-0 flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                              stockMeta.isZero
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : stockMeta.isLow
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {stockMeta.isZero
                              ? `ناموجود (۰ ${stockMeta.unit})`
                              : `موجودی: ${stockMeta.activeStock.toLocaleString('fa-IR')} ${stockMeta.unit}`}
                            {stockMeta.warehouseStock !== null &&
                              stockMeta.warehouseStock !== stockMeta.totalStock && (
                                <span className="opacity-75">
                                  {' '}
                                  (کل: {stockMeta.totalStock.toLocaleString('fa-IR')})
                                </span>
                              )}
                          </span>
                          {stockMeta.reservedQty > 0 && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold tabular-nums bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700/80"
                              title={`موجودی آزاد پس از کسر رزرو پیش‌فاکتور: ${stockMeta.availableAfterReserve.toLocaleString('fa-IR')} ${stockMeta.unit}`}
                            >
                              رزرو پیش‌فاکتور: {stockMeta.reservedQty.toLocaleString('fa-IR')}
                            </span>
                          )}
                          <p className="text-xs font-black font-mono" style={{ color: 'var(--theme-primary)' }}>
                            {formatIrrDisplay(item.salePriceIrr || 0, displayCurrency)}
                          </p>
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 text-[10px] btn-primary-theme font-extrabold px-2.5 py-0.5 rounded-lg shadow-xs">
                              ثبت [Enter ↵]
                            </span>
                          ) : (
                            <span className="inline-block text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold px-2 py-0.5 rounded-md">
                              + افزودن
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Best-Seller Quick Items Strip + Actions */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                {bestSellerQuickItems.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-2 py-1 rounded-lg shrink-0">
                      <Flame className="w-3 h-3" />
                      پرفروش سریع:
                    </span>
                    {bestSellerQuickItems.map((item) => {
                      const sold = salesStatsByItemId.get(item.id)?.qtySold || 0;
                      const stockMeta = getSalesItemStockMeta(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAddItemToCart(item)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-[11px] font-bold text-slate-800 dark:text-slate-100 shrink-0 transition-all cursor-pointer active:scale-95"
                          title={`${item.titleFa} — ${formatIrrDisplay(item.salePriceIrr || 0, displayCurrency)}`}
                        >
                          <span className="max-w-[140px] truncate">{item.titleFa}</span>
                          {sold > 0 && (
                            <span className="text-[9px] font-mono px-1 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                              {sold.toLocaleString('fa-IR')}×
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-mono px-1 rounded ${
                              stockMeta.isZero
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {stockMeta.isZero ? '۰' : stockMeta.activeStock.toLocaleString('fa-IR')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowCatalogShortcuts((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        showCatalogShortcuts
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>ویترین لمسی کالاها</span>
                      <span className="text-[10px] opacity-75">
                        ({showCatalogShortcuts ? 'بستن' : 'باز کردن'})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setServiceLineTitle('اجرت نصب، راه‌اندازی و تنظیمات');
                        setServiceLineFeeIrr(0);
                        setServiceLineAdditionalExpIrr(0);
                        setServiceLineInstallerId('');
                        setServiceLineInstallerWageIrr(0);
                        setServiceWageManuallyEdited(false);
                        setShowAddServiceModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                      <span>+ ردیف خدمات / نصب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMergeTicketIds([]);
                        setSelectedMergeJobIds([]);
                        setShowMergeServiceModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ادغام سفارش خدمات</span>
                      {openServiceOrdersCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-md bg-emerald-600 text-white text-[10px] font-mono">
                          {openServiceOrdersCount.toLocaleString('fa-IR')}
                        </span>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleInstantProfit}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      showInstantProfit
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                    title={showInstantProfit ? 'مخفی کردن سود آنی' : 'نمایش سود آنی کالا (بدون نصب)'}
                  >
                    {showInstantProfit ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{showInstantProfit ? 'نمایش سود: روشن' : 'نمایش سود: خاموش'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Customer Selector (< lg) */}
            <div className="block lg:hidden">
              <CustomerSelector
                customers={customers}
                selectedCustomerId={posCustomerId}
                onSelectCustomer={(id) => setPosCustomerId(id)}
                walkInCustomer={walkInCustomer}
                onQuickAddCustomer={() => {
                  setQuickMasterDefaultRole('CUSTOMER');
                  setQuickMasterType('PARTY');
                }}
                displayCurrency={displayCurrency}
              />
              {renderSelectedCustomerChip()}
            </div>

            {/* Parked Open Carts Bar */}
            <ParkedCartsBar
              parkedCarts={parkedCarts}
              canParkCurrent={cartLines.length > 0 && !editingSalesInvoice}
              displayCurrency={displayCurrency}
              onParkCurrent={handleParkCurrentCart}
              onResumeCart={handleResumeParkedCart}
              onRenameCart={handleRenameParkedCart}
              onDeleteCart={handleDeleteParkedCart}
            />

            {/* Cart Items Container (Responsive: Mobile Cards + Desktop Table) */}
            <Card variant="default" padding="none" className="border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
                  <span>اقلام فاکتور فروش ({cartLines.length.toLocaleString('fa-IR')} ردیف کالا)</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowQuickInstallerBar((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      showQuickInstallerBar
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>ثبت سریع خدمات به حساب نصاب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMergeTicketIds([]);
                      setSelectedMergeJobIds([]);
                      setMergeFallbackInstallerId('');
                      setShowMergeServiceModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <span>انتساب / ادغام سفارش کار</span>
                    {openServiceOrdersCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-md bg-emerald-600 text-white text-[10px] font-mono">
                        {openServiceOrdersCount.toLocaleString('fa-IR')}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSmartPasteModal(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                    title="چسباندن متن سفارش از واتساپ یا تلگرام و تبدیل خودکار به ردیف فاکتور"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>چسباندن سفارش</span>
                  </button>

                  {cartLines.length > 0 && !editingSalesInvoice && (
                    <button
                      type="button"
                      disabled={isSubmittingPos}
                      onClick={() => void handleSaveQuickProformaFromCart()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors cursor-pointer disabled:opacity-50"
                      title="ذخیره اقلام فعلی به عنوان پیش‌فاکتور (F6)"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>پیش‌فاکتور</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowCartColumnSettings((prev) => !prev)}
                    className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      showCartColumnSettings
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="تنظیم نمایش و عرض ستون‌های جدول اقلام"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>تنظیم ستون‌ها</span>
                  </button>

                  {cartLines.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        resetActiveCartState();
                        showToast({
                          variant: 'info',
                          title: 'سبد فروش پاک شد',
                          message: 'همه ردیف‌ها از سبد حذف شدند.',
                        });
                      }}
                      leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                      className="text-[11px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold h-7 px-2.5"
                    >
                      پاک کردن همه
                    </Button>
                  )}
                </div>
              </div>

              {showQuickInstallerBar && (
                <div
                  className="px-4 py-3 bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800/60 space-y-2"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setShowQuickInstallerBar(false);
                      setQuickInstAmountIrr(0);
                      setQuickInstTitle('اجرت نصب و خدمات فنی');
                    }
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-amber-950 dark:text-amber-200">
                      ثبت سریع اجرت نصب و خدمات فنی
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickInstallerBar(false);
                        setQuickInstAmountIrr(0);
                        setQuickInstTitle('اجرت نصب و خدمات فنی');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-200/70 dark:hover:bg-amber-900/50 transition-colors cursor-pointer whitespace-nowrap"
                      title="بستن فرم اجرت نصب سریع (کلید Esc)"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>بستن</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs">
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                        نصاب / تکنسین <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={quickInstId}
                        onChange={(e) => setQuickInstId(e.target.value)}
                        className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="">انتخاب نصاب...</option>
                        {installers.map((inst) => (
                          <option key={inst.id} value={inst.id}>
                            {inst.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                        شرح خدمات / نصب
                      </label>
                      <input
                        type="text"
                        value={quickInstTitle}
                        onChange={(e) => setQuickInstTitle(e.target.value)}
                        placeholder="مثلاً: اجرت نصب و راه‌اندازی"
                        className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                        مبلغ خدمات ({currLabel}) <span className="text-rose-500">*</span>
                      </label>
                      <PriceInput
                        value={irrToDisplayAmount(quickInstAmountIrr, displayCurrency)}
                        onChange={(val) => setQuickInstAmountIrr(displayAmountToIrr(val, displayCurrency))}
                        placeholder="مبلغ خدمات"
                        className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="warning"
                        size="sm"
                        className="flex-1 h-[34px] text-[11px] font-bold whitespace-nowrap"
                        onClick={() => {
                          const inst = installers.find((i) => i.id === Number(quickInstId));
                          if (!inst) {
                            setFeedback({ type: 'error', message: 'لطفاً نصاب / تکنسین را انتخاب کنید.' });
                            return;
                          }
                          if (quickInstAmountIrr <= 0) {
                            setFeedback({ type: 'error', message: 'لطفاً مبلغ خدمات را بزرگتر از صفر وارد کنید.' });
                            return;
                          }
                          const title = quickInstTitle.trim() || 'اجرت نصب و خدمات فنی';
                          setCartLines((prev) => [
                            ...prev,
                            {
                              itemId: 0,
                              itemCode: 'SVC-INST',
                              itemTitleFa: title,
                              unitNameFa: 'مورد',
                              isSerialized: false,
                              quantity: 1,
                              unitPriceIrr: quickInstAmountIrr,
                              discountIrr: 0,
                              vatAmountIrr: 0,
                              selectedSerials: [],
                              isService: true,
                              skipInventoryMovement: true,
                              installerId: inst.id,
                              installerTitleFa: inst.fullName,
                              installerWageIrr: quickInstAmountIrr,
                              additionalExpensesIrr: 0,
                            },
                          ]);
                          setQuickInstAmountIrr(0);
                          setQuickInstTitle('اجرت نصب و خدمات فنی');
                          setShowQuickInstallerBar(false);
                          setFeedback({
                            type: 'success',
                            message: `خدمت «${title}» به فاکتور اضافه شد و پس از ثبت فاکتور به حساب «${inst.fullName}» بستانکار می‌شود.`,
                          });
                        }}
                      >
                        + افزودن
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-[34px] px-2.5 text-[11px] font-bold whitespace-nowrap bg-white dark:bg-slate-900"
                        onClick={() => {
                          setShowQuickInstallerBar(false);
                          setQuickInstAmountIrr(0);
                          setQuickInstTitle('اجرت نصب و خدمات فنی');
                        }}
                      >
                        انصراف
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {showCartColumnSettings && (
                <div className="hidden lg:block px-4 py-3 bg-indigo-50/70 dark:bg-slate-800/80 border-b border-indigo-200/80 dark:border-slate-700 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-indigo-950 dark:text-indigo-200 text-[11px]">
                      تنظیم ستون‌های لیست اقلام (نمایش/مخفی‌سازی و تغییر عرض با کشیدن لبه ستون یا عدد دقیق):
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        resetCartWidths();
                        setCartVisibleCols(DEFAULT_CART_VISIBLE_COLS);
                        if (typeof window !== 'undefined') {
                          try {
                            window.localStorage.setItem(
                              'mehregan_sales_cart_visible_cols_v1',
                              JSON.stringify(DEFAULT_CART_VISIBLE_COLS)
                            );
                          } catch {
                            // ignore
                          }
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-[11px] font-bold text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>بازنشانی پیش‌فرض</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                      <input
                        type="checkbox"
                        checked={cartVisibleCols.rowNum}
                        onChange={() => toggleCartColumn('rowNum')}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>ستون ردیف (#)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                      <input
                        type="checkbox"
                        checked={cartVisibleCols.itemCodeMeta}
                        onChange={() => toggleCartColumn('itemCodeMeta')}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>کد و نشانگر زیر نام کالا</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                      <input
                        type="checkbox"
                        checked={cartVisibleCols.unit}
                        onChange={() => toggleCartColumn('unit')}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>ستون واحد</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                      <input
                        type="checkbox"
                        checked={cartVisibleCols.discount}
                        onChange={() => toggleCartColumn('discount')}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>ستون تخفیف واحد</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2 pt-1">
                    {[
                      { key: 'rowNum', label: 'ردیف', show: cartVisibleCols.rowNum },
                      { key: 'item', label: 'شرح کالا', show: true },
                      { key: 'unit', label: 'واحد', show: cartVisibleCols.unit },
                      { key: 'qty', label: 'تعداد', show: true },
                      { key: 'unitPrice', label: 'قیمت واحد', show: true },
                      { key: 'discount', label: 'تخفیف', show: cartVisibleCols.discount },
                      { key: 'lineTotal', label: 'جمع ردیف', show: true },
                      { key: 'actions', label: 'عملیات', show: true },
                    ]
                      .filter((c) => c.show)
                      .map((col) => (
                        <div key={col.key} className="bg-white dark:bg-slate-900 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">
                            عرض {col.label} (px)
                          </label>
                          <input
                            type="number"
                            min={44}
                            max={520}
                            value={cartColWidths[col.key] || 100}
                            onChange={(e) => {
                              const nextVal = Math.max(44, Math.min(520, Number(e.target.value) || 44));
                              setCartColWidths((prev) => ({ ...prev, [col.key]: nextVal }));
                            }}
                            className="w-full px-1.5 py-0.5 text-[11px] font-mono font-bold text-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {cartLines.length === 0 ? (
                <div className="p-10 text-center text-slate-400 space-y-2">
                  <ShoppingCart className="w-12 h-12 mx-auto opacity-20 text-slate-500" />
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">سبد فروش خالی است</p>
                  <p className="text-[11px] text-slate-400">
                    بارکد کالا را با بارکدخوان اسکن کنید یا نام/کد کالا را از کادر بالا جستجو نمایید.
                  </p>
                </div>
              ) : (
                <>
                  {/* MOBILE VIEW (< lg): Touch-Ergonomic InvoiceItemCards */}
                  <div className="block lg:hidden p-3 space-y-3 bg-slate-50/50 dark:bg-slate-950/20 pb-28 sm:pb-32">
                    {cartLines.map((line, idx) => {
                      const matchedItem = items.find((it) => it.id === line.itemId);
                      const availableStock = matchedItem
                        ? getSalesItemStockMeta(matchedItem).activeStock
                        : null;
                      return (
                        <InvoiceItemCard
                          key={idx}
                          line={line}
                          index={idx}
                          displayCurrency={displayCurrency}
                          availableStock={availableStock}
                          onUpdateQuantity={(i, qty) => handleUpdateCartLine(i, 'quantity', qty)}
                          onUpdatePrice={(i, prcDisplay) =>
                            handleUpdateCartLine(i, 'unitPriceIrr', displayAmountToIrr(prcDisplay, displayCurrency))
                          }
                          onUpdateDiscount={(i, dscDisplay) =>
                            handleUpdateCartLine(i, 'discountIrr', displayAmountToIrr(dscDisplay, displayCurrency))
                          }
                          onRemove={handleRemoveFromCart}
                          onOpenSerialPicker={(i) => setSerialPickerLineIndex(i)}
                          lastCustomerPrice={lastCustomerItemPrices.get(line.itemId) || null}
                          onApplyLastCustomerPrice={handleApplyLastCustomerPrice}
                          onItemContextMenu={openItemPriceHistoryMenu}
                        />
                      );
                    })}
                  </div>

                  {/* DESKTOP VIEW (>= lg): Organized Fixed-Layout Resizable Data Table */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full table-fixed border-collapse text-right text-xs">
                      <thead>
                        <tr>
                          {cartVisibleCols.rowNum && (
                            <ResizableTh
                              colKey="rowNum"
                              width={cartColWidths.rowNum}
                              onStartResize={startCartResize}
                              className="text-center border-l border-slate-200/70 dark:border-slate-700/70"
                            >
                              #
                            </ResizableTh>
                          )}
                          <ResizableTh
                            colKey="item"
                            width={cartColWidths.item}
                            onStartResize={startCartResize}
                            className="border-l border-slate-200/70 dark:border-slate-700/70"
                          >
                            شرح و کد کالا
                          </ResizableTh>
                          {cartVisibleCols.unit && (
                            <ResizableTh
                              colKey="unit"
                              width={cartColWidths.unit}
                              onStartResize={startCartResize}
                              className="text-center border-l border-slate-200/70 dark:border-slate-700/70"
                            >
                              واحد
                            </ResizableTh>
                          )}
                          <ResizableTh
                            colKey="qty"
                            width={cartColWidths.qty}
                            onStartResize={startCartResize}
                            className="text-center border-l border-slate-200/70 dark:border-slate-700/70"
                          >
                            تعداد
                          </ResizableTh>
                          <ResizableTh
                            colKey="unitPrice"
                            width={cartColWidths.unitPrice}
                            onStartResize={startCartResize}
                            className="border-l border-slate-200/70 dark:border-slate-700/70"
                          >
                            قیمت واحد ({currLabel})
                          </ResizableTh>
                          {cartVisibleCols.discount && (
                            <ResizableTh
                              colKey="discount"
                              width={cartColWidths.discount}
                              onStartResize={startCartResize}
                              className="border-l border-slate-200/70 dark:border-slate-700/70"
                            >
                              تخفیف ({currLabel})
                            </ResizableTh>
                          )}
                          <ResizableTh
                            colKey="lineTotal"
                            width={cartColWidths.lineTotal}
                            onStartResize={startCartResize}
                            className="border-l border-slate-200/70 dark:border-slate-700/70"
                          >
                            جمع ردیف ({currLabel})
                          </ResizableTh>
                          <ResizableTh
                            colKey="actions"
                            width={cartColWidths.actions}
                            onStartResize={startCartResize}
                            className="text-center"
                          >
                            حذف
                          </ResizableTh>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {cartLines.map((line, idx) => {
                          const lineNet =
                            (line.unitPriceIrr - line.discountIrr) * line.quantity + line.vatAmountIrr;
                          const matchedItem = items.find((it) => it.id === line.itemId);
                          const stockMeta = matchedItem ? getSalesItemStockMeta(matchedItem) : null;
                          const isOverStock =
                            Boolean(stockMeta) &&
                            !line.skipInventoryMovement &&
                            !line.isService &&
                            line.quantity > stockMeta!.activeStock;

                          return (
                            <tr
                              key={idx}
                              onContextMenu={(e) => openItemPriceHistoryMenu(e, line.itemId)}
                              className="odd:bg-white even:bg-slate-50/40 dark:odd:bg-slate-900 dark:even:bg-slate-900/60 hover:bg-blue-50/40 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              {cartVisibleCols.rowNum && (
                                <td className="px-2 py-2.5 text-center align-middle font-mono font-bold text-slate-400 dark:text-slate-500 border-l border-slate-200/60 dark:border-slate-800/70">
                                  {(idx + 1).toLocaleString('fa-IR')}
                                </td>
                              )}
                              <td className="px-3 py-2.5 align-middle border-l border-slate-200/60 dark:border-slate-800/70 min-w-0">
                                <p
                                  className="font-extrabold text-slate-900 dark:text-slate-100 text-xs leading-snug break-words"
                                  title={line.itemTitleFa}
                                >
                                  {line.itemTitleFa}
                                </p>
                                {cartVisibleCols.itemCodeMeta && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-1">
                                    <span>کد: {line.itemCode}</span>
                                    {stockMeta && !line.skipInventoryMovement && !line.isService && (
                                      <span
                                        className={`font-sans px-1.5 py-0.2 rounded font-bold border ${
                                          stockMeta.isZero
                                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                            : isOverStock
                                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                        }`}
                                      >
                                        موجودی: {stockMeta.activeStock.toLocaleString('fa-IR')} {stockMeta.unit}
                                        {isOverStock ? ' (بیش از موجودی!)' : ''}
                                      </span>
                                    )}
                                    {stockMeta && stockMeta.reservedQty > 0 && !line.skipInventoryMovement && !line.isService && (
                                      <span
                                        className="font-sans tabular-nums px-1.5 py-0.2 rounded font-bold border bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-300/80 dark:border-amber-700/80"
                                        title={`موجودی قابل فروش پس از کسر رزرو: ${stockMeta.availableAfterReserve.toLocaleString('fa-IR')} ${stockMeta.unit}`}
                                      >
                                        رزرو: {stockMeta.reservedQty.toLocaleString('fa-IR')} | آزاد: {stockMeta.availableAfterReserve.toLocaleString('fa-IR')}
                                      </span>
                                    )}
                                    {line.isService && (
                                      <span className="font-sans px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                                        خدمات / بدون خروج انبار
                                      </span>
                                    )}
                                    {line.installerTitleFa && (
                                      <span className="font-sans px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                                        تکنسین: {line.installerTitleFa}
                                        {((line.installerWageIrr || 0) + (line.additionalExpensesIrr || 0)) > 0
                                          ? ` (طلب: ${irrToDisplayAmount((line.installerWageIrr || 0) + (line.additionalExpensesIrr || 0), displayCurrency).toLocaleString('fa-IR')} ${currLabel})`
                                          : ''}
                                      </span>
                                    )}
                                    {line.isSerialized && (
                                      <Badge variant="purple" size="sm" className="font-sans">
                                        سریال‌دار
                                      </Badge>
                                    )}
                                  </div>
                                )}

                                {line.isSerialized && (
                                  <div className="mt-1.5">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setSerialPickerLineIndex(idx)}
                                      leftIcon={<Barcode className="w-3 h-3" style={{ color: 'var(--theme-primary)' }} />}
                                      className="text-[10px] h-6 px-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 max-w-full truncate"
                                      style={{
                                        color: 'var(--theme-primary)',
                                        borderColor: 'color-mix(in srgb, var(--theme-primary) 30%, transparent)',
                                      }}
                                    >
                                      {line.selectedSerials.length > 0
                                        ? `سریال‌ها (${line.selectedSerials.length.toLocaleString('fa-IR')}): ${line.selectedSerials.join(', ')}`
                                        : 'انتخاب شماره سریال‌ها...'}
                                    </Button>
                                  </div>
                                )}
                              </td>

                              {cartVisibleCols.unit && (
                                <td className="px-2 py-2.5 text-center align-middle font-bold text-[11px] text-slate-600 dark:text-slate-300 border-l border-slate-200/60 dark:border-slate-800/70 truncate">
                                  {line.unitNameFa || 'عدد'}
                                </td>
                              )}

                              <td className="px-2 py-2.5 text-center align-middle border-l border-slate-200/60 dark:border-slate-800/70">
                                <div className="flex justify-center">
                                  <QuantityStepper
                                    value={line.quantity}
                                    onChange={(val) => handleUpdateCartLine(idx, 'quantity', val)}
                                    unit={cartVisibleCols.unit ? undefined : line.unitNameFa}
                                    size="sm"
                                    className="max-w-full"
                                    dataPosCell="qty"
                                    dataPosRow={idx}
                                    onInputKeyDown={(e) => handlePosCellKeyDown(e, idx, 'qty')}
                                  />
                                </div>
                              </td>

                              <td className="px-1.5 py-2.5 align-middle border-l border-slate-200/60 dark:border-slate-800/70">
                                <div className="space-y-1">
                                  <PriceInput
                                    value={irrToDisplayAmount(line.unitPriceIrr, displayCurrency)}
                                    onChange={(val) =>
                                      handleUpdateCartLine(idx, 'unitPriceIrr', displayAmountToIrr(val, displayCurrency))
                                    }
                                    dataPosCell="price"
                                    dataPosRow={idx}
                                    onKeyDown={(e) => handlePosCellKeyDown(e, idx, 'price')}
                                    className="w-full min-w-0 px-1.5 py-1 text-[11px] font-mono font-bold tabular-nums"
                                  />
                                  {(() => {
                                    const lastInfo = lastCustomerItemPrices.get(line.itemId);
                                    if (!lastInfo || lastInfo.unitPriceIrr <= 0) return null;
                                    const isSame = lastInfo.unitPriceIrr === line.unitPriceIrr;
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => handleApplyLastCustomerPrice(idx, lastInfo.unitPriceIrr)}
                                        className={`w-full text-[9.5px] font-bold rounded px-1 py-0.5 text-right truncate transition-colors cursor-pointer tabular-nums border ${
                                          isSame
                                            ? 'bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                                            : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                                        }`}
                                        title={`آخرین فروش به این مشتری — فاکتور ${lastInfo.invoiceNumber} (${lastInfo.dateJalali}) — کلیک برای اعمال`}
                                      >
                                        قبلی: {irrToDisplayAmount(lastInfo.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                                      </button>
                                    );
                                  })()}
                                </div>
                              </td>

                              {cartVisibleCols.discount && (
                                <td className="px-1.5 py-2.5 align-middle border-l border-slate-200/60 dark:border-slate-800/70">
                                  <PriceInput
                                    value={irrToDisplayAmount(line.discountIrr, displayCurrency)}
                                    onChange={(val) =>
                                      handleUpdateCartLine(idx, 'discountIrr', displayAmountToIrr(val, displayCurrency))
                                    }
                                    dataPosCell="discount"
                                    dataPosRow={idx}
                                    onKeyDown={(e) => handlePosCellKeyDown(e, idx, 'discount')}
                                    className="w-full min-w-0 px-1.5 py-1 text-[11px] font-mono tabular-nums"
                                    placeholder="۰"
                                  />
                                </td>
                              )}

                              <td className="px-2.5 py-2.5 align-middle font-black font-mono text-emerald-700 dark:text-emerald-400 text-[13px] tabular-nums border-l border-slate-200/60 dark:border-slate-800/70 truncate">
                                {irrToDisplayAmount(lineNet, displayCurrency).toLocaleString('fa-IR')}
                              </td>

                              <td className="px-1.5 py-2.5 text-center align-middle">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRemoveFromCart(idx)}
                                  className="h-8 w-8 min-h-0 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                  title="حذف کالا"
                                  aria-label="حذف کالا"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>

            {/* Relocated & Redesigned Touch Catalog Panel (BELOW Cart Items so Invoice Body stays tall & wide) */}
            {showCatalogShortcuts && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
                    <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">
                      ویترین لمسی کالاها
                    </h4>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                      <Flame className="w-3 h-3" />
                      مرتب‌شده بر اساس پرفروش‌ترین
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="فیلتر در ویترین..."
                        className="h-8 pr-8 pl-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-44"
                      />
                      {catalogSearch && (
                        <button
                          type="button"
                          onClick={() => setCatalogSearch('')}
                          className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCatalogShortcuts(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="بستن ویترین لمسی"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setCatalogCategoryFilter('ALL')}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                      catalogCategoryFilter === 'ALL'
                        ? 'btn-primary-theme shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    همه دسته‌ها
                  </button>
                  {catalogCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCatalogCategoryFilter(cat.id)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                        catalogCategoryFilter === cat.id
                          ? 'btn-primary-theme shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cat.titleFa}
                    </button>
                  ))}
                </div>

                {/* Spacious Responsive Touch Grid */}
                {catalogItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    کالایی با فیلتر انتخابی در ویترین یافت نشد.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 max-h-80 overflow-y-auto pl-1">
                    {catalogItems.map((item) => {
                      const stockMeta = getSalesItemStockMeta(item);
                      const sold = salesStatsByItemId.get(item.id)?.qtySold || 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAddItemToCart(item)}
                          onContextMenu={(e) => openItemPriceHistoryMenu(e, item.id)}
                          className="p-2.5 bg-slate-50/90 hover:bg-blue-50/70 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700 hover:border-blue-400 rounded-2xl text-right transition-all group flex flex-col justify-between min-h-[112px] cursor-pointer active:scale-[0.98]"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                                  stockMeta.isZero
                                    ? 'bg-rose-100 text-rose-700'
                                    : stockMeta.isLow
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {stockMeta.isZero
                                  ? 'ناموجود'
                                  : `موجودی: ${stockMeta.activeStock.toLocaleString('fa-IR')}`}
                              </span>
                              {stockMeta.reservedQty > 0 && (
                                <span
                                  className="text-[9px] font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-amber-100/90 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 border border-amber-300/60 dark:border-amber-700/60"
                                  title={`رزروشده در پیش‌فاکتورهای باز — آزاد: ${stockMeta.availableAfterReserve.toLocaleString('fa-IR')}`}
                                >
                                  رزرو: {stockMeta.reservedQty.toLocaleString('fa-IR')}
                                </span>
                              )}
                              {sold > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 inline-flex items-center gap-0.5">
                                  <Flame className="w-2.5 h-2.5" />
                                  {sold.toLocaleString('fa-IR')}
                                </span>
                              )}
                            </div>
                            <p
                              className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 leading-snug line-clamp-2"
                              title={item.titleFa}
                            >
                              {item.titleFa}
                            </p>
                          </div>
                          <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-1">
                            <span className="text-[11px] font-black text-blue-700 dark:text-blue-400 font-mono truncate">
                              {irrToDisplayAmount(item.salePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')}{' '}
                              <span className="text-[9px] font-normal text-slate-500 font-sans">{currShort}</span>
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 text-emerald-700 font-bold border border-slate-200 dark:border-slate-700 shrink-0 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                              +
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Split Scrollable Controls + Always-Visible Pinned Total & Submit Card (4 cols) */}
          <div className="hidden lg:flex lg:flex-col lg:col-span-4 gap-2 min-w-0 max-w-full sticky top-16 h-[calc(100vh-4.5rem)]">
            {/* Upper Scrollable Checkout Controls */}
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pl-1 overscroll-contain">
              {/* Customer Selector Card */}
              <CustomerSelector
                customers={customers}
                selectedCustomerId={posCustomerId}
                onSelectCustomer={(id) => setPosCustomerId(id)}
                walkInCustomer={walkInCustomer}
                onQuickAddCustomer={() => {
                  setQuickMasterDefaultRole('CUSTOMER');
                  setQuickMasterType('PARTY');
                }}
                displayCurrency={displayCurrency}
                showGoldBalance={profileCode === 'GOLD_JEWELRY'}
                compact={true}
              />
              {renderSelectedCustomerChip()}

              {/* Payment Method, Tender, Warehouse & Discount Controls */}
              <InvoiceSummaryPanel
                section="CONTROLS"
                warehouses={warehouses}
                selectedWarehouseId={posWarehouseId}
                onSelectWarehouse={setPosWarehouseId}
                onQuickAddWarehouse={() => setQuickMasterType('WAREHOUSE')}
                paymentMethod={paymentMethod}
                onSelectPaymentMethod={handleSelectPaymentMethod}
                isWalkInCustomerSelected={Boolean(walkInCustomer && posCustomerId === walkInCustomer.id)}
                paidAmountIrr={posPaidAmount}
                onChangePaidAmountIrr={setPosPaidAmount}
                terminalName={posTerminalName}
                onChangeTerminalName={setPosTerminalName}
                trackingRef={posTrackingRef}
                onChangeTrackingRef={setPosTrackingRef}
                bankAccounts={foundationData.bankAccounts || []}
                cashBoxes={foundationData.cashBoxes || []}
                onQuickAddBankOrCash={(t) => setQuickMasterType(t)}
                grossSubtotalIrr={cartGrossSubtotal}
                totalDiscountIrr={cartTotalDiscount}
                vatTotalIrr={cartVatTotal}
                totalPayableIrr={cartTotalPayable}
                onApplyGlobalPercentDiscount={handleApplyGlobalDiscountPercent}
                onApplyGlobalAmountDiscount={handleApplyGlobalDiscountAmount}
                onClearDiscounts={handleClearAllDiscounts}
                isSubmitting={isSubmittingPos}
                onSubmit={() => handleCheckoutQuickPos()}
                canSubmit={cartLines.length > 0}
                discountInputToman={posDiscountInputToman}
                onChangeDiscountInputToman={setPosDiscountInputToman}
                displayCurrency={displayCurrency}
                isEditing={Boolean(editingSalesInvoice)}
                onCancelEdit={handleCancelEditSalesInvoice}
                invoiceDateJalali={posDateJalali}
                onChangeInvoiceDateJalali={setPosDateJalali}
                compact={true}
                instantProfitIrr={cartInstantProfitMeta.profitIrr}
                instantProfitMarginPct={cartInstantProfitMeta.marginPct}
                missingCostCount={cartInstantProfitMeta.missingCostCount}
                showInstantProfit={showInstantProfit}
                onToggleInstantProfit={handleToggleInstantProfit}
                splitPaymentEnabled={splitPaymentEnabled}
                onToggleSplitPayment={handleToggleSplitPayment}
                splitPaymentValue={splitPaymentValue}
                onChangeSplitPayment={setSplitPaymentValue}
                paidInputId="pos-paid-amount-input"
                salespersonUsers={(foundationData.users || []).filter((u) => u.status === 'ACTIVE').map((u) => ({ id: u.id, fullName: u.fullName, username: u.username }))}
                selectedSalespersonId={posSalespersonId}
                onSelectSalesperson={setPosSalespersonId}
              />
            </div>

            {/* Pinned Always-Visible Total & Submit Footer */}
            <div className="shrink-0">
              <InvoiceSummaryPanel
                section="SUMMARY"
                warehouses={warehouses}
                selectedWarehouseId={posWarehouseId}
                onSelectWarehouse={setPosWarehouseId}
                onQuickAddWarehouse={() => setQuickMasterType('WAREHOUSE')}
                paymentMethod={paymentMethod}
                onSelectPaymentMethod={handleSelectPaymentMethod}
                isWalkInCustomerSelected={Boolean(walkInCustomer && posCustomerId === walkInCustomer.id)}
                paidAmountIrr={posPaidAmount}
                onChangePaidAmountIrr={setPosPaidAmount}
                terminalName={posTerminalName}
                onChangeTerminalName={setPosTerminalName}
                trackingRef={posTrackingRef}
                onChangeTrackingRef={setPosTrackingRef}
                bankAccounts={foundationData.bankAccounts || []}
                cashBoxes={foundationData.cashBoxes || []}
                onQuickAddBankOrCash={(t) => setQuickMasterType(t)}
                grossSubtotalIrr={cartGrossSubtotal}
                totalDiscountIrr={cartTotalDiscount}
                vatTotalIrr={cartVatTotal}
                totalPayableIrr={cartTotalPayable}
                onApplyGlobalPercentDiscount={handleApplyGlobalDiscountPercent}
                onApplyGlobalAmountDiscount={handleApplyGlobalDiscountAmount}
                onClearDiscounts={handleClearAllDiscounts}
                isSubmitting={isSubmittingPos}
                onSubmit={() => handleCheckoutQuickPos()}
                canSubmit={cartLines.length > 0}
                discountInputToman={posDiscountInputToman}
                onChangeDiscountInputToman={setPosDiscountInputToman}
                displayCurrency={displayCurrency}
                isEditing={Boolean(editingSalesInvoice)}
                onCancelEdit={handleCancelEditSalesInvoice}
                invoiceDateJalali={posDateJalali}
                onChangeInvoiceDateJalali={setPosDateJalali}
                compact={true}
                instantProfitIrr={cartInstantProfitMeta.profitIrr}
                instantProfitMarginPct={cartInstantProfitMeta.marginPct}
                missingCostCount={cartInstantProfitMeta.missingCostCount}
                showInstantProfit={showInstantProfit}
                onToggleInstantProfit={handleToggleInstantProfit}
                splitPaymentEnabled={splitPaymentEnabled}
                onToggleSplitPayment={handleToggleSplitPayment}
                splitPaymentValue={splitPaymentValue}
                onChangeSplitPayment={setSplitPaymentValue}
                paidInputId="pos-paid-amount-input"
              />
            </div>
          </div>
          </div>
        </div>
      )}

      {/* MOBILE STICKY BOTTOM CHECKOUT BAR (< lg) */}
      {activeSubTab === 'QUICK_POS' && cartLines.length > 0 && (
        <div className="lg:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+3.8rem)] md:bottom-14 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 p-3 shadow-[0_-4px_25px_rgba(0,0,0,0.12)]">
          <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                  {cartLines.length.toLocaleString('fa-IR')} قلم کالا
                </span>
                {cartTotalDiscount > 0 && (
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.2 rounded-md font-bold">
                    تخفیف: {irrToDisplayAmount(cartTotalDiscount, displayCurrency).toLocaleString('fa-IR')} {currShort}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-black font-mono text-lg text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {irrToDisplayAmount(cartTotalPayable, displayCurrency).toLocaleString('fa-IR')}
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{currLabel}</span>
              </div>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={() => setIsMobileSummaryOpen(true)}
              leftIcon={<Zap className="w-4 h-4 fill-current" />}
              className="bg-emerald-600 hover:bg-emerald-700 font-black text-xs shrink-0 px-4 h-11 shadow-md"
            >
              تسویه و ثبت فاکتور
            </Button>
          </div>
        </div>
      )}

      {/* MOBILE SETTLEMENT MODAL */}
      {isMobileSummaryOpen && (
        <Modal
          isOpen={isMobileSummaryOpen}
          onClose={() => setIsMobileSummaryOpen(false)}
          title="تسویه حساب و صدور فاکتور فروش"
          size="lg"
        >
          <div className="space-y-4">
            <CustomerSelector
              customers={customers}
              selectedCustomerId={posCustomerId}
              onSelectCustomer={(id) => setPosCustomerId(id)}
              walkInCustomer={walkInCustomer}
              onQuickAddCustomer={() => {
                setQuickMasterDefaultRole('CUSTOMER');
                setQuickMasterType('PARTY');
              }}
              displayCurrency={displayCurrency}
              showGoldBalance={profileCode === 'GOLD_JEWELRY'}
            />

            <InvoiceSummaryPanel
              warehouses={warehouses}
              selectedWarehouseId={posWarehouseId}
              onSelectWarehouse={setPosWarehouseId}
              onQuickAddWarehouse={() => setQuickMasterType('WAREHOUSE')}
              paymentMethod={paymentMethod}
              onSelectPaymentMethod={handleSelectPaymentMethod}
              isWalkInCustomerSelected={Boolean(walkInCustomer && posCustomerId === walkInCustomer.id)}
              paidAmountIrr={posPaidAmount}
              onChangePaidAmountIrr={setPosPaidAmount}
              terminalName={posTerminalName}
              onChangeTerminalName={setPosTerminalName}
              trackingRef={posTrackingRef}
              onChangeTrackingRef={setPosTrackingRef}
              bankAccounts={foundationData.bankAccounts || []}
              cashBoxes={foundationData.cashBoxes || []}
              onQuickAddBankOrCash={(t) => setQuickMasterType(t)}
              grossSubtotalIrr={cartGrossSubtotal}
              totalDiscountIrr={cartTotalDiscount}
              vatTotalIrr={cartVatTotal}
              totalPayableIrr={cartTotalPayable}
              onApplyGlobalPercentDiscount={handleApplyGlobalDiscountPercent}
              onApplyGlobalAmountDiscount={handleApplyGlobalDiscountAmount}
              onClearDiscounts={handleClearAllDiscounts}
              isSubmitting={isSubmittingPos}
              onSubmit={() => {
                setIsMobileSummaryOpen(false);
                handleCheckoutQuickPos();
              }}
              canSubmit={cartLines.length > 0}
              discountInputToman={posDiscountInputToman}
              onChangeDiscountInputToman={setPosDiscountInputToman}
              displayCurrency={displayCurrency}
              isEditing={Boolean(editingSalesInvoice)}
              onCancelEdit={handleCancelEditSalesInvoice}
              invoiceDateJalali={posDateJalali}
              onChangeInvoiceDateJalali={setPosDateJalali}
              instantProfitIrr={cartInstantProfitMeta.profitIrr}
              instantProfitMarginPct={cartInstantProfitMeta.marginPct}
              missingCostCount={cartInstantProfitMeta.missingCostCount}
              showInstantProfit={showInstantProfit}
              onToggleInstantProfit={handleToggleInstantProfit}
              splitPaymentEnabled={splitPaymentEnabled}
              onToggleSplitPayment={handleToggleSplitPayment}
              splitPaymentValue={splitPaymentValue}
              onChangeSplitPayment={setSplitPaymentValue}
              paidInputId="pos-paid-amount-input-mobile"
              salespersonUsers={(foundationData.users || []).filter((u) => u.status === 'ACTIVE').map((u) => ({ id: u.id, fullName: u.fullName, username: u.username }))}
              selectedSalespersonId={posSalespersonId}
              onSelectSalesperson={setPosSalespersonId}
            />
          </div>
        </Modal>
      )}

      {/* SUBTAB 2: SALES INVOICES LIST (فاکتورهای فروش) */}
      {activeSubTab === 'INVOICES' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
              <span>فهرست فاکتورهای رسمی و فروش سریع ({salesInvoices.length.toLocaleString('fa-IR')} فاکتور)</span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleInstantProfit}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs ${
                  showInstantProfit
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                }`}
                title="نمایش یا مخفی‌سازی ستون سود کالا (بدون هزینه نصب)"
              >
                {showInstantProfit ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showInstantProfit ? 'مخفی کردن سود' : 'نمایش سود کالا'}</span>
              </button>

              <input
                ref={salesExcelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleSalesExcelSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => exportSalesInvoicesForTransfer(salesInvoices, displayCurrency)}
                disabled={salesInvoices.length === 0}
                className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="خروجی اکسل کامل (فاکتورها + اقلام) جهت انتقال بین دو سیستم"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                خروجی اکسل انتقال
              </button>

              <button
                type="button"
                onClick={() => salesExcelInputRef.current?.click()}
                className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-xl border border-blue-200 dark:border-blue-800 flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="وارد کردن فاکتورهای فروش از فایل اکسل"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                ورود اکسل فاکتورها
              </button>

              <button
                type="button"
                onClick={() => downloadSalesExcelTemplate(displayCurrency)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="دانلود فایل قالب نمونه اکسل برای ورود فاکتورهای فروش"
              >
                <Download className="w-3.5 h-3.5" />
                قالب اکسل
              </button>

              <button
                type="button"
                onClick={() => {
                  const exportData = salesInvoices.map((inv) => ({
                    invoiceNumber: inv.invoiceNumber,
                    invoiceType:
                      inv.saleType === 'QUICK_POS_SALE'
                        ? 'فروش سریع پوز'
                        : inv.saleType === 'PROFORMA_CONVERTED'
                        ? 'پیش‌فاکتور'
                        : 'فروش عادی',
                    customerTitleFa: inv.customerTitleFa,
                    dateJalali: inv.dateJalali,
                    totalToman: irrToDisplayAmount(inv.totalInvoiceAmountIrr, displayCurrency).toLocaleString(),
                    cogsToman: irrToDisplayAmount(inv.totalCogsIrr, displayCurrency).toLocaleString(),
                    paidToman: irrToDisplayAmount(inv.paidAmountIrr, displayCurrency).toLocaleString(),
                    remainingToman: irrToDisplayAmount(inv.remainingBalanceIrr, displayCurrency).toLocaleString(),
                    status:
                      inv.status === 'PAID'
                        ? 'تسویه کامل'
                        : inv.status === 'PARTIALLY_PAID'
                        ? 'پرداخت جزئی'
                        : inv.status === 'CANCELLED'
                        ? 'لغو شده'
                        : 'صادر شده',
                  }));

                  exportToExcel(
                    `فاکتورهای_فروش_${Date.now()}`,
                    'فاکتورهای فروش',
                    [
                      { header: 'شماره فاکتور', key: 'invoiceNumber', width: 18 },
                      { header: 'نوع فروش', key: 'invoiceType', width: 16 },
                      { header: 'مشتری', key: 'customerTitleFa', width: 26 },
                      { header: 'تاریخ', key: 'dateJalali', width: 14 },
                      { header: `مبلغ کل (${currLabel})`, key: 'totalToman', width: 18 },
                      { header: `بهای تمام‌شده (${currLabel})`, key: 'cogsToman', width: 18 },
                      { header: `دریافتی (${currLabel})`, key: 'paidToman', width: 18 },
                      { header: `مانده بدهی (${currLabel})`, key: 'remainingToman', width: 18 },
                      { header: 'وضعیت', key: 'status', width: 14 },
                    ],
                    exportData
                  );
                }}
                className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="دانلود خروجی اکسل خلاصه فاکتورها"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                خروجی خلاصه Excel
              </button>

              <button
                type="button"
                onClick={() => {
                  const exportData = salesInvoices.map((inv) => ({
                    invoiceNumber: inv.invoiceNumber,
                    customerTitleFa: inv.customerTitleFa,
                    dateJalali: inv.dateJalali,
                    totalToman: formatIrrDisplay(inv.totalInvoiceAmountIrr, displayCurrency),
                    paidToman: formatIrrDisplay(inv.paidAmountIrr, displayCurrency),
                    remainingToman: formatIrrDisplay(inv.remainingBalanceIrr, displayCurrency),
                    status: inv.status === 'PAID' ? 'تسویه کامل' : inv.status === 'PARTIALLY_PAID' ? 'پرداخت جزئی' : 'صادر شده',
                  }));

                  exportToPdf(
                    'گزارش رسمی فهرست فاکتورهای فروش و وضعیت مطالبات',
                    [
                      { header: 'شماره فاکتور', key: 'invoiceNumber' },
                      { header: 'خریدار / طرف حساب', key: 'customerTitleFa' },
                      { header: 'تاریخ صدور', key: 'dateJalali' },
                      { header: 'مبلغ فاکتور', key: 'totalToman' },
                      { header: 'مبلغ دریافتی', key: 'paidToman' },
                      { header: 'مانده بدهی', key: 'remainingToman' },
                      { header: 'وضعیت تسویه', key: 'status' },
                    ],
                    exportData,
                    {
                      docNumber: `REP-SALES-${Date.now().toString().slice(-6)}`,
                      summaryFa: `تعداد کل فاکتورها: ${salesInvoices.length} فقره | مجموع فروش: ${formatIrrDisplay(salesInvoices.reduce((s, i) => s + i.totalInvoiceAmountIrr, 0), displayCurrency)}`,
                    }
                  );
                }}
                className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="خروجی و چاپ PDF فاکتورها"
              >
                <Download className="w-3.5 h-3.5 text-rose-600" />
                خروجی PDF
              </button>
            </div>
          </div>

          {/* Saved Views Quick Filters */}
          <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold text-slate-500 dark:text-slate-400 pl-1">فیلترهای آماده:</span>
            {[
              { id: 'ALL' as const, label: `همه (${salesInvoices.length.toLocaleString('fa-IR')})` },
              { id: 'TODAY' as const, label: 'فاکتورهای امروز' },
              { id: 'TODAY_CREDIT' as const, label: 'فاکتورهای نسیه امروز' },
              { id: 'UNPAID' as const, label: 'تسویه‌نشده‌ها' },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setInvoiceSavedView(preset.id)}
                className={`h-7 px-2.5 rounded-lg font-bold border transition-colors cursor-pointer tabular-nums ${
                  invoiceSavedView === preset.id
                    ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className={`grid gap-0 items-start ${activeSplitInvoice ? 'lg:grid-cols-[1fr_340px]' : 'grid-cols-1'}`}>
          <div className="overflow-x-auto min-w-0">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <ResizableTh colKey="invoiceNumber" width={invColWidths.invoiceNumber} onStartResize={startInvResize}>شماره فاکتور</ResizableTh>
                  <ResizableTh colKey="saleType" width={invColWidths.saleType} onStartResize={startInvResize}>نوع فروش</ResizableTh>
                  <ResizableTh colKey="customer" width={invColWidths.customer} onStartResize={startInvResize}>مشتری</ResizableTh>
                  <ResizableTh colKey="date" width={invColWidths.date} onStartResize={startInvResize}>تاریخ</ResizableTh>
                  <ResizableTh colKey="total" width={invColWidths.total} onStartResize={startInvResize}>مبلغ کل ({currLabel})</ResizableTh>
                  <ResizableTh colKey="cogs" width={invColWidths.cogs} onStartResize={startInvResize}>بهای تمام‌شده COGS</ResizableTh>
                  {showInstantProfit && (
                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                      سود کالا (بدون نصب)
                    </th>
                  )}
                  <ResizableTh colKey="paid" width={invColWidths.paid} onStartResize={startInvResize}>دریافتی</ResizableTh>
                  <ResizableTh colKey="debt" width={invColWidths.debt} onStartResize={startInvResize}>مانده بدهی</ResizableTh>
                  <ResizableTh colKey="docNum" width={invColWidths.docNum} onStartResize={startInvResize}>رسید انبار</ResizableTh>
                  <ResizableTh colKey="status" width={invColWidths.status} onStartResize={startInvResize}>وضعیت</ResizableTh>
                  <ResizableTh colKey="actions" width={invColWidths.actions} onStartResize={startInvResize} className="text-center">عملیات</ResizableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedSalesInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={showInstantProfit ? 12 : 11} className="p-8 text-center text-slate-400">
                      هیچ فاکتور فروشی منطبق با فیلتر انتخابی یافت نشد.
                    </td>
                  </tr>
                ) : (
                  displayedSalesInvoices.map((inv) => {
                    const invProfit = calcInvoiceProductProfit(inv);
                    return (
                    <tr
                      key={inv.id}
                      onClick={() => setSplitInvoiceId(inv.id)}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${
                        splitInvoiceId === inv.id ? 'bg-sky-50/70 dark:bg-sky-950/35' : ''
                      }`}
                    >
                      <td className="px-3.5 py-3 font-bold font-mono" style={{ color: 'var(--theme-primary)' }}>{inv.invoiceNumber}</td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                            inv.saleType === 'QUICK_POS_SALE'
                              ? 'bg-amber-100 text-amber-800'
                              : inv.saleType === 'PROFORMA_CONVERTED'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {inv.saleType === 'QUICK_POS_SALE'
                            ? 'فروش سریع POS'
                            : inv.saleType === 'PROFORMA_CONVERTED'
                            ? 'تبدیلی پیش‌فاکتور'
                            : 'فروش عادی'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 font-semibold text-slate-800">{inv.customerTitleFa}</td>
                      <td className="px-3.5 py-3 text-slate-500">{inv.dateJalali}</td>
                      <td className="px-3.5 py-3 font-extrabold text-slate-900">
                        {irrToDisplayAmount(inv.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3.5 py-3 font-medium text-slate-600">
                        {irrToDisplayAmount(inv.totalCogsIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      {showInstantProfit && (
                        <td className="px-3.5 py-3 font-mono font-bold whitespace-nowrap">
                          <span className={invProfit.profitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'} dir="ltr">
                            {irrToDisplayAmount(invProfit.profitIrr, displayCurrency).toLocaleString('fa-IR')}
                          </span>
                          <span className="text-[10px] text-slate-400 mr-1 font-sans">
                            ({invProfit.marginPct.toLocaleString('fa-IR')}٪)
                          </span>
                        </td>
                      )}
                      <td className="px-3.5 py-3 text-emerald-700 font-bold">
                        {irrToDisplayAmount(inv.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3.5 py-3 text-rose-600 font-bold">
                        {irrToDisplayAmount(inv.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3.5 py-3 text-slate-500 font-mono text-[11px]">
                        {inv.inventoryDocNumber || '-'}
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge
                          variant={
                            inv.status === 'PAID'
                              ? 'success'
                              : inv.status === 'PARTIALLY_PAID'
                              ? 'warning'
                              : inv.status === 'CANCELLED'
                              ? 'danger'
                              : 'info'
                          }
                          size="sm"
                          dot
                        >
                          {inv.status === 'PAID'
                            ? 'تسویه کامل'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'پرداخت جزئی'
                            : inv.status === 'CANCELLED'
                            ? 'لغو شده'
                            : 'تایید شده'}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedInvoiceForView(inv);
                              setPrintMode('A4');
                              setShowPrintModal(true);
                            }}
                            className="h-8 w-8 min-h-0 p-1 text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            title="مشاهده و چاپ فاکتور رسمی A4"
                            aria-label="چاپ فاکتور"
                          >
                            <Printer className="w-4 h-4" />
                          </Button>

                          {inv.status !== 'CANCELLED' && inv.remainingBalanceIrr > 0 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setShowPaymentModal(inv);
                                setReceiptAmount(inv.remainingBalanceIrr);
                              }}
                              className="h-8 w-8 min-h-0 p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              title="ثبت دریافت وجه"
                              aria-label="دریافت وجه"
                            >
                              <CreditCard className="w-4 h-4" />
                            </Button>
                          )}

                          {inv.status !== 'CANCELLED' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleStartEditSalesInvoice(inv)}
                              className="h-8 w-8 min-h-0 p-1 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                              title="ویرایش فاکتور فروش"
                              aria-label="ویرایش فاکتور"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                          )}

                          {inv.status !== 'CANCELLED' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setShowReturnModal(inv);
                                setReturnLines(
                                  inv.lines.map((l) => ({
                                    itemId: l.itemId,
                                    quantity: 1,
                                    unitRefundIrr: l.netPriceIrr / l.quantity,
                                    serialNumbers: l.serialNumbers ? [l.serialNumbers[0]] : [],
                                    reasonFa: 'مرجوعی کالا توسط خریدار',
                                  }))
                                );
                              }}
                              className="h-8 w-8 min-h-0 p-1 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                              title="ثبت مرجوعی کالا"
                              aria-label="مرجوعی"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </Button>
                          )}

                          {inv.status !== 'CANCELLED' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCancelInvoice(inv.id)}
                              className="h-8 w-8 min-h-0 p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="لغو رسمی فاکتور"
                              aria-label="لغو فاکتور"
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteInvoice(inv.id, inv.invoiceNumber)}
                            className="h-8 w-8 min-h-0 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="حذف کامل فاکتور فروش"
                            aria-label="حذف فاکتور"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {activeSplitInvoice && (
            <aside className="hidden lg:flex flex-col gap-3 p-4 border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2.5">
                <div>
                  <div className="text-[10px] font-bold text-sky-600 dark:text-sky-400">جزئیات سریع فاکتور</div>
                  <div className="font-mono font-black text-sm tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {activeSplitInvoice.invoiceNumber}
                  </div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                    {activeSplitInvoice.customerTitleFa}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSplitInvoiceId(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="بستن پنل کنار"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5 text-[11px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">تاریخ صدور:</span>
                  <span className="font-bold">{activeSplitInvoice.dateJalali}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">جمع کل:</span>
                  <span className="font-black text-slate-900 dark:text-slate-100">
                    {irrToDisplayAmount(activeSplitInvoice.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">پرداخت‌شده:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {irrToDisplayAmount(activeSplitInvoice.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">مانده بدهی:</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {irrToDisplayAmount(activeSplitInvoice.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1.5 max-h-56 overflow-y-auto">
                <div className="text-[10px] font-bold text-slate-500">اقلام فاکتور ({(activeSplitInvoice.lines || []).length.toLocaleString('fa-IR')})</div>
                {(activeSplitInvoice.lines || []).map((ln, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 text-[11px] border-t border-slate-100 dark:border-slate-800 pt-1.5 first:border-t-0 first:pt-0">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{ln.itemTitleFa}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {ln.quantity.toLocaleString('fa-IR')} × {irrToDisplayAmount(ln.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums shrink-0 text-slate-900 dark:text-slate-100">
                      {irrToDisplayAmount(ln.netPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-700">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="flex-1 h-8 text-[11px]"
                  onClick={() => {
                    setSelectedInvoiceForView(activeSplitInvoice);
                    setPrintMode('A4');
                    setShowPrintModal(true);
                  }}
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                >
                  چاپ
                </Button>
                {activeSplitInvoice.status !== 'CANCELLED' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 h-8 text-[11px]"
                    onClick={() => handleStartEditSalesInvoice(activeSplitInvoice)}
                    leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                  >
                    ویرایش
                  </Button>
                )}
                {activeSplitInvoice.status !== 'CANCELLED' && activeSplitInvoice.remainingBalanceIrr > 0 && (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    className="w-full h-8 text-[11px]"
                    onClick={() => {
                      setShowPaymentModal(activeSplitInvoice);
                      setReceiptAmount(activeSplitInvoice.remainingBalanceIrr);
                    }}
                    leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                  >
                    ثبت دریافت وجه
                  </Button>
                )}
              </div>
            </aside>
          )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: PROFORMAS LIST (پیش‌فاکتورها) */}
      {activeSubTab === 'PROFORMAS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <FileCheck className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
              <span>پیش‌فاکتورهای رسمی فروش ({salesProformas.length.toLocaleString('fa-IR')} پیش‌فاکتور)</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>یادآور پیگیری پس از:</span>
                <select
                  value={proformaFollowUpDays}
                  onChange={(e) => setProformaFollowUpDays(Number(e.target.value) || 3)}
                  className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                >
                  <option value={1}>۱ روز</option>
                  <option value={3}>۳ روز</option>
                  <option value={7}>۷ روز</option>
                  <option value={14}>۱۴ روز</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => setOnlyFollowUpProformas((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold border transition-colors tabular-nums ${
                  onlyFollowUpProformas
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : openFollowUpProformas.length > 0
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>نیازمند پیگیری ({openFollowUpProformas.length.toLocaleString('fa-IR')})</span>
              </button>
            </div>
          </div>

          {openFollowUpProformas.length > 0 && (
            <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="font-bold">
                  <span className="tabular-nums">{openFollowUpProformas.length.toLocaleString('fa-IR')}</span> پیش‌فاکتور باز بیش از{' '}
                  <span className="tabular-nums">{proformaFollowUpDays.toLocaleString('fa-IR')}</span> روز از صدور آن‌ها گذشته و هنوز تبدیل به فاکتور نشده‌اند.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOnlyFollowUpProformas((prev) => !prev)}
                className="text-[11px] font-black text-amber-800 dark:text-amber-200 underline underline-offset-4 hover:text-amber-950 dark:hover:text-white"
              >
                {onlyFollowUpProformas ? 'نمایش همه پیش‌فاکتورها' : 'فقط موارد نیازمند پیگیری'}
              </button>
            </div>
          )}

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <ResizableTh colKey="proformaNumber" width={pfColWidths.proformaNumber} onStartResize={startPfResize}>شماره پیش‌فاکتور</ResizableTh>
                  <ResizableTh colKey="customer" width={pfColWidths.customer} onStartResize={startPfResize}>مشتری</ResizableTh>
                  <ResizableTh colKey="date" width={pfColWidths.date} onStartResize={startPfResize}>تاریخ صدور</ResizableTh>
                  <ResizableTh colKey="validUntil" width={pfColWidths.validUntil} onStartResize={startPfResize}>مهلت اعتبار</ResizableTh>
                  <ResizableTh colKey="total" width={pfColWidths.total} onStartResize={startPfResize}>مبلغ کل ({currLabel})</ResizableTh>
                  <ResizableTh colKey="status" width={pfColWidths.status} onStartResize={startPfResize}>وضعیت</ResizableTh>
                  <ResizableTh colKey="actions" width={pfColWidths.actions} onStartResize={startPfResize} className="text-center">عملیات</ResizableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedProformas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      {onlyFollowUpProformas
                        ? 'هیچ پیش‌فاکتور باز نیازمند پیگیری در این بازه زمانی یافت نشد.'
                        : 'هیچ پیش‌فاکتور فروشی ثبت نشده است.'}
                    </td>
                  </tr>
                ) : (
                  displayedProformas.map((pf) => {
                    const isOpen = pf.status !== 'CONVERTED' && pf.status !== 'EXPIRED' && pf.status !== 'REJECTED';
                    const ageDays = proformaAgeById.get(pf.id) ?? 0;
                    const needsFollowUp = isOpen && ageDays >= proformaFollowUpDays;
                    return (
                    <tr
                      key={pf.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        needsFollowUp ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                      }`}
                    >
                      <td className="px-3.5 py-3 font-bold font-mono tabular-nums" style={{ color: 'var(--theme-primary)' }}>{pf.proformaNumber}</td>
                      <td className="px-3.5 py-3 font-semibold text-slate-800 dark:text-slate-200">{pf.customerTitleFa}</td>
                      <td className="px-3.5 py-3 text-slate-500 dark:text-slate-400 tabular-nums">{pf.dateJalali}</td>
                      <td className="px-3.5 py-3 text-slate-500 dark:text-slate-400 tabular-nums">{pf.validUntilJalali}</td>
                      <td className="px-3.5 py-3 font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                        {irrToDisplayAmount(pf.totalPayableIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              pf.status === 'CONVERTED'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : pf.status === 'APPROVED'
                                ? 'badge-primary-theme'
                                : pf.status === 'EXPIRED' || pf.status === 'REJECTED'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {pf.status === 'CONVERTED'
                              ? 'تبدیل‌شده به فاکتور'
                              : pf.status === 'APPROVED'
                              ? 'تایید شده'
                              : pf.status === 'EXPIRED'
                              ? 'منقضی شده'
                              : pf.status === 'REJECTED'
                              ? 'رد شده'
                              : 'پیش‌نویس'}
                          </span>
                          {needsFollowUp && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300/70 dark:border-amber-700/70"
                              title="پیش‌فاکتور باز نیازمند پیگیری مشتری"
                            >
                              <Clock className="w-2.5 h-2.5" />
                              {ageDays.toLocaleString('fa-IR')} روز گذشته
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {pf.status !== 'CONVERTED' && (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              onClick={() => handleConvertProforma(pf.id)}
                              className="text-[11px] font-bold h-7 px-3 shadow-xs"
                            >
                              تبدیل به فاکتور فروش
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteProforma(pf.id, pf.proformaNumber)}
                            className="h-8 w-8 min-h-0 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="حذف پیش‌فاکتور فروش"
                            aria-label="حذف پیش‌فاکتور"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: SALES RETURNS LIST (مرجوعی از فروش) */}
      {activeSubTab === 'RETURNS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <RotateCcw className="w-4 h-4" style={{ color: 'var(--theme-primary)' }} />
              <span>سوابق برگشت از فروش ({salesReturns.length.toLocaleString('fa-IR')} سند)</span>
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <ResizableTh colKey="returnNumber" width={retColWidths.returnNumber} onStartResize={startRetResize}>شماره برگشتی</ResizableTh>
                  <ResizableTh colKey="invoiceNumber" width={retColWidths.invoiceNumber} onStartResize={startRetResize}>عطف به فاکتور</ResizableTh>
                  <ResizableTh colKey="customer" width={retColWidths.customer} onStartResize={startRetResize}>مشتری</ResizableTh>
                  <ResizableTh colKey="warehouse" width={retColWidths.warehouse} onStartResize={startRetResize}>انبار مرجوعی</ResizableTh>
                  <ResizableTh colKey="date" width={retColWidths.date} onStartResize={startRetResize}>تاریخ</ResizableTh>
                  <ResizableTh colKey="total" width={retColWidths.total} onStartResize={startRetResize}>مبلغ استرداد ({currLabel})</ResizableTh>
                  <ResizableTh colKey="docNum" width={retColWidths.docNum} onStartResize={startRetResize}>رسید انبار</ResizableTh>
                  <ResizableTh colKey="status" width={retColWidths.status} onStartResize={startRetResize}>وضعیت</ResizableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {salesReturns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      هیچ برگشت از فروشی ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  salesReturns.map((ret) => (
                    <tr key={ret.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3.5 py-3 font-bold font-mono" style={{ color: 'var(--theme-primary)' }}>{ret.returnNumber}</td>
                      <td className="px-3.5 py-3 font-semibold text-slate-800 dark:text-slate-200">{ret.invoiceNumber}</td>
                      <td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">{ret.customerTitleFa}</td>
                      <td className="px-3.5 py-3 text-slate-600 dark:text-slate-400">{ret.targetWarehouseTitleFa}</td>
                      <td className="px-3.5 py-3 text-slate-500 dark:text-slate-400">{ret.dateJalali}</td>
                      <td className="px-3.5 py-3 font-extrabold text-amber-700 dark:text-amber-400">
                        {irrToDisplayAmount(ret.totalRefundAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {ret.inventoryDocNumber}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                          ورود مجدد به انبار
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINT MODAL (Official A4 / Thermal POS Receipt) */}
      {showPrintModal && selectedInvoiceForView && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-3xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Header / Mode Switcher */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  پیش‌نمایش چاپ فاکتور فروش [{selectedInvoiceForView.invoiceNumber}]
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold border border-slate-200/80 dark:border-slate-700">
                  <Button
                    type="button"
                    variant={printMode === 'FAST_SIMPLE' ? 'success' : 'ghost'}
                    size="sm"
                    onClick={() => setPrintMode('FAST_SIMPLE')}
                    className="h-7 px-2.5 text-xs rounded-lg"
                  >
                    چاپ سریع (فاکتور ساده)
                  </Button>
                  <Button
                    type="button"
                    variant={printMode === 'A4' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setPrintMode('A4')}
                    className="h-7 px-2.5 text-xs rounded-lg"
                  >
                    فاکتور رسمی A4
                  </Button>
                  <Button
                    type="button"
                    variant={printMode === 'POS_RECEIPT' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setPrintMode('POS_RECEIPT')}
                    className="h-7 px-2.5 text-xs rounded-lg"
                  >
                    فیش حرارتی (80mm)
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPrintModal(false)}
                  className="h-8 w-8 min-h-0 p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                  aria-label="بستن"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {/* Printable Content Area */}
            <div className="printable-area border border-slate-200 rounded-lg p-6 bg-white shadow-inner">
              {printMode === 'FAST_SIMPLE' ? (
                /* FAST SIMPLE UN-OFFICIAL INVOICE LAYOUT (فاکتور ساده غیررسمی با فونت زار و تیتر) */
                <div className="space-y-5 text-slate-900 text-xs font-list">
                  {/* Header */}
                  <div className="flex justify-between items-center gap-3 border-b-2 border-emerald-600 pb-3">
                    <div className="flex items-center gap-3">
                      <MehreganTiandyPrintLogo variant="emblem" />
                      <div>
                        <h2 className="text-lg font-bold text-emerald-950 font-heading">
                          فاکتور فروش کالا و خدمات (ساده و سریع)
                        </h2>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          فروشگاه سیستم‌های امنیتی و نظارتی مهرگان · نمایندگی Tiandy
                        </p>
                      </div>
                    </div>
                    <div className="text-left font-mono text-xs bg-emerald-50 p-2 rounded-lg border border-emerald-200 shrink-0">
                      <p className="font-bold text-emerald-900">شماره: {selectedInvoiceForView.invoiceNumber}</p>
                      <p className="text-slate-700 mt-0.5">تاریخ: {selectedInvoiceForView.dateJalali}</p>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-800">خریدار / طرف حساب: </span>
                      <span className="font-extrabold text-slate-900">{selectedInvoiceForView.customerTitleFa}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-800">تحویل از انبار: </span>
                      <span>{selectedInvoiceForView.sourceWarehouseTitleFa}</span>
                    </div>
                  </div>

                  {/* Table */}
                  <table className="w-full text-right text-xs border border-slate-300 border-collapse">
                    <thead className="bg-emerald-50 text-emerald-950 font-bold border-b border-slate-300 font-heading">
                      <tr>
                        <th className="p-2 border-r border-slate-300 text-center">ردیف</th>
                        <th className="p-2 border-r border-slate-300">کد</th>
                        <th className="p-2 border-r border-slate-300">شرح کالا و تجهیزات</th>
                        <th className="p-2 border-r border-slate-300 text-center">تعداد</th>
                        <th className="p-2 border-r border-slate-300">قیمت واحد ({currLabel})</th>
                        <th className="p-2">جمع ردیف ({currLabel})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedInvoiceForView.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="p-2 border-r border-slate-300 text-center font-mono">{i + 1}</td>
                          <td className="p-2 border-r border-slate-300 font-mono">{l.itemCode}</td>
                          <td className="p-2 border-r border-slate-300">
                            <span className="font-bold">{l.itemTitleFa}</span>
                            {l.serialNumbers && l.serialNumbers.length > 0 && (
                              <p className="text-[10px] text-slate-500 font-sans mt-0.5">
                                سریال‌ها: {l.serialNumbers.join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-300 text-center font-bold font-mono">{l.quantity}</td>
                          <td className="p-2 border-r border-slate-300 font-mono">
                            {irrToDisplayAmount(l.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-2 font-bold font-mono">
                            {irrToDisplayAmount(l.netPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Summary */}
                  <div className="flex justify-end">
                    <div className="w-72 bg-emerald-50/50 p-3 rounded-lg border border-emerald-200 space-y-1.5 text-xs font-mono">
                      <div className="flex justify-between text-slate-700 font-bold">
                        <span>مبلغ کل فاکتور:</span>
                        <span>{irrToDisplayAmount(selectedInvoiceForView.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                      </div>
                      <div className="flex justify-between text-emerald-800 font-bold">
                        <span>دریافتی / نقدی:</span>
                        <span>{irrToDisplayAmount(selectedInvoiceForView.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                      </div>
                      <div className="flex justify-between text-rose-700 font-extrabold pt-1 border-t border-emerald-200">
                        <span>مانده حساب:</span>
                        <span>{irrToDisplayAmount(selectedInvoiceForView.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Signatures Box Required by User */}
                  <div className="grid grid-cols-2 gap-8 pt-8 mt-6 border-t border-slate-300 text-center font-sans">
                    <div className="p-4 border border-dashed border-slate-300 rounded-lg bg-slate-50">
                      <p className="font-bold text-slate-800 text-xs font-heading">
                        محل امضا و اثر انگشت خریدار
                      </p>
                      <div className="h-14 mt-2 flex items-center justify-center text-[10px] text-slate-400">
                        (تأیید تحویل کالا و صحت صورتحساب)
                      </div>
                    </div>
                    <div className="p-4 border border-dashed border-slate-300 rounded-lg bg-slate-50">
                      <p className="font-bold text-slate-800 text-xs font-heading">
                        محل امضا و مهر فروشنده
                      </p>
                      <div className="h-14 mt-2 flex items-center justify-center text-[10px] text-slate-400">
                        فروشگاه سیستم‌های امنیتی مهرگان
                      </div>
                    </div>
                  </div>
                </div>
              ) : printMode === 'A4' ? (
                /* OFFICIAL A4 INVOICE LAYOUT */
                <div className="space-y-6 text-slate-900 text-xs">
                  {/* Company Header */}
                  <div className="flex justify-between items-center gap-3 border-b border-slate-300 pb-4">
                    <div className="flex items-center gap-3">
                      <MehreganTiandyPrintLogo variant="full" />
                      <div className="border-r border-slate-200 pr-3">
                        <h2 className="text-sm font-extrabold text-slate-900">
                          فروشگاه سیستم‌های امنیتی و دوربین مداربسته مهرگان
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-1">
                          کد اقتصادی: 411-8920-3314 | شناسه ملی: 14009871230 | تلفن: 021-66748920
                        </p>
                      </div>
                    </div>
                    <div className="text-left border-r border-slate-200 pr-4 shrink-0">
                      <p className="font-extrabold text-blue-800 text-sm">
                        شماره: {selectedInvoiceForView.invoiceNumber}
                      </p>
                      <p className="text-slate-600 mt-0.5">تاریخ: {selectedInvoiceForView.dateJalali}</p>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-700">خریدار: </span>
                      <span className="font-extrabold text-slate-900">
                        {selectedInvoiceForView.customerTitleFa}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">انبار خروج: </span>
                      <span>{selectedInvoiceForView.sourceWarehouseTitleFa}</span>
                    </div>
                  </div>

                  {/* Line Items Grid */}
                  <table className="w-full text-right text-xs border border-slate-300">
                    <thead className="bg-slate-100 font-bold border-b border-slate-300">
                      <tr>
                        <th className="p-2 border-r border-slate-300">ردیف</th>
                        <th className="p-2 border-r border-slate-300">کد کالا</th>
                        <th className="p-2 border-r border-slate-300">شرح کالا / شماره سریال‌ها</th>
                        <th className="p-2 border-r border-slate-300 text-center">تعداد</th>
                        <th className="p-2 border-r border-slate-300">قیمت واحد ({currLabel})</th>
                        <th className="p-2">جمع کل ({currLabel})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedInvoiceForView.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="p-2 border-r border-slate-300 text-center">{i + 1}</td>
                          <td className="p-2 border-r border-slate-300 font-mono text-[11px]">{l.itemCode}</td>
                          <td className="p-2 border-r border-slate-300">
                            <p className="font-bold">{l.itemTitleFa}</p>
                            {l.serialNumbers && l.serialNumbers.length > 0 && (
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                سریال‌ها: {l.serialNumbers.join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-300 text-center font-bold">{l.quantity}</td>
                          <td className="p-2 border-r border-slate-300">
                            {irrToDisplayAmount(l.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-2 font-extrabold">{irrToDisplayAmount(l.netPriceIrr, displayCurrency).toLocaleString('fa-IR')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Total Summary */}
                  <div className="flex justify-end">
                    <div className="w-64 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>جمع کل فاکتور:</span>
                        <span className="font-bold">
                          {irrToDisplayAmount(selectedInvoiceForView.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                        </span>
                      </div>
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>مبلغ پرداختی:</span>
                        <span>{irrToDisplayAmount(selectedInvoiceForView.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                      </div>
                      <div className="flex justify-between text-rose-600 font-extrabold pt-1 border-t border-slate-200">
                        <span>مانده بدهی:</span>
                        <span>
                          {irrToDisplayAmount(selectedInvoiceForView.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* THERMAL POS RECEIPT LAYOUT (80mm) */
                <div className="max-w-xs mx-auto bg-amber-50/40 p-4 border border-dashed border-amber-300 font-mono text-xs text-slate-900 space-y-3 dir-rtl shadow-xs">
                  <div className="text-center space-y-1">
                    <MehreganTiandyPrintLogo variant="thermal" className="mb-1" />
                    <h3 className="font-extrabold text-sm text-slate-900">فروشگاه سیستم‌های امنیتی مهرگان</h3>
                    <p className="text-[10px] text-slate-500">صندوق فروش سریع - POS</p>
                    <div className="text-[10px] text-slate-600 border-t border-b border-dashed border-slate-300 py-1 my-2">
                      شماره: {selectedInvoiceForView.invoiceNumber} | {selectedInvoiceForView.dateJalali}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    {selectedInvoiceForView.lines.map((l, i) => (
                      <div key={i} className="flex justify-between border-b border-slate-200 pb-1">
                        <div>
                          <p className="font-bold text-slate-900">{l.itemTitleFa}</p>
                          <p className="text-[10px] text-slate-500">
                            {l.quantity} × {irrToDisplayAmount(l.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </p>
                        </div>
                        <span className="font-extrabold text-slate-900">
                          {irrToDisplayAmount(l.netPriceIrr, displayCurrency).toLocaleString('fa-IR')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-slate-300 pt-2 space-y-1 font-bold">
                    <div className="flex justify-between text-slate-900">
                      <span>جمع فاکتور:</span>
                      <span>{irrToDisplayAmount(selectedInvoiceForView.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>پرداختی کارتخوان:</span>
                      <span>{irrToDisplayAmount(selectedInvoiceForView.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-center text-slate-500 pt-2 border-t border-dashed border-slate-300">
                    با تشکر از خرید شما - گارانتی معتبر مهرگان
                  </p>
                </div>
              )}
            </div>

            {/* Print Trigger & Export Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <Button
                type="button"
                onClick={() => {
                  const exportLines = selectedInvoiceForView.lines.map((l, i) => ({
                    row: i + 1,
                    itemCode: l.itemCode,
                    itemTitleFa: l.itemTitleFa,
                    serials: l.serialNumbers?.join(', ') || '-',
                    quantity: l.quantity,
                    unitPriceDisplay: irrToDisplayAmount(l.unitPriceIrr, displayCurrency),
                    netPriceDisplay: irrToDisplayAmount(l.netPriceIrr, displayCurrency),
                  }));

                  exportToExcel(
                    `فاکتور_${selectedInvoiceForView.invoiceNumber}`,
                    `فاکتور ${selectedInvoiceForView.invoiceNumber}`,
                    [
                      { header: 'ردیف', key: 'row', width: 8 },
                      { header: 'کد کالا', key: 'itemCode', width: 14 },
                      { header: 'شرح کالا', key: 'itemTitleFa', width: 32 },
                      { header: 'سریال‌ها', key: 'serials', width: 24 },
                      { header: 'تعداد', key: 'quantity', width: 10 },
                      { header: `قیمت واحد (${currLabel})`, key: 'unitPriceDisplay', width: 18 },
                      { header: `جمع ردیف (${currLabel})`, key: 'netPriceDisplay', width: 20 },
                    ],
                    exportLines
                  );
                }}
                variant="outline"
                size="sm"
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
                className="text-xs font-bold text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 hover:bg-emerald-100"
              >
                دانلود اکسل اقلام
              </Button>

              <div className="flex items-center flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="w-3.5 h-3.5 text-blue-600" />}
                  onClick={() => {
                    if (!selectedInvoiceForView) return;
                    const isA4 = printMode === 'A4';
                    const isSimple = printMode === 'FAST_SIMPLE';
                    const isThermal = printMode === 'POS_RECEIPT';
                    const invHtml = `
                      <div class="header" style="display:flex; justify-content:space-between; align-items:center; gap:10px; border-bottom:2px solid ${isSimple ? '#059669' : '#0284c7'}; padding-bottom:10px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                          ${getMehreganTiandyLogoHtml({ compact: isThermal })}
                          <div>
                            <div style="font-size: ${isA4 || isSimple ? '15px' : '12px'}; font-weight:800; color:${isSimple ? '#065f46' : '#0369a1'};">
                              ${isSimple ? 'فاکتور فروش کالا و خدمات (ساده و سریع)' : 'فروشگاه سیستم‌های امنیتی و دوربین مداربسته مهرگان'}
                            </div>
                            <div style="font-size: 9px; color: #64748b">کد اقتصادی: 411-8920-3314 | شناسه ملی: 14009871230 | تلفن: 021-66748920</div>
                          </div>
                        </div>
                        <div style="text-align:left; font-size:11px; flex-shrink:0;">
                          <div><strong>شماره فاکتور:</strong> ${selectedInvoiceForView.invoiceNumber}</div>
                          <div><strong>تاریخ:</strong> ${selectedInvoiceForView.dateJalali}</div>
                        </div>
                      </div>

                      <div style="background:#f8fafc; padding:8px 12px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:12px; display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                        <div><strong>خریدار:</strong> ${selectedInvoiceForView.customerTitleFa}</div>
                        <div><strong>انبار خروج:</strong> ${selectedInvoiceForView.sourceWarehouseTitleFa}</div>
                      </div>

                      <table style="width:100%; border-collapse:collapse; margin-top:8px; margin-bottom:12px; font-size:${isA4 || isSimple ? '11px' : '9px'};">
                        <thead>
                          <tr style="background:${isSimple ? '#ecfdf5' : '#f1f5f9'}; font-weight:700;">
                            <th style="border:1px solid #cbd5e1; padding:6px; width:30px; text-align:center;">ردیف</th>
                            <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">کد کالا</th>
                            <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">شرح کالا و تجهیزات</th>
                            <th style="border:1px solid #cbd5e1; padding:6px; text-align:center;">تعداد</th>
                            <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">قیمت واحد (${currLabel})</th>
                            <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">جمع کل (${currLabel})</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${selectedInvoiceForView.lines
                            .map(
                              (l, i) => `
                            <tr>
                              <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${i + 1}</td>
                              <td style="border:1px solid #cbd5e1; padding:6px;">${l.itemCode || '-'}</td>
                              <td style="border:1px solid #cbd5e1; padding:6px;">
                                <strong>${l.itemTitleFa}</strong>
                                ${l.serialNumbers && l.serialNumbers.length > 0 ? `<br/><small style="color:#64748b">سریال: ${l.serialNumbers.join(', ')}</small>` : ''}
                              </td>
                              <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${l.quantity}</td>
                              <td style="border:1px solid #cbd5e1; padding:6px; text-align:left;">${irrToDisplayAmount(l.unitPriceIrr, displayCurrency).toLocaleString()}</td>
                              <td style="border:1px solid #cbd5e1; padding:6px; text-align:left;"><strong>${irrToDisplayAmount(l.netPriceIrr, displayCurrency).toLocaleString()}</strong></td>
                            </tr>
                          `
                            )
                            .join('')}
                        </tbody>
                      </table>

                      <div style="text-align:left; font-size:${isA4 || isSimple ? '12px' : '10px'}; font-weight:700; margin-top:10px; line-height:1.8;">
                        <div>جمع کل فاکتور: ${irrToDisplayAmount(selectedInvoiceForView.totalInvoiceAmountIrr, displayCurrency).toLocaleString()} ${currLabel}</div>
                        <div style="color:#047857">مبلغ پرداختی: ${irrToDisplayAmount(selectedInvoiceForView.paidAmountIrr, displayCurrency).toLocaleString()} ${currLabel}</div>
                        <div style="color:#e11d48">مانده بدهی: ${irrToDisplayAmount(selectedInvoiceForView.remainingBalanceIrr, displayCurrency).toLocaleString()} ${currLabel}</div>
                      </div>

                      <div style="margin-top:16px; text-align:center; font-size:9px; color:#64748b; border-top:1px dashed #cbd5e1; padding-top:8px;">
                        سیستم جامع حسابداری و فروش مهرگان
                      </div>
                    `;

                    downloadInvoiceHtml(
                      `فاکتور_${selectedInvoiceForView.invoiceNumber}`,
                      `فاکتور ${selectedInvoiceForView.invoiceNumber}`,
                      invHtml,
                      isThermal
                    );
                  }}
                  className="text-xs font-bold"
                  title="دانلود فایل HTML کامل برای چاپ آفلاین یا ارسال به خریدار"
                >
                  دانلود فایل HTML فاکتور
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    if (!selectedInvoiceForView) return;
                    try {
                      const isA4 = printMode === 'A4';
                      const isSimple = printMode === 'FAST_SIMPLE';
                      const isThermal = printMode === 'POS_RECEIPT';
                      const printTpl = loadInvoicePrintTemplate();
                      const invHtml = `
                        <div class="mrpt-doc">
                          ${buildPrintHeaderHtml({
                            companyName:
                              foundationData.settings?.companyName ||
                              (isSimple ? 'فاکتور فروش کالا و خدمات' : 'فروشگاه و مجموعه تجاری مهرگان'),
                            title: isSimple
                              ? 'فاکتور فروش ساده و سریع'
                              : isA4
                              ? 'صورت‌حساب رسمی فروش کالا و خدمات'
                              : 'فیش حرارتی صندوق فروش',
                            companyMeta: foundationData.settings?.phone
                              ? `تلفن: ${foundationData.settings.phone}`
                              : undefined,
                            accentColor: isSimple ? '#047857' : '#0f172a',
                            logoHtml: printTpl.showLogo ? getMehreganTiandyLogoHtml({ compact: isThermal }) : '',
                            metaRows: [
                              { label: 'شماره فاکتور', value: selectedInvoiceForView.invoiceNumber, mono: true },
                              { label: 'تاریخ صدور', value: selectedInvoiceForView.dateJalali },
                              { label: 'واحد پول', value: currLabel },
                            ],
                          })}

                          <div class="mrpt-info-box">
                            <div><span class="mrpt-info-lbl">خریدار:</span><strong>${escapePrintHtml(selectedInvoiceForView.customerTitleFa)}</strong></div>
                            <div><span class="mrpt-info-lbl">انبار خروج:</span><strong>${escapePrintHtml(selectedInvoiceForView.sourceWarehouseTitleFa)}</strong></div>
                          </div>

                          <table class="mrpt-table" style="font-size:${isA4 || isSimple ? '10px' : '9px'};">
                            <thead>
                              <tr>
                                <th class="center" style="width:32px;">ردیف</th>
                                <th class="center" style="width:74px;">کد کالا</th>
                                <th>شرح کالا و تجهیزات</th>
                                <th class="center" style="width:48px;">تعداد</th>
                                <th class="num" style="width:94px;">قیمت واحد (${escapePrintHtml(currLabel)})</th>
                                <th class="num" style="width:100px;">جمع کل (${escapePrintHtml(currLabel)})</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${selectedInvoiceForView.lines
                                .map(
                                  (l, i) => `
                                <tr>
                                  <td class="center mrpt-mono">${(i + 1).toLocaleString('fa-IR')}</td>
                                  <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(l.itemCode || '—')}</td>
                                  <td>
                                    <strong>${escapePrintHtml(l.itemTitleFa)}</strong>
                                    ${
                                      l.serialNumbers && l.serialNumbers.length > 0
                                        ? `<div class="mrpt-muted mrpt-ltr" style="text-align:right;">سریال: ${escapePrintHtml(l.serialNumbers.join(', '))}</div>`
                                        : ''
                                    }
                                  </td>
                                  <td class="center mrpt-mono mrpt-bal">${Number(l.quantity).toLocaleString('fa-IR')}</td>
                                  <td class="num mrpt-mono">${irrToDisplayAmount(l.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}</td>
                                  <td class="num mrpt-mono mrpt-bal">${irrToDisplayAmount(l.netPriceIrr, displayCurrency).toLocaleString('fa-IR')}</td>
                                </tr>
                              `
                                )
                                .join('')}
                            </tbody>
                          </table>

                          <div class="mrpt-summary-box">
                            <div class="mrpt-summary-row total">
                              <span>جمع کل قابل پرداخت:</span>
                              <span class="mrpt-mono">${irrToDisplayAmount(selectedInvoiceForView.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')} ${escapePrintHtml(currLabel)}</span>
                            </div>
                            <div class="mrpt-summary-row mrpt-in">
                              <span>مبلغ پرداخت‌شده:</span>
                              <strong class="mrpt-mono">${irrToDisplayAmount(selectedInvoiceForView.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')} ${escapePrintHtml(currLabel)}</strong>
                            </div>
                            <div class="mrpt-summary-row mrpt-out">
                              <span>مانده بدهی:</span>
                              <strong class="mrpt-mono">${irrToDisplayAmount(selectedInvoiceForView.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')} ${escapePrintHtml(currLabel)}</strong>
                            </div>
                          </div>

                          ${buildBankInfoPrintHtml(printTpl)}

                          ${(printTpl.showBuyerSignature || printTpl.showStampAndSignature) ? `
                            <div class="mrpt-sigs">
                              ${printTpl.showBuyerSignature ? '<div class="mrpt-sig-box"><div class="mrpt-sig-line"><div class="mrpt-sig-title">امضا و اثر انگشت خریدار</div></div></div>' : '<div class="mrpt-sig-box"></div>'}
                              ${printTpl.showStampAndSignature ? '<div class="mrpt-sig-box"><div class="mrpt-sig-line"><div class="mrpt-sig-title">امضا و مهر فروشنده</div></div></div>' : '<div class="mrpt-sig-box"></div>'}
                            </div>
                          ` : ''}

                          ${buildPrintFooterHtml(printTpl.footerNote.trim() || 'با تشکر از خرید و اعتماد شما')}
                        </div>
                      `;

                      await printHtmlContent({
                        title: `فاکتور ${selectedInvoiceForView.invoiceNumber}`,
                        bodyHtml: invHtml,
                        isThermal,
                      });
                    } catch {
                      window.print();
                    }
                  }}
                  className="text-xs font-bold"
                >
                  چاپ مستقیم فاکتور
                </Button>

                <Button
                  type="button"
                  variant="subtle"
                  size="sm"
                  leftIcon={<Monitor className="w-3.5 h-3.5" />}
                  onClick={() => window.print()}
                  className="text-xs font-bold"
                  title="چاپ با میانبر مرورگر"
                >
                  چاپ صفحه مرورگر
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SERIAL PICKER MODAL FOR CART LINE */}
      {serialPickerLineIndex !== null && cartLines[serialPickerLineIndex] && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Barcode className="w-4 h-4 text-blue-600" />
              انتخاب {cartLines[serialPickerLineIndex].quantity} شماره سریال برای «
              {cartLines[serialPickerLineIndex].itemTitleFa}»
            </h3>

            <p className="text-[11px] text-slate-500">
              سریال‌های فعال موجود در انبار انتخاب‌شده:
            </p>

            <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 text-xs">
              {(foundationData.itemSerials || [])
                ?.filter(
                  (s) =>
                    s.itemId === cartLines[serialPickerLineIndex].itemId &&
                    s.currentWarehouseId === posWarehouseId &&
                    s.status === 'IN_STOCK'
                )
                .map((s) => {
                  const isChecked = cartLines[serialPickerLineIndex].selectedSerials.includes(
                    s.serialNumber
                  );
                  return (
                    <label
                      key={s.id}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer border border-slate-100 dark:border-slate-800"
                    >
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{s.serialNumber}</span>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          const prevSerials = cartLines[serialPickerLineIndex].selectedSerials;
                          let nextSerials = [...prevSerials];
                          if (e.target.checked) {
                            if (nextSerials.length >= cartLines[serialPickerLineIndex].quantity) {
                              setFeedback({
                                type: 'error',
                                message: `تعداد سریال‌های انتخاب‌شده نمی‌تواند از ${cartLines[serialPickerLineIndex].quantity} بیشتر باشد.`,
                              });
                              return;
                            }
                            nextSerials.push(s.serialNumber);
                          } else {
                            nextSerials = nextSerials.filter((sn) => sn !== s.serialNumber);
                          }
                          setCartLines((cart) => {
                            const updated = [...cart];
                            updated[serialPickerLineIndex].selectedSerials = nextSerials;
                            return updated;
                          });
                        }}
                        className="rounded-xs text-blue-600 focus:ring-blue-500"
                      />
                    </label>
                  );
                })}
            </div>

            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              onClick={() => setSerialPickerLineIndex(null)}
              className="font-bold text-xs"
            >
              تایید سریال‌های انتخاب‌شده
            </Button>
          </div>
        </div>
      )}

      {/* RECEIPT PAYMENT MODAL */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReceipt}
            className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4"
          >
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              ثبت دریافت وجه بابت فاکتور [{showPaymentModal.invoiceNumber}]
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                مبلغ دریافتی ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(receiptAmount, displayCurrency)}
                onChange={(val) => setReceiptAmount(displayAmountToIrr(val, displayCurrency))}
                placeholder="0"
                unit={currLabel}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-extrabold text-emerald-700"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                روش پرداخت:
              </label>
              <select
                value={receiptMethod}
                onChange={(e) => setReceiptMethod(e.target.value as SalesPaymentMethod)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium"
              >
                <option value="POS">کارتخوان (POS)</option>
                <option value="CASH">نقدی</option>
                <option value="BANK_TRANSFER">حواله پایا / ساتنا</option>
                <option value="CHEQUE">چک صيادی</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span>حساب بانکی / کارتخوان / صندوق مقصد:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuickMasterType('BANK_ACCOUNT')}
                    className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold"
                  >
                    + بانک
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setQuickMasterType('CASH_BOX')}
                    className="text-[10px] text-amber-600 hover:text-amber-800 font-bold"
                  >
                    + صندوق
                  </button>
                </div>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  list="destination-accounts-list"
                  value={receiptBank}
                  onChange={(e) => setReceiptBank(e.target.value)}
                  placeholder="انتخاب یا تایپ نام حساب یا صندوق..."
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium"
                  required
                />
                <datalist id="destination-accounts-list">
                  {(foundationData.bankAccounts || []).map((b) => (
                    <option key={`bank-${b.id}`} value={`${b.bankNameFa} (${b.accountNumber})`} />
                  ))}
                  {(foundationData.cashBoxes || []).map((c) => (
                    <option key={`cash-${c.id}`} value={`صندوق ${c.titleFa} (${c.boxCode})`} />
                  ))}
                </datalist>
                <QuickAddButton
                  onClick={() => setQuickMasterType(receiptMethod === 'CASH' ? 'CASH_BOX' : 'BANK_ACCOUNT')}
                  title="افزودن حساب یا صندوق جدید"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                variant="success"
                size="md"
                className="flex-1 font-bold text-xs"
              >
                ثبت دریافت وجه
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setShowPaymentModal(null)}
                className="text-xs"
              >
                انصراف
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* SALES RETURN MODAL */}
      {showReturnModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReturn}
            className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              ثبت مرجوعی کالا بابت فاکتور [{showReturnModal.invoiceNumber}]
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span>انبار بازگشت کالا:</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuickMasterType('WAREHOUSE')}
                  leftIcon={<Plus className="w-3 h-3 text-blue-600" />}
                  className="text-[10px] text-blue-600 hover:text-blue-800 font-bold h-6 px-1.5"
                  title="افزودن سریع انبار جدید"
                >
                  انبار جدید
                </Button>
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={returnWarehouseId}
                  onChange={(e) => setReturnWarehouseId(Number(e.target.value))}
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.titleFa}
                    </option>
                  ))}
                </select>
                <QuickAddButton
                  onClick={() => setQuickMasterType('WAREHOUSE')}
                  title="افزودن سریع انبار جدید"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3">
              <p className="text-xs font-bold text-slate-700">اقلام مرجوعی:</p>
              {returnLines.map((l, idx) => {
                const itemObj = items.find((i) => i.id === l.itemId);
                return (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs"
                  >
                    <p className="font-bold text-slate-900">{itemObj?.titleFa}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-600">تعداد مرجوعی:</label>
                        <input
                          type="number"
                          value={l.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 1;
                            setReturnLines((prev) => {
                              const updated = [...prev];
                              updated[idx].quantity = val;
                              return updated;
                            });
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-600">مبلغ استرداد واحد ({currLabel}):</label>
                        <PriceInput
                          value={irrToDisplayAmount(l.unitRefundIrr, displayCurrency)}
                          onChange={(val) => {
                            setReturnLines((prev) => {
                              const updated = [...prev];
                              updated[idx].unitRefundIrr = displayAmountToIrr(val, displayCurrency);
                              return updated;
                            });
                          }}
                          className="w-full px-2 py-1 text-xs"
                          unit={currLabel}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                variant="warning"
                size="md"
                className="flex-1 font-bold text-xs"
              >
                ثبت قطعی مرجوعی و ورود به انبار
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setShowReturnModal(null)}
                className="text-xs"
              >
                انصراف
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* SALES EXCEL IMPORT PREVIEW MODAL */}
      {salesExcelImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <Card variant="default" padding="lg" className="w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-blue-600" />
                <h3 className="font-black text-sm text-slate-900 dark:text-slate-100">
                  پیش‌نمایش ورود فاکتورهای فروش از اکسل ({salesExcelImportInvoices.length.toLocaleString('fa-IR')} فاکتور)
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSalesExcelImportModalOpen(false)}
                className="h-8 w-8 p-0"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-3 flex flex-wrap items-center justify-between gap-2 text-blue-900 dark:text-blue-200">
              <span>واحد مبالغ تشخیص‌داده‌شده در فایل اکسل: <strong>{salesExcelDetectedUnit}</strong> (تبدیل خودکار به سیستم انجام شد)</span>
              <span className="font-mono font-bold">
                جمع کل: {formatIrrDisplay(salesExcelImportInvoices.reduce((s, i) => s + i.previewTotalIrr, 0), displayCurrency)}
              </span>
            </div>

            {salesExcelImportErrors.length > 0 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-bold">هشدارهای خواندن فایل اکسل:</div>
                {salesExcelImportErrors.slice(0, 5).map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 font-extrabold text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2">شماره فاکتور مبدأ</th>
                    <th className="px-3 py-2">مشتری</th>
                    <th className="px-3 py-2">تاریخ</th>
                    <th className="px-3 py-2 text-center">تعداد ردیف</th>
                    <th className="px-3 py-2">مبلغ ({currLabel})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {salesExcelImportInvoices.slice(0, 12).map((inv, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-bold text-blue-700 dark:text-blue-400">{inv.invoiceNumber || `ردیف ${idx + 1}`}</td>
                      <td className="px-3 py-2 font-sans font-bold">{inv.customerName}</td>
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
                  checked={salesExcelSkipDuplicates}
                  onChange={(e) => setSalesExcelSkipDuplicates(e.target.checked)}
                />
                <span>رد کردن فاکتورهای تکراری (در صورت وجود شماره فاکتور مشابه در سیستم)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={salesExcelSkipInventory}
                  onChange={(e) => setSalesExcelSkipInventory(e.target.checked)}
                />
                <span>ثبت بدون کسر از موجودی فعلی انبار (مناسب انتقال سوابق فروش قبلی بین دو برنامه)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={salesExcelRecordTreasury}
                  onChange={(e) => setSalesExcelRecordTreasury(e.target.checked)}
                />
                <span>افزایش همزمان مبالغ دریافت‌شده به موجودی حساب بانکی در خزانه</span>
              </label>

              {salesExcelRecordTreasury && (foundationData.bankAccounts || []).length > 0 && (
                <div className="pt-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">حساب بانکی مقصد واریز:</label>
                  <select
                    value={salesExcelBankId}
                    onChange={(e) => setSalesExcelBankId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                  >
                    {(foundationData.bankAccounts || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankNameFa} — {b.accountNumber} ({formatIrrDisplay(b.balanceIrr || 0, displayCurrency)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="outline" size="md" onClick={() => setSalesExcelImportModalOpen(false)}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                isLoading={isImportingSalesExcel}
                onClick={handleConfirmSalesExcelImport}
                leftIcon={<CheckCircle className="h-4 w-4" />}
              >
                ثبت نهایی {salesExcelImportInvoices.length.toLocaleString('fa-IR')} فاکتور فروش در سیستم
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
        defaultPartyRole={quickMasterDefaultRole}
        displayCurrency={displayCurrency}
        onSuccess={(result) => {
          if (result.type === 'PARTY') {
            setPosCustomerId(result.id);
          } else if (result.type === 'WAREHOUSE') {
            setPosWarehouseId(result.id);
          } else if (result.type === 'BANK_ACCOUNT') {
            setReceiptBank(result.title);
          } else if (result.type === 'CASH_BOX') {
            setReceiptBank(`صندوق ${result.title}`);
          }
          setFeedback({
            type: 'success',
            message: `«${result.title}» با موفقیت ثبت و بلافاصله انتخاب گردید.`,
          });
        }}
        onRefresh={onRefresh}
      />

      {/* CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={deleteConfirmState.isOpen}
        title={deleteConfirmState.title}
        message={deleteConfirmState.message}
        details={deleteConfirmState.details}
        errorMessage={deleteConfirmState.errorMessage}
        confirmText="حذف قطعی"
        cancelText="انصراف"
        isLoading={deleteConfirmState.isLoading}
        isDestructive={true}
        onConfirm={deleteConfirmState.onConfirm}
        onClose={() => setDeleteConfirmState((prev) => ({ ...prev, isOpen: false, errorMessage: null }))}
      />

      {/* CANCEL SALES INVOICE MODAL */}
      <Modal
        isOpen={cancelInvoiceId !== null}
        onClose={() => {
          if (!isCancellingInvoice) {
            setCancelInvoiceId(null);
            setCancelInvoiceError(null);
          }
        }}
        title="لغو فاکتور فروش و بازگشت کالا به انبار"
        size="sm"
      >
        <form onSubmit={handleConfirmCancelInvoice} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              علت لغو فاکتور فروش:
            </label>
            <input
              type="text"
              value={cancelReasonFa}
              onChange={(e) => setCancelReasonFa(e.target.value)}
              placeholder="مثلاً: انصراف مشتری یا اصلاح ردیف‌های فاکتور"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              autoFocus
            />
          </div>
          {cancelInvoiceError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {cancelInvoiceError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isCancellingInvoice}
              onClick={() => {
                setCancelInvoiceId(null);
                setCancelInvoiceError(null);
              }}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={isCancellingInvoice}
            >
              {isCancellingInvoice ? 'در حال لغو...' : 'تایید لغو فاکتور'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD SERVICE LINE MODAL */}
      <Modal
        isOpen={showAddServiceModal}
        onClose={() => setShowAddServiceModal(false)}
        title="افزودن ردیف خدمات نصب / سرویس فنی به فاکتور"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700 dark:text-slate-300">شرح خدمات / اجرت:</label>
            <input
              type="text"
              value={serviceLineTitle}
              onChange={(e) => setServiceLineTitle(e.target.value)}
              placeholder="مثلاً: اجرت نصب و کابل‌کشی ۴ عدد دوربین"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                اجرت پایه خدمات ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(serviceLineFeeIrr, displayCurrency)}
                onChange={(val) => {
                  const irr = displayAmountToIrr(val, displayCurrency);
                  setServiceLineFeeIrr(irr);
                  if (serviceLineInstallerId && !serviceWageManuallyEdited) {
                    setServiceLineInstallerWageIrr(irr);
                  }
                }}
                unit={currLabel}
                className="w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                هزینه‌های جانبی ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(serviceLineAdditionalExpIrr, displayCurrency)}
                onChange={(val) => {
                  setServiceLineAdditionalExpIrr(displayAmountToIrr(val, displayCurrency));
                }}
                unit={currLabel}
                className="w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                تکنسین / نصاب مجری (اختیاری):
              </label>
              <select
                value={serviceLineInstallerId}
                onChange={(e) => {
                  const nextInstId = e.target.value;
                  setServiceLineInstallerId(nextInstId);
                  if (!nextInstId) {
                    if (!serviceWageManuallyEdited) {
                      setServiceLineInstallerWageIrr(0);
                    }
                  } else if (!serviceWageManuallyEdited) {
                    setServiceLineInstallerWageIrr(serviceLineFeeIrr);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">— بدون اختصاص به تکنسین —</option>
                {installers.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                سهم اجرت تکنسین ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(serviceLineInstallerWageIrr, displayCurrency)}
                onChange={(val) => {
                  setServiceWageManuallyEdited(true);
                  setServiceLineInstallerWageIrr(displayAmountToIrr(val, displayCurrency));
                }}
                unit={currLabel}
                className="w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          {serviceLineInstallerId && (serviceLineInstallerWageIrr > 0 || serviceLineAdditionalExpIrr > 0) && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center justify-between">
              <span>مجموع بستانکاری ثبت‌شده به حساب نصاب (اجرت + هزینه‌های جانبی):</span>
              <span className="font-mono font-black">
                {irrToDisplayAmount(serviceLineInstallerWageIrr + serviceLineAdditionalExpIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddServiceModal(false)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                const totalCustomerServiceIrr = serviceLineFeeIrr + serviceLineAdditionalExpIrr;
                if (!serviceLineTitle.trim() || totalCustomerServiceIrr <= 0) {
                  setFeedback({ type: 'error', message: 'لطفاً شرح خدمات و مبلغ معتبر وارد کنید.' });
                  return;
                }
                const inst = installers.find((i) => i.id === Number(serviceLineInstallerId));
                setCartLines((prev) => [
                  ...prev,
                  {
                    itemId: 0,
                    itemCode: 'SVC-LINE',
                    itemTitleFa: serviceLineTitle.trim(),
                    unitNameFa: 'مورد',
                    isSerialized: false,
                    quantity: 1,
                    unitPriceIrr: totalCustomerServiceIrr,
                    discountIrr: 0,
                    vatAmountIrr: 0,
                    selectedSerials: [],
                    isService: true,
                    skipInventoryMovement: true,
                    installerId: inst?.id || null,
                    installerTitleFa: inst?.fullName || null,
                    installerWageIrr: inst ? serviceLineInstallerWageIrr : 0,
                    additionalExpensesIrr: inst ? serviceLineAdditionalExpIrr : 0,
                  },
                ]);
                setShowAddServiceModal(false);
                setFeedback({ type: 'success', message: `ردیف خدمات «${serviceLineTitle.trim()}» به فاکتور اضافه شد.` });
              }}
            >
              افزودن به اقلام فاکتور
            </Button>
          </div>
        </div>
      </Modal>

      {/* MERGE SERVICE ORDERS INTO CURRENT POS INVOICE MODAL */}
      <Modal
        isOpen={showMergeServiceModal}
        onClose={() => setShowMergeServiceModal(false)}
        title="ادغام سفارشات خدمات (تیکت کار و نصب) در فاکتور فروش"
        size="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              سفارشات خدمات باز را انتخاب کنید تا دستمزد و قطعات آن‌ها مستقیماً وارد سبد فاکتور فروش شود:
            </span>
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={mergeCustomerOnly}
                onChange={(e) => setMergeCustomerOnly(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>فقط سفارشات مشتری انتخاب‌شده</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/60">
            <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
              انتساب نصاب پیش‌فرض (برای سفارشات بدون نصاب):
            </span>
            <select
              value={mergeFallbackInstallerId}
              onChange={(e) => setMergeFallbackInstallerId(e.target.value)}
              className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] text-slate-900 dark:text-slate-100"
            >
              <option value="">— بدون تغییر —</option>
              {installers.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2">
            {openServiceTickets
              .filter((t) => !mergeCustomerOnly || t.customerId === posCustomerId)
              .map((t) => {
                const checked = selectedMergeTicketIds.includes(t.id);
                return (
                  <label
                    key={`t-${t.id}`}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-indigo-50/80 border-indigo-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMergeTicketIds((p) => [...p, t.id]);
                          } else {
                            setSelectedMergeTicketIds((p) => p.filter((id) => id !== t.id));
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <div className="font-black text-slate-900 dark:text-slate-100">
                          [{t.ticketNumber}] {t.titleFa}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          مشتری: <strong className="text-slate-700">{t.customerNameFa}</strong>
                          {t.technicianNameFa ? ` · تکنسین: ${t.technicianNameFa}` : ''}
                          {t.spareParts.length > 0 ? ` · ${t.spareParts.length} قطعه مصرفی` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-left font-mono font-black text-emerald-700">
                      {irrToDisplayAmount(t.totalCostIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                    </div>
                  </label>
                );
              })}

            {openInstallationJobs
              .filter((j) => !mergeCustomerOnly || j.customerId === posCustomerId)
              .map((j) => {
                const checked = selectedMergeJobIds.includes(j.id);
                return (
                  <label
                    key={`j-${j.id}`}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50/80 border-emerald-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMergeJobIds((p) => [...p, j.id]);
                          } else {
                            setSelectedMergeJobIds((p) => p.filter((id) => id !== j.id));
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                      />
                      <div>
                        <div className="font-black text-slate-900 dark:text-slate-100">
                          [{j.jobCode}] {j.titleFa}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          مشتری: <strong className="text-slate-700">{j.customerTitleFa}</strong>
                          {j.installerTitleFa ? ` · نصاب: ${j.installerTitleFa}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-left font-mono font-black text-emerald-700">
                      {irrToDisplayAmount(j.totalCostIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                    </div>
                  </label>
                );
              })}

            {openServiceOrdersCount === 0 && (
              <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                هیچ سفارش خدمات باز و فاکتورنشده‌ای در سیستم ثبت نشده است.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] text-slate-500">
              انتخاب‌شده: {(selectedMergeTicketIds.length + selectedMergeJobIds.length).toLocaleString('fa-IR')} سفارش خدمات
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowMergeServiceModal(false)}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={selectedMergeTicketIds.length + selectedMergeJobIds.length === 0}
                onClick={() => {
                  const chosenTickets = openServiceTickets.filter((t) => selectedMergeTicketIds.includes(t.id));
                  const chosenJobs = openInstallationJobs.filter((j) => selectedMergeJobIds.includes(j.id));
                  const newLines: CartLine[] = [];

                  const fallbackInst = installers.find((i) => i.id === Number(mergeFallbackInstallerId));
                  for (const t of chosenTickets) {
                    newLines.push({
                      itemId: 0,
                      itemCode: `SVC-${t.ticketNumber}`,
                      itemTitleFa: `خدمات فنی (${t.ticketNumber}): ${t.titleFa}`,
                      unitNameFa: 'مورد',
                      isSerialized: false,
                      quantity: 1,
                      unitPriceIrr: t.laborFeeIrr,
                      discountIrr: 0,
                      vatAmountIrr: 0,
                      selectedSerials: [],
                      isService: true,
                      skipInventoryMovement: true,
                      installerId: t.technicianId || fallbackInst?.id || null,
                      installerTitleFa: t.technicianNameFa || fallbackInst?.fullName || null,
                      installerWageIrr: t.laborFeeIrr || 0,
                    });
                    for (const part of t.spareParts) {
                      newLines.push({
                        itemId: part.itemId || 0,
                        itemCode: `PART-${part.itemId}`,
                        itemTitleFa: part.itemTitleFa,
                        unitNameFa: 'عدد',
                        isSerialized: false,
                        quantity: part.quantity,
                        unitPriceIrr: part.unitPriceIrr,
                        discountIrr: 0,
                        vatAmountIrr: 0,
                        selectedSerials: [],
                        isService: false,
                        skipInventoryMovement: true,
                      });
                    }
                  }

                  for (const j of chosenJobs) {
                    const pricedItems = (j.items || []).filter((it) => (Number(it.unitPriceIrr) || 0) > 0);
                    const pricedItemsTotal = pricedItems.reduce(
                      (sum, it) =>
                        sum + (Number(it.totalPriceIrr) || (Number(it.quantity) || 1) * (Number(it.unitPriceIrr) || 0)),
                      0
                    );
                    const baseServiceAmount = Math.max(0, (j.totalCostIrr || 0) - pricedItemsTotal);

                    if (baseServiceAmount > 0 || pricedItems.length === 0) {
                      const lineAmount = pricedItems.length === 0 ? j.totalCostIrr : baseServiceAmount;
                      newLines.push({
                        itemId: 0,
                        itemCode: `INS-${j.jobCode}`,
                        itemTitleFa: `خدمات نصب (${j.jobCode}): ${j.titleFa}`,
                        unitNameFa: 'مورد',
                        isSerialized: false,
                        quantity: 1,
                        unitPriceIrr: lineAmount,
                        discountIrr: 0,
                        vatAmountIrr: 0,
                        selectedSerials: [],
                        isService: true,
                        skipInventoryMovement: true,
                        installerId: j.installerId || fallbackInst?.id || null,
                        installerTitleFa: j.installerTitleFa || fallbackInst?.fullName || null,
                        installerWageIrr: pricedItems.length === 0 ? Number(j.serviceFeeIrr) || 0 : lineAmount,
                        additionalExpensesIrr: pricedItems.length === 0 ? Number(j.additionalExpensesIrr) || 0 : 0,
                      });
                    }

                    for (const it of pricedItems) {
                      const itemTotal =
                        Number(it.totalPriceIrr) || (Number(it.quantity) || 1) * (Number(it.unitPriceIrr) || 0);
                      newLines.push({
                        itemId: it.itemId || 0,
                        itemCode: it.itemId ? `PART-${it.itemId}` : 'SVC-ITEM',
                        itemTitleFa: `${it.itemTitleFa} (${j.jobCode})`,
                        unitNameFa: it.unitFa || 'مورد',
                        isSerialized: false,
                        quantity: Number(it.quantity) || 1,
                        unitPriceIrr: Number(it.unitPriceIrr) || 0,
                        discountIrr: 0,
                        vatAmountIrr: 0,
                        selectedSerials: [],
                        isService: true,
                        skipInventoryMovement: true,
                        installerId: j.installerId || null,
                        installerTitleFa: j.installerTitleFa || null,
                        installerWageIrr: j.installerId ? itemTotal : 0,
                        additionalExpensesIrr: 0,
                      });
                    }
                  }

                  const firstCid = chosenTickets[0]?.customerId || chosenJobs[0]?.customerId;
                  if (firstCid && (!posCustomerId || posCustomerId === walkInCustomer?.id)) {
                    setPosCustomerId(firstCid);
                  }

                  setCartLines((prev) => [...prev, ...newLines]);
                  setMergedServiceTicketIds((prev) => Array.from(new Set([...prev, ...selectedMergeTicketIds])));
                  setMergedInstallationJobIds((prev) => Array.from(new Set([...prev, ...selectedMergeJobIds])));
                  setShowMergeServiceModal(false);
                  setFeedback({
                    type: 'success',
                    message: `${chosenTickets.length + chosenJobs.length} سفارش خدمات با موفقیت در فاکتور فروش فعلی ادغام شد. می‌توانید کالاهای دیگر را نیز اضافه کرده و فاکتور نهایی را صادر کنید.`,
                  });
                }}
              >
                ادغام در فاکتور فروش فعلی
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <SmartPasteOrderModal
        isOpen={showSmartPasteModal}
        onClose={() => {
          setShowSmartPasteModal(false);
          setSmartPasteInitialText('');
        }}
        items={items}
        displayCurrency={displayCurrency}
        onInsertLines={handleInsertSmartPasteLines}
        initialText={smartPasteInitialText}
        autoAnalyze={Boolean(smartPasteInitialText)}
      />

      {/* Compact Right-Click Item Price History Menu */}
      <ItemPriceHistoryContextMenu
        menu={priceHistoryMenu}
        onClose={() => setPriceHistoryMenu(null)}
        items={items}
        salesInvoices={salesInvoices}
        purchaseInvoices={foundationData.purchaseInvoices || []}
        displayCurrency={displayCurrency}
      />

      {/* Mandatory Payment Method Confirmation Modal before saving Sales Invoice */}
      {showPaymentConfirmModal && (
        <Modal
          isOpen={showPaymentConfirmModal}
          onClose={() => setShowPaymentConfirmModal(false)}
          title={
            editingSalesInvoice
              ? `تأیید نحوه پرداخت و ویرایش فاکتور ${editingSalesInvoice.invoiceNumber}`
              : 'تأیید نهایی نحوه پرداخت پیش از ثبت فاکتور'
          }
          size="md"
        >
          {(() => {
            const isEditMode = Boolean(editingSalesInvoice);
            const useSplit = !isEditMode && splitPaymentEnabled;
            const paidIrr = useSplit ? calcSplitPaymentTotalIrr(splitPaymentValue) : posPaidAmount;
            const remainIrr = Math.max(0, cartTotalPayable - paidIrr);
            const activeCustomer =
              customers.find((c) => c.id === posCustomerId) || walkInCustomer || customers[0];
            const methodLabels: Record<SalesPaymentMethod, string> = {
              CASH: 'نقدی',
              POS: 'کارتخوان',
              BANK_TRANSFER: 'حواله بانکی',
              CHEQUE: 'چک صیادی',
              CREDIT: 'نسیه (اعتباری)',
              WALK_IN_QUICK_PAY: 'پرداخت سریع (مشتری گذری)',
            };
            const selectableMethods: SalesPaymentMethod[] = [
              'CASH',
              'POS',
              'BANK_TRANSFER',
              'CHEQUE',
              'CREDIT',
            ];

            return (
              <div
                className="space-y-4 text-xs"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isSubmittingPos) {
                    e.preventDefault();
                    void executeCheckoutQuickPos();
                  }
                }}
              >
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">مشتری:</span>
                    <span className="font-black text-slate-900 dark:text-slate-100">
                      {activeCustomer?.fullName || 'مشتری عمومی'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">تاریخ فاکتور:</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {posDateJalali}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700">
                    <span className="text-slate-700 dark:text-slate-300 font-bold">مبلغ کل قابل پرداخت:</span>
                    <span className="font-mono text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatIrrDisplay(cartTotalPayable, displayCurrency)}
                    </span>
                  </div>
                </div>

                {useSplit ? (
                  <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 space-y-1 text-indigo-950 dark:text-indigo-100">
                    <div className="font-black">روش انتخاب‌شده: پرداخت ترکیبی پیشرفته</div>
                    <div className="flex justify-between tabular-nums">
                      <span>جمع دریافتی (نقد/کارتخوان/حواله/چک):</span>
                      <span className="font-mono font-bold">{formatIrrDisplay(paidIrr, displayCurrency)}</span>
                    </div>
                    <div className="flex justify-between tabular-nums">
                      <span>باقیمانده نسیه:</span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                        {formatIrrDisplay(remainIrr, displayCurrency)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="font-extrabold text-slate-800 dark:text-slate-200">
                      نحوه پرداخت را بررسی یا تغییر دهید:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {selectableMethods.map((m) => {
                        const active = paymentMethod === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleSelectPaymentMethod(m)}
                            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                              active
                                ? m === 'CREDIT'
                                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                  : 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                            }`}
                          >
                            {methodLabels[m]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/35 p-3 space-y-1 text-amber-950 dark:text-amber-100">
                  <div className="flex items-center justify-between tabular-nums">
                    <span>مبلغ دریافتی الآن:</span>
                    <span className="font-mono font-black">{formatIrrDisplay(paidIrr, displayCurrency)}</span>
                  </div>
                  <div className="flex items-center justify-between tabular-nums">
                    <span>مانده بدهکار (نسیه):</span>
                    <span className="font-mono font-black">{formatIrrDisplay(remainIrr, displayCurrency)}</span>
                  </div>
                  <p className="text-[11px] pt-1.5 mt-1 border-t border-amber-200/80 dark:border-amber-800/70 font-semibold leading-relaxed">
                    {paidIrr <= 0
                      ? 'در حساب مشتری فقط ۱ سند ثبت می‌شود: سند فاکتور فروش نسیه به‌عنوان بدهکار (بدون سند دریافتی).'
                      : remainIrr > 0
                      ? 'در حساب مشتری ۲ سند ثبت می‌شود: (۱) کل مبلغ فاکتور به‌عنوان بدهکار و (۲) فقط مبلغ دریافتی الآن به‌عنوان بستانکار (باقیمانده نسیه بدهکار می‌ماند).'
                      : 'در حساب مشتری ۲ سند ثبت می‌شود: (۱) سند فاکتور فروش به‌عنوان بدهکار و (۲) سند دریافت/تسویه به‌عنوان بستانکار.'}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPaymentConfirmModal(false)}
                  >
                    بازگشت و اصلاح
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    autoFocus
                    disabled={isSubmittingPos}
                    onClick={() => void executeCheckoutQuickPos()}
                    className="bg-emerald-600 hover:bg-emerald-700 font-black px-5"
                  >
                    {isSubmittingPos
                      ? 'در حال ثبت...'
                      : editingSalesInvoice
                      ? 'تأیید و ذخیره ویرایش'
                      : 'تأیید و ثبت نهایی فاکتور'}
                  </Button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
};
