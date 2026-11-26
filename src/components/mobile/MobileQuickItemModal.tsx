import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Package,
  Wrench,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';
import { QuickAddButton } from '../QuickMasterModal';
import {
  InventoryListsManagerModal,
  InventoryMasterListType,
} from '../inventory/InventoryListsManagerModal';

interface MobileQuickItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  foundationData: FoundationDataResponse | null;
  onRefresh: () => Promise<void>;
}

export const MobileQuickItemModal: React.FC<MobileQuickItemModalProps> = ({
  isOpen,
  onClose,
  foundationData,
  onRefresh,
}) => {
  const categories = foundationData?.itemCategories || [];
  const warehouses = foundationData?.warehouses || [];
  const brands = foundationData?.itemBrands || [];
  const units = foundationData?.itemUnits || [];

  const [itemType, setItemType] = useState<'GOODS' | 'SERVICE'>('GOODS');
  const [titleFa, setTitleFa] = useState('');
  const [model, setModel] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 1);
  const [warehouseId, setWarehouseId] = useState<number | ''>(
    warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || ''
  );
  const [brandId, setBrandId] = useState<number>(brands[0]?.id || 1);
  const [unitId, setUnitId] = useState<number>(units[0]?.id || 1);
  const [salePriceToman, setSalePriceToman] = useState('');
  const [buyPriceToman, setBuyPriceToman] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [listsManagerTab, setListsManagerTab] = useState<InventoryMasterListType | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
    if (brands.length > 0 && !brands.some((b) => b.id === brandId)) {
      setBrandId(brands[0].id);
    }
    if (units.length > 0 && !units.some((u) => u.id === unitId)) {
      setUnitId(units[0].id);
    }
    if (warehouseId === '' && warehouses.length > 0) {
      setWarehouseId(warehouses.find((w) => w.isDefault)?.id || warehouses[0].id);
    }
  }, [isOpen, categories.length, brands.length, units.length, warehouses.length]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleFa.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً نام کالا یا خدمت را وارد کنید.' });
      return;
    }

    const saleIrr = parseFloat(salePriceToman.replace(/,/g, '')) * 10 || 0;
    const buyIrr = parseFloat(buyPriceToman.replace(/,/g, '')) * 10 || 0;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/inventory/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: titleFa.trim(),
          model: model.trim() || (itemType === 'SERVICE' ? 'خدمت' : 'عمومی'),
          barcode: '',
          categoryId: Number(categoryId) || categories[0]?.id || 1,
          brandId: Number(brandId) || brands[0]?.id || 1,
          unitId: Number(unitId) || units[0]?.id || 1,
          defaultWarehouseId: warehouseId ? Number(warehouseId) : null,
          isSerialized: false,
          hasMacAddress: false,
          minStockAlert: 5,
          maxStockLevel: 50,
          purchasePriceIrr: buyIrr,
          salePriceIrr: saleIrr,
          notes:
            itemType === 'SERVICE'
              ? 'تعریف شده از طریق فرم سریع موبایل (خدمت)'
              : 'تعریف شده از طریق فرم سریع موبایل',
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: 'کالا/خدمت با موفقیت ثبت گردید.' });
        await onRefresh();
        setTimeout(() => {
          setTitleFa('');
          setModel('');
          setSalePriceToman('');
          setBuyPriceToman('');
          onClose();
        }, 500);
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت کالا' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs select-none animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 p-5 shadow-2xl max-h-[92dvh] overflow-y-auto space-y-4 animate-in slide-in-from-bottom duration-250 text-right dir-rtl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Grab Handle */}
          <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-1 shrink-0" />

          {/* Top Header */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                تعریف کالا / خدمت جدید
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                فرم سریع ثبت کالا با امکان مدیریت دسته، انبار، برند و واحد سنجش
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Segmented Toggle: کالا / خدمت */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نوع آیتم
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setItemType('GOODS')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    itemType === 'GOODS'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Package className="w-4 h-4" />
                  <span>کالا (فیزیکی)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setItemType('SERVICE')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    itemType === 'SERVICE'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Wrench className="w-4 h-4" />
                  <span>خدمت / کارشناسی</span>
                </button>
              </div>
            </div>

            {/* Item Name & Model */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  نام {itemType === 'GOODS' ? 'کالا' : 'خدمت'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={titleFa}
                  onChange={(e) => setTitleFa(e.target.value)}
                  placeholder={itemType === 'GOODS' ? 'مثال: دوربین بالت ۴ مگاپیکسل...' : 'مثال: نصب دوربین و کانفیگ شبکه...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  مدل / کد فنی
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="مثال: TC-C34QN"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-left text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* 4 Master Selectors with + Management */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  دسته‌بندی کالا:
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa}
                      </option>
                    ))}
                  </select>
                  <QuickAddButton onClick={() => setListsManagerTab('CATEGORY')} title="مدیریت و تعریف دسته‌بندی کالا" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  انبار پیش‌فرض:
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <option value="">همه انبارها</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.titleFa}
                      </option>
                    ))}
                  </select>
                  <QuickAddButton onClick={() => setListsManagerTab('WAREHOUSE')} title="مدیریت و تعریف انبارها" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  برند کالا:
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={brandId}
                    onChange={(e) => setBrandId(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nameFa}
                      </option>
                    ))}
                  </select>
                  <QuickAddButton onClick={() => setListsManagerTab('BRAND')} title="مدیریت و تعریف برندها" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  واحد سنجش:
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={unitId}
                    onChange={(e) => setUnitId(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nameFa}
                      </option>
                    ))}
                  </select>
                  <QuickAddButton onClick={() => setListsManagerTab('UNIT')} title="مدیریت و تعریف واحد سنجش" />
                </div>
              </div>
            </div>

            {/* Prices */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  قیمت فروش (تومان)
                </label>
                <input
                  type="text"
                  value={salePriceToman}
                  onChange={(e) => setSalePriceToman(e.target.value)}
                  placeholder="مثال: 1500000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {itemType === 'GOODS' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    قیمت خرید (تومان)
                  </label>
                  <input
                    type="text"
                    value={buyPriceToman}
                    onChange={(e) => setBuyPriceToman(e.target.value)}
                    placeholder="مثال: 1100000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-extrabold text-xs shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{isSubmitting ? 'در حال ثبت...' : 'ایجاد کالا/خدمت جدید'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <InventoryListsManagerModal
        isOpen={listsManagerTab !== null}
        onClose={() => setListsManagerTab(null)}
        initialTab={listsManagerTab || 'CATEGORY'}
        categories={categories}
        warehouses={warehouses}
        brands={brands}
        units={units}
        selectedIds={{
          categoryId,
          warehouseId: warehouseId === '' ? null : warehouseId,
          brandId,
          unitId,
        }}
        onRefreshLists={onRefresh}
        onSelectEntity={(type, id) => {
          if (type === 'CATEGORY') setCategoryId(id);
          else if (type === 'WAREHOUSE') setWarehouseId(id);
          else if (type === 'BRAND') setBrandId(id);
          else if (type === 'UNIT') setUnitId(id);
        }}
      />
    </>
  );
};
