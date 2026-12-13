import React, { useState } from 'react';
import {
  Package,
  Barcode,
  Cpu,
  Layers,
  Plus,
  DollarSign,
  AlertTriangle,
  Sliders,
  FileText,
  FileSpreadsheet,
  ShieldCheck,
  Check,
  Image as ImageIcon,
  Upload,
  Trash2,
} from 'lucide-react';
import { resizeItemImageFileToDataUrl } from '../../utils/itemPdfUtils';
import {
  ItemRecord,
  ItemCategoryRecord,
  ItemBrandRecord,
  ItemUnitRecord,
  WarehouseRecord,
} from '../../types/foundation';
import { Modal, Button, Input, Select, Badge } from '../ui';
import { PriceInput } from '../PriceInput';
import { QuickAddButton } from '../QuickMasterModal';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';

interface ItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: ItemRecord | null;
  formData: {
    titleFa: string;
    model: string;
    barcode: string;
    categoryId: number;
    brandId: number;
    unitId: number;
    defaultWarehouseId?: number | null;
    isSerialized: boolean;
    hasMacAddress: boolean;
    minStockAlert: number;
    maxStockLevel: number;
    purchasePriceIrr: number;
    salePriceIrr: number;
    imageUrl?: string | null;
    notes: string;
    specResolution: string;
    specLens: string;
    specNightVision: string;
    specPoe: string;
    specCasing: string;
    specCompression: string;
  };
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  categories: ItemCategoryRecord[];
  brands: ItemBrandRecord[];
  units: ItemUnitRecord[];
  warehouses?: WarehouseRecord[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
  isSubmitting: boolean;
  onQuickAdd: (type: 'CATEGORY' | 'WAREHOUSE' | 'BRAND' | 'UNIT') => void;
  onOpenExcelImport?: () => void;
  enableHardwareMacTracking?: boolean;
  displayCurrency?: DisplayCurrencyMode;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  onClose,
  editingItem,
  formData,
  setFormData,
  categories,
  brands,
  units,
  warehouses = [],
  onSubmit,
  isSubmitting,
  onQuickAdd,
  onOpenExcelImport,
  enableHardwareMacTracking = true,
  displayCurrency = 'IRT',
}) => {
  const [activeSection, setActiveSection] = useState<'BASE' | 'PRICING' | 'TRACKING' | 'SPECS'>('BASE');
  const currLabel = getCurrencyLabel(displayCurrency);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          <Package className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          {editingItem ? `ویرایش کالای «${editingItem.titleFa}»` : 'تعریف کالای جدید در کاتالوگ انبار'}
        </span>
      }
      subtitle={
        editingItem
          ? `کد کالا: ${editingItem.itemCode} • مدل: ${editingItem.model}`
          : 'ثبت شناسه کالا، قیمت‌گذاری خرید و فروش، کنترل نقطه سفارش و مشخصات فنی سخت‌افزار'
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {!editingItem && onOpenExcelImport && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60">
            <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                قصد انتقال لیست کالاها از فایل اکسل یا لیست قیمت PDF را دارید؟
              </span>
            </div>
            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={() => {
                onClose();
                onOpenExcelImport();
              }}
              leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            >
              ورود هوشمند از اکسل / PDF
            </Button>
          </div>
        )}

        {/* Navigation Tabs inside Form */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveSection('BASE')}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
              activeSection === 'BASE'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            ۱. اطلاعات پایه و شناسه
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('PRICING')}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
              activeSection === 'PRICING'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            ۲. قیمت و سطوح انبار
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('TRACKING')}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
              activeSection === 'TRACKING'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            ۳. رهگیری سریال و مک
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('SPECS')}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
              activeSection === 'SPECS'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            ۴. مشخصات فنی CCTV
          </button>
        </div>

        {/* SECTION 1: BASE INFORMATION */}
        {activeSection === 'BASE' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="عنوان کامل کالا:"
                placeholder="مثال: دوربین مداربسته دام تحت شبکه ۴ مگاپیکسل"
                value={formData.titleFa}
                onChange={(e) => setFormData((prev: any) => ({ ...prev, titleFa: e.target.value }))}
                required
              />

              <Input
                label="مدل سخت‌افزاری (Model No):"
                placeholder="مثال: IPC-HDBW2431E-S"
                value={formData.model}
                onChange={(e) => setFormData((prev: any) => ({ ...prev, model: e.target.value }))}
                className="font-mono text-left"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Category */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    دسته‌بندی کالا:
                  </label>
                  <button
                    type="button"
                    onClick={() => onQuickAdd('CATEGORY')}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                  >
                    + مدیریت / جدید
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={formData.categoryId}
                    onChange={(e) =>
                      setFormData((prev: any) => ({ ...prev, categoryId: Number(e.target.value) }))
                    }
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa}
                      </option>
                    ))}
                  </Select>
                  <QuickAddButton onClick={() => onQuickAdd('CATEGORY')} title="مدیریت و تعریف دسته‌بندی کالا" />
                </div>
              </div>

              {/* Warehouse */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    انبار پیش‌فرض کالا:
                  </label>
                  <button
                    type="button"
                    onClick={() => onQuickAdd('WAREHOUSE')}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                  >
                    + مدیریت / جدید
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={formData.defaultWarehouseId ?? ''}
                    onChange={(e) =>
                      setFormData((prev: any) => ({
                        ...prev,
                        defaultWarehouseId: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                  >
                    <option value="">همه انبارها (پیش‌فرض سیستم)</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.titleFa} ({w.warehouseCode || w.code})
                      </option>
                    ))}
                  </Select>
                  <QuickAddButton onClick={() => onQuickAdd('WAREHOUSE')} title="مدیریت و تعریف انبارها" />
                </div>
              </div>

              {/* Brand */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    برند کالا:
                  </label>
                  <button
                    type="button"
                    onClick={() => onQuickAdd('BRAND')}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                  >
                    + مدیریت / جدید
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={formData.brandId}
                    onChange={(e) =>
                      setFormData((prev: any) => ({ ...prev, brandId: Number(e.target.value) }))
                    }
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nameFa}
                      </option>
                    ))}
                  </Select>
                  <QuickAddButton onClick={() => onQuickAdd('BRAND')} title="مدیریت و تعریف برندها" />
                </div>
              </div>

              {/* Unit */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    واحد سنجش:
                  </label>
                  <button
                    type="button"
                    onClick={() => onQuickAdd('UNIT')}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                  >
                    + مدیریت / جدید
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={formData.unitId}
                    onChange={(e) =>
                      setFormData((prev: any) => ({ ...prev, unitId: Number(e.target.value) }))
                    }
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nameFa} ({u.code})
                      </option>
                    ))}
                  </Select>
                  <QuickAddButton onClick={() => onQuickAdd('UNIT')} title="مدیریت و تعریف واحد سنجش" />
                </div>
              </div>
            </div>

            <Input
              label="کد بارکد استاندارد (EAN / Barcode):"
              placeholder="مثال: 6939555810231"
              value={formData.barcode}
              onChange={(e) => setFormData((prev: any) => ({ ...prev, barcode: e.target.value }))}
              className="font-mono text-left tracking-wider"
              rightIcon={<Barcode className="w-4 h-4" />}
            />

            {/* Product Thumbnail Upload / Preview */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {formData.imageUrl ? (
                    <img
                      src={formData.imageUrl}
                      alt={formData.model || formData.titleFa || 'عکس کالا'}
                      className="w-full h-full object-contain p-0.5"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    تصویر محصول (اختیاری)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    به‌صورت خودکار از فایل PDF لیست فروش استخراج می‌شود یا می‌توانید دستی انتخاب کنید
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{formData.imageUrl ? 'تغییر عکس' : 'انتخاب عکس'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const imgFile = e.target.files?.[0];
                      if (!imgFile) return;
                      try {
                        const dataUrl = await resizeItemImageFileToDataUrl(imgFile);
                        setFormData((prev: any) => ({ ...prev, imageUrl: dataUrl }));
                      } catch {
                        // ignore invalid image
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {formData.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev: any) => ({ ...prev, imageUrl: '' }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: PRICING & STOCK LEVELS */}
        {activeSection === 'PRICING' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  قیمت خرید پیش‌فرض ({currLabel}):
                </label>
                <PriceInput
                  value={irrToDisplayAmount(formData.purchasePriceIrr, displayCurrency)}
                  onChange={(val) =>
                    setFormData((prev: any) => ({ ...prev, purchasePriceIrr: displayAmountToIrr(val, displayCurrency) }))
                  }
                  className="w-full font-black text-slate-900 dark:text-slate-100"
                  unit={currLabel}
                />
                <span className="text-[11px] text-slate-500">
                  معادل {formData.purchasePriceIrr.toLocaleString('fa-IR')} ریال
                </span>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  قیمت فروش مصرف‌کننده ({currLabel}):
                </label>
                <PriceInput
                  value={irrToDisplayAmount(formData.salePriceIrr, displayCurrency)}
                  onChange={(val) =>
                    setFormData((prev: any) => ({ ...prev, salePriceIrr: displayAmountToIrr(val, displayCurrency) }))
                  }
                  className="w-full font-black text-emerald-700 dark:text-emerald-400"
                  unit={currLabel}
                />
                <span className="text-[11px] text-slate-500">
                  معادل {formData.salePriceIrr.toLocaleString('fa-IR')} ریال
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="حداقل موجودی هشدار (نقطه سفارش):"
                type="number"
                min={0}
                value={formData.minStockAlert}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, minStockAlert: Number(e.target.value) }))
                }
                helperText="با رسیدن موجودی به این عدد، سیستم هشدار سفارش خرید صادر می‌کند."
                required
              />

              <Input
                label="حداکثر سقف مجاز انبار:"
                type="number"
                min={1}
                value={formData.maxStockLevel}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, maxStockLevel: Number(e.target.value) }))
                }
                helperText="حداکثر ظرفیت نگهداری این کالا در انبارهای شرکت."
              />
            </div>
          </div>
        )}

        {/* SECTION 3: TRACKING (SERIAL & MAC) */}
        {activeSection === 'TRACKING' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
              {/* Serial toggle card */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer hover:border-blue-400 transition-colors">
                <input
                  type="checkbox"
                  checked={formData.isSerialized}
                  onChange={(e) =>
                    setFormData((prev: any) => ({ ...prev, isSerialized: e.target.checked }))
                  }
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <div className="space-y-1">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Barcode className="w-4 h-4 text-purple-600" />
                    فعال‌سازی رهگیری شماره سریال منحصر‌به‌فرد (Serial Number)
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    با فعال‌سازی این گزینه، در تمام مراحل رسید انبار، حواله خروج فروش و گارانتی، ورود سریال
                    اختصاصی برای هر دستگاه الزامی خواهد بود.
                  </p>
                </div>
              </label>

              {/* MAC address toggle card */}
              {enableHardwareMacTracking && (
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer hover:border-blue-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.hasMacAddress}
                    onChange={(e) =>
                      setFormData((prev: any) => ({ ...prev, hasMacAddress: e.target.checked }))
                    }
                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <div className="space-y-1">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-indigo-600" />
                      ردیابی مک‌آدرس سخت‌افزاری شبکه (Hardware MAC Address)
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      ویژه تجهیزات شبکه، سوئیچ‌ها و دوربین‌های IP جهت شناسایی بر اساس آدرس فیزیکی کارت شبکه.
                    </p>
                  </div>
                </label>
              )}
            </div>
          </div>
        )}

        {/* SECTION 4: CCTV TECHNICAL SPECS */}
        {activeSection === 'SPECS' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="رزولوشن تصویر:"
                value={formData.specResolution}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specResolution: e.target.value }))
                }
              >
                <option value="2MP (1920x1080) Full HD">2MP (1920x1080) Full HD</option>
                <option value="4MP (2688x1520)">4MP (2688x1520)</option>
                <option value="5MP (2880x1620)">5MP (2880x1620)</option>
                <option value="8MP 4K (3840x2160)">8MP 4K (3840x2160)</option>
                <option value="12MP Ultra HD">12MP Ultra HD</option>
              </Select>

              <Select
                label="نوع لنز:"
                value={formData.specLens}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specLens: e.target.value }))
                }
              >
                <option value="2.8mm Starlight Fixed">2.8mm Starlight Fixed (زاویه باز)</option>
                <option value="3.6mm Fixed">3.6mm Fixed (زاویه استاندارد)</option>
                <option value="2.7-13.5mm Motorized Varifocal">2.7-13.5mm Motorized Varifocal (موتورایز)</option>
                <option value="4.8-120mm PTZ Zoom">4.8-120mm PTZ Zoom (زوم اسپیددام)</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="برد دید در شب (IR / Full Color):"
                value={formData.specNightVision}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specNightVision: e.target.value }))
                }
                placeholder="مثال: 30m Smart IR یا Full-Color LED"
              />

              <Select
                label="پشتیبانی تغذیه شبکه (PoE):"
                value={formData.specPoe}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specPoe: e.target.value }))
                }
              >
                <option value="true">بله (پشتیبانی استاندارد 802.3af PoE)</option>
                <option value="false">خیر (فقط آداپتور 12V DC)</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="استاندارد مقاومت بدنه:"
                value={formData.specCasing}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specCasing: e.target.value }))
                }
              >
                <option value="IP67 Metal (ضدآب و گردوغبار فلزی)">IP67 Metal (ضدآب و گردوغبار فلزی)</option>
                <option value="IP67 + IK10 Metal (ضدضربه و وندال)">IP67 + IK10 Metal (ضدضربه و وندال)</option>
                <option value="IP66 Weatherproof">IP66 Weatherproof</option>
                <option value="Indoor Plastic (فضای داخلی)">Indoor Plastic (فضای داخلی)</option>
              </Select>

              <Select
                label="فرمت فشرده‌سازی ویدئو:"
                value={formData.specCompression}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, specCompression: e.target.value }))
                }
              >
                <option value="H.265+ (پیشرفته و کم‌حجم)">H.265+ (پیشرفته و کم‌حجم)</option>
                <option value="H.265 Standard">H.265 Standard</option>
                <option value="H.264">H.264</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                توضیحات و نکات تکمیلی کالا:
              </label>
              <textarea
                rows={2}
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev: any) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="یادداشت‌های فنی، شرایط گارانتی، لوازم همراه درون جعبه..."
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 rounded-xl text-xs focus-ring"
              />
            </div>
          </div>
        )}

        {/* Modal Footer with Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] text-slate-400 font-medium">
            بخش جاری: {activeSection === 'BASE' ? 'اطلاعات پایه' : activeSection === 'PRICING' ? 'قیمت و انبار' : activeSection === 'TRACKING' ? 'ردیابی سریال' : 'مشخصات فنی'}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
              {editingItem ? 'ذخیره اصلاحات کالا' : 'ثبت قطعی کالا در کاتالوگ'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
