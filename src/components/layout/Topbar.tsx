import React, { useState, useEffect } from 'react';
import {
  Menu,
  Search,
  Sparkles,
  Inbox,
  UserCheck,
  KeyRound,
  LogOut,
  Palette,
  Sun,
  Moon,
  Laptop,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  Building2,
  Calendar,
  Layers,
  Wifi,
  WifiOff,
  Camera,
  Mic,
} from 'lucide-react';
import { WorkspaceTab } from './types';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { useTheme } from '../../contexts/ThemeContext';
import { PWAInstallButton } from '../PWAInstallButton';
import { Button } from '../ui';

interface TopbarProps {
  activeTab: WorkspaceTab;
  foundationData: FoundationDataResponse | null;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onOpenGlobalSearch: () => void;
  onOpenNlAction: () => void;
  onOpenDocScanner?: () => void;
  onOpenActionInbox: () => void;
  urgentActionCount: number;
  onOpenChangePassword: () => void;
  onOpenLoginModal: () => void;
  onLogout: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  activeTab,
  foundationData,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  onOpenGlobalSearch,
  onOpenNlAction,
  onOpenDocScanner,
  onOpenActionInbox,
  urgentActionCount,
  onOpenChangePassword,
  onOpenLoginModal,
  onLogout,
}) => {
  const { mode, resolvedMode, isDark, accentConfig, openThemeModal } = useTheme();

  // Network Connectivity Indicator: navigator.onLine events
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const activeUser = foundationData?.activeUser;
  const industryProfile = foundationData?.industryProfile;
  const uiLabels = resolveIndustryUiLabels(industryProfile);

  // Tab metadata resolution for header breadcrumb
  const getTabMeta = (tab: WorkspaceTab) => {
    switch (tab) {
      case 'DASHBOARD':
        return { title: 'داشبورد مدیریتی', sub: 'شاخص‌های کلیدی عملکرد و وضعیت لحظه‌ای کسب‌وکار' };
      case 'BUSINESS_FEATURES_HUB':
        return { title: 'مرکز امکانات و قابلیت‌ها', sub: 'درگاه یکپارچه امکانات پیشرفته و ابزارهای توسعه' };
      case 'REPORTS_HUB':
        return { title: 'مرکز گزارش‌های جامع', sub: 'گزارش‌های تفکیکی فروش، خرید، انبار، اشخاص، خزانه و سود و زیان' };
      case 'SALES':
        return { title: uiLabels.salesTabTitleFa || 'فروش و فاکتورها', sub: 'صدور فاکتور، تسویه و پیش‌فاکتور' };
      case 'MEHREGAN_DEDICATED_INVOICE':
        return {
          title: 'فاکتور اختصاصی مهرگان',
          sub: 'افزونه مستقل صدور فاکتور و پیش‌فاکتور تخصصی صنف دوربین مداربسته',
        };
      case 'PURCHASES':
        return { title: uiLabels.purchasesTabTitleFa || 'خرید و تدارکات', sub: 'فاکتور خرید، تأمین‌کنندگان و هزینه‌ها' };
      case 'INVENTORY':
        return { title: uiLabels.inventoryTabTitleFa || 'انبارداری و موجودی', sub: 'موجودی کالا، کاردکس ریالی و فیزیکی' };
      case 'PARTIES':
        return { title: uiLabels.partiesTabTitleFa || 'اشخاص و مشتریان', sub: 'دفتر تفصیلی مشتریان، همکاران و بستانکاران' };
      case 'TREASURY':
        return { title: uiLabels.treasuryTabTitleFa || 'خزانه‌داری و نقدینگی', sub: 'مدیریت حساب‌های بانکی، صندوق و چک‌ها' };
      case 'ACCOUNTING':
        return { title: 'حسابداری دوبل و دفاتر', sub: 'اسناد دوبل، تراز آزمایشی، سود و زیان و دفاتر کل' };
      case 'INSTALLATION':
        return { title: uiLabels.installationTabTitleFa || 'خدمات و پروژه‌های نصب', sub: 'سفارشات خدمات، تکنسین‌ها و پروژه‌ها' };
      case 'GOLD_DUAL_LEDGER':
        return { title: 'کاردکس طلا و ریال', sub: 'حسابداری دوگانه وزنی و ریالی، مظنه و همکار' };
      case 'RESTAURANT_CAFE':
        return { title: 'رستوران و کافی‌شاپ', sub: 'مدیریت سالن، میزها و بن لمسی آشپزخانه' };
      case 'WHOLESALE_DISTRIBUTION':
        return { title: 'پخش مویرگی و عمده‌فروشی', sub: 'مدیریت کارتن‌ها، ناوگان توزیع و نرخ همکار' };
      case 'MOBILE_ELECTRONICS':
        return { title: 'موبایل و تجهیزات دیجیتال', sub: 'رهگیری IMEI، رجیستری و پذیرش تعمیرات' };
      case 'SERVICES_CONTRACTING':
        return { title: 'خدمات فنی و پیمانکاری', sub: 'مدیریت تیکت‌های پشتیبانی و اعزام کارشناس' };
      case 'SETTINGS_HEALTH':
        return { title: 'تنظیمات و سلامت سیستم', sub: 'پیکربندی صنف، مشخصات بیزینس و تست سلامت' };
      case 'USERS':
        return { title: 'مدیریت کاربران و پرسنل', sub: 'تعریف کاربران، تخصیص سمت و نظارت' };
      case 'RBAC':
        return { title: 'نقش‌ها و ماتریس دسترسی', sub: 'پیکربندی دقیق اختیارات و امنیت سیستم' };
      case 'AUDIT':
        return { title: 'لاگ رویدادها و ممیزی', sub: 'ردگیری کلیه عملیات کاربران و رویدادهای مالی' };
      case 'DEPLOYMENT':
        return { title: 'استقرار و زیرساخت شبکه', sub: 'اتصال کلاینت‌ها، دیتابیس و وضعیت سرور' };
      default:
        return { title: 'سامانه حسابداری مهرگان', sub: 'نسخه جامع یکپارچه' };
    }
  };

  const activeMeta = getTabMeta(activeTab);

  return (
    <header className="sticky top-0 z-30 transition-colors duration-200 border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
      {/* Top Accent Stripe */}
      <div
        className="h-1 w-full transition-colors duration-300"
        style={{ backgroundColor: accentConfig.hex }}
      />

      <div className="w-full px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Right Section: Mobile Menu Trigger + Sidebar Collapse + Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile Menu Drawer Button (< 768px) */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="باز کردن منوی موبایل"
            className="md:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Sidebar Toggle Button (>= 768px) */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'باز کردن نوار کناری' : 'بستن نوار کناری'}
            className="hidden md:flex p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={sidebarCollapsed ? 'باز کردن نوار کناری' : 'جمع‌کردن نوار کناری'}
          >
            {sidebarCollapsed ? (
              <PanelRightOpen className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            ) : (
              <PanelRightClose className="w-5 h-5" />
            )}
          </button>

          {/* Module Breadcrumb & Active Title */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                {activeMeta.title}
              </h1>
              <span className="hidden xl:inline-block text-[11px] text-slate-400 dark:text-slate-500">
                ·
              </span>
              <span className="hidden xl:inline-block text-xs text-slate-500 dark:text-slate-400 truncate max-w-md font-medium">
                {activeMeta.sub}
              </span>
            </div>
          </div>
        </div>

        {/* Left Section: Search, AI, Tasks Inbox, Theme Picker, User Profile & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* 1. Global Search Trigger (Ctrl+K) */}
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title="جست‌وجوی سراسری در تمام سیستم (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span className="hidden sm:inline">جست‌وجو</span>
            <span className="hidden lg:inline text-[10px] text-slate-400 dark:text-slate-400 bg-white dark:bg-slate-900 px-1.5 py-0.2 rounded border border-slate-200 dark:border-slate-700 font-mono">
              Ctrl+K
            </span>
          </button>

          {/* 2. Natural Language AI Actions Trigger */}
          <button
            type="button"
            onClick={onOpenNlAction}
            className="flex items-center gap-1.5 bg-gradient-to-r from-cyan-50 to-blue-50 dark:from-cyan-950/40 dark:to-blue-950/40 hover:from-cyan-100 hover:to-blue-100 text-cyan-800 dark:text-cyan-200 border border-cyan-200/80 dark:border-cyan-800 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs"
            title="ثبت عملیات با زبان طبیعی (Gemini 3.8 Flash)"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 fill-cyan-500/20 animate-pulse shrink-0" />
            <span className="hidden sm:inline">عملیات هوشمند</span>
            <span className="text-[10px] bg-cyan-600 text-white font-mono px-1 py-0.2 rounded font-black">
              AI
            </span>
          </button>

          {/* 2.5 AI Document & Invoice Vision Scanner Trigger */}
          <button
            type="button"
            onClick={() => {
              if (onOpenDocScanner) onOpenDocScanner();
              else window.dispatchEvent(new CustomEvent('open-ai-doc-scanner'));
            }}
            className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 hover:from-emerald-100 hover:to-teal-100 text-emerald-800 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs"
            title="اسکن و تحلیل هوشمند عکس فاکتور و رسید (Gemini Vision)"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="hidden sm:inline">اسکن فاکتور</span>
            <span className="text-[10px] bg-emerald-600 text-white font-mono px-1 py-0.2 rounded font-black">
              VISION
            </span>
          </button>

          {/* 2.6 Offline+Online Voice Assistant Trigger (Mobile only, hidden on Windows desktop) */}
          {!(typeof window !== 'undefined' && Boolean((window as any).mehreganDesktop?.isDesktop)) && (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('open-mehregan-voice-assistant', { detail: { startListening: true } })
                )
              }
              className="flex md:hidden items-center gap-1.5 bg-gradient-to-r from-indigo-50 to-cyan-50 dark:from-indigo-950/40 dark:to-cyan-950/40 hover:from-indigo-100 hover:to-cyan-100 text-indigo-800 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs"
              title="دستیار صوتی هوشمند مهرگان (مخصوص موبایل)"
            >
              <Mic className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="hidden sm:inline">دستیار صوتی</span>
            </button>
          )}

          {/* 3. Action Inbox Trigger with Urgent Count Badge */}
          <button
            type="button"
            onClick={onOpenActionInbox}
            className="relative flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title="صندوق کارهای منتظر اقدام"
          >
            <Inbox className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="hidden sm:inline">کارها</span>
            {urgentActionCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-600 text-white font-mono">
                {urgentActionCount}
              </span>
            )}
          </button>

          {/* 4. Central Theme System Selector Trigger */}
          <button
            type="button"
            onClick={openThemeModal}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title={`تغییر حالت تم و رنگ (${mode === 'system' ? 'سیستم' : isDark ? 'تاریک' : 'روشن'})`}
          >
            {mode === 'system' ? (
              <Laptop className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            ) : isDark ? (
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span
              className="w-2.5 h-2.5 rounded-full hidden sm:inline-block shadow-xs"
              style={{ backgroundColor: accentConfig.hex }}
              title={`رنگ انتخابی: ${accentConfig.nameFa}`}
            />
          </button>

          {/* Network Connectivity Indicator Badge (Online / Offline Mode) */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs ${
              isOnline
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse'
            }`}
            title={
              isOnline
                ? 'اتصال زنده دیتابیس برقرار است (Live Database Connection)'
                : 'حالت آفلاین فعال است - داده‌ها در حافظه محلی ذخیره می‌شوند (Offline Mode)'
            }
          >
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="hidden xl:inline">آنلاین (دیتابیس)</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="font-extrabold text-[11px]">حالت آفلاین (Offline Mode)</span>
              </>
            )}
          </div>

          <PWAInstallButton variant="compact" />

          {/* User Info Badge */}
          {activeUser && (
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 px-3 py-1.5 rounded-xl">
              <UserCheck className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="font-extrabold text-slate-900 dark:text-white truncate max-w-[120px]">
                {activeUser.fullName}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">(@{activeUser.username})</span>
            </div>
          )}

          {/* Account Actions Buttons */}
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenChangePassword}
            leftIcon={<KeyRound className="h-3.5 w-3.5 text-amber-600" />}
            title="تغییر کلمه عبور کاربر جاری"
            className="hidden sm:flex"
          >
            <span>رمز عبور</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenLoginModal}
            leftIcon={<UserCheck className="h-3.5 w-3.5" />}
            title="تغییر حساب کاربری"
          >
            <span className="hidden md:inline">تغییر حساب</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onLogout}
            leftIcon={<LogOut className="h-3.5 w-3.5 text-rose-600" />}
            className="text-rose-700 hover:bg-rose-50 border-rose-200 dark:text-rose-400 dark:border-rose-900 dark:hover:bg-rose-950/40"
            title="خروج از حساب کاربری"
          >
            <span className="hidden sm:inline">خروج</span>
          </Button>
        </div>
      </div>
    </header>
  );
};
