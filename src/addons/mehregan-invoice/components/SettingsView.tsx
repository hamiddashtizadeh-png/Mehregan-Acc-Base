import React, { useState, useEffect } from 'react';
import { useFactora } from '../context/FactoraContext';
import { defaultSettings } from '../data/initialData';
import { Building2, Check, CreditCard, FileText, Save, RotateCcw, Store } from 'lucide-react';
import { mehreganStoreImg, persiaWarrantyImg } from '../assets/brandingImages';
import { FactoraSettings } from '../types';

export default function SettingsView() {
  const { settings, updateSettings, requestConfirm, showToast } = useFactora();
  const [formData, setFormData] = useState<FactoraSettings>({ ...settings });
  const [savedNotification, setSavedNotification] = useState(false);

  useEffect(() => {
    setFormData({ ...settings });
  }, [settings]);

  const handleChange = (field: keyof FactoraSettings, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'stampUrl'
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleChange(field, reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetDefaults = () => {
    requestConfirm({
      title: 'بازنشانی تنظیمات فروشگاه',
      message:
        'آیا مایلید تمام تنظیمات به مشخصات پیش‌فرض فروشگاه دوربین مهرگان (حمید دشتی‌زاده) بازگردد؟',
      confirmLabel: 'بازنشانی پیش‌فرض',
      onConfirm: () => {
        setFormData({ ...defaultSettings });
        updateSettings({ ...defaultSettings });
        setSavedNotification(true);
        showToast('تنظیمات به حالت پیش‌فرض بازگشت.');
        setTimeout(() => setSavedNotification(false), 3000);
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(formData);
    setSavedNotification(true);
    showToast('تنظیمات فروشگاه با موفقیت ذخیره شد.');
    setTimeout(() => setSavedNotification(false), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400 p-0.5 shadow-lg shrink-0 overflow-hidden">
            <img
              src={formData.logoUrl || mehreganStoreImg}
              alt="فروشگاه مهرگان"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg md:text-xl font-black">تنظیمات اختصاصی فروشگاه مهرگان</h2>
              <span className="bg-blue-500/30 text-blue-200 border border-blue-400/30 text-[10px] px-2 py-0.5 rounded-full font-bold">
                {formData.accountOwner || 'حمید دشتی‌زاده'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              مدیریت عنوان فاکتور، متن شرایط گارانتی ۲۴ ماهه Tiandy، حساب‌های بانکی و نشان‌های رسمی
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotification && (
            <div className="flex items-center gap-1.5 bg-emerald-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md">
              <Check className="w-4 h-4" />
              <span>تنظیمات ذخیره شد!</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="بازنشانی به مقادیر مهرگان"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازنشانی پیش‌فرض</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Branding & Logos */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <Store className="w-4 h-4 text-blue-600" />
              <span>نشان‌های بصری و برندینگ فروشگاه مهرگان</span>
            </div>
            <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full font-bold">
              فعال و اختصاصی
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="border border-slate-200 rounded-2xl p-3.5 bg-slate-50 flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 shadow-xs">
                <img
                  src={mehreganStoreImg}
                  alt="مغازه دوربین مهرگان"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-xs">
                <span className="font-black text-slate-800 block">عکس مغازه مهرگان</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  درج شده در هدر ویزارد و پیش‌نمایش
                </span>
                <span className="text-[10px] text-emerald-600 font-bold block mt-1">
                  ✓ ثابت و آماده
                </span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-3.5 bg-slate-50 flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-amber-50 p-1 border border-amber-200 shrink-0 flex items-center justify-center">
                <img
                  src={persiaWarrantyImg}
                  alt="گارانتی پرشیا سرویس"
                  className="w-14 h-14 object-contain"
                />
              </div>
              <div className="text-xs">
                <span className="font-black text-slate-800 block">ضمانت طلایی ۲ ساله</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  پرشیا سرویس (تعویض Tiandy)
                </span>
                <span className="text-[10px] text-emerald-600 font-bold block mt-1">
                  ✓ درج در فرم چاپی
                </span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-3.5 bg-slate-50 flex items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-black text-slate-800 block">لوگو / مهر اختیاری</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  {formData.logoUrl ? 'تصویر لوگو بارگذاری شده' : 'استفاده از لوگوی پیش‌فرض'}
                </span>
                {formData.logoUrl && (
                  <button
                    type="button"
                    onClick={() => handleChange('logoUrl', '')}
                    className="text-[10px] text-rose-600 font-bold hover:underline mt-1 block cursor-pointer"
                  >
                    حذف لوگوی آپلود شده
                  </button>
                )}
              </div>
              <label className="bg-white border border-slate-200 hover:border-blue-500 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-600 cursor-pointer shadow-xs transition-all shrink-0">
                انتخاب فایل
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'logoUrl')}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        {/* 2. Shop Info */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800 border-b border-slate-100 pb-3">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>مشخصات فروشنده و عناوین سربرگ</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                عنوان اصلی فروشگاه (سربرگ فاکتور)
              </label>
              <input
                type="text"
                value={formData.shopName}
                onChange={(e) => handleChange('shopName', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                زیرعنوان و تخصص کاری
              </label>
              <input
                type="text"
                value={formData.subTitle}
                onChange={(e) => handleChange('subTitle', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                نام مدیریت / صاحب امتیاز
              </label>
              <input
                type="text"
                value={formData.accountOwner}
                onChange={(e) => handleChange('accountOwner', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                برند اصلی و پارتنر تجاری
              </label>
              <input
                type="text"
                value={formData.brandName || 'Tiandy (تیاندی)'}
                onChange={(e) => handleChange('brandName', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                شماره همراه و واتساپ
              </label>
              <input
                type="text"
                value={formData.mobile}
                onChange={(e) => handleChange('mobile', e.target.value)}
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold focus:outline-none focus:border-blue-500 focus:bg-white text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                شماره تلفن ثابت مغازه
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold focus:outline-none focus:border-blue-500 focus:bg-white text-center"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                نشانی دقیق فروشگاه
              </label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* 3. Bank Info */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800 border-b border-slate-100 pb-3">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <span>اطلاعات کارت و حساب بانکی جهت واریز وجه فاکتور</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">نام بانک</label>
              <input
                type="text"
                value={formData.bankName}
                onChange={(e) => handleChange('bankName', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                شماره کارت ۱۶ رقمی
              </label>
              <input
                type="text"
                value={formData.cardNumber}
                onChange={(e) => handleChange('cardNumber', e.target.value)}
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-black text-center focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                شماره شبا (با IR)
              </label>
              <input
                type="text"
                value={formData.shabaNumber || ''}
                onChange={(e) => handleChange('shabaNumber', e.target.value)}
                placeholder="IR12 0170 0000 0011 2233 4455 66"
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold text-center focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* 4. Warranty & Terms */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800 border-b border-slate-100 pb-3">
            <FileText className="w-4 h-4 text-blue-600" />
            <span>متن شرایط گارانتی و ضوابط رسمی فاکتور (درج در پایین فاکتور چاپی)</span>
          </div>
          <div>
            <textarea
              rows={5}
              value={formData.terms}
              onChange={(e) => handleChange('terms', e.target.value)}
              placeholder="متن شرایط گارانتی ۲۴ ماهه تعویض پرشیا سرویس، ضوابط کابل‌کشی و اعتبار فاکتور..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-semibold focus:outline-none focus:border-blue-500 focus:bg-white leading-relaxed text-slate-800"
            />
            <span className="text-[11px] text-slate-400 block mt-1.5">
              این متن در کادر شرایط گارانتی در پایین فاکتور چاپی در کنار نشان رسمی ۲۴ ماهه پرشیا سرویس چاپ می‌شود.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-8 py-3.5 rounded-2xl font-black text-sm shadow-xl shadow-blue-500/25 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>ذخیره کلیه تنظیمات فروشگاه مهرگان</span>
          </button>
        </div>
      </form>
    </div>
  );
}
