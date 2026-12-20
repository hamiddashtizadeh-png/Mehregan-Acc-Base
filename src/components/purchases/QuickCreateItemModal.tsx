import React, { useState, useEffect } from 'react';
import { PackagePlus, X, AlertCircle } from 'lucide-react';
import { FoundationDataResponse, ItemRecord } from '../../types/foundation';
import { Button, Input, Select } from '../ui';
import { PriceInput } from '../PriceInput';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
} from '../../utils/currencyUtils';

interface QuickCreateItemModalProps {
  isOpen: boolean;
  initialTitle?: string;
  defaultWarehouseId?: number;
  foundationData: FoundationDataResponse;
  displayCurrency: DisplayCurrencyMode;
  onClose: () => void;
  onCreated: (item: ItemRecord) => void | Promise<void>;
}

export const QuickCreateItemModal: React.FC<QuickCreateItemModalProps> = ({
  isOpen,
  initialTitle = '',
  defaultWarehouseId,
  foundationData,
  displayCurrency,
  onClose,
  onCreated,
}) => {
  const currLabel = getCurrencyLabel(displayCurrency);
  const categories = foundationData.itemCategories || [];
  const brands = foundationData.itemBrands || [];
  const units = foundationData.itemUnits || [];

  const [titleFa, setTitleFa] = useState(initialTitle);
  const [model, setModel] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 1);
  const [brandId, setBrandId] = useState<number>(brands[0]?.id || 1);
  const [unitId, setUnitId] = useState<number>(units[0]?.id || 1);
  const [purchasePriceIrr, setPurchasePriceIrr] = useState<number>(0);
  const [salePriceIrr, setSalePriceIrr] = useState<number>(0);
  const [isSerialized, setIsSerialized] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [errorFa, setErrorFa] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitleFa(initialTitle || '');
      setModel('');
      setBarcode('');
      setCategoryId(categories[0]?.id || 1);
      setBrandId(brands[0]?.id || 1);
      setUnitId(units[0]?.id || 1);
      setPurchasePriceIrr(0);
      setSalePriceIrr(0);
      setIsSerialized(false);
      setErrorFa(null);
    }
  }, [isOpen, initialTitle]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titleFa.trim();
    if (!cleanTitle) {
      setErrorFa('عنوان کالا الزامی است.');
      return;
    }
    const cleanModel = model.trim() || cleanTitle;

    setSaving(true);
    setErrorFa(null);
    try {
      const res = await fetch('/api/inventory/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: cleanTitle,
          model: cleanModel,
          barcode: barcode.trim() || null,
          categoryId: Number(categoryId),
          brandId: Number(brandId),
          unitId: Number(unitId),
          defaultWarehouseId: defaultWarehouseId || undefined,
          purchasePriceIrr: Number(purchasePriceIrr) || 0,
          salePriceIrr: Number(salePriceIrr) || 0,
          isSerialized,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.item) {
        throw new Error(data.messageFa || 'خطا در تعریف کالای جدید.');
      }
      await onCreated(data.item as ItemRecord);
      onClose();
    } catch (err: unknown) {
      setErrorFa(err instanceof Error ? err.message : 'خطای ارتباط با سرور در ثبت کالا.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden my-6">
        <div className="flex items-center justify-between px-5 py-3.5 bg-blue-50/80 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-blue-600 text-white">
              <PackagePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                تعریف سریع کالای جدید در فاکتور خرید
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                پس از ثبت، کالا به‌صورت خودکار به ردیف فاکتور اضافه می‌شود.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-white dark:hover:bg-slate-700 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {errorFa && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 px-3 py-2 text-rose-800 dark:text-rose-200 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorFa}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="عنوان کالا: *"
              value={titleFa}
              onChange={(e) => setTitleFa(e.target.value)}
              placeholder="مثلاً: دوربین مداربسته داهوا ۴ مگاپیکسل"
              required
            />
            <Input
              label="مدل کالا (اختیاری):"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="در صورت خالی بودن برابر عنوان"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="دسته‌بندی:"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameFa}
                </option>
              ))}
            </Select>

            <Select
              label="برند:"
              value={brandId}
              onChange={(e) => setBrandId(Number(e.target.value))}
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nameFa}
                </option>
              ))}
            </Select>

            <Select
              label="واحد سنجش:"
              value={unitId}
              onChange={(e) => setUnitId(Number(e.target.value))}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nameFa}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                قیمت خرید ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(purchasePriceIrr, displayCurrency)}
                onChange={(val) => setPurchasePriceIrr(displayAmountToIrr(val, displayCurrency))}
                unit={currLabel}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                قیمت فروش ({currLabel}):
              </label>
              <PriceInput
                value={irrToDisplayAmount(salePriceIrr, displayCurrency)}
                onChange={(val) => setSalePriceIrr(displayAmountToIrr(val, displayCurrency))}
                unit={currLabel}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <Input
              label="بارکد (اختیاری):"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="مثال: 6260001234567"
              className="font-mono"
            />

            <label className="inline-flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 cursor-pointer font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={isSerialized}
                onChange={(e) => setIsSerialized(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <span>کالای سریال‌دار (ردیابی شماره سریال)</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              ثبت کالا و افزودن به فاکتور
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
