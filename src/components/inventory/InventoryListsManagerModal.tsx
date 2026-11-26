import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Pencil,
  Trash2,
  Check,
  Search,
  Layers,
  Warehouse,
  Tag,
  Scale,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  ItemCategoryRecord,
  ItemBrandRecord,
  ItemUnitRecord,
  WarehouseRecord,
} from '../../types/foundation';

export type InventoryMasterListType = 'CATEGORY' | 'WAREHOUSE' | 'BRAND' | 'UNIT';

interface InventoryListsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: InventoryMasterListType;
  categories: ItemCategoryRecord[];
  warehouses: WarehouseRecord[];
  brands: ItemBrandRecord[];
  units: ItemUnitRecord[];
  selectedIds?: {
    categoryId?: number;
    warehouseId?: number | null;
    brandId?: number;
    unitId?: number;
  };
  onRefreshLists: () => Promise<void>;
  onSelectEntity?: (type: InventoryMasterListType, id: number, entity: any) => void;
}

const TAB_META: Record<
  InventoryMasterListType,
  { label: string; singular: string; icon: React.ReactNode; accent: string }
> = {
  CATEGORY: {
    label: 'دسته‌بندی کالا',
    singular: 'دسته‌بندی',
    icon: <Layers className="w-4 h-4" />,
    accent: 'text-amber-600 dark:text-amber-400',
  },
  WAREHOUSE: {
    label: 'انبارها',
    singular: 'انبار',
    icon: <Warehouse className="w-4 h-4" />,
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  BRAND: {
    label: 'برندها',
    singular: 'برند',
    icon: <Tag className="w-4 h-4" />,
    accent: 'text-blue-600 dark:text-blue-400',
  },
  UNIT: {
    label: 'واحد سنجش',
    singular: 'واحد سنجش',
    icon: <Scale className="w-4 h-4" />,
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
};

export const InventoryListsManagerModal: React.FC<InventoryListsManagerModalProps> = ({
  isOpen,
  onClose,
  initialTab,
  categories,
  warehouses,
  brands,
  units,
  selectedIds,
  onRefreshLists,
  onSelectEntity,
}) => {
  const [activeTab, setActiveTab] = useState<InventoryMasterListType>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Shared & per-tab form states
  const [primaryName, setPrimaryName] = useState('');
  const [codeValue, setCodeValue] = useState('');
  const [secondaryText, setSecondaryText] = useState(''); // Category prefix/desc | Brand nameEn | Warehouse keeper
  const [extraText, setExtraText] = useState(''); // Brand country | Warehouse phone
  const [addressText, setAddressText] = useState(''); // Warehouse address
  const [flagValue, setFlagValue] = useState(false); // Unit allowDecimals | Warehouse isDefault

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const primaryInputRef = useRef<HTMLInputElement>(null);

  const resetFormFields = () => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setPrimaryName('');
    setCodeValue('');
    setSecondaryText('');
    setExtraText('');
    setAddressText('');
    setFlagValue(false);
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSearchQuery('');
      setFeedback(null);
      resetFormFields();
      setTimeout(() => {
        primaryInputRef.current?.focus();
      }, 60);
    }
  }, [isOpen, initialTab]);

  // Capture Escape so only this top-level manager closes without closing ItemFormModal underneath
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const handleSwitchTab = (tab: InventoryMasterListType) => {
    setActiveTab(tab);
    setSearchQuery('');
    setFeedback(null);
    resetFormFields();
    setTimeout(() => {
      primaryInputRef.current?.focus();
    }, 40);
  };

  const startEditCategory = (c: ItemCategoryRecord) => {
    setEditingId(c.id);
    setConfirmDeleteId(null);
    setFeedback(null);
    setPrimaryName(c.nameFa || c.titleFa || '');
    setCodeValue(c.code || c.categoryCode || '');
    setSecondaryText(c.prefix || c.descriptionFa || '');
    primaryInputRef.current?.focus();
  };

  const startEditWarehouse = (w: WarehouseRecord) => {
    setEditingId(w.id);
    setConfirmDeleteId(null);
    setFeedback(null);
    setPrimaryName(w.titleFa || '');
    setCodeValue(w.warehouseCode || w.code || '');
    setSecondaryText(w.keeperNameFa || w.managerNameFa || '');
    setExtraText(w.phone || '');
    setAddressText(w.addressFa || w.locationAddressFa || '');
    setFlagValue(Boolean(w.isDefault));
    primaryInputRef.current?.focus();
  };

  const startEditBrand = (b: ItemBrandRecord) => {
    setEditingId(b.id);
    setConfirmDeleteId(null);
    setFeedback(null);
    setPrimaryName(b.nameFa || '');
    setSecondaryText(b.nameEn || '');
    setCodeValue(b.code || '');
    setExtraText(b.originCountryFa || '');
    primaryInputRef.current?.focus();
  };

  const startEditUnit = (u: ItemUnitRecord) => {
    setEditingId(u.id);
    setConfirmDeleteId(null);
    setFeedback(null);
    setPrimaryName(u.nameFa || '');
    setCodeValue(u.code || '');
    setFlagValue(Boolean(u.allowDecimals));
    primaryInputRef.current?.focus();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = primaryName.trim();
    if (!cleanName) {
      setFeedback({
        type: 'error',
        message: `لطفاً عنوان ${TAB_META[activeTab].singular} را وارد کنید.`,
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      let url = '';
      let method: 'POST' | 'PUT' = editingId ? 'PUT' : 'POST';
      let payload: Record<string, any> = {};

      if (activeTab === 'CATEGORY') {
        url = editingId ? `/api/inventory/categories/${editingId}` : '/api/inventory/categories';
        payload = {
          nameFa: cleanName,
          titleFa: cleanName,
          ...(codeValue.trim() ? { code: codeValue.trim(), categoryCode: codeValue.trim() } : {}),
          prefix: secondaryText.trim() || undefined,
        };
      } else if (activeTab === 'WAREHOUSE') {
        url = editingId ? `/api/inventory/warehouses/${editingId}` : '/api/inventory/warehouses';
        payload = {
          titleFa: cleanName,
          ...(codeValue.trim() ? { warehouseCode: codeValue.trim(), code: codeValue.trim() } : {}),
          keeperNameFa: secondaryText.trim() || 'انباردار',
          managerNameFa: secondaryText.trim() || 'انباردار',
          phone: extraText.trim() || null,
          addressFa: addressText.trim() || null,
          locationAddressFa: addressText.trim() || null,
          isDefault: flagValue,
        };
      } else if (activeTab === 'BRAND') {
        url = editingId ? `/api/inventory/brands/${editingId}` : '/api/inventory/brands';
        payload = {
          nameFa: cleanName,
          nameEn: secondaryText.trim(),
          ...(codeValue.trim() ? { code: codeValue.trim() } : {}),
          originCountryFa: extraText.trim() || null,
        };
      } else if (activeTab === 'UNIT') {
        url = editingId ? `/api/inventory/units/${editingId}` : '/api/inventory/units';
        payload = {
          nameFa: cleanName,
          ...(codeValue.trim() ? { code: codeValue.trim() } : {}),
          allowDecimals: flagValue,
        };
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ذخیره‌سازی اطلاعات.');
      }

      const savedEntity =
        data.category || data.warehouse || data.brand || data.unit || null;

      await onRefreshLists();

      if (!editingId && savedEntity && onSelectEntity) {
        onSelectEntity(activeTab, savedEntity.id, savedEntity);
      }

      setFeedback({
        type: 'success',
        message:
          data.messageFa ||
          (editingId
            ? `${TAB_META[activeTab].singular} با موفقیت ویرایش شد.`
            : `${TAB_META[activeTab].singular} جدید ثبت و در فرم انتخاب شد.`),
      });
      resetFormFields();
      setTimeout(() => primaryInputRef.current?.focus(), 40);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async (id: number) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      const endpointMap: Record<InventoryMasterListType, string> = {
        CATEGORY: `/api/inventory/categories/${id}`,
        WAREHOUSE: `/api/inventory/warehouses/${id}`,
        BRAND: `/api/inventory/brands/${id}`,
        UNIT: `/api/inventory/units/${id}`,
      };
      const res = await fetch(endpointMap[activeTab], { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'امکان حذف این مورد وجود ندارد.');
      }
      if (editingId === id) {
        resetFormFields();
      }
      setConfirmDeleteId(null);
      await onRefreshLists();
      setFeedback({
        type: 'success',
        message: data.messageFa || `${TAB_META[activeTab].singular} با موفقیت حذف گردید.`,
      });
    } catch (err: unknown) {
      setConfirmDeleteId(null);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در حذف مورد انتخابی.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (activeTab === 'CATEGORY') {
      return categories.filter(
        (c) =>
          !q ||
          (c.nameFa || '').toLowerCase().includes(q) ||
          (c.code || '').toLowerCase().includes(q)
      );
    }
    if (activeTab === 'WAREHOUSE') {
      return warehouses.filter(
        (w) =>
          !q ||
          (w.titleFa || '').toLowerCase().includes(q) ||
          (w.warehouseCode || '').toLowerCase().includes(q) ||
          (w.keeperNameFa || '').toLowerCase().includes(q)
      );
    }
    if (activeTab === 'BRAND') {
      return brands.filter(
        (b) =>
          !q ||
          (b.nameFa || '').toLowerCase().includes(q) ||
          (b.nameEn || '').toLowerCase().includes(q) ||
          (b.code || '').toLowerCase().includes(q)
      );
    }
    return units.filter(
      (u) =>
        !q ||
        (u.nameFa || '').toLowerCase().includes(q) ||
        (u.code || '').toLowerCase().includes(q)
    );
  }, [activeTab, searchQuery, categories, warehouses, brands, units]);

  if (!isOpen) return null;

  const counts: Record<InventoryMasterListType, number> = {
    CATEGORY: categories.length,
    WAREHOUSE: warehouses.length,
    BRAND: brands.length,
    UNIT: units.length,
  };

  return (
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden text-right dir-rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
              <span className={TAB_META[activeTab].accent}>{TAB_META[activeTab].icon}</span>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                مدیریت لیست‌های پایه کالا ({TAB_META[activeTab].label})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تعریف مورد جدید، ویرایش عناوین یا حذف موارد بدون خروج از فرم کالا
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Category Switcher Tabs */}
        <div className="px-4 pt-3 pb-2 bg-slate-50/40 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(['CATEGORY', 'WAREHOUSE', 'BRAND', 'UNIT'] as InventoryMasterListType[]).map((tabKey) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => handleSwitchTab(tabKey)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span className={active ? TAB_META[tabKey].accent : ''}>
                    {TAB_META[tabKey].icon}
                  </span>
                  <span>{TAB_META[tabKey].label}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {counts[tabKey]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Create / Edit Form */}
          <form
            onSubmit={handleSave}
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {editingId ? (
                  <>
                    <Pencil className="w-3.5 h-3.5 text-amber-600" />
                    <span>ویرایش {TAB_META[activeTab].singular} انتخاب‌شده</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-emerald-600" />
                    <span>تعریف {TAB_META[activeTab].singular} جدید</span>
                  </>
                )}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetFormFields}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>لغو ویرایش</span>
                </button>
              )}
            </div>

            {activeTab === 'CATEGORY' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    عنوان دسته‌بندی کالا <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    value={primaryName}
                    onChange={(e) => setPrimaryName(e.target.value)}
                    placeholder="مثال: دوربین بی‌سیم، دزدگیر اماکن، منبع تغذیه..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    کد دسته (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={codeValue}
                    onChange={(e) => setCodeValue(e.target.value)}
                    placeholder="خودکار یا CAT-..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {activeTab === 'WAREHOUSE' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      عنوان انبار <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={primaryInputRef}
                      type="text"
                      value={primaryName}
                      onChange={(e) => setPrimaryName(e.target.value)}
                      placeholder="مثال: انبار مرکزی، انبار شعبه غرب..."
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      کد انبار (اختیاری)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={codeValue}
                      onChange={(e) => setCodeValue(e.target.value)}
                      placeholder="خودکار یا WH-04"
                      className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      نام انباردار (اختیاری)
                    </label>
                    <input
                      type="text"
                      value={secondaryText}
                      onChange={(e) => setSecondaryText(e.target.value)}
                      placeholder="مثال: حسین رضایی"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      تلفن تماس
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={extraText}
                      onChange={(e) => setExtraText(e.target.value)}
                      placeholder="021-..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      آدرس / محل
                    </label>
                    <input
                      type="text"
                      value={addressText}
                      onChange={(e) => setAddressText(e.target.value)}
                      placeholder="اختیاری"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flagValue}
                    onChange={(e) => setFlagValue(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>تنظیم به عنوان انبار پیش‌فرض سیستم</span>
                </label>
              </div>
            )}

            {activeTab === 'BRAND' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نام فارسی برند <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    value={primaryName}
                    onChange={(e) => setPrimaryName(e.target.value)}
                    placeholder="مثال: یونی‌ویو، مکسرون، اس‌زد..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نام انگلیسی (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={secondaryText}
                    onChange={(e) => setSecondaryText(e.target.value)}
                    placeholder="Uniview / Hikvision..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    کد برند (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={codeValue}
                    onChange={(e) => setCodeValue(e.target.value)}
                    placeholder="خودکار یا BRD-..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    کشور سازنده (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    placeholder="مثال: چین، تایوان، ایران"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {activeTab === 'UNIT' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      عنوان واحد سنجش <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={primaryInputRef}
                      type="text"
                      value={primaryName}
                      onChange={(e) => setPrimaryName(e.target.value)}
                      placeholder="مثال: عدد، متر، بسته، جفت، رول، ست..."
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      کد واحد (اختیاری)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={codeValue}
                      onChange={(e) => setCodeValue(e.target.value)}
                      placeholder="خودکار یا UNIT-..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flagValue}
                    onChange={(e) => setFlagValue(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>امکان ثبت مقدار اعشاری برای این واحد (مناسب متر، کیلوگرم و...)</span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال ذخیره...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {editingId
                        ? 'ذخیره تغییرات'
                        : `افزودن ${TAB_META[activeTab].singular} جدید`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Existing Items List */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                فهرست {TAB_META[activeTab].label} موجود ({filteredList.length})
              </span>
              <div className="relative sm:w-56">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`جستجو در ${TAB_META[activeTab].label}...`}
                  className="w-full pr-8 pl-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-900"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
              </div>
            </div>

            {filteredList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                موردی یافت نشد. از فرم بالا یک مورد جدید تعریف کنید.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
                {activeTab === 'CATEGORY' &&
                  (filteredList as ItemCategoryRecord[]).map((c) => {
                    const isSelected = selectedIds?.categoryId === c.id;
                    const isConfirming = confirmDeleteId === c.id;
                    return (
                      <div key={c.id} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                {c.nameFa || c.titleFa}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {c.code || c.categoryCode}
                              </span>
                              {isSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                  انتخاب‌شده
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onSelectEntity && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectEntity('CATEGORY', c.id, c);
                                  onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                              >
                                انتخاب
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditCategory(c)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                              title="ویرایش"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(isConfirming ? null : c.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {isConfirming && (
                          <div className="mt-2 pt-2 border-t border-rose-100 dark:border-rose-900/40 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-rose-700 dark:text-rose-400 font-bold">
                              دسته‌بندی «{c.nameFa}» حذف شود؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                              >
                                انصراف
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === c.id}
                                onClick={() => handleConfirmDelete(c.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === c.id ? 'در حال حذف...' : 'تایید حذف'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                {activeTab === 'WAREHOUSE' &&
                  (filteredList as WarehouseRecord[]).map((w) => {
                    const isSelected = selectedIds?.warehouseId === w.id;
                    const isConfirming = confirmDeleteId === w.id;
                    return (
                      <div key={w.id} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                {w.titleFa}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {w.warehouseCode || w.code}
                              </span>
                              {w.isDefault && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400">
                                  پیش‌فرض
                                </span>
                              )}
                              {isSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                  انتخاب‌شده
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              انباردار: {w.keeperNameFa || w.managerNameFa || '—'}
                              {w.phone ? ` · ${w.phone}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onSelectEntity && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectEntity('WAREHOUSE', w.id, w);
                                  onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                              >
                                انتخاب
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditWarehouse(w)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                              title="ویرایش"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(isConfirming ? null : w.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {isConfirming && (
                          <div className="mt-2 pt-2 border-t border-rose-100 dark:border-rose-900/40 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-rose-700 dark:text-rose-400 font-bold">
                              انبار «{w.titleFa}» حذف شود؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                              >
                                انصراف
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === w.id}
                                onClick={() => handleConfirmDelete(w.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === w.id ? 'در حال حذف...' : 'تایید حذف'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                {activeTab === 'BRAND' &&
                  (filteredList as ItemBrandRecord[]).map((b) => {
                    const isSelected = selectedIds?.brandId === b.id;
                    const isConfirming = confirmDeleteId === b.id;
                    return (
                      <div key={b.id} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                {b.nameFa}
                              </span>
                              {b.nameEn && (
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  ({b.nameEn})
                                </span>
                              )}
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {b.code}
                              </span>
                              {isSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                  انتخاب‌شده
                                </span>
                              )}
                            </div>
                            {b.originCountryFa && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                کشور سازنده: {b.originCountryFa}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onSelectEntity && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectEntity('BRAND', b.id, b);
                                  onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                              >
                                انتخاب
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditBrand(b)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                              title="ویرایش"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(isConfirming ? null : b.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {isConfirming && (
                          <div className="mt-2 pt-2 border-t border-rose-100 dark:border-rose-900/40 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-rose-700 dark:text-rose-400 font-bold">
                              برند «{b.nameFa}» حذف شود؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                              >
                                انصراف
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === b.id}
                                onClick={() => handleConfirmDelete(b.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === b.id ? 'در حال حذف...' : 'تایید حذف'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                {activeTab === 'UNIT' &&
                  (filteredList as ItemUnitRecord[]).map((u) => {
                    const isSelected = selectedIds?.unitId === u.id;
                    const isConfirming = confirmDeleteId === u.id;
                    return (
                      <div key={u.id} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                {u.nameFa}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {u.code}
                              </span>
                              {u.allowDecimals && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400">
                                  اعشاری مجاز
                                </span>
                              )}
                              {isSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                  انتخاب‌شده
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onSelectEntity && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectEntity('UNIT', u.id, u);
                                  onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                              >
                                انتخاب
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditUnit(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                              title="ویرایش"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(isConfirming ? null : u.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {isConfirming && (
                          <div className="mt-2 pt-2 border-t border-rose-100 dark:border-rose-900/40 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-rose-700 dark:text-rose-400 font-bold">
                              واحد سنجش «{u.nameFa}» حذف شود؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                              >
                                انصراف
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === u.id}
                                onClick={() => handleConfirmDelete(u.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === u.id ? 'در حال حذف...' : 'تایید حذف'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            بستن و بازگشت به فرم
          </button>
        </div>
      </div>
    </div>
  );
};
