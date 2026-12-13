import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  Sparkles,
  AlertTriangle,
  Download,
  RefreshCw,
  SlidersHorizontal,
  X,
  Check,
  HelpCircle,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Modal,
  Button,
  Select,
  Badge,
} from '../ui';
import type {
  ItemBrandRecord,
  ItemCategoryRecord,
  ItemRecord,
  ItemUnitRecord,
  WarehouseRecord,
} from '../../types/foundation';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import {
  analyzeItemsExcelFile,
  buildSmartParsedItems,
  downloadSampleItemsExcelTemplate,
  ITEM_FIELD_DEFINITIONS,
  ItemColumnMapping,
  ItemExcelFieldKey,
  normalizePersianText,
  SmartExcelWorkbookAnalysis,
} from '../../utils/itemExcelUtils';
import {
  analyzeItemsPdfFile,
  PdfItemsAnalysisResult,
} from '../../utils/itemPdfUtils';

interface SmartItemExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: ItemCategoryRecord[];
  brands: ItemBrandRecord[];
  units: ItemUnitRecord[];
  warehouses: WarehouseRecord[];
  existingItems: ItemRecord[];
  displayCurrency: DisplayCurrencyMode;
  onSuccess: (messageFa: string) => Promise<void> | void;
}

export const SmartItemExcelImportModal: React.FC<SmartItemExcelImportModalProps> = ({
  isOpen,
  onClose,
  categories,
  brands,
  units,
  warehouses,
  existingItems,
  displayCurrency,
  onSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<SmartExcelWorkbookAnalysis | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [mapping, setMapping] = useState<ItemColumnMapping | null>(null);
  const [excelCurrency, setExcelCurrency] = useState<DisplayCurrencyMode>(displayCurrency);
  const [showMappingEditor, setShowMappingEditor] = useState(true);

  const [defaultCategoryId, setDefaultCategoryId] = useState<number>(categories[0]?.id || 1);
  const [defaultBrandId, setDefaultBrandId] = useState<number>(brands[0]?.id || 1);
  const [defaultUnitId, setDefaultUnitId] = useState<number>(units[0]?.id || 1);
  const [targetWarehouseId, setTargetWarehouseId] = useState<number>(
    warehouses.find((w) => w.status === 'ACTIVE')?.id || warehouses[0]?.id || 1
  );
  const [autoCreateMasterData, setAutoCreateMasterData] = useState(true);
  const [duplicateStrategy, setDuplicateStrategy] = useState<'UPDATE' | 'SKIP'>('UPDATE');
  const [importInitialStock, setImportInitialStock] = useState(true);
  const [deselectedRowIndices, setDeselectedRowIndices] = useState<Set<number>>(new Set());

  // Editable category overrides per row + bulk category change
  const [categoryOverrides, setCategoryOverrides] = useState<Record<number, string>>({});
  const [customCategoryRowIdx, setCustomCategoryRowIdx] = useState<number | null>(null);
  const [customCategoryDraft, setCustomCategoryDraft] = useState('');
  const [bulkCategoryValue, setBulkCategoryValue] = useState('');

  // Zero-stock & Negative-stock explicit user decisions
  const [zeroStockDecision, setZeroStockDecision] = useState<'ASK' | 'INCLUDE' | 'EXCLUDE'>('ASK');
  const [negativeStockDecision, setNegativeStockDecision] = useState<'ASK' | 'INCLUDE_ZERO' | 'EXCLUDE'>('ASK');

  // PDF Price-List Extraction State (photo + model + price ONLY)
  const [pdfAnalysis, setPdfAnalysis] = useState<PdfItemsAnalysisResult | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [pdfCurrency, setPdfCurrency] = useState<DisplayCurrencyMode>('IRR');
  const [pdfPriceTarget, setPdfPriceTarget] = useState<'SALE' | 'PURCHASE' | 'BOTH'>('SALE');
  const [pdfUseDetectedCategories, setPdfUseDetectedCategories] = useState<boolean>(true);
  const [pdfUseDetectedBrand, setPdfUseDetectedBrand] = useState<boolean>(true);
  const [pdfIncludeCallRows, setPdfIncludeCallRows] = useState<boolean>(true);
  const [pdfModelOverrides, setPdfModelOverrides] = useState<Record<number, string>>({});
  const [pdfPriceOverrides, setPdfPriceOverrides] = useState<Record<number, number>>({});
  const [pdfCategoryOverrides, setPdfCategoryOverrides] = useState<Record<number, string>>({});
  const [pdfDeselectedIndices, setPdfDeselectedIndices] = useState<Set<number>>(new Set());

  const activeSheet = useMemo(() => {
    if (!analysis) return null;
    const key = selectedSheet || analysis.selectedSheetName;
    return analysis.sheets[key] || null;
  }, [analysis, selectedSheet]);

  const effectiveMapping = useMemo(() => {
    return mapping || activeSheet?.columnMapping || null;
  }, [mapping, activeSheet]);

  const defaultCategoryName = useMemo(() => {
    const found = categories.find((c) => c.id === defaultCategoryId) || categories[0];
    return found ? found.nameFa || found.titleFa : 'عمومی';
  }, [categories, defaultCategoryId]);

  const defaultBrandName = useMemo(() => {
    const found = brands.find((b) => b.id === defaultBrandId) || brands[0];
    return found ? found.nameFa : 'عمومی';
  }, [brands, defaultBrandId]);

  const defaultUnitName = useMemo(() => {
    const found = units.find((u) => u.id === defaultUnitId) || units[0];
    return found ? found.nameFa : 'عدد';
  }, [units, defaultUnitId]);

  const defaultWarehouseName = useMemo(() => {
    const found = warehouses.find((w) => w.id === targetWarehouseId) || warehouses[0];
    return found ? found.titleFa : 'انبار مرکزی';
  }, [warehouses, targetWarehouseId]);

  const parsedRows = useMemo(() => {
    if (!activeSheet || !effectiveMapping) return [];
    return buildSmartParsedItems({
      sheet: activeSheet,
      mapping: effectiveMapping,
      currencyMode: excelCurrency,
      existingCategories: categories,
      existingBrands: brands,
      existingUnits: units,
      existingWarehouses: warehouses,
      defaultCategoryName,
      defaultBrandName,
      defaultUnitName,
      defaultWarehouseName,
    });
  }, [
    activeSheet,
    effectiveMapping,
    excelCurrency,
    categories,
    brands,
    units,
    warehouses,
    defaultCategoryName,
    defaultBrandName,
    defaultUnitName,
    defaultWarehouseName,
  ]);

  const availableCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of categories) {
      const name = (c.nameFa || c.titleFa || '').trim();
      if (name) set.add(name);
    }
    for (const r of parsedRows) {
      if (r.categoryName.trim()) set.add(r.categoryName.trim());
    }
    for (const v of Object.values(categoryOverrides)) {
      if (v.trim()) set.add(v.trim());
    }
    return Array.from(set);
  }, [categories, parsedRows, categoryOverrides]);

  const existingDuplicateSet = useMemo(() => {
    const byBarcode = new Set<string>();
    const byTitleModel = new Set<string>();
    for (const item of existingItems) {
      if (item.barcode) byBarcode.add(normalizePersianText(item.barcode).toLowerCase());
      byTitleModel.add(
        `${normalizePersianText(item.titleFa).toLowerCase()}||${normalizePersianText(item.model).toLowerCase()}`
      );
      byTitleModel.add(`${normalizePersianText(item.titleFa).toLowerCase()}||استاندارد`);
    }
    return { byBarcode, byTitleModel };
  }, [existingItems]);

  const rowsWithStatus = useMemo(() => {
    return parsedRows.map((row) => {
      const effectiveCategory = categoryOverrides[row.rowIndex] || row.categoryName;
      const bcNorm = row.barcode ? normalizePersianText(row.barcode).toLowerCase() : '';
      const tmKey = `${normalizePersianText(row.titleFa).toLowerCase()}||${normalizePersianText(row.model).toLowerCase()}`;
      const isDuplicate =
        (bcNorm && existingDuplicateSet.byBarcode.has(bcNorm)) ||
        existingDuplicateSet.byTitleModel.has(tmKey);
      return {
        ...row,
        categoryName: effectiveCategory,
        isDuplicate,
        checked: row.isValid && !deselectedRowIndices.has(row.rowIndex),
      };
    });
  }, [parsedRows, categoryOverrides, existingDuplicateSet, deselectedRowIndices]);

  const hasStockColumnMapped = Boolean(effectiveMapping?.initialStock);

  const zeroStockRowIndices = useMemo(() => {
    if (!hasStockColumnMapped) return [];
    return rowsWithStatus.filter((r) => r.isValid && r.initialStock === 0).map((r) => r.rowIndex);
  }, [rowsWithStatus, hasStockColumnMapped]);

  const negativeStockRowIndices = useMemo(() => {
    return rowsWithStatus.filter((r) => r.isValid && r.initialStock < 0).map((r) => r.rowIndex);
  }, [rowsWithStatus]);

  const selectedRows = useMemo(
    () => rowsWithStatus.filter((r) => r.checked),
    [rowsWithStatus]
  );

  const openingBalanceStats = useMemo(() => {
    const stocked = selectedRows.filter((r) => r.initialStock > 0);
    const valued = stocked.filter((r) => r.purchasePriceIrr > 0);
    const totalValuationIrr = valued.reduce((s, r) => s + Math.round(r.initialStock * r.purchasePriceIrr), 0);
    const unpricedCount = stocked.length - valued.length;
    return {
      stockedCount: stocked.length,
      valuedCount: valued.length,
      totalValuationDisplay: irrToDisplayAmount(totalValuationIrr, displayCurrency),
      unpricedCount,
    };
  }, [selectedRows, displayCurrency]);

  const autoDetectedCount = useMemo(() => {
    if (!effectiveMapping) return 0;
    return Object.values(effectiveMapping).filter(Boolean).length;
  }, [effectiveMapping]);

  const existingModelSet = useMemo(() => {
    const byModel = new Set<string>();
    for (const item of existingItems) {
      if (item.model) byModel.add(normalizePersianText(item.model).toLowerCase());
      if (item.titleFa) byModel.add(normalizePersianText(item.titleFa).toLowerCase());
    }
    return byModel;
  }, [existingItems]);

  const pdfRowsWithStatus = useMemo(() => {
    if (!pdfAnalysis) return [];
    const fallbackBrand =
      pdfUseDetectedBrand && pdfAnalysis.detectedBrand
        ? pdfAnalysis.detectedBrand
        : defaultBrandName;

    return pdfAnalysis.rows.map((row) => {
      const effectiveModel = (pdfModelOverrides[row.rowIndex] ?? row.model).trim();
      const effectivePriceRaw =
        pdfPriceOverrides[row.rowIndex] !== undefined
          ? pdfPriceOverrides[row.rowIndex]
          : row.priceRaw;
      const effectiveCategory =
        (pdfCategoryOverrides[row.rowIndex] ??
          (pdfUseDetectedCategories && row.categoryName ? row.categoryName : '')) ||
        defaultCategoryName;
      const effectiveBrand =
        pdfUseDetectedBrand && row.brandName ? row.brandName : fallbackBrand;
      const priceIrr = Math.max(0, displayAmountToIrr(effectivePriceRaw, pdfCurrency));
      const isDuplicate = effectiveModel
        ? existingModelSet.has(normalizePersianText(effectiveModel).toLowerCase())
        : false;
      const excludedByCallFilter = !pdfIncludeCallRows && effectivePriceRaw <= 0;
      const checked =
        effectiveModel.length > 0 &&
        !excludedByCallFilter &&
        !pdfDeselectedIndices.has(row.rowIndex);

      return {
        ...row,
        model: effectiveModel,
        priceRaw: effectivePriceRaw,
        priceIrr,
        isCallPrice: effectivePriceRaw <= 0,
        categoryName: effectiveCategory,
        brandName: effectiveBrand,
        isDuplicate,
        excludedByCallFilter,
        checked,
      };
    });
  }, [
    pdfAnalysis,
    pdfUseDetectedBrand,
    pdfUseDetectedCategories,
    pdfModelOverrides,
    pdfPriceOverrides,
    pdfCategoryOverrides,
    pdfCurrency,
    pdfIncludeCallRows,
    pdfDeselectedIndices,
    defaultBrandName,
    defaultCategoryName,
    existingModelSet,
  ]);

  const pdfSelectedRows = useMemo(
    () => pdfRowsWithStatus.filter((r) => r.checked),
    [pdfRowsWithStatus]
  );

  const resetFileState = () => {
    setAnalysis(null);
    setPdfAnalysis(null);
    setPdfProgress(null);
    setPdfModelOverrides({});
    setPdfPriceOverrides({});
    setPdfCategoryOverrides({});
    setPdfDeselectedIndices(new Set());
    setSelectedSheet('');
    setMapping(null);
    setDeselectedRowIndices(new Set());
    setCategoryOverrides({});
    setCustomCategoryRowIdx(null);
    setCustomCategoryDraft('');
    setBulkCategoryValue('');
    setZeroStockDecision('ASK');
    setNegativeStockDecision('ASK');
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetFileState();
    onClose();
  };

  const handleProcessFile = async (file: File) => {
    setErrorMsg(null);
    setParsing(true);
    setPdfProgress(null);
    try {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

      if (isPdf) {
        setAnalysis(null);
        const result = await analyzeItemsPdfFile(file, {
          onProgress: (current, total) => setPdfProgress({ current, total }),
          allowAiFallback: true,
        });
        if (!result.rows || result.rows.length === 0) {
          throw new Error('هیچ مدل و قیمتی در فایل PDF یافت نشد. لطفاً مطمئن شوید فایل حاوی لیست قیمت است.');
        }
        setPdfAnalysis(result);
        setPdfCurrency(result.detectedCurrency);
        setPdfPriceTarget('SALE');
        setPdfUseDetectedCategories(true);
        setPdfUseDetectedBrand(true);
        setPdfIncludeCallRows(true);
        setPdfModelOverrides({});
        setPdfPriceOverrides({});
        setPdfCategoryOverrides({});
        setPdfDeselectedIndices(new Set());
      } else {
        setPdfAnalysis(null);
        const result = await analyzeItemsExcelFile(file);
        const sheet = result.sheets[result.selectedSheetName];
        if (!sheet || sheet.rawRows.length === 0) {
          throw new Error('هیچ ردیف داده‌ای در فایل اکسل یافت نشد.');
        }
        setAnalysis(result);
        setSelectedSheet(result.selectedSheetName);
        setMapping({ ...sheet.columnMapping });
        setExcelCurrency(sheet.detectedCurrency);
        setDeselectedRowIndices(new Set());
        setCategoryOverrides({});
        setCustomCategoryRowIdx(null);
        setZeroStockDecision('ASK');
        setNegativeStockDecision('ASK');
        setShowMappingEditor(true);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در تحلیل فایل. لطفاً فرمت فایل را بررسی کنید.'
      );
    } finally {
      setParsing(false);
      setPdfProgress(null);
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    if (!analysis) return;
    setSelectedSheet(nextSheet);
    const sh = analysis.sheets[nextSheet];
    if (sh) {
      setMapping({ ...sh.columnMapping });
      setExcelCurrency(sh.detectedCurrency);
      setDeselectedRowIndices(new Set());
      setCategoryOverrides({});
      setCustomCategoryRowIdx(null);
      setZeroStockDecision('ASK');
      setNegativeStockDecision('ASK');
    }
  };

  const handleMappingChange = (field: ItemExcelFieldKey, headerName: string) => {
    if (!effectiveMapping) return;
    setMapping({
      ...effectiveMapping,
      [field]: headerName,
    });
    if (field === 'initialStock') {
      setZeroStockDecision('ASK');
      setNegativeStockDecision('ASK');
    }
  };

  const handleZeroStockDecision = (decision: 'INCLUDE' | 'EXCLUDE') => {
    setZeroStockDecision(decision);
    setErrorMsg(null);
    setDeselectedRowIndices((prev) => {
      const next = new Set(prev);
      for (const idx of zeroStockRowIndices) {
        if (decision === 'EXCLUDE') next.add(idx);
        else next.delete(idx);
      }
      return next;
    });
  };

  const handleNegativeStockDecision = (decision: 'INCLUDE_ZERO' | 'EXCLUDE') => {
    setNegativeStockDecision(decision);
    setErrorMsg(null);
    setDeselectedRowIndices((prev) => {
      const next = new Set(prev);
      for (const idx of negativeStockRowIndices) {
        if (decision === 'EXCLUDE') next.add(idx);
        else next.delete(idx);
      }
      return next;
    });
  };

  const handleApplyBulkCategory = () => {
    const clean = bulkCategoryValue.trim();
    if (!clean) return;
    setCategoryOverrides((prev) => {
      const next = { ...prev };
      for (const r of selectedRows) {
        next[r.rowIndex] = clean;
      }
      return next;
    });
  };

  const toggleRow = (rowIndex: number) => {
    setDeselectedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const toggleAllRows = () => {
    if (selectedRows.length === rowsWithStatus.filter((r) => r.isValid).length) {
      setDeselectedRowIndices(new Set(rowsWithStatus.map((r) => r.rowIndex)));
    } else {
      setDeselectedRowIndices(new Set());
    }
  };

  const handleSubmitImport = async () => {
    if (!effectiveMapping?.titleFa) {
      setErrorMsg('لطفاً حداقل ستون «نام / عنوان کالا» را مشخص نمایید.');
      return;
    }
    if (zeroStockRowIndices.length > 0 && zeroStockDecision === 'ASK') {
      setErrorMsg('لطفاً ابتدا درباره کالاهای دارای موجودی صفر تصمیم بگیرید (آیا اضافه شوند یا خیر؟).');
      return;
    }
    if (negativeStockRowIndices.length > 0 && negativeStockDecision === 'ASK') {
      setErrorMsg('لطفاً ابتدا درباره کالاهای دارای موجودی منفی تصمیم بگیرید (آیا اضافه شوند یا خیر؟).');
      return;
    }
    if (selectedRows.length === 0) {
      setErrorMsg('حداقل یک کالا باید برای ورود انتخاب شده باشد.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload = {
        items: selectedRows.map((r) => ({
          titleFa: r.titleFa,
          model: r.model,
          barcode: r.barcode || undefined,
          categoryName: r.categoryName,
          brandName: r.brandName,
          unitName: r.unitName,
          purchasePriceIrr: r.purchasePriceIrr,
          salePriceIrr: r.salePriceIrr,
          initialStock: Math.max(0, r.initialStock),
          minStockAlert: r.minStockAlert,
          warehouseName: r.warehouseName,
          isSerialized: r.isSerialized,
          hasMacAddress: r.hasMacAddress,
          notes: r.notes || undefined,
          technicalSpecs: r.technicalSpecs,
        })),
        defaultCategoryId,
        defaultBrandId,
        defaultUnitId,
        targetWarehouseId,
        autoCreateMasterData,
        duplicateStrategy,
        importInitialStock,
        registerStockInOpeningBalance: importInitialStock,
      };

      const res = await fetch('/api/inventory/items/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت کالاها از فایل اکسل.');
      }

      const msg = json.messageFa || `${selectedRows.length} کالا با موفقیت وارد شد.`;
      resetFileState();
      onClose();
      await onSuccess(msg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ورود گروهی کالاها.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPdfImport = async () => {
    if (pdfSelectedRows.length === 0) {
      setErrorMsg('حداقل یک کالا باید برای ثبت از فایل PDF انتخاب شده باشد.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload = {
        items: pdfSelectedRows.map((r) => ({
          titleFa: r.model,
          model: r.model,
          categoryName: r.categoryName,
          brandName: r.brandName,
          unitName: defaultUnitName,
          purchasePriceIrr:
            pdfPriceTarget === 'PURCHASE' || pdfPriceTarget === 'BOTH' ? r.priceIrr : 0,
          salePriceIrr:
            pdfPriceTarget === 'SALE' || pdfPriceTarget === 'BOTH' ? r.priceIrr : 0,
          initialStock: 0,
          imageUrl: r.imageUrl || null,
        })),
        defaultCategoryId,
        defaultBrandId,
        defaultUnitId,
        targetWarehouseId,
        autoCreateMasterData: pdfUseDetectedCategories || pdfUseDetectedBrand,
        duplicateStrategy,
        importInitialStock: false,
        registerStockInOpeningBalance: false,
        sourceType: 'PDF' as const,
      };

      const res = await fetch('/api/inventory/items/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت کالاها از فایل PDF.');
      }

      const msg =
        json.messageFa || `${pdfSelectedRows.length} کالا (عکس، مدل و قیمت) با موفقیت ثبت شد.`;
      resetFileState();
      onClose();
      await onSuccess(msg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ورود کالاها از فایل PDF.');
    } finally {
      setSubmitting(false);
    }
  };

  const currLabel = getCurrencyLabel(excelCurrency);
  const pdfCurrLabel = getCurrencyLabel(pdfCurrency);
  const displayCurrLabel = getCurrencyLabel(displayCurrency);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          {pdfAnalysis ? (
            <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400" />
          ) : (
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          )}
          {pdfAnalysis ? 'ورود هوشمند عکس، مدل و قیمت از فایل PDF' : 'ورود هوشمند کالاها از اکسل یا PDF'}
        </span>
      }
      subtitle="فایل اکسل (هلو، سپیدار، محک...) یا فایل PDF لیست فروش/کاتالوگ را بارگذاری کنید. در فایل PDF فقط عکس محصول، مدل و قیمت به‌صورت خودکار استخراج و در لیست کالاها ثبت می‌شوند."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="flex-1 leading-relaxed">{errorMsg}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleProcessFile(file);
          }}
        />

        {!analysis && !pdfAnalysis ? (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleProcessFile(file);
              }}
              onClick={() => !parsing && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                {parsing ? (
                  <RefreshCw className="w-7 h-7 animate-spin" />
                ) : (
                  <Upload className="w-7 h-7" />
                )}
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {parsing
                  ? pdfProgress
                    ? `در حال تحلیل هوشمند PDF (صفحه ${pdfProgress.current.toLocaleString('fa-IR')} از ${pdfProgress.total.toLocaleString('fa-IR')})...`
                    : 'در حال تحلیل هوشمند فایل...'
                  : 'فایل اکسل یا PDF لیست فروش را اینجا بکشید یا کلیک کنید'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-xl mx-auto leading-relaxed">
                پشتیبانی از <strong>اکسل (XLSX / XLS / CSV)</strong> برای ورود کامل کالا و موجودی اولیه و همچنین{' '}
                <strong>PDF لیست قیمت / کاتالوگ</strong> برای استخراج سریع <strong>عکس + مدل + قیمت</strong>
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={parsing}
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  leftIcon={<Upload className="w-4 h-4" />}
                >
                  انتخاب فایل اکسل یا PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={parsing}
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadSampleItemsExcelTemplate(displayCurrency);
                  }}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  دانلود نمونه اکسل
                </Button>
              </div>
            </div>
          </div>
        ) : pdfAnalysis ? (
          <div className="space-y-4">
            {/* PDF Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-slate-100">
                  <Sparkles className="w-4 h-4 text-rose-600" />
                  {pdfAnalysis.fileName}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  {pdfAnalysis.pageCount.toLocaleString('fa-IR')} صفحه بررسی شد
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {pdfAnalysis.rows.length.toLocaleString('fa-IR')} محصول ({pdfAnalysis.rows.filter((r) => Boolean(r.imageUrl)).length.toLocaleString('fa-IR')} دارای عکس) استخراج شد
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFileState}
                leftIcon={<X className="w-3.5 h-3.5" />}
              >
                تغییر فایل
              </Button>
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/70 text-[11px] text-blue-900 dark:text-blue-200 leading-relaxed">
              حالت لیست فروش PDF فعال است: تنها <strong>عکس محصول</strong>، <strong>مدل</strong> و{' '}
              <strong>قیمت</strong> به لیست کالاها اضافه می‌شود (بدون ثبت موجودی یا تغییر در سند افتتاحیه).
              می‌توانید مدل یا قیمت هر ردیف را قبل از ثبت ویرایش کنید.
            </div>

            {/* PDF Config Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  واحد مبلغ در PDF
                </label>
                <Select
                  value={pdfCurrency}
                  onChange={(e) => setPdfCurrency(e.target.value as DisplayCurrencyMode)}
                >
                  <option value="IRR">ریال (ثبت مستقیم ریالی)</option>
                  <option value="IRT">تومان (تبدیل خودکار به ریال)</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  ثبت قیمت به‌عنوان
                </label>
                <Select
                  value={pdfPriceTarget}
                  onChange={(e) => setPdfPriceTarget(e.target.value as 'SALE' | 'PURCHASE' | 'BOTH')}
                >
                  <option value="SALE">قیمت فروش کالا (پیشنهادی)</option>
                  <option value="PURCHASE">قیمت خرید کالا</option>
                  <option value="BOTH">هر دو (خرید و فروش یکسان)</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  دسته و برند پیش‌فرض
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    value={defaultCategoryId}
                    onChange={(e) => setDefaultCategoryId(Number(e.target.value))}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa || c.titleFa}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={defaultBrandId}
                    onChange={(e) => setDefaultBrandId(Number(e.target.value))}
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nameFa}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  تکلیف مدل‌های تکراری
                </label>
                <Select
                  value={duplicateStrategy}
                  onChange={(e) => setDuplicateStrategy(e.target.value as 'UPDATE' | 'SKIP')}
                >
                  <option value="UPDATE">به‌روزرسانی عکس و قیمت</option>
                  <option value="SKIP">رد کردن تکراری‌ها</option>
                </Select>
              </div>
            </div>

            {/* PDF Options Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={pdfUseDetectedCategories}
                    onChange={(e) => setPdfUseDetectedCategories(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>استفاده از دسته‌بندی‌های صفحات PDF</span>
                </label>

                {pdfAnalysis.detectedBrand && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={pdfUseDetectedBrand}
                      onChange={(e) => setPdfUseDetectedBrand(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>برند خودکار ({pdfAnalysis.detectedBrand})</span>
                  </label>
                )}

                {pdfRowsWithStatus.some((r) => r.priceRaw <= 0) && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={pdfIncludeCallRows}
                      onChange={(e) => setPdfIncludeCallRows(e.target.checked)}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span>شامل موارد بدون قیمت / Call ({pdfRowsWithStatus.filter((r) => r.priceRaw <= 0).length.toLocaleString('fa-IR')})</span>
                  </label>
                )}
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                انتخاب‌شده: <strong className="text-slate-900 dark:text-white">{pdfSelectedRows.length.toLocaleString('fa-IR')}</strong> از{' '}
                <strong>{pdfRowsWithStatus.length.toLocaleString('fa-IR')}</strong> کالا
              </div>
            </div>

            {/* PDF Extracted Preview Table (Photo + Model + Price) */}
            <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-right border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-2.5 text-center w-9">
                      <input
                        type="checkbox"
                        checked={
                          pdfRowsWithStatus.length > 0 &&
                          pdfSelectedRows.length === pdfRowsWithStatus.filter((r) => !r.excludedByCallFilter).length
                        }
                        onChange={() => {
                          const eligible = pdfRowsWithStatus.filter((r) => !r.excludedByCallFilter);
                          if (pdfSelectedRows.length === eligible.length) {
                            setPdfDeselectedIndices(new Set(pdfRowsWithStatus.map((r) => r.rowIndex)));
                          } else {
                            setPdfDeselectedIndices(new Set());
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600"
                        aria-label="انتخاب همه کالاهای PDF"
                      />
                    </th>
                    <th className="p-2.5 text-center w-16">عکس</th>
                    <th className="p-2.5 min-w-[200px]">مدل کالا</th>
                    <th className="p-2.5 w-44">قیمت ({pdfCurrLabel})</th>
                    <th className="p-2.5 w-36">دسته‌بندی</th>
                    <th className="p-2.5 text-center w-20">صفحه</th>
                    <th className="p-2.5 text-center w-24">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {pdfRowsWithStatus.map((row) => (
                    <tr
                      key={row.rowIndex}
                      className={`${
                        !row.checked
                          ? 'opacity-45 bg-slate-50/50 dark:bg-slate-900/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          disabled={row.excludedByCallFilter}
                          checked={row.checked}
                          onChange={() => {
                            setPdfDeselectedIndices((prev) => {
                              const next = new Set(prev);
                              if (next.has(row.rowIndex)) next.delete(row.rowIndex);
                              else next.add(row.rowIndex);
                              return next;
                            });
                          }}
                          className="rounded border-slate-300 text-blue-600"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <div className="w-11 h-11 mx-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white overflow-hidden flex items-center justify-center p-0.5">
                          {row.imageUrl ? (
                            <img
                              src={row.imageUrl}
                              alt={row.model}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-slate-300" />
                          )}
                        </div>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={pdfModelOverrides[row.rowIndex] ?? row.model}
                          onChange={(e) =>
                            setPdfModelOverrides((prev) => ({
                              ...prev,
                              [row.rowIndex]: e.target.value,
                            }))
                          }
                          dir="ltr"
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-blue-500"
                        />
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={
                              pdfPriceOverrides[row.rowIndex] !== undefined
                                ? pdfPriceOverrides[row.rowIndex]
                                : row.priceRaw
                            }
                            onChange={(e) =>
                              setPdfPriceOverrides((prev) => ({
                                ...prev,
                                [row.rowIndex]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            dir="ltr"
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 text-left tabular-nums focus:outline-none focus:border-blue-500"
                          />
                          {row.isCallPrice && (
                            <Badge variant="warning" size="sm">
                              Call
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-[11px]">
                        <input
                          type="text"
                          value={
                            pdfCategoryOverrides[row.rowIndex] !== undefined
                              ? pdfCategoryOverrides[row.rowIndex]
                              : row.categoryName
                          }
                          onChange={(e) =>
                            setPdfCategoryOverrides((prev) => ({
                              ...prev,
                              [row.rowIndex]: e.target.value,
                            }))
                          }
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                      </td>
                      <td className="p-2 text-center font-mono text-[11px] text-slate-500">
                        {row.pageNumber.toLocaleString('fa-IR')}
                      </td>
                      <td className="p-2 text-center">
                        {row.isDuplicate ? (
                          <Badge variant={duplicateStrategy === 'UPDATE' ? 'warning' : 'neutral'} size="sm">
                            {duplicateStrategy === 'UPDATE' ? 'به‌روزرسانی' : 'رد می‌شود'}
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            جدید
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PDF Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="ghost" onClick={handleClose} disabled={submitting}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmitPdfImport}
                isLoading={submitting}
                disabled={pdfSelectedRows.length === 0 || submitting}
                leftIcon={<Check className="w-4 h-4" />}
              >
                ثبت نهایی {pdfSelectedRows.length.toLocaleString('fa-IR')} کالا (عکس، مدل و قیمت) در لیست کالاها
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* File Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-slate-100">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  {analysis.fileName}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  {activeSheet?.hasExplicitHeader
                    ? `سرستون در سطر ${activeSheet.headerRowIndex} تشخیص داده شد`
                    : 'تشخیص محتوایی بدون سطر سرستون'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {autoDetectedCount} ستون به‌صورت هوشمند تطبیق داده شد
                </span>
              </div>

              <div className="flex items-center gap-2">
                {analysis.sheetNames.length > 1 && (
                  <select
                    value={selectedSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                    aria-label="انتخاب شیت اکسل"
                  >
                    {analysis.sheetNames.map((name) => (
                      <option key={name} value={name}>
                        شیت: {name} ({analysis.sheets[name]?.rawRows.length || 0} ردیف)
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMappingEditor((v) => !v)}
                  leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                >
                  {showMappingEditor ? 'بستن تنظیم ستون‌ها' : 'تنظیم تطبیق ستون‌ها'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFileState}
                  leftIcon={<X className="w-3.5 h-3.5" />}
                >
                  تغییر فایل
                </Button>
              </div>
            </div>

            {/* Smart Column Mapping Grid */}
            {showMappingEditor && activeSheet && effectiveMapping && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    تطبیق هوشمند ستون‌های اکسل با مشخصات کالا
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    در صورت نیاز می‌توانید هر ستون را دستی تغییر دهید
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ITEM_FIELD_DEFINITIONS.map((def) => {
                    const currentCol = effectiveMapping[def.key] || '';
                    const conf = activeSheet.confidenceByField[def.key];
                    return (
                      <div key={def.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <label className="font-bold text-slate-700 dark:text-slate-300">
                            {def.labelFa}
                            {def.required && <span className="text-rose-500 mr-0.5">*</span>}
                          </label>
                          {currentCol && conf ? (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                              خودکار
                            </span>
                          ) : null}
                        </div>
                        <select
                          value={currentCol}
                          onChange={(e) => handleMappingChange(def.key, e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 ${
                            currentCol
                              ? 'border-emerald-300 dark:border-emerald-700'
                              : def.required
                              ? 'border-rose-300 dark:border-rose-700'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <option value="">— بدون ستون ({def.hintFa}) —</option>
                          {activeSheet.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Import Configuration Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  واحد مبلغ در فایل اکسل
                </label>
                <Select
                  value={excelCurrency}
                  onChange={(e) => setExcelCurrency(e.target.value as DisplayCurrencyMode)}
                >
                  <option value="IRT">تومان (تبدیل خودکار به ریال)</option>
                  <option value="IRR">ریال (ثبت مستقیم ریالی)</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  دسته‌بندی پیش‌فرض (در نبود ستون)
                </label>
                <Select
                  value={defaultCategoryId}
                  onChange={(e) => setDefaultCategoryId(Number(e.target.value))}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa || c.titleFa}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  برند و واحد پیش‌فرض
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    value={defaultBrandId}
                    onChange={(e) => setDefaultBrandId(Number(e.target.value))}
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nameFa}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={defaultUnitId}
                    onChange={(e) => setDefaultUnitId(Number(e.target.value))}
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nameFa}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  تکراری‌ها و انبار مقصد
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    value={duplicateStrategy}
                    onChange={(e) => setDuplicateStrategy(e.target.value as 'UPDATE' | 'SKIP')}
                  >
                    <option value="UPDATE">به‌روزرسانی تکراری</option>
                    <option value="SKIP">رد کردن تکراری</option>
                  </Select>
                  <Select
                    value={targetWarehouseId}
                    onChange={(e) => setTargetWarehouseId(Number(e.target.value))}
                  >
                    {warehouses
                      .filter((w) => w.status === 'ACTIVE')
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.titleFa}
                        </option>
                      ))}
                  </Select>
                </div>
              </div>
            </div>

            {/* Interactive Decision Prompts for Zero-Stock & Negative-Stock Items */}
            {(zeroStockRowIndices.length > 0 || negativeStockRowIndices.length > 0) && (
              <div className="space-y-2.5">
                {zeroStockRowIndices.length > 0 && (
                  <div
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                      zeroStockDecision === 'ASK'
                        ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700/70'
                        : 'border-slate-200 bg-slate-50 dark:bg-slate-800/50 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <HelpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-slate-900 dark:text-slate-100">
                          تعداد {zeroStockRowIndices.length.toLocaleString('fa-IR')} کالا با موجودی صفر (۰) در اکسل وجود دارد؛ آیا این کالاها اضافه شوند؟
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          می‌توانید کالاهای با موجودی صفر را هم تعریف کنید یا فقط کالاهای دارای موجودی را نگه دارید.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleZeroStockDecision('INCLUDE')}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer border ${
                          zeroStockDecision === 'INCLUDE'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        بله، اضافه شوند
                      </button>
                      <button
                        type="button"
                        onClick={() => handleZeroStockDecision('EXCLUDE')}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer border ${
                          zeroStockDecision === 'EXCLUDE'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-rose-50'
                        }`}
                      >
                        خیر، حذف شوند
                      </button>
                    </div>
                  </div>
                )}

                {negativeStockRowIndices.length > 0 && (
                  <div
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                      negativeStockDecision === 'ASK'
                        ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800/70'
                        : 'border-slate-200 bg-slate-50 dark:bg-slate-800/50 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-slate-900 dark:text-slate-100">
                          تعداد {negativeStockRowIndices.length.toLocaleString('fa-IR')} کالا با موجودی منفی در اکسل شناسایی شد؛ آیا این کالاها اضافه شوند؟
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          در صورت تأیید، فقط تعریف کالا انجام شده و موجودی اول دوره آن‌ها در انبار و سند افتتاحیه صفر در نظر گرفته می‌شود.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleNegativeStockDecision('INCLUDE_ZERO')}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer border ${
                          negativeStockDecision === 'INCLUDE_ZERO'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        بله، با موجودی ۰ اضافه شوند
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNegativeStockDecision('EXCLUDE')}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer border ${
                          negativeStockDecision === 'EXCLUDE'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-rose-50'
                        }`}
                      >
                        خیر، کالاهای منفی حذف شوند
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={autoCreateMasterData}
                    onChange={(e) => setAutoCreateMasterData(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>ایجاد خودکار دسته‌ها، برندها و واحدهای جدید موجود در اکسل</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={importInitialStock}
                    onChange={(e) => setImportInitialStock(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>ثبت خودکار موجودی اولیه در انبار و سند افتتاحیه (#101)</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <span>
                  انتخاب‌شده: <strong className="text-slate-900 dark:text-white">{selectedRows.length.toLocaleString('fa-IR')}</strong> از{' '}
                  <strong>{rowsWithStatus.length.toLocaleString('fa-IR')}</strong> کالا
                </span>
                {importInitialStock && openingBalanceStats.stockedCount > 0 && (
                  <Badge variant="info" size="sm">
                    {openingBalanceStats.stockedCount.toLocaleString('fa-IR')} کالا به سند افتتاحیه (جمع بهای تمام‌شده: {openingBalanceStats.totalValuationDisplay.toLocaleString('fa-IR')} {displayCurrLabel})
                  </Badge>
                )}
              </div>
            </div>

            {/* Bulk Category Changer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                تغییر گروه کالا: می‌توانید گروه هر ردیف را در جدول تغییر دهید یا به‌صورت یکجا برای ردیف‌های انتخاب‌شده اعمال کنید:
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkCategoryValue}
                  onChange={(e) => setBulkCategoryValue(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="">— انتخاب گروه برای همه انتخاب‌شده‌ها —</option>
                  {availableCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!bulkCategoryValue || selectedRows.length === 0}
                  onClick={handleApplyBulkCategory}
                >
                  اعمال به انتخاب‌شده‌ها
                </Button>
              </div>
            </div>

            {importInitialStock && openingBalanceStats.unpricedCount > 0 && (
              <div className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-800 dark:text-blue-200">
                نکته: برای {openingBalanceStats.unpricedCount.toLocaleString('fa-IR')} کالای دارای موجودی، قیمت خرید ۰ است؛ موجودی فیزیکی در انبار ثبت می‌شود ولی برای ثبت ریالی در سند افتتاحیه #101 نیاز به قیمت خرید مثبت است.
              </div>
            )}

            {/* Preview Table */}
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-right border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-2.5 text-center w-9">
                      <input
                        type="checkbox"
                        checked={
                          rowsWithStatus.length > 0 &&
                          selectedRows.length === rowsWithStatus.filter((r) => r.isValid).length
                        }
                        onChange={toggleAllRows}
                        className="rounded border-slate-300 text-blue-600"
                        aria-label="انتخاب همه کالاها"
                      />
                    </th>
                    <th className="p-2.5">نام کالا</th>
                    <th className="p-2.5">مدل</th>
                    <th className="p-2.5 min-w-[145px]">گروه / دسته‌بندی</th>
                    <th className="p-2.5">برند</th>
                    <th className="p-2.5">واحد</th>
                    <th className="p-2.5 text-left">خرید ({currLabel})</th>
                    <th className="p-2.5 text-left">فروش ({currLabel})</th>
                    <th className="p-2.5 text-center">موجودی</th>
                    <th className="p-2.5 text-center">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {rowsWithStatus.slice(0, 200).map((row) => (
                    <tr
                      key={row.rowIndex}
                      className={`${
                        !row.checked
                          ? 'opacity-50 bg-slate-50/50 dark:bg-slate-900/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={row.checked}
                          onChange={() => toggleRow(row.rowIndex)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                      </td>
                      <td className="p-2 min-w-[180px]">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{row.titleFa}</div>
                        {(row.barcode || row.inferredHints.length > 0 || Object.keys(row.technicalSpecs).length > 0) && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
                            {row.barcode && <span className="font-mono">بارکد: {row.barcode}</span>}
                            {row.inferredHints.length > 0 && (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                · {row.inferredHints.join('، ')}
                              </span>
                            )}
                            {Object.keys(row.technicalSpecs).length > 0 && (
                              <span>
                                · {Object.entries(row.technicalSpecs)
                                  .slice(0, 2)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(' / ')}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">{row.model}</td>
                      <td className="p-2 text-[11px]">
                        {customCategoryRowIdx === row.rowIndex ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={customCategoryDraft}
                              onChange={(e) => setCustomCategoryDraft(e.target.value)}
                              placeholder="نام گروه..."
                              className="w-28 px-2 py-1 text-[11px] rounded border border-blue-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const clean = customCategoryDraft.trim();
                                if (clean) {
                                  setCategoryOverrides((prev) => ({ ...prev, [row.rowIndex]: clean }));
                                }
                                setCustomCategoryRowIdx(null);
                                setCustomCategoryDraft('');
                              }}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                              title="ثبت گروه"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCustomCategoryRowIdx(null);
                                setCustomCategoryDraft('');
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              title="انصراف"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <select
                            value={row.categoryName}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__CUSTOM__') {
                                setCustomCategoryRowIdx(row.rowIndex);
                                setCustomCategoryDraft(row.categoryName);
                              } else {
                                setCategoryOverrides((prev) => ({ ...prev, [row.rowIndex]: val }));
                              }
                            }}
                            className="w-full max-w-[160px] px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                          >
                            {availableCategoryOptions.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                            <option value="__CUSTOM__">+ تایپ گروه جدید...</option>
                          </select>
                        )}
                      </td>
                      <td className="p-2 text-[11px]">{row.brandName}</td>
                      <td className="p-2 text-[11px]">{row.unitName}</td>
                      <td className="p-2 text-left tabular-nums">
                        {row.purchasePriceDisplay.toLocaleString('fa-IR')}
                      </td>
                      <td className="p-2 text-left font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.salePriceDisplay.toLocaleString('fa-IR')}
                      </td>
                      <td className="p-2 text-center tabular-nums font-bold">
                        {row.initialStock < 0 ? (
                          <span className="inline-flex px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[11px]">
                            منفی ({row.initialStock.toLocaleString('fa-IR')})
                          </span>
                        ) : row.initialStock === 0 ? (
                          <span className="inline-flex px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px]">
                            صفر (۰)
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {row.initialStock.toLocaleString('fa-IR')}
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {row.isDuplicate ? (
                          <Badge variant={duplicateStrategy === 'UPDATE' ? 'warning' : 'neutral'} size="sm">
                            {duplicateStrategy === 'UPDATE' ? 'به‌روزرسانی' : 'رد می‌شود'}
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            جدید
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rowsWithStatus.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-500">
                        کالایی با ستون انتخاب‌شده یافت نشد. لطفاً ستون «نام کالا» را در بالا انتخاب کنید.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {rowsWithStatus.length > 200 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                نمایش ۲۰۰ ردیف اول در پیش‌نمایش؛ تمامی {selectedRows.length.toLocaleString('fa-IR')} ردیف انتخاب‌شده هنگام ثبت نهایی وارد خواهند شد.
              </p>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="ghost" onClick={handleClose} disabled={submitting}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmitImport}
                isLoading={submitting}
                disabled={selectedRows.length === 0 || submitting}
                leftIcon={<Check className="w-4 h-4" />}
              >
                ثبت نهایی {selectedRows.length.toLocaleString('fa-IR')} کالا و ارسال موجودی به سند افتتاحیه
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
