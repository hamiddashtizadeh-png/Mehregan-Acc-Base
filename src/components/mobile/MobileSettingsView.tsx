import React, { useState } from 'react';
import {
  ChevronLeft,
  Settings,
  Store,
  Sliders,
  DollarSign,
  FileSpreadsheet,
  Printer,
  CreditCard,
  Wifi,
  Zap,
  Shield,
  Key,
  Trash2,
  Bell,
  CheckCircle2,
  HelpCircle,
  FolderTree,
  DatabaseBackup,
} from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';

const MOBILE_PREFS_KEY = 'mehregan_mobile_prefs_v1';

interface MobileSettingsViewProps {
  foundationData: FoundationDataResponse | null;
  onNavigateTab: (tab: string) => void;
  onRefresh: () => Promise<void>;
  onOpenChangePassword?: () => void;
  onOpenFullSettings?: () => void;
}

export const MobileSettingsView: React.FC<MobileSettingsViewProps> = ({
  foundationData,
  onNavigateTab,
  onRefresh,
  onOpenChangePassword,
  onOpenFullSettings,
}) => {
  const [supportAccessAllowed, setSupportAccessAllowed] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MOBILE_PREFS_KEY) || '{}');
      return Boolean(saved.supportAccessAllowed);
    } catch {
      return false;
    }
  });
  const [autoPrintInvoice, setAutoPrintInvoice] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MOBILE_PREFS_KEY) || '{}');
      return saved.autoPrintInvoice !== false;
    } catch {
      return true;
    }
  });

  const updatePref = (key: 'supportAccessAllowed' | 'autoPrintInvoice', value: boolean) => {
    try {
      const saved = JSON.parse(localStorage.getItem(MOBILE_PREFS_KEY) || '{}');
      localStorage.setItem(MOBILE_PREFS_KEY, JSON.stringify({ ...saved, [key]: value }));
    } catch {
      // ignore storage errors
    }
  };

  const openFullErp = () => {
    if (onOpenFullSettings) onOpenFullSettings();
    else onNavigateTab('SETTINGS_HEALTH');
  };

  const companyName = foundationData?.settings?.companyName || 'سامانه حسابداری مهرگان';
  const fiscalYear = foundationData?.settings?.activeFiscalYearCode || '1405';

  return (
    <div className="space-y-4 pb-20 select-none">
      {/* 1. Header Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">تنظیمات سیستم و کسب‌وکار</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {companyName} · سال مالی <span className="font-mono">{fiscalYear}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openFullErp}
          className="px-3 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200/80 dark:border-cyan-800 text-xs font-bold text-cyan-700 dark:text-cyan-300 shrink-0 min-h-[40px] cursor-pointer"
        >
          تنظیمات کامل ERP
        </button>
      </div>

      {/* 2. Section: کسب‌وکار و کالا (Business & Products) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-2">
        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 px-1 pb-1">
          کسب‌وکار و کالا
        </div>

        {/* Toggle: اجازه دسترسی پشتیبانی */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">اجازه دسترسی پشتیبانی</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {supportAccessAllowed ? 'فعال' : 'غیرفعال'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !supportAccessAllowed;
              setSupportAccessAllowed(next);
              updatePref('supportAccessAllowed', next);
            }}
            aria-label="تغییر اجازه دسترسی پشتیبانی"
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
              supportAccessAllowed ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${
                supportAccessAllowed ? 'left-0.5' : 'right-0.5'
              }`}
            />
          </button>
        </div>

        {/* Setting Item 1: تنظیمات صنف و مشخصات */}
        <button
          type="button"
          onClick={openFullErp}
          className="w-full p-3 min-h-[52px] rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-right flex items-center justify-between transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">تنظیمات صنف و کسب‌وکار</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">مشخصات شرکت، صنف کاری و عناوین</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>

        {/* Setting Item 2: دسته‌بندی کالاها و خدمات */}
        <button
          type="button"
          onClick={() => onNavigateTab('INVENTORY')}
          className="w-full p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 text-right flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 flex items-center justify-center shrink-0">
              <FolderTree className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">تنظیمات دسته‌بندی کالاها/خدمات</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">گروه‌بندی، برندها و واحدهای سنجش کالا</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>

        {/* Setting Item 3: خروجی و ورود کالا از اکسل */}
        <button
          type="button"
          onClick={() => onNavigateTab('INVENTORY')}
          className="w-full p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 text-right flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <span>ورود و خروجی اکسل کالاها</span>
                <span className="text-[9px] bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded-md font-bold">
                  جدید
                </span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">افزودن گروهی کالاها با فایل اکسل</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* 3. Section: فروش و فاکتور (Sales & Invoicing) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-2">
        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 px-1 pb-1">
          فروش و فاکتور
        </div>

        {/* Item: چاپ خودکار بعد از فروش */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">چاپ فاکتور بعد از ثبت فروش</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {autoPrintInvoice ? 'فعال' : 'غیرفعال'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !autoPrintInvoice;
              setAutoPrintInvoice(next);
              updatePref('autoPrintInvoice', next);
            }}
            aria-label="تغییر چاپ خودکار بعد از فروش"
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
              autoPrintInvoice ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${
                autoPrintInvoice ? 'left-0.5' : 'right-0.5'
              }`}
            />
          </button>
        </div>

        {/* Item: فیش‌پرینتر و کارتخوان */}
        <button
          type="button"
          onClick={openFullErp}
          className="w-full p-3 min-h-[52px] rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-right flex items-center justify-between transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">فیش‌پرینتر و کارتخوان بانکی</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">پرینتر حرارتی و ترمینال پوز</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* 4. Section: تنظیمات پیشرفته و امنیت (Security & Admin) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-2">
        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 px-1 pb-1">
          تنظیمات پیشرفته و امنیت
        </div>

        {/* Item: پشتیبان‌گیری و بازگردانی دیتابیس */}
        <button
          type="button"
          onClick={openFullErp}
          className="w-full p-3 min-h-[52px] rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-right flex items-center justify-between transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <DatabaseBackup className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">پشتیبان‌گیری و بازگردانی دیتابیس</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">دانلود فایل بکاپ JSON و بازگردانی اطلاعات</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>

        {/* Item: لاگ رویدادها (جعبه سیاه) */}
        <button
          type="button"
          onClick={() => onNavigateTab('AUDIT')}
          className="w-full p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 text-right flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">جعبه سیاه (لاگ رویدادها)</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">مشاهده تاریخچه ورود، حذف و تغییرات کاربران</div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400" />
        </button>

        {/* Item: تغییر رمز عبور */}
        {onOpenChangePassword && (
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="w-full p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 text-right flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center shrink-0">
                <Key className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">تغییر کلمه عبور کاربر</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">افزایش امنیت ورود به سامانه</div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </div>
    </div>
  );
};
