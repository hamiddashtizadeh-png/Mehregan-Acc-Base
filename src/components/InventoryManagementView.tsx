import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Layers,
  Barcode,
  Cpu,
  Boxes,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  FileText,
  ArrowRightLeft,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCcw,
  RefreshCw,
  Building2,
  Eye,
  Edit2,
  SlidersHorizontal,
  ChevronDown,
  Warehouse,
  Hash,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  DollarSign,
  TrendingUp,
  Tag,
  Check,
  X,
  ExternalLink,
  Download,
  FileSpreadsheet,
  Trash2,
  Truck,
  Phone,
  MapPin,
  User,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../utils/exportUtils';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { PriceInput } from './PriceInput';
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  FeedbackDialog,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Badge,
  Modal,
  StatCard,
  CollapsibleReportSummary,
} from './ui';
import {
  FoundationDataResponse,
  ItemRecord,
  ItemCategoryRecord,
  ItemBrandRecord,
  ItemUnitRecord,
  WarehouseRecord,
  ItemSerialRecord,
  InventoryDocumentRecord,
  ItemKardexEntry,
  InventoryDocType,
  SerialStatus,
  InventoryTransferRecord,
} from '../types/foundation';
import { ItemCardMobile } from './inventory/ItemCardMobile';
import { ItemFormModal } from './inventory/ItemFormModal';
import { SmartItemExcelImportModal } from './inventory/SmartItemExcelImportModal';
import { InventoryDocModal } from './inventory/InventoryDocModal';
import { BarcodeLabelPrintModal } from './inventory/BarcodeLabelPrintModal';
import {
  InventoryListsManagerModal,
  InventoryMasterListType,
} from './inventory/InventoryListsManagerModal';

interface InventoryManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
}

type SubTab = 'ITEMS' | 'KARDEX' | 'SERIALS' | 'DOCUMENTS' | 'WAREHOUSES' | 'TRANSFERS';

const DOC_TYPE_META: Record<
  InventoryDocType,
  { labelFa: string; variant: 'success' | 'info' | 'danger' | 'warning' | 'neutral' | 'blue' | 'purple' }
> = {
  INBOUND_PURCHASE: { labelFa: 'رسید ورود خرید', variant: 'success' },
  OUTBOUND_SALE: { labelFa: 'حواله خروج فروش', variant: 'info' },
  TRANSFER: { labelFa: 'انتقال بین انبارها', variant: 'blue' },
  INBOUND_RETURN: { labelFa: 'مرجوعی از مشتری', variant: 'purple' },
  OUTBOUND_RETURN: { labelFa: 'مرجوع به تأمین‌کننده', variant: 'warning' },
  ADJUSTMENT_IN: { labelFa: 'تعدیل افزایش', variant: 'success' },
  ADJUSTMENT_OUT: { labelFa: 'تعدیل کاهش', variant: 'danger' },
};

const SERIAL_STATUS_META: Record<SerialStatus, { labelFa: string; variant: 'success' | 'info' | 'warning' | 'danger' | 'purple' | 'neutral' }> = {
  IN_STOCK: { labelFa: 'موجود در انبار', variant: 'success' },
  DISPATCHED: { labelFa: 'تحویل / خارج شده', variant: 'info' },
  RESERVED: { labelFa: 'رزرو پروژه', variant: 'warning' },
  RETURNED: { labelFa: 'مرجوعی مشتری', variant: 'purple' },
  RETURNED_TO_SUPPLIER: { labelFa: 'مرجوع به تأمین‌کننده', variant: 'neutral' },
  DEFECTIVE: { labelFa: 'معیوب / گارانتی', variant: 'danger' },
};

