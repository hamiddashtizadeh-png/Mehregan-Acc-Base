import React, { useState } from 'react';
import {
  X,
  Camera,
  Plus,
  Package,
  Wrench,
  Check,
  ChevronDown,
  Percent,
  DollarSign,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';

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
  const [itemType, setItemType] = useState<'GOODS' | 'SERVICE'>('GOODS');
  const [titleFa, setTitleFa] = useState('');
  const [salePriceToman, setSalePriceToman] = useState('');
  const [buyPriceToman, setBuyPriceToman] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [showAdditionalPrices, setShowAdditionalPrices] = useState(false);
  const [wholesalePriceToman, setWholesalePriceToman] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
          model: itemType === 'SERVICE' ? 'خدمت' : 'عمومی',
          barcode: '',
          categoryId: 1,
          brandId: 1,
          unitId: 1,
          isSerialized: false,
          hasMacAddress: false,
          minStockAlert: 5,
          maxStockLevel: 50,
          purchasePriceIrr: buyIrr,
          salePriceIrr: saleIrr,
          notes: itemType === 'SERVICE' ? 'تعریف شده از طریق فرم سریع موبایل (خدمت)' : 'تعریف شده از فرم سریع موبایل',
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: 'کالا/خدمت با موفقیت ثبت گردید.' });
        await onRefresh();
        setTimeout(() => {
          onClose();
        }, 600);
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
              فرم لمسی سریع ثبت در کاتالوگ فروشگاه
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Photo Upload Box (Mirroring Dycato) */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-emerald-500/80 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col items-center justify-center text-emerald-700 dark:text-emerald-400 cursor-pointer active:scale-95 transition-transform">
              <Plus className="w-6 h-6 stroke-[2.5]" />
              <span className="text-[10px] font-bold mt-1">افزودن عکس</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1.5 text-center">
              اولین عکس، کاور ویترین و فاکتور است.
            </span>
          </div>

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

          {/* Item Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              نام {itemType === 'GOODS' ? 'کالا' : 'خدمت'} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={titleFa}
              onChange={(e) => setTitleFa(e.target.value)}
              placeholder={itemType === 'GOODS' ? 'مثال: دوربین بالت ۴ مگاپیکسل، گوشی سامسونگ...' : 'مثال: نصب دوربین و کانفیگ شبکه...'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          {/* Sale Price */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              قیمت فروش (تومان)
            </label>
            <input
              type="text"
              value={salePriceToman}
              onChange={(e) => setSalePriceToman(e.target.value)}
              placeholder="مثال: ۱,۵۰۰,۰۰۰"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Buy Price (Optional) */}
          {itemType === 'GOODS' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                قیمت خرید (تومان) — <span className="text-slate-400 font-normal">اختیاری</span>
              </label>
              <input
                type="text"
                value={buyPriceToman}
                onChange={(e) => setBuyPriceToman(e.target.value)}
                placeholder="مثال: ۱,۱۰۰,۰۰۰"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-extrabold text-xs shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>{isSubmitting ? 'در حال ثبت...' : 'ایجاد کالا/خدمت جدید'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