export function InventoryManagementView({ foundationData, onRefresh }: InventoryManagementViewProps) {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const [subTab, setSubTab] = useState<SubTab>('ITEMS');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Extended summary cards toggle (Serials & Warehouses - hidden by default per user preference)
  const [showExtendedSummaryCards, setShowExtendedSummaryCards] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('mehregan_inv_extended_summary') === '1';
    } catch {
      return false;
    }
  });

  // Catalog Pagination
  const [itemPage, setItemPage] = useState<number>(1);
  const [itemPageSize, setItemPageSize] = useState<number | 'ALL'>(25);

  // Delete State
  const [itemToDelete, setItemToDelete] = useState<ItemRecord | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Live Data States
  const [items, setItems] = useState<ItemRecord[]>(foundationData.items || []);
  const [categories, setCategories] = useState<ItemCategoryRecord[]>(foundationData.itemCategories || []);
  const [brands, setBrands] = useState<ItemBrandRecord[]>(foundationData.itemBrands || []);
  const [units, setUnits] = useState<ItemUnitRecord[]>(foundationData.itemUnits || []);
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>(foundationData.warehouses || []);
  const [serials, setSerials] = useState<ItemSerialRecord[]>([]);
  const [documents, setDocuments] = useState<InventoryDocumentRecord[]>([]);
  const [summaryStats, setSummaryStats] = useState({
    totalItemsCount: 0,
    itemsWithStockCount: 0,
    totalStockQty: 0,
    totalValuationIrr: 0,
    totalPurchaseValuationIrr: 0,
    totalSaleValuationIrr: 0,
    lowStockItemsCount: 0,
    activeSerialsCount: 0,
    warehousesCount: 0,
  });

  // Filter States
  const enableHardwareMacTracking = foundationData.industryProfile
    ? foundationData.industryProfile.features.enableHardwareMacTracking
    : true;
  const [itemSearch, setItemSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<number | 'ALL'>('ALL');
  const [onlyLowStockFilter, setOnlyLowStockFilter] = useState(false);

  // Kardex States
  const [selectedKardexItemId, setSelectedKardexItemId] = useState<number | null>(null);
  const [selectedKardexWarehouseId, setSelectedKardexWarehouseId] = useState<number | 'ALL'>('ALL');
  const [kardexEntries, setKardexEntries] = useState<ItemKardexEntry[]>([]);
  const [kardexLoading, setKardexLoading] = useState(false);

  // Serial Tracker States
  const [serialSearch, setSerialSearch] = useState('');
  const [serialStatusFilter, setSerialStatusFilter] = useState<string>('ALL');
  const [serialWarehouseFilter, setSerialWarehouseFilter] = useState<number | 'ALL'>('ALL');

  // Documents States
  const [docTypeFilter, setDocTypeFilter] = useState<string>('ALL');
  const [docSearch, setDocSearch] = useState('');

  // Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [listsManagerTab, setListsManagerTab] = useState<InventoryMasterListType | null>(null);

  // Item Form State
  const [itemFormData, setItemFormData] = useState({
    titleFa: '',
    model: '',
    barcode: '',
    categoryId: 1,
    brandId: 1,
    unitId: 1,
    defaultWarehouseId: null as number | null,
    isSerialized: false,
    hasMacAddress: false,
    minStockAlert: 5,
    maxStockLevel: 50,
    purchasePriceIrr: 0,
    salePriceIrr: 0,
    imageUrl: '' as string,
    notes: '',
    specResolution: '4MP (2688x1520)',
    specLens: '2.8mm Starlight Fixed',
    specNightVision: '30m Smart IR',
    specPoe: 'true',
    specCasing: 'IP67 Metal (ضدآب و گردوغبار فلزی)',
    specCompression: 'H.265+ (پیشرفته و کم‌حجم)',
  });
  const [isSubmittingItem, setIsSubmittingItem] = useState(false);

  // Document Form State
  const [docFormData, setDocFormData] = useState({
    docType: 'INBOUND_PURCHASE' as InventoryDocType,
    dateJalali: '1405/01/29',
    sourceWarehouseId: 1,
    targetWarehouseId: 1,
    partyId: 1,
    itemId: 1,
    quantity: 1,
    unitCostIrr: 0,
    serialNumbersText: '',
    macAddressesText: '',
    notesFa: '',
  });
  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);

  // Warehouse Form State
  const [whFormData, setWhFormData] = useState({
    warehouseCode: '',
    titleFa: '',
    keeperNameFa: '',
    phone: '',
    addressFa: '',
    isDefault: false,
  });
  const [isSubmittingWarehouse, setIsSubmittingWarehouse] = useState(false);

  // Transfers State
  const [transfers, setTransfers] = useState<InventoryTransferRecord[]>(
    foundationData.inventoryTransfers || []
  );
  const [transfersLoading, setTransfersLoading] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferReceivingId, setTransferReceivingId] = useState<number | null>(null);

  const [transferFormData, setTransferFormData] = useState({
    sourceWarehouseId: 1,
    targetWarehouseId: 2,
    dateJalali: '1405/01/27',
    driverNameFa: '',
    vehiclePlateFa: '',
    notesFa: '',
    lines: [{ itemId: 1, quantity: 1, notesFa: '' }],
  });
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);

  // --------------------------------------------------------------------------
  // API LOADERS
  // --------------------------------------------------------------------------
  const loadTransfers = async () => {
    try {
      setTransfersLoading(true);
      const res = await fetch('/api/inventory/transfers');
      const data = await res.json();
      if (data.ok) {
        setTransfers(data.transfers || []);
      }
    } catch {
      // transient
    } finally {
      setTransfersLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'TRANSFERS') {
      loadTransfers();
    }
  }, [subTab]);

  useEffect(() => {
    const applySubTab = (detail: any) => {
      if (detail?.tab === 'INVENTORY') {
        if (detail.subTab) setSubTab(detail.subTab as SubTab);
        if (detail.openNewItem) {
          setEditingItem(null);
          setIsItemModalOpen(true);
        }
      }
    };
    const pending = (window as any).__mehreganPendingVoiceSubTab;
    if (pending?.tab === 'INVENTORY') {
      delete (window as any).__mehreganPendingVoiceSubTab;
      applySubTab(pending);
    }
    const listener = (e: Event) => applySubTab((e as CustomEvent).detail);
    window.addEventListener('mehregan:voice-subtab', listener);
    return () => window.removeEventListener('mehregan:voice-subtab', listener);
  }, []);

  const loadAllInventoryData = async () => {
    try {
      setLoading(true);
      const t = Date.now();
      const [itemsRes, catsRes, brandsRes, unitsRes, whRes, sumRes] = await Promise.all([
        fetch(`/api/inventory/items?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/inventory/categories?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/inventory/brands?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/inventory/units?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/inventory/warehouses?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/inventory/summary?_t=${t}`, { cache: 'no-store' }).then((r) => r.json()),
      ]);

      if (itemsRes.ok) setItems(itemsRes.items || []);
      if (catsRes.ok) setCategories(catsRes.categories || []);
      if (brandsRes.ok) setBrands(brandsRes.brands || []);
      if (unitsRes.ok) setUnits(unitsRes.units || []);
      if (whRes.ok) setWarehouses(whRes.warehouses || []);
      if (sumRes.ok) setSummaryStats(sumRes.data);
    } catch {
      // transient
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setItems(foundationData.items || []);
    if (Array.isArray(foundationData.itemCategories) && foundationData.itemCategories.length > 0) {
      setCategories(foundationData.itemCategories);
    }
    if (Array.isArray(foundationData.itemBrands) && foundationData.itemBrands.length > 0) {
      setBrands(foundationData.itemBrands);
    }
    if (Array.isArray(foundationData.itemUnits) && foundationData.itemUnits.length > 0) {
      setUnits(foundationData.itemUnits);
    }
    setWarehouses(foundationData.warehouses || []);
    setTransfers(foundationData.inventoryTransfers || []);
  }, [
    foundationData.items,
    foundationData.itemCategories,
    foundationData.itemBrands,
    foundationData.itemUnits,
    foundationData.warehouses,
    foundationData.inventoryTransfers,
  ]);

  useEffect(() => {
    loadAllInventoryData();
  }, []);

  useEffect(() => {
    if (subTab === 'SERIALS') {
      fetch('/api/inventory/serials')
        .then((r) => r.json())
        .then((data) => {
          if (data.ok) setSerials(data.serials || []);
        });
    }
  }, [subTab]);

  useEffect(() => {
    if (subTab === 'DOCUMENTS') {
      fetch('/api/inventory/documents')
        .then((r) => r.json())
        .then((data) => {
          if (data.ok) setDocuments(data.documents || []);
        });
    }
  }, [subTab]);

  const loadKardexForItem = async (itemId: number, whId?: number | 'ALL') => {
    try {
      setKardexLoading(true);
      setSelectedKardexItemId(itemId);
      const query = whId && whId !== 'ALL' ? `?warehouseId=${whId}` : '';
      const res = await fetch(`/api/inventory/kardex/${itemId}${query}`);
      const json = await res.json();
      if (json.ok) {
        setKardexEntries(json.kardex || []);
      }
    } catch {
      // transient
    } finally {
      setKardexLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'KARDEX' && items.length > 0 && selectedKardexItemId === null) {
      loadKardexForItem(items[0].id, selectedKardexWarehouseId);
    }
  }, [subTab, items, selectedKardexItemId, selectedKardexWarehouseId]);

  // --------------------------------------------------------------------------
  // FILTERING LOGIC
  // --------------------------------------------------------------------------
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategoryFilter !== 'ALL' && item.categoryId !== selectedCategoryFilter) return false;
      if (selectedBrandFilter !== 'ALL' && item.brandId !== selectedBrandFilter) return false;
      if (onlyLowStockFilter && !item.isLowStock) return false;
      if (itemSearch) {
        const s = itemSearch.toLowerCase().trim();
        const m1 = item.itemCode.toLowerCase().includes(s);
        const m2 = item.model.toLowerCase().includes(s);
        const m3 = item.titleFa.toLowerCase().includes(s);
        const m4 = item.barcode ? item.barcode.toLowerCase().includes(s) : false;
        if (!m1 && !m2 && !m3 && !m4) return false;
      }
      return true;
    });
  }, [items, selectedCategoryFilter, selectedBrandFilter, onlyLowStockFilter, itemSearch]);

  const inventoryValuationMetrics = useMemo(() => {
    let allStockQty = 0;
    let allItemsWithStock = 0;
    let allPurchaseIrr = 0;
    let allSaleIrr = 0;
    for (const item of items) {
      const stock = Number(item.totalStock) || 0;
      if (stock > 0) {
        allStockQty += stock;
        allItemsWithStock++;
        allPurchaseIrr += Math.round(stock * (Number(item.purchasePriceIrr) || 0));
        allSaleIrr += Math.round(stock * (Number(item.salePriceIrr) || 0));
      }
    }

    let filteredStockQty = 0;
    let filteredPurchaseIrr = 0;
    let filteredSaleIrr = 0;
    for (const item of filteredItems) {
      const stock = Number(item.totalStock) || 0;
      if (stock > 0) {
        filteredStockQty += stock;
        filteredPurchaseIrr += Math.round(stock * (Number(item.purchasePriceIrr) || 0));
        filteredSaleIrr += Math.round(stock * (Number(item.salePriceIrr) || 0));
      }
    }

    const totalStockQty = items.length > 0 ? allStockQty : (summaryStats.totalStockQty || 0);
    const itemsWithStockCount = items.length > 0 ? allItemsWithStock : (summaryStats.itemsWithStockCount || 0);
    const totalPurchaseValuationIrr =
      allPurchaseIrr > 0 || items.length > 0
        ? allPurchaseIrr
        : (summaryStats.totalPurchaseValuationIrr || summaryStats.totalValuationIrr || 0);
    const totalSaleValuationIrr =
      allSaleIrr > 0 || items.length > 0
        ? allSaleIrr
        : (summaryStats.totalSaleValuationIrr || 0);

    return {
      totalStockQty,
      itemsWithStockCount,
      totalPurchaseValuationIrr,
      totalSaleValuationIrr,
      filteredStockQty,
      filteredPurchaseIrr,
      filteredSaleIrr,
      isFiltered: filteredItems.length !== items.length,
    };
  }, [items, filteredItems, summaryStats]);

  useEffect(() => {
    setItemPage(1);
  }, [itemSearch, selectedCategoryFilter, selectedBrandFilter, onlyLowStockFilter, itemPageSize]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('mehregan_inv_extended_summary', showExtendedSummaryCards ? '1' : '0');
    } catch {
      // ignore
    }
  }, [showExtendedSummaryCards]);

  const totalItemPages = useMemo(() => {
    if (itemPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredItems.length / itemPageSize));
  }, [filteredItems.length, itemPageSize]);

  const safeItemPage = Math.min(itemPage, totalItemPages);

  const paginatedItems = useMemo(() => {
    if (itemPageSize === 'ALL') return filteredItems;
    const start = (safeItemPage - 1) * itemPageSize;
    return filteredItems.slice(start, start + itemPageSize);
  }, [filteredItems, itemPageSize, safeItemPage]);

  const filteredSerials = useMemo(() => {
    return serials.filter((s) => {
      if (serialStatusFilter !== 'ALL' && s.status !== serialStatusFilter) return false;
      if (serialWarehouseFilter !== 'ALL' && s.currentWarehouseId !== serialWarehouseFilter) return false;
      if (serialSearch) {
        const q = serialSearch.toLowerCase().trim();
        const m1 = s.serialNumber.toLowerCase().includes(q);
        const m2 = s.macAddress ? s.macAddress.toLowerCase().includes(q) : false;
        const m3 = s.itemTitleFa ? s.itemTitleFa.toLowerCase().includes(q) : false;
        if (!m1 && !m2 && !m3) return false;
      }
      return true;
    });
  }, [serials, serialStatusFilter, serialWarehouseFilter, serialSearch]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (docTypeFilter !== 'ALL' && d.docType !== docTypeFilter) return false;
      if (docSearch) {
        const q = docSearch.toLowerCase().trim();
        const m1 = d.docNumber.toLowerCase().includes(q);
        const m2 = d.partyNameFa ? d.partyNameFa.toLowerCase().includes(q) : false;
        const m3 = d.notesFa ? d.notesFa.toLowerCase().includes(q) : false;
        if (!m1 && !m2 && !m3) return false;
      }
      return true;
    });
  }, [documents, docTypeFilter, docSearch]);

  // --------------------------------------------------------------------------
  // HANDLERS
  // --------------------------------------------------------------------------
  const openCreateItemModal = () => {
    setEditingItem(null);
    setItemFormData({
      titleFa: '',
      model: '',
      barcode: '',
      categoryId: categories[0]?.id || 1,
      brandId: brands[0]?.id || 1,
      unitId: units[0]?.id || 1,
      defaultWarehouseId: warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || null,
      isSerialized: false,
      hasMacAddress: false,
      minStockAlert: 5,
      maxStockLevel: 50,
      purchasePriceIrr: 0,
      salePriceIrr: 0,
      imageUrl: '',
      notes: '',
      specResolution: '4MP (2688x1520)',
      specLens: '2.8mm Starlight Fixed',
      specNightVision: '30m Smart IR',
      specPoe: 'true',
      specCasing: 'IP67 Metal (ضدآب و گردوغبار فلزی)',
      specCompression: 'H.265+ (پیشرفته و کم‌حجم)',
    });
    setIsItemModalOpen(true);
  };

  const openEditItemModal = (item: ItemRecord) => {
    setEditingItem(item);
    setItemFormData({
      titleFa: item.titleFa,
      model: item.model,
      barcode: item.barcode || '',
      categoryId: item.categoryId,
      brandId: item.brandId,
      unitId: item.unitId,
      defaultWarehouseId: item.defaultWarehouseId ?? null,
      isSerialized: item.isSerialized,
      hasMacAddress: item.hasMacAddress,
      minStockAlert: item.minStockAlert,
      maxStockLevel: item.maxStockLevel || 50,
      purchasePriceIrr: item.purchasePriceIrr,
      salePriceIrr: item.salePriceIrr,
      imageUrl: item.imageUrl || '',
      notes: item.notes || '',
      specResolution: String(item.technicalSpecs?.resolution || '4MP (2688x1520)'),
      specLens: String(item.technicalSpecs?.lens || '2.8mm Starlight Fixed'),
      specNightVision: String(item.technicalSpecs?.nightVision || '30m Smart IR'),
      specPoe: String(item.technicalSpecs?.poe ?? true),
      specCasing: String(item.technicalSpecs?.casing || 'IP67 Metal (ضدآب و گردوغبار فلزی)'),
      specCompression: String(item.technicalSpecs?.compression || 'H.265+ (پیشرفته و کم‌حجم)'),
    });
    setIsItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSubmittingItem(true);
    try {
      const payload = {
        titleFa: itemFormData.titleFa,
        model: itemFormData.model,
        barcode: itemFormData.barcode || null,
        categoryId: Number(itemFormData.categoryId),
        brandId: Number(itemFormData.brandId),
        unitId: Number(itemFormData.unitId),
        defaultWarehouseId: itemFormData.defaultWarehouseId ? Number(itemFormData.defaultWarehouseId) : null,
        isSerialized: itemFormData.isSerialized,
        hasMacAddress: itemFormData.hasMacAddress,
        minStockAlert: Number(itemFormData.minStockAlert),
        maxStockLevel: Number(itemFormData.maxStockLevel),
        purchasePriceIrr: Number(itemFormData.purchasePriceIrr),
        salePriceIrr: Number(itemFormData.salePriceIrr),
        imageUrl: itemFormData.imageUrl || null,
        notes: itemFormData.notes,
        technicalSpecs: {
          resolution: itemFormData.specResolution,
          lens: itemFormData.specLens,
          nightVision: itemFormData.specNightVision,
          poe: itemFormData.specPoe === 'true',
          casing: itemFormData.specCasing,
          compression: itemFormData.specCompression,
        },
      };

      const url = editingItem ? `/api/inventory/items/${editingItem.id}` : '/api/inventory/items';
      const method = editingItem ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'کالا با موفقیت ذخیره شد.' });
        setIsItemModalOpen(false);
        setEditingItem(null);
        await loadAllInventoryData();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت کالا.' });
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطای ارتباط با سرور.' });
    } finally {
      setIsSubmittingItem(false);
    }
  };

  const handleToggleItemStatus = async (item: ItemRecord) => {
    try {
      const res = await fetch(`/api/inventory/items/${item.id}/status`, { method: 'PATCH' });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa });
        await loadAllInventoryData();
      } else {
        setFeedback({ type: 'error', message: data.messageFa });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در تغییر وضعیت کالا.' });
    }
  };

  const handleDeleteItem = (item: ItemRecord) => {
    setItemToDelete(item);
    setDeleteError(null);
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete) return;
    setIsDeletingItem(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/inventory/items/${itemToDelete.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || `کالای «${itemToDelete.titleFa}» با موفقیت حذف گردید.` });
        setItemToDelete(null);
        setDeleteError(null);
        await loadAllInventoryData();
        await onRefresh();
      } else {
        const msg = data.messageFa || 'امکان حذف کالا وجود ندارد به دلیل وجود گردش انبار، فاکتور خرید/فروش یا کاردکس.';
        setDeleteError(msg);
        setFeedback({ type: 'error', message: msg });
      }
    } catch {
      const msg = 'خطا در ارتباط با سرور هنگام حذف کالا.';
      setDeleteError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsDeletingItem(false);
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSubmittingDoc(true);
    try {
      const serialList = docFormData.serialNumbersText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const macList = docFormData.macAddressesText
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean);

      const payload = {
        docType: docFormData.docType,
        dateJalali: docFormData.dateJalali,
        sourceWarehouseId:
          docFormData.docType === 'INBOUND_PURCHASE' || docFormData.docType === 'INBOUND_RETURN' || docFormData.docType === 'ADJUSTMENT_IN'
            ? null
            : Number(docFormData.sourceWarehouseId),
        targetWarehouseId:
          docFormData.docType === 'OUTBOUND_SALE' || docFormData.docType === 'OUTBOUND_RETURN' || docFormData.docType === 'ADJUSTMENT_OUT'
            ? null
            : Number(docFormData.targetWarehouseId),
        partyId: Number(docFormData.partyId),
        lines: [
          {
            itemId: Number(docFormData.itemId),
            quantity: Number(docFormData.quantity),
            unitCostIrr: Number(docFormData.unitCostIrr),
            serialNumbers: serialList,
            macAddresses: macList,
          },
        ],
        notesFa: docFormData.notesFa,
      };

      const res = await fetch('/api/inventory/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'سند انبار با موفقیت ثبت شد.' });
        setIsDocModalOpen(false);
        await loadAllInventoryData();
        if (subTab === 'DOCUMENTS') {
          const docRes = await fetch('/api/inventory/documents').then((r) => r.json());
          if (docRes.ok) setDocuments(docRes.documents || []);
        }
        if (selectedKardexItemId) {
          await loadKardexForItem(selectedKardexItemId, selectedKardexWarehouseId);
        }
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت سند انبار.' });
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطای ارتباط با سرور.' });
    } finally {
      setIsSubmittingDoc(false);
    }
  };

  const handleSaveWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSubmittingWarehouse(true);
    try {
      const res = await fetch('/api/inventory/warehouses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(whFormData),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'انبار جدید با موفقیت ایجاد گردید.' });
        setIsWarehouseModalOpen(false);
        setWhFormData({
          warehouseCode: '',
          titleFa: '',
          keeperNameFa: '',
          phone: '',
          addressFa: '',
          isDefault: false,
        });
        await loadAllInventoryData();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ایجاد انبار.' });
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطای سرور.' });
    } finally {
      setIsSubmittingWarehouse(false);
    }
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (transferFormData.sourceWarehouseId === transferFormData.targetWarehouseId) {
      setFeedback({ type: 'error', message: 'انبار مبدأ و انبار مقصد نمی‌توانند یکسان باشند.' });
      return;
    }
    const invalidLine = transferFormData.lines.find((l) => !l.itemId || l.quantity <= 0);
    if (invalidLine) {
      setFeedback({ type: 'error', message: 'لطفاً کالا و تعداد معتبر را برای همه ردیف‌ها وارد کنید.' });
      return;
    }
    setIsSubmittingTransfer(true);
    try {
      const res = await fetch('/api/inventory/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(transferFormData),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'حواله ترانزیت بین‌انبار با موفقیت ثبت شد.' });
        setIsTransferModalOpen(false);
        await loadTransfers();
        await loadAllInventoryData();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت حواله ترانزیت کالا.' });
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطای ارتباط با سرور.' });
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  const handleReceiveTransfer = async (transferId: number) => {
    try {
      setTransferReceivingId(transferId);
      const res = await fetch(`/api/inventory/transfers/${transferId}/receive`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'محموله ترانزیت با موفقیت تحویل گرفته شد.' });
        await loadTransfers();
        await loadAllInventoryData();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در تحویل محموله ترانزیت.' });
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطای ارتباط با سرور.' });
    } finally {
      setTransferReceivingId(null);
    }
  };

  const selectedKardexItem = items.find((i) => i.id === selectedKardexItemId);

  return (
    <div className="space-y-6 dir-rtl text-right">
      {/* --------------------------------------------------------------------- */}
      {/* FEEDBACK ALERT                                                        */}
      {/* --------------------------------------------------------------------- */}
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* --------------------------------------------------------------------- */}
      {/* 1. TOP STATISTICAL DASHBOARD (خلاصه گزارش + ارزش خرید/فروش + بخش مخفی) */}
      {/* --------------------------------------------------------------------- */}
      <CollapsibleReportSummary
        label="خلاصه گزارش"
        subtitleFa="اقلام، موجودی کل، ارزش خرید و فروش موجودی و نقطه سفارش"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              <span>
                مجموع موجودی فعلی انبارها:{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {inventoryValuationMetrics.totalStockQty.toLocaleString('fa-IR')}
                </strong>{' '}
                عدد در{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {inventoryValuationMetrics.itemsWithStockCount.toLocaleString('fa-IR')}
                </strong>{' '}
                قلم کالا
              </span>
              {inventoryValuationMetrics.isFiltered && (
                <span className="text-blue-600 dark:text-blue-400 font-bold mr-2">
                  · فیلتر فعلی: {inventoryValuationMetrics.filteredStockQty.toLocaleString('fa-IR')} عدد (خرید{' '}
                  {irrToDisplayAmount(inventoryValuationMetrics.filteredPurchaseIrr, displayCurrency).toLocaleString('fa-IR')} / فروش{' '}
                  {irrToDisplayAmount(inventoryValuationMetrics.filteredSaleIrr, displayCurrency).toLocaleString('fa-IR')} {currShort})
                </span>
              )}
            </div>

            <label className="inline-flex items-center gap-2 select-none cursor-pointer rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <input
                type="checkbox"
                checked={showExtendedSummaryCards}
                onChange={(e) => setShowExtendedSummaryCards(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer accent-purple-600"
              />
              <span>نمایش واحدهای سریال‌دار و انبارهای فعال</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Total Catalog Items */}
            <StatCard
              title="کل اقلام و موجودی کل"
              value={inventoryValuationMetrics.totalStockQty.toLocaleString('fa-IR')}
              unit="عدد / واحد موجود"
              icon={<Boxes className="w-5 h-5" />}
              description={`${items.length.toLocaleString('fa-IR')} قلم در کاتالوگ · ${inventoryValuationMetrics.itemsWithStockCount.toLocaleString('fa-IR')} قلم دارای موجودی`}
              color="blue"
            />

            {/* Total Purchase Valuation */}
            <StatCard
              title="ارزش کل خرید موجودی فعلی"
              value={irrToDisplayAmount(inventoryValuationMetrics.totalPurchaseValuationIrr, displayCurrency).toLocaleString('fa-IR')}
              unit={currLabel}
              icon={<DollarSign className="w-5 h-5" />}
              description={
                displayCurrency === 'IRT'
                  ? `معادل ${inventoryValuationMetrics.totalPurchaseValuationIrr.toLocaleString('fa-IR')} ریال`
                  : `معادل ${irrToDisplayAmount(inventoryValuationMetrics.totalPurchaseValuationIrr, 'IRT').toLocaleString('fa-IR')} تومان`
              }
              color="emerald"
            />

            {/* Total Sale Valuation */}
            <StatCard
              title="ارزش کل فروش موجودی فعلی"
              value={irrToDisplayAmount(inventoryValuationMetrics.totalSaleValuationIrr, displayCurrency).toLocaleString('fa-IR')}
              unit={currLabel}
              icon={<TrendingUp className="w-5 h-5" />}
              description={
                displayCurrency === 'IRT'
                  ? `معادل ${inventoryValuationMetrics.totalSaleValuationIrr.toLocaleString('fa-IR')} ریال`
                  : `معادل ${irrToDisplayAmount(inventoryValuationMetrics.totalSaleValuationIrr, 'IRT').toLocaleString('fa-IR')} تومان`
              }
              color="cyan"
            />

            {/* Low Stock Warning */}
            <StatCard
              title="هشدار نقطه سفارش"
              value={summaryStats.lowStockItemsCount.toLocaleString('fa-IR')}
              unit="قلم بحرانی"
              icon={<AlertTriangle className="w-5 h-5" />}
              description={onlyLowStockFilter ? 'فیلتر کم‌موجودی فعال است (کلیک برای لغو)' : 'کلیک برای فیلتر اقلام نیازمند خرید'}
              color={summaryStats.lowStockItemsCount > 0 ? 'amber' : 'slate'}
              onClick={() => {
                setSubTab('ITEMS');
                setOnlyLowStockFilter((prev) => !prev);
              }}
            />
          </div>

          {showExtendedSummaryCards && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* Serialized Units */}
              <StatCard
                title="واحدهای سریال‌دار"
                value={summaryStats.activeSerialsCount.toLocaleString('fa-IR')}
                unit="دستگاه فعال"
                icon={<Barcode className="w-5 h-5" />}
                description="موجود در انبارها با شناسه یکتا"
                color="purple"
              />

              {/* Warehouses Count */}
              <StatCard
                title="انبارها و شعب فعال"
                value={warehouses.length.toLocaleString('fa-IR')}
                unit="انبار مستقل"
                icon={<Warehouse className="w-5 h-5" />}
                description="مرکزی، خدمات، ترانزیت و پروژه‌ها"
                color="slate"
              />
            </div>
          )}
        </div>
      </CollapsibleReportSummary>

      {/* --------------------------------------------------------------------- */}
      {/* 2. SUBTABS NAVIGATION & PRIMARY ACTIONS                               */}
      {/* --------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-2.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Navigation Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-none">
          <Button
            type="button"
            variant={subTab === 'ITEMS' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('ITEMS')}
            leftIcon={<Package className="w-4 h-4" />}
          >
            کالاها و کاتالوگ ({items.length})
          </Button>

          <Button
            type="button"
            variant={subTab === 'KARDEX' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('KARDEX')}
            leftIcon={<TrendingUp className="w-4 h-4" />}
          >
            کاردکس کالا (Ledger)
          </Button>

          <Button
            type="button"
            variant={subTab === 'SERIALS' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('SERIALS')}
            leftIcon={<Barcode className="w-4 h-4" />}
          >
            رهگیری سریال و MAC
          </Button>

          <Button
            type="button"
            variant={subTab === 'DOCUMENTS' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('DOCUMENTS')}
            leftIcon={<FileText className="w-4 h-4" />}
          >
            اسناد انبار ({documents.length})
          </Button>

          <Button
            type="button"
            variant={subTab === 'WAREHOUSES' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('WAREHOUSES')}
            leftIcon={<Warehouse className="w-4 h-4" />}
          >
            مدیریت انبارها ({warehouses.length})
          </Button>

          <Button
            type="button"
            variant={subTab === 'TRANSFERS' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setSubTab('TRANSFERS')}
            leftIcon={<ArrowRightLeft className="w-4 h-4" />}
          >
            ترانزیت و انتقال ({transfers.length})
          </Button>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateItemModal}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            تعریف کالای جدید
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExcelImportModalOpen(true)}
            leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            ورود هوشمند از اکسل / PDF
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsBarcodeModalOpen(true)}
            leftIcon={<Barcode className="w-4 h-4 text-indigo-600" />}
          >
            چاپ برچسب قیمت و بارکد
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setListsManagerTab('CATEGORY')}
            leftIcon={<Layers className="w-4 h-4" />}
          >
            مدیریت دسته، انبار، برند و واحد
          </Button>

          <Button
            type="button"
            variant="success"
            size="sm"
            onClick={() => setIsDocModalOpen(true)}
            leftIcon={<ArrowDownLeft className="w-4 h-4" />}
          >
            ثبت سند انبار
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={loadAllInventoryData}
            disabled={loading}
            title="به‌روزرسانی داده‌ها"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </Button>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 1: ITEMS & CATALOG (کالاها و کاتالوگ انبار)                     */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'ITEMS' && (
        <div className="space-y-4">
          <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  فهرست اقلام و مشخصات کاتالوگ تجهیزات
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredItems.length} قلم کالا بر اساس فیلترهای انتخابی (از مجموع {items.length} کالا)
                </CardDescription>
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const exportData = filteredItems.map((item) => ({
                      itemCode: item.itemCode,
                      barcode: item.barcode || '-',
                      titleFa: item.titleFa,
                      model: item.model || '-',
                      category: categories.find((c) => c.id === item.categoryId)?.nameFa || '-',
                      brand: brands.find((b) => b.id === item.brandId)?.nameFa || '-',
                      stock: item.totalStock ?? 0,
                      buyPriceIrr: (item.purchasePriceIrr ?? 0).toLocaleString(),
                      sellPriceIrr: (item.salePriceIrr ?? 0).toLocaleString(),
                      trackingType: item.isSerialized ? 'سریال‌دار' : item.hasMacAddress ? 'مک‌آدرس' : 'تعدادی ساده',
                    }));
                    exportToExcel(
                      `موجودی_کالاها_${Date.now()}`,
                      'موجودی کالاها',
                      [
                        { header: 'کد کالا', key: 'itemCode', width: 14 },
                        { header: 'بارکد', key: 'barcode', width: 16 },
                        { header: 'عنوان کالا', key: 'titleFa', width: 34 },
                        { header: 'مدل سخت‌افزاری', key: 'model', width: 18 },
                        { header: 'دسته‌بندی', key: 'category', width: 18 },
                        { header: 'برند', key: 'brand', width: 14 },
                        { header: 'موجودی کل', key: 'stock', width: 12 },
                        { header: 'قیمت خرید (ریال)', key: 'buyPriceIrr', width: 18 },
                        { header: 'قیمت فروش (ریال)', key: 'sellPriceIrr', width: 18 },
                        { header: 'نوع رهگیری', key: 'trackingType', width: 16 },
                      ],
                      exportData
                    );
                  }}
                  leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
                >
                  خروجی اکسل
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const exportData = filteredItems.map((item) => ({
                      itemCode: item.itemCode,
                      titleFa: item.titleFa,
                      model: item.model || '-',
                      category: categories.find((c) => c.id === item.categoryId)?.nameFa || '-',
                      brand: brands.find((b) => b.id === item.brandId)?.nameFa || '-',
                      stock: `${item.totalStock ?? 0} عدد`,
                      sellPriceIrr: `${(item.salePriceIrr ?? 0).toLocaleString()} ریال`,
                    }));
                    exportToPdf(
                      'گزارش رسمی موجودی انبار و کاتالوگ کالاهای امنیتی و دوربین مهرگان',
                      [
                        { header: 'کد کالا', key: 'itemCode' },
                        { header: 'عنوان و شرح کالا', key: 'titleFa' },
                        { header: 'مدل', key: 'model' },
                        { header: 'دسته', key: 'category' },
                        { header: 'برند', key: 'brand' },
                        { header: 'موجودی', key: 'stock' },
                        { header: 'قیمت فروش', key: 'sellPriceIrr' },
                      ],
                      exportData,
                      {
                        docNumber: `REP-STOCK-${Date.now().toString().slice(-6)}`,
                        summaryFa: `اقلام: ${filteredItems.length} قلم (${inventoryValuationMetrics.filteredStockQty.toLocaleString('fa-IR')} عدد) | ارزش خرید: ${irrToDisplayAmount(inventoryValuationMetrics.filteredPurchaseIrr, displayCurrency).toLocaleString('fa-IR')} ${currLabel} | ارزش فروش: ${irrToDisplayAmount(inventoryValuationMetrics.filteredSaleIrr, displayCurrency).toLocaleString('fa-IR')} ${currLabel}`,
                      }
                    );
                  }}
                  leftIcon={<Download className="w-4 h-4 text-rose-600" />}
                >
                  خروجی PDF
                </Button>
              </div>
            </div>

            {/* Filter Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2">
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="جستجو در عنوان، مدل سخت‌افزاری، کد یا بارکد..."
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  rightIcon={<Search className="w-4 h-4" />}
                />
              </div>

              <div>
                <Select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                >
                  <option value="ALL">همه دسته‌بندی‌ها</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Select
                  value={selectedBrandFilter}
                  onChange={(e) => setSelectedBrandFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                >
                  <option value="ALL">همه برندها</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nameFa}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Checkbox Filter & Page Size Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyLowStockFilter}
                  onChange={(e) => setOnlyLowStockFilter(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  فقط کالاهای رو به اتمام (زیر نقطه سفارش انبار)
                </span>
              </label>

              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold whitespace-nowrap">نمایش در صفحه:</span>
                <select
                  value={itemPageSize}
                  onChange={(e) =>
                    setItemPageSize(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <option value={25}>۲۵ ردیف</option>
                  <option value={50}>۵۰ ردیف</option>
                  <option value={100}>۱۰۰ ردیف</option>
                  <option value="ALL">همه ({filteredItems.length.toLocaleString('fa-IR')})</option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                کالایی با فیلترهای مشخص‌شده در کاتالوگ یافت نشد.
              </div>
            ) : (
              <>
                {/* Desktop Compact Responsive Table (Zero Horizontal Scroll) */}
                <div className="hidden md:block">
                  <Table
                    wrapperClassName="max-h-[62vh] overflow-y-auto overflow-x-hidden rounded-none border-0"
                    className="w-full table-fixed"
                  >
                    <TableHeader className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs">
                      <TableRow>
                        <TableHead className="px-3 py-2.5">شرح کالا، کد و مشخصات</TableHead>
                        <TableHead className="w-[120px] px-2.5 py-2.5">دسته و برند</TableHead>
                        <TableHead className="w-[88px] px-2 py-2.5 text-center">موجودی</TableHead>
                        <TableHead numeric className="w-[104px] px-2.5 py-2.5">
                          خرید ({currShort})
                        </TableHead>
                        <TableHead numeric className="w-[104px] px-2.5 py-2.5">
                          فروش ({currShort})
                        </TableHead>
                        <TableHead className="w-[136px] px-2 py-2.5 text-center">عملیات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedItems.map((item) => {
                        const catName =
                          item.categoryNameFa ||
                          categories.find((c) => c.id === item.categoryId)?.nameFa ||
                          '-';
                        const brandName =
                          item.brandName ||
                          brands.find((b) => b.id === item.brandId)?.nameFa ||
                          '-';
                        const hasDistinctModel =
                          Boolean(item.model) &&
                          item.model.trim().toLowerCase() !== item.titleFa.trim().toLowerCase();

                        return (
                          <TableRow
                            key={item.id}
                            className={item.status !== 'ACTIVE' ? 'opacity-65 bg-slate-50/60 dark:bg-slate-900/40' : ''}
                          >
                            <TableCell className="px-3 py-2 min-w-0">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {item.imageUrl && (
                                  <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                                    <img
                                      src={item.imageUrl}
                                      alt={item.model || item.titleFa}
                                      className="w-full h-full object-contain"
                                      loading="lazy"
                                    />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div
                                    className="font-bold text-slate-900 dark:text-slate-100 truncate leading-snug"
                                    title={item.titleFa}
                                  >
                                    {item.titleFa}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1">
                                    <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                                      {item.itemCode}
                                    </span>
                                    {hasDistinctModel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono text-blue-700 dark:text-blue-400 truncate">
                                          {item.model}
                                        </span>
                                      </>
                                    )}
                                    {item.barcode && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono">{item.barcode}</span>
                                      </>
                                    )}
                                    {item.isSerialized && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                    <span className="text-purple-700 dark:text-purple-400 font-semibold">
                                      سریال‌دار{item.hasMacAddress ? '+MAC' : ''}
                                    </span>
                                  </>
                                )}
                                {item.status !== 'ACTIVE' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                                      غیرفعال
                                    </span>
                                  </>
                                )}
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell className="px-2.5 py-2 min-w-0">
                              <div
                                className="font-semibold text-slate-800 dark:text-slate-200 truncate"
                                title={catName}
                              >
                                {catName}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 dark:text-slate-400 truncate"
                                title={brandName}
                              >
                                {brandName}
                              </div>
                            </TableCell>

                            <TableCell className="px-2 py-2 text-center">
                              <div className="flex items-center justify-center gap-1 font-mono tabular-nums">
                                <span
                                  className={`text-xs font-black ${
                                    item.isLowStock
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {(item.totalStock ?? 0).toLocaleString('fa-IR')}
                                </span>
                                <span className="text-[10px] text-slate-500 font-sans truncate">
                                  {item.unitNameFa}
                                </span>
                              </div>
                              {item.isLowStock && (
                                <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 truncate">
                                  حداقل {item.minStockAlert}
                                </div>
                              )}
                            </TableCell>

                            <TableCell numeric className="px-2.5 py-2 text-left text-slate-700 dark:text-slate-300 truncate">
                              {irrToDisplayAmount(item.purchasePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')}
                            </TableCell>

                            <TableCell numeric className="px-2.5 py-2 text-left font-black text-emerald-700 dark:text-emerald-400 truncate">
                              {irrToDisplayAmount(item.salePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')}
                            </TableCell>

                            <TableCell className="px-2 py-2 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  type="button"
                                  variant="subtle"
                                  size="sm"
                                  className="h-7 px-2 text-[11px] text-blue-700 dark:text-blue-300 whitespace-nowrap"
                                  onClick={() => {
                                    setSelectedKardexItemId(item.id);
                                    setSubTab('KARDEX');
                                    loadKardexForItem(item.id, selectedKardexWarehouseId);
                                  }}
                                  title="مشاهده کاردکس کالا"
                                >
                                  کاردکس
                                </Button>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 shrink-0"
                                  onClick={() => openEditItemModal(item)}
                                  title="ویرایش کالا"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </Button>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 shrink-0"
                                  onClick={() => handleToggleItemStatus(item)}
                                  title={item.status === 'ACTIVE' ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                                >
                                  {item.status === 'ACTIVE' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                  )}
                                </Button>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                  onClick={() => handleDeleteItem(item)}
                                  title="حذف کالا"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Responsive Cards Grid (No Horizontal Scroll) */}
                <div className="md:hidden p-3.5 space-y-3">
                  {paginatedItems.map((item) => (
                    <ItemCardMobile
                      key={item.id}
                      item={item}
                      categoryName={categories.find((c) => c.id === item.categoryId)?.nameFa}
                      brandName={brands.find((b) => b.id === item.brandId)?.nameFa}
                      onViewKardex={(itm) => {
                        setSelectedKardexItemId(itm.id);
                        setSubTab('KARDEX');
                        loadKardexForItem(itm.id, selectedKardexWarehouseId);
                      }}
                      onEdit={openEditItemModal}
                      onToggleStatus={handleToggleItemStatus}
                      onDelete={handleDeleteItem}
                      displayCurrency={displayCurrency}
                    />
                  ))}
                </div>

                {/* Pagination Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs">
                  <div className="text-slate-600 dark:text-slate-400 font-medium">
                    نمایش{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {(itemPageSize === 'ALL' ? 1 : (safeItemPage - 1) * itemPageSize + 1).toLocaleString('fa-IR')}
                    </strong>{' '}
                    تا{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {(itemPageSize === 'ALL'
                        ? filteredItems.length
                        : Math.min(safeItemPage * itemPageSize, filteredItems.length)
                      ).toLocaleString('fa-IR')}
                    </strong>{' '}
                    از{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {filteredItems.length.toLocaleString('fa-IR')}
                    </strong>{' '}
                    قلم کالا
                  </div>

                  {totalItemPages > 1 && (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        disabled={safeItemPage <= 1}
                        onClick={() => setItemPage((p) => Math.max(1, p - 1))}
                      >
                        قبلی
                      </Button>

                      {Array.from({ length: totalItemPages }, (_, idx) => idx + 1)
                        .filter(
                          (p) =>
                            p === 1 ||
                            p === totalItemPages ||
                            Math.abs(p - safeItemPage) <= 1
                        )
                        .reduce<Array<number | 'ellipsis'>>((acc, p, idx, arr) => {
                          if (idx > 0 && p - arr[idx - 1] > 1) acc.push('ellipsis');
                          acc.push(p);
                          return acc;
                        }, [])
                        .map((entry, idx) =>
                          entry === 'ellipsis' ? (
                            <span key={`el-${idx}`} className="px-1.5 text-slate-400">
                              ...
                            </span>
                          ) : (
                            <button
                              key={entry}
                              type="button"
                              onClick={() => setItemPage(entry)}
                              className={`h-7 min-w-[28px] px-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                                entry === safeItemPage
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              {entry.toLocaleString('fa-IR')}
                            </button>
                          )
                        )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        disabled={safeItemPage >= totalItemPages}
                        onClick={() => setItemPage((p) => Math.min(totalItemPages, p + 1))}
                      >
                        بعدی
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
        </div>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 2: KARDEX LEDGER (کاردکس تعدادی و ریالی کالا)                   */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'KARDEX' && (
        <div className="space-y-4">
          {/* Item Selector & Warehouse Filter Card */}
          <Card>
            <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    کاردکس حسابداری انبار (Kardex Ledger)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    استعلام گردش مقداری و ریالی وارده، صادره و مانده کالا به روش میانگین موزون
                  </CardDescription>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!selectedKardexItem) return;
                      const exportData = kardexEntries.map((k) => ({
                        date: k.dateJalali,
                        docType: DOC_TYPE_META[k.docType]?.labelFa || k.docType,
                        docNumber: k.docNumber,
                        partyWarehouse: k.partyNameFa || k.warehouseTitleFa || '-',
                        inQty: k.qtyIn || '-',
                        inRate: k.qtyIn && k.unitCostIrr ? irrToDisplayAmount(k.unitCostIrr, displayCurrency) : '-',
                        outQty: k.qtyOut || '-',
                        outRate: k.qtyOut && k.unitCostIrr ? irrToDisplayAmount(k.unitCostIrr, displayCurrency) : '-',
                        balanceQty: k.runningBalance,
                        balanceRate: irrToDisplayAmount(k.unitCostIrr, displayCurrency),
                        totalValuation: irrToDisplayAmount(k.totalCostIrr, displayCurrency),
                      }));

                      exportToExcel(
                        `کاردکس_${selectedKardexItem.itemCode}_${Date.now()}`,
                        `کاردکس ${selectedKardexItem.model}`,
                        [
                          { header: 'تاریخ', key: 'date', width: 14 },
                          { header: 'نوع رویداد', key: 'docType', width: 18 },
                          { header: 'شماره سند', key: 'docNumber', width: 16 },
                          { header: 'طرف حساب / انبار', key: 'partyWarehouse', width: 22 },
                          { header: 'وارده (تعداد)', key: 'inQty', width: 12 },
                          { header: `نرخ وارده (${currLabel})`, key: 'inRate', width: 16 },
                          { header: 'صادره (تعداد)', key: 'outQty', width: 12 },
                          { header: `نرخ صادره (${currLabel})`, key: 'outRate', width: 16 },
                          { header: 'مانده تعدادی', key: 'balanceQty', width: 14 },
                          { header: `نرخ میانگین (${currLabel})`, key: 'balanceRate', width: 18 },
                          { header: `ارزش مانده (${currLabel})`, key: 'totalValuation', width: 20 },
                        ],
                        exportData
                      );
                    }}
                    leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
                  >
                    خروجی اکسل کاردکس
                  </Button>
                </div>
              </div>

              {/* Selector Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                    انتخاب کالا جهت مشاهده کاردکس:
                  </label>
                  <Select
                    value={selectedKardexItemId || ''}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setSelectedKardexItemId(id);
                      loadKardexForItem(id, selectedKardexWarehouseId);
                    }}
                  >
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        [{i.itemCode}] {i.titleFa} — مدل: {i.model}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      فیلتر انبار:
                    </label>
                    <button
                      type="button"
                      onClick={() => setListsManagerTab('WAREHOUSE')}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                    >
                      + انبار جدید
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={selectedKardexWarehouseId}
                      onChange={(e) => {
                        const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                        setSelectedKardexWarehouseId(val);
                        if (selectedKardexItemId) loadKardexForItem(selectedKardexItemId, val);
                      }}
                    >
                      <option value="ALL">گردش کل شرکت (همه انبارها)</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.titleFa} ({w.warehouseCode})
                        </option>
                      ))}
                    </Select>
                    <QuickAddButton onClick={() => setListsManagerTab('WAREHOUSE')} title="مدیریت و تعریف انبارها" />
                  </div>
                </div>
              </div>
            </CardHeader>

            {/* Selected Item Summary Strip */}
            {selectedKardexItem && (
              <div className="p-4 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">کد و مدل کالا:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {selectedKardexItem.itemCode} ({selectedKardexItem.model})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">موجودی لحظه‌ای:</span>
                  <span className="font-mono font-black text-sm text-blue-700 dark:text-blue-400">
                    {(selectedKardexItem.totalStock ?? 0).toLocaleString('fa-IR')} {selectedKardexItem.unitNameFa}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">آخرین بهای واحد خرید:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {irrToDisplayAmount(selectedKardexItem.purchasePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">ارزش برآوردی موجودی:</span>
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">
                    {irrToDisplayAmount((selectedKardexItem.totalStock ?? 0) * (selectedKardexItem.purchasePriceIrr || 0), displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </span>
                </div>
              </div>
            )}

            <CardContent className="p-0">
              {kardexLoading ? (
                <div className="text-center py-12 text-slate-400 text-xs flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                  <span>در حال محاسبه گردش ریالی و کاردکس کالا...</span>
                </div>
              ) : kardexEntries.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  هیچ سند گردشی برای این کالا ثبت نشده است.
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>تاریخ</TableHead>
                          <TableHead>نوع رویداد</TableHead>
                          <TableHead>شماره سند</TableHead>
                          <TableHead>طرف حساب / شرح</TableHead>
                          <TableHead className="text-center bg-emerald-50/50 dark:bg-emerald-950/20">وارده (تعداد)</TableHead>
                          <TableHead className="text-left bg-emerald-50/50 dark:bg-emerald-950/20">نرخ وارده ({currLabel})</TableHead>
                          <TableHead className="text-center bg-rose-50/50 dark:bg-rose-950/20">صادره (تعداد)</TableHead>
                          <TableHead className="text-left bg-rose-50/50 dark:bg-rose-950/20">نرخ صادره ({currLabel})</TableHead>
                          <TableHead className="text-center bg-blue-50/50 dark:bg-blue-950/20">مانده (تعداد)</TableHead>
                          <TableHead className="text-left bg-blue-50/50 dark:bg-blue-950/20">نرخ میانگین ({currLabel})</TableHead>
                          <TableHead className="text-left bg-blue-50/50 dark:bg-blue-950/20">ارزش کل مانده ({currLabel})</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {kardexEntries.map((k, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="font-mono text-xs text-slate-500">{k.dateJalali}</TableCell>
                            <TableCell>
                              <Badge variant={DOC_TYPE_META[k.docType]?.variant || 'neutral'} size="sm">
                                {DOC_TYPE_META[k.docType]?.labelFa || k.docType}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono font-bold text-blue-700 dark:text-blue-400">
                              {k.docNumber}
                            </TableCell>
                            <TableCell className="text-slate-800 dark:text-slate-200">
                              {k.partyNameFa || k.warehouseTitleFa || k.notesFa || '-'}
                            </TableCell>

                            {/* Inbound */}
                            <TableCell className="text-center font-mono font-bold text-emerald-700 bg-emerald-50/30 dark:bg-emerald-950/10">
                              {k.qtyIn ? k.qtyIn.toLocaleString('fa-IR') : '-'}
                            </TableCell>
                            <TableCell className="text-left font-mono text-emerald-700 bg-emerald-50/30 dark:bg-emerald-950/10">
                              {k.qtyIn ? irrToDisplayAmount(k.unitCostIrr, displayCurrency).toLocaleString('fa-IR') : '-'}
                            </TableCell>

                            {/* Outbound */}
                            <TableCell className="text-center font-mono font-bold text-rose-700 bg-rose-50/30 dark:bg-rose-950/10">
                              {k.qtyOut ? k.qtyOut.toLocaleString('fa-IR') : '-'}
                            </TableCell>
                            <TableCell className="text-left font-mono text-rose-700 bg-rose-50/30 dark:bg-rose-950/10">
                              {k.qtyOut ? irrToDisplayAmount(k.unitCostIrr, displayCurrency).toLocaleString('fa-IR') : '-'}
                            </TableCell>

                            {/* Balance */}
                            <TableCell className="text-center font-mono font-black text-blue-900 dark:text-blue-200 bg-blue-50/30 dark:bg-blue-950/10">
                              {k.runningBalance.toLocaleString('fa-IR')}
                            </TableCell>
                            <TableCell className="text-left font-mono font-bold text-slate-900 dark:text-slate-100 bg-blue-50/30 dark:bg-blue-950/10">
                              {irrToDisplayAmount(k.unitCostIrr, displayCurrency).toLocaleString('fa-IR')}
                            </TableCell>
                            <TableCell className="text-left font-mono font-black text-emerald-700 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                              {irrToDisplayAmount(k.totalCostIrr, displayCurrency).toLocaleString('fa-IR')}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Responsive Kardex Cards */}
                  <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {kardexEntries.map((k, idx) => (
                      <div key={idx} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400">
                            {k.docNumber}
                          </span>
                          <Badge variant={DOC_TYPE_META[k.docType]?.variant || 'neutral'} size="sm">
                            {DOC_TYPE_META[k.docType]?.labelFa || k.docType}
                          </Badge>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {k.partyNameFa || k.warehouseTitleFa || 'رویداد انبار'}
                          </span>
                          <span className="font-mono text-slate-500 text-[11px]">{k.dateJalali}</span>
                        </div>

                        {/* In / Out details */}
                        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                          {k.qtyIn > 0 ? (
                            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 block">وارده:</span>
                              <span className="font-mono font-bold text-emerald-700">
                                {k.qtyIn} عدد @ {irrToDisplayAmount(k.unitCostIrr, displayCurrency).toLocaleString('fa-IR')} {currShort}
                              </span>
                            </div>
                          ) : (
                            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                              <span className="text-[10px] text-rose-800 dark:text-rose-300 block">صادره:</span>
                              <span className="font-mono font-bold text-rose-700">
                                {k.qtyOut} عدد @ {irrToDisplayAmount(k.unitCostIrr, displayCurrency).toLocaleString('fa-IR')} {currShort}
                              </span>
                            </div>
                          )}

                          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                            <span className="text-[10px] text-blue-800 dark:text-blue-300 block">مانده پس از رویداد:</span>
                            <span className="font-mono font-black text-blue-900 dark:text-blue-200">
                              {k.runningBalance} عدد
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 3: SERIALS & MAC TRACKER (ردیابی شماره سریال و مک‌آدرس)       */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'SERIALS' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Barcode className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  دفتر ردیابی شماره سریال‌ها و MAC آدرس تجهیزات
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredSerials.length} واحد سریال‌دار ثبت‌شده در سیستم
                </CardDescription>
              </div>
            </div>

            {/* Filter toolbar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <Input
                type="text"
                placeholder="جستجو در سریال، MAC، یا نام کالا..."
                value={serialSearch}
                onChange={(e) => setSerialSearch(e.target.value)}
                rightIcon={<Search className="w-4 h-4" />}
              />

              <Select
                value={serialStatusFilter}
                onChange={(e) => setSerialStatusFilter(e.target.value)}
              >
                <option value="ALL">همه وضعیت‌های سریال</option>
                <option value="IN_STOCK">موجود در انبار</option>
                <option value="DISPATCHED">تحویل مشتری / خارج‌شده</option>
                <option value="RESERVED">رزرو پروژه</option>
                <option value="RETURNED">مرجوعی از مشتری</option>
                <option value="DEFECTIVE">معیوب / در گارانتی</option>
              </Select>

              <Select
                value={serialWarehouseFilter}
                onChange={(e) => setSerialWarehouseFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              >
                <option value="ALL">همه انبارها</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.titleFa}
                  </option>
                ))}
              </Select>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredSerials.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                شماره سریالی با مشخصات واردشده یافت نشد.
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>شماره سریال (S/N)</TableHead>
                        {enableHardwareMacTracking && <TableHead>مک‌آدرس (MAC)</TableHead>}
                        <TableHead>عنوان و مدل کالا</TableHead>
                        <TableHead>موقعیت فیزیکی انبار</TableHead>
                        <TableHead>وضعیت کنونی</TableHead>
                        <TableHead>تاریخ ورود</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSerials.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-mono font-bold text-purple-700 dark:text-purple-400">
                            {s.serialNumber}
                          </TableCell>
                          {enableHardwareMacTracking && (
                            <TableCell className="font-mono text-slate-700 dark:text-slate-300">
                              {s.macAddress || '-'}
                            </TableCell>
                          )}
                          <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                            {s.itemTitleFa}
                          </TableCell>
                          <TableCell className="text-slate-700 dark:text-slate-300">
                            {warehouses.find((w) => w.id === s.currentWarehouseId)?.titleFa || 'انبار نامشخص'}
                          </TableCell>
                          <TableCell>
                            <Badge variant={SERIAL_STATUS_META[s.status]?.variant || 'neutral'} size="sm">
                              {SERIAL_STATUS_META[s.status]?.labelFa || s.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-500">
                            {s.createdAt ? new Date(s.createdAt).toLocaleDateString('fa-IR') : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSerials.map((s) => (
                    <div key={s.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-purple-700 dark:text-purple-400">
                          {s.serialNumber}
                        </span>
                        <Badge variant={SERIAL_STATUS_META[s.status]?.variant || 'neutral'} size="sm">
                          {SERIAL_STATUS_META[s.status]?.labelFa || s.status}
                        </Badge>
                      </div>

                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {s.itemTitleFa}
                      </div>

                      {enableHardwareMacTracking && s.macAddress && (
                        <div className="text-[11px] font-mono text-slate-500">
                          MAC: {s.macAddress}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span>انبار: {warehouses.find((w) => w.id === s.currentWarehouseId)?.titleFa || 'انبار نامشخص'}</span>
                        <span>{s.createdAt ? new Date(s.createdAt).toLocaleDateString('fa-IR') : '-'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 4: DOCUMENTS (اسناد گردش انبار)                                */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'DOCUMENTS' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  دفتر جامع اسناد ورود، خروج، انتقال و تعدیل انبار
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredDocuments.length} سند ثبت‌شده در سیستم
                </CardDescription>
              </div>

              <Button
                type="button"
                variant="success"
                size="sm"
                onClick={() => setIsDocModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                ثبت سند جدید انبار
              </Button>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Input
                type="text"
                placeholder="جستجو در شماره سند، نام طرف حساب یا شرح..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                rightIcon={<Search className="w-4 h-4" />}
              />

              <Select
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
              >
                <option value="ALL">همه انواع اسناد</option>
                <option value="INBOUND_PURCHASE">رسید ورود خرید</option>
                <option value="OUTBOUND_SALE">حواله خروج فروش</option>
                <option value="TRANSFER">انتقال بین‌انبارها</option>
                <option value="INBOUND_RETURN">مرجوعی از مشتری</option>
                <option value="OUTBOUND_RETURN">مرجوع به تأمین‌کننده</option>
                <option value="ADJUSTMENT_IN">تعدیل افزایش</option>
                <option value="ADJUSTMENT_OUT">تعدیل کاهش</option>
              </Select>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredDocuments.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                سند انباری مطابق فیلترهای انتخابی یافت نشد.
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>شماره سند</TableHead>
                        <TableHead>نوع سند</TableHead>
                        <TableHead>طرف حساب</TableHead>
                        <TableHead>انبار مبدأ / مقصد</TableHead>
                        <TableHead>تاریخ</TableHead>
                        <TableHead>شرح و توضیحات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            {d.docNumber}
                          </TableCell>
                          <TableCell>
                            <Badge variant={DOC_TYPE_META[d.docType]?.variant || 'neutral'} size="sm">
                              {DOC_TYPE_META[d.docType]?.labelFa || d.docType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                            {d.partyNameFa || '-'}
                          </TableCell>
                          <TableCell className="text-slate-700 dark:text-slate-300">
                            {d.sourceWarehouseTitleFa && `از: ${d.sourceWarehouseTitleFa} `}
                            {d.targetWarehouseTitleFa && `به: ${d.targetWarehouseTitleFa}`}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-500">
                            {d.dateJalali}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                            {d.notesFa || '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredDocuments.map((d) => (
                    <div key={d.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-400">
                          {d.docNumber}
                        </span>
                        <Badge variant={DOC_TYPE_META[d.docType]?.variant || 'neutral'} size="sm">
                          {DOC_TYPE_META[d.docType]?.labelFa || d.docType}
                        </Badge>
                      </div>

                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {d.partyNameFa || 'سند داخلی انبار'}
                      </div>

                      <div className="text-[11px] text-slate-500">
                        {d.sourceWarehouseTitleFa && `از: ${d.sourceWarehouseTitleFa} `}
                        {d.targetWarehouseTitleFa && `به: ${d.targetWarehouseTitleFa}`}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span>{d.dateJalali}</span>
                        <span>{d.notesFa || ''}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 5: WAREHOUSES (مدیریت انبارها و شعب)                           */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'WAREHOUSES' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Warehouse className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  مدیریت انبارها و مراکز نگهداری کالا
                </CardTitle>
                <CardDescription className="text-xs">
                  {warehouses.length} انبار فیزیکی فعال در سیستم
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setListsManagerTab('WAREHOUSE')}
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  ویرایش / حذف انبارها
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsWarehouseModalOpen(true)}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  تعریف انبار جدید
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {warehouses.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3 hover:border-indigo-300 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                        {w.warehouseCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {w.isDefault && (
                          <Badge variant="success" size="sm">
                            انبار پیش‌فرض سیستم
                          </Badge>
                        )}
                        <button
                          type="button"
                          onClick={() => setListsManagerTab('WAREHOUSE')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                          title="ویرایش یا حذف انبار"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                      {w.titleFa}
                    </h4>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>مسئول / انباردار: {w.keeperNameFa || 'ثبت نشده'}</span>
                      </div>
                      {w.phone && (
                        <div className="flex items-center gap-1.5 font-mono">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{w.phone}</span>
                        </div>
                      )}
                      {w.addressFa && (
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="text-[11px] leading-relaxed">{w.addressFa}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 6: TRANSFERS (ترانزیت و انتقال بین شعب)                        */}
      {/* --------------------------------------------------------------------- */}
      {subTab === 'TRANSFERS' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                <Truck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                حواله‌های ترانزیت و جابه‌جایی کالا بین شعب
              </CardTitle>
              <CardDescription className="text-xs">
                {transfers.length} محموله ثبت‌شده با امکان کنترل وضعیت تحویل و پلاک ناوگان
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setIsTransferModalOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              ثبت حواله ترانزیت جدید
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            {transfersLoading ? (
              <div className="text-center py-12 text-slate-400 text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                <span>در حال فراخوانی محموله‌های ترانزیت...</span>
              </div>
            ) : transfers.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                هیچ حواله ترانزیتی ثبت نشده است.
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>شماره ترانزیت</TableHead>
                        <TableHead>انبار مبدأ</TableHead>
                        <TableHead>انبار مقصد</TableHead>
                        <TableHead>راننده / ناوگان</TableHead>
                        <TableHead>تاریخ اعزام</TableHead>
                        <TableHead>وضعیت محموله</TableHead>
                        <TableHead className="text-center">اقدام تحویل</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transfers.map((tr) => (
                        <TableRow key={tr.id}>
                          <TableCell className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                            {tr.transferNumber}
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                            {tr.sourceWarehouseTitleFa}
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                            {tr.targetWarehouseTitleFa}
                          </TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-400">
                            {tr.driverNameFa ? `${tr.driverNameFa} (${tr.vehiclePlateFa || '-'})` : '-'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-500">
                            {tr.dateJalali}
                          </TableCell>
                          <TableCell>
                            <Badge variant={tr.status === 'COMPLETED' ? 'success' : 'warning'} size="sm">
                              {tr.status === 'COMPLETED' ? 'تحویل قطعی شده' : 'در حال حمل / ترانزیت'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            {tr.status !== 'COMPLETED' && (
                              <Button
                                type="button"
                                variant="success"
                                size="sm"
                                className="h-7 px-3 text-xs"
                                isLoading={transferReceivingId === tr.id}
                                onClick={() => handleReceiveTransfer(tr.id)}
                              >
                                تحویل در مقصد
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {transfers.map((tr) => (
                    <div key={tr.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-indigo-700 dark:text-indigo-400">
                          {tr.transferNumber}
                        </span>
                        <Badge variant={tr.status === 'COMPLETED' ? 'success' : 'warning'} size="sm">
                          {tr.status === 'COMPLETED' ? 'تحویل شده' : 'در حال حمل'}
                        </Badge>
                      </div>

                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tr.sourceWarehouseTitleFa} ──► {tr.targetWarehouseTitleFa}
                      </div>

                      {tr.driverNameFa && (
                        <div className="text-[11px] text-slate-500">
                          راننده: {tr.driverNameFa} {tr.vehiclePlateFa && `(${tr.vehiclePlateFa})`}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-mono text-[11px] text-slate-500">{tr.dateJalali}</span>
                        {tr.status !== 'COMPLETED' && (
                          <Button
                            type="button"
                            variant="success"
                            size="sm"
                            className="h-7 text-xs"
                            isLoading={transferReceivingId === tr.id}
                            onClick={() => handleReceiveTransfer(tr.id)}
                          >
                            تأیید تحویل در مقصد
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 1: ITEM CREATE / EDIT (فرم چندبخشی کاتالوگ کالا)                  */}
      {/* --------------------------------------------------------------------- */}
      <ItemFormModal
        isOpen={isItemModalOpen}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        editingItem={editingItem}
        formData={itemFormData}
        setFormData={setItemFormData}
        categories={categories}
        brands={brands}
        units={units}
        warehouses={warehouses}
        onSubmit={handleSaveItem}
        isSubmitting={isSubmittingItem}
        onQuickAdd={(type) => {
          setListsManagerTab(type);
        }}
        onOpenExcelImport={() => setIsExcelImportModalOpen(true)}
        enableHardwareMacTracking={enableHardwareMacTracking}
        displayCurrency={displayCurrency}
      />

      {/* Smart Bulk Excel Item Importer */}
      <SmartItemExcelImportModal
        isOpen={isExcelImportModalOpen}
        onClose={() => setIsExcelImportModalOpen(false)}
        categories={categories}
        brands={brands}
        units={units}
        warehouses={warehouses}
        existingItems={items}
        displayCurrency={displayCurrency}
        onSuccess={async (msg) => {
          setFeedback({ type: 'success', message: msg });
          await loadAllInventoryData();
          await onRefresh();
        }}
      />

      <BarcodeLabelPrintModal
        isOpen={isBarcodeModalOpen}
        onClose={() => setIsBarcodeModalOpen(false)}
        items={items}
        displayCurrency={displayCurrency}
        storeTitleFa={foundationData.settings?.companyName || 'فروشگاه'}
      />

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 2: INVENTORY DOCUMENT (رسید، حواله، انتقال، تعدیل)              */}
      {/* --------------------------------------------------------------------- */}
      <InventoryDocModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        docFormData={docFormData}
        setDocFormData={setDocFormData}
        warehouses={warehouses}
        parties={foundationData.parties || []}
        items={items}
        onSubmit={handleSaveDocument}
        isSubmitting={isSubmittingDoc}
        onQuickAdd={(type) => {
          if (type === 'WAREHOUSE') setListsManagerTab('WAREHOUSE');
          else if (type === 'PARTY') setQuickMasterType('PARTY');
        }}
        enableHardwareMacTracking={enableHardwareMacTracking}
        displayCurrency={displayCurrency}
      />

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 3: WAREHOUSE CREATE (افتتاح انبار جدید)                         */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={isWarehouseModalOpen}
        onClose={() => setIsWarehouseModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            تعریف و افتتاح انبار یا شعبه جدید
          </span>
        }
        subtitle="ایجاد انبار فیزیکی جهت نگهداری کالاها، تفکیک موجودی و گردش ترانزیت"
      >
        <form onSubmit={handleSaveWarehouse} className="space-y-4">
          <Input
            label="کد انبار (اختیاری):"
            placeholder="مثال: WH-03"
            value={whFormData.warehouseCode}
            onChange={(e) => setWhFormData((prev) => ({ ...prev, warehouseCode: e.target.value }))}
            className="font-mono text-left"
          />

          <Input
            label="عنوان انبار:"
            placeholder="مثال: انبار فنی و گارانتی مرکزی"
            value={whFormData.titleFa}
            onChange={(e) => setWhFormData((prev) => ({ ...prev, titleFa: e.target.value }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="نام متصدی / انباردار:"
              placeholder="مثال: علی حسینی"
              value={whFormData.keeperNameFa}
              onChange={(e) => setWhFormData((prev) => ({ ...prev, keeperNameFa: e.target.value }))}
            />

            <Input
              label="تلفن تماس انبار:"
              placeholder="021-..."
              value={whFormData.phone}
              onChange={(e) => setWhFormData((prev) => ({ ...prev, phone: e.target.value }))}
              className="font-mono text-left"
            />
          </div>

          <Input
            label="آدرس پستی انبار:"
            placeholder="تهران، خیابان جمهوری..."
            value={whFormData.addressFa}
            onChange={(e) => setWhFormData((prev) => ({ ...prev, addressFa: e.target.value }))}
          />

          <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={whFormData.isDefault}
              onChange={(e) => setWhFormData((prev) => ({ ...prev, isDefault: e.target.checked }))}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span>تنظیم به عنوان انبار پیش‌فرض سیستم برای خرید و فروش</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsWarehouseModalOpen(false)}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmittingWarehouse}>
              ثبت و ایجاد انبار
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 4: TRANSIT SHIPMENT (حواله ترانزیت بین انبارها)                  */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            ثبت حواله ترانزیت و جابه‌جایی کالا بین شعب
          </span>
        }
        subtitle="اعزام محموله از انبار مبدأ به انبار مقصد با ثبت خطوط اقلام و اطلاعات باربری"
      >
        <form onSubmit={handleSaveTransfer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="انبار مبدأ (فرستنده):"
              value={transferFormData.sourceWarehouseId}
              onChange={(e) =>
                setTransferFormData((prev) => ({ ...prev, sourceWarehouseId: Number(e.target.value) }))
              }
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.titleFa} ({w.warehouseCode})
                </option>
              ))}
            </Select>

            <Select
              label="انبار مقصد (گیرنده):"
              value={transferFormData.targetWarehouseId}
              onChange={(e) =>
                setTransferFormData((prev) => ({ ...prev, targetWarehouseId: Number(e.target.value) }))
              }
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.titleFa} ({w.warehouseCode})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="تاریخ اعزام (شمسی):"
              value={transferFormData.dateJalali}
              onChange={(e) => setTransferFormData((prev) => ({ ...prev, dateJalali: e.target.value }))}
              className="font-mono text-center"
              required
            />

            <Input
              label="نام راننده / متصدی حمل:"
              placeholder="مثال: رضا مرادی"
              value={transferFormData.driverNameFa}
              onChange={(e) => setTransferFormData((prev) => ({ ...prev, driverNameFa: e.target.value }))}
            />

            <Input
              label="شماره پلاک خودرو:"
              placeholder="مثال: ایران ۱۱ - ۱۲۳ ب ۴۵"
              value={transferFormData.vehiclePlateFa}
              onChange={(e) => setTransferFormData((prev) => ({ ...prev, vehiclePlateFa: e.target.value }))}
            />
          </div>

          {/* Lines */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
              <span>اقلام محموله ترانزیت:</span>
              <button
                type="button"
                onClick={() =>
                  setTransferFormData((prev) => ({
                    ...prev,
                    lines: [...prev.lines, { itemId: items[0]?.id || 1, quantity: 1, notesFa: '' }],
                  }))
                }
                className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
              >
                + افزودن ردیف کالا
              </button>
            </div>

            {transferFormData.lines.map((line, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className="flex-1">
                  <Select
                    value={line.itemId}
                    onChange={(e) => {
                      const newId = Number(e.target.value);
                      setTransferFormData((prev) => ({
                        ...prev,
                        lines: prev.lines.map((l, i) => (i === idx ? { ...l, itemId: newId } : l)),
                      }));
                    }}
                  >
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        [{i.itemCode}] {i.titleFa}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="w-24">
                  <Input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => {
                      const q = Math.max(1, Number(e.target.value));
                      setTransferFormData((prev) => ({
                        ...prev,
                        lines: prev.lines.map((l, i) => (i === idx ? { ...l, quantity: q } : l)),
                      }));
                    }}
                  />
                </div>

                {transferFormData.lines.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0 text-slate-400 hover:text-rose-600"
                    onClick={() =>
                      setTransferFormData((prev) => ({
                        ...prev,
                        lines: prev.lines.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <Input
            label="توضیحات و بابت حواله ترانزیت:"
            placeholder="علت انتقال یا توضیحات بارگیری"
            value={transferFormData.notesFa}
            onChange={(e) => setTransferFormData((prev) => ({ ...prev, notesFa: e.target.value }))}
          />

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsTransferModalOpen(false)}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmittingTransfer}>
              ثبت و صدور حواله ترانزیت
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* INVENTORY LISTS MANAGER MODAL (دسته، انبار، برند، واحد سنجش)        */}
      {/* --------------------------------------------------------------------- */}
      <InventoryListsManagerModal
        isOpen={listsManagerTab !== null}
        onClose={() => setListsManagerTab(null)}
        initialTab={listsManagerTab || 'CATEGORY'}
        categories={categories}
        warehouses={warehouses}
        brands={brands}
        units={units}
        selectedIds={{
          categoryId: itemFormData.categoryId,
          warehouseId: itemFormData.defaultWarehouseId,
          brandId: itemFormData.brandId,
          unitId: itemFormData.unitId,
        }}
        onRefreshLists={async () => {
          await loadAllInventoryData();
          await onRefresh();
        }}
        onSelectEntity={
          isItemModalOpen || isDocModalOpen
            ? (type, id) => {
                if (isItemModalOpen) {
                  setItemFormData((prev) => ({
                    ...prev,
                    ...(type === 'CATEGORY' ? { categoryId: id } : {}),
                    ...(type === 'WAREHOUSE' ? { defaultWarehouseId: id } : {}),
                    ...(type === 'BRAND' ? { brandId: id } : {}),
                    ...(type === 'UNIT' ? { unitId: id } : {}),
                  }));
                }
                if (isDocModalOpen && type === 'WAREHOUSE') {
                  setDocFormData((prev) => ({
                    ...prev,
                    targetWarehouseId: id,
                    sourceWarehouseId: id,
                  }));
                }
              }
            : undefined
        }
      />

      {/* --------------------------------------------------------------------- */}
      {/* QUICK MASTER CREATION MODAL                                           */}
      {/* --------------------------------------------------------------------- */}
      <QuickMasterModal
        isOpen={quickMasterType !== null}
        onClose={() => setQuickMasterType(null)}
        type={quickMasterType || 'WAREHOUSE'}
        onSuccess={(result) => {
          setFeedback({
            type: 'success',
            message: `«${result.title}» با موفقیت ثبت گردید.`,
          });
          loadAllInventoryData();
        }}
        onRefresh={loadAllInventoryData}
      />

      {/* --------------------------------------------------------------------- */}
      {/* CONFIRM DELETE MODAL                                                  */}
      {/* --------------------------------------------------------------------- */}
      <ConfirmDeleteModal
        isOpen={itemToDelete !== null}
        title="تایید حذف کالا از انبار"
        message={`آیا از حذف کالای «${itemToDelete?.titleFa}» اطمینان دارید؟`}
        details={
          itemToDelete
            ? `کد کالا: ${itemToDelete.itemCode}\nمدل: ${itemToDelete.model}\nموجودی فعلی: ${itemToDelete.totalStock ?? 0}`
            : undefined
        }
        errorMessage={deleteError}
        confirmText="حذف قطعی کالا"
        cancelText="انصراف"
        isLoading={isDeletingItem}
        isDestructive={true}
        onConfirm={handleConfirmDeleteItem}
        onClose={() => {
          setItemToDelete(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
