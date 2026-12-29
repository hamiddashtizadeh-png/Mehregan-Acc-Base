import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Search,
  Sparkles,
  Inbox,
  UserCheck,
  KeyRound,
  LogOut,
  Sun,
  Moon,
  Laptop,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  Wifi,
  WifiOff,
  Camera,
  Mic,
  DatabaseBackup,
  Download,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { WorkspaceTab } from './types';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { useTheme } from '../../contexts/ThemeContext';
import { downloadQuickBackupSnapshot } from './AutoBackupOverdueBanner';
import {
  getBackupOverdueThresholdDays,
  getLatestBackupIso,
} from '../../utils/printTemplateSettings';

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
  onOpenBackupSettings?: () => void;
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
  onOpenBackupSettings,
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

  // Account dropdown menu state
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [userMenuOpen]);

  // Quick Backup popover state
  const [backupMenuOpen, setBackupMenuOpen] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);
  const [backupTick, setBackupTick] = useState(0);
  const backupMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onUpdated = () => setBackupTick((t) => t + 1);
    window.addEventListener('mehregan:auto-backup-updated', onUpdated);
    return () => window.removeEventListener('mehregan:auto-backup-updated', onUpdated);
  }, []);

  useEffect(() => {
    if (!backupMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (backupMenuRef.current && !backupMenuRef.current.contains(e.target as Node)) {
        setBackupMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBackupMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [backupMenuOpen]);

  void backupTick;
  const latestBackupIso = getLatestBackupIso(foundationData?.settings?.autoBackup?.lastBackupAt);
  const backupDaysSince = latestBackupIso
    ? Math.floor((Date.now() - new Date(latestBackupIso).getTime()) / 86_400_000)
    : null;
  const backupOverdue =
    backupDaysSince === null || backupDaysSince >= getBackupOverdueThresholdDays();
  const backupStatusLabel =
    backupDaysSince === null
      ? 'هنوز پشتیبان ثبت نشده'
      : backupDaysSince === 0
      ? 'امروز به‌روز شده'
      : `${backupDaysSince.toLocaleString('fa-IR')} روز پیش`;

  const handleQuickBackupNow = async () => {
    if (!foundationData || backupRunning) return;
    setBackupRunning(true);
    try {
      await downloadQuickBackupSnapshot(foundationData);
    } finally {
      setBackupRunning(false);
    }
  };

  const activeUser = foundationData?.activeUser;
  const industryProfile = foundationData?.industryProfile;
  const uiLabels = resolveIndustryUiLabels(industryProfile);

  // Tab metadata resolution for header breadcrumb
  const getTabMeta = (tab: WorkspaceTab) => {
    switch (tab) {
      case 'DASHBOARD':
        return { title: 'داشبورد مدیریتی', sub: 'شاخص‌های کلیدی عملکرد و وضعیت لحظه‌ای کسب‌وکار' };
      case 'SMART_AGENT':
        return { title: 'ایجنت هوشمند مهرگان', sub: 'دستیار صوتی و متنی برای تحلیل، سناریوسازی و اجرای گام‌به‌گام عملیات' };
      case 'SALES_PERFORMANCE':
        return { title: 'عملکرد کاربران و کارشناسان فروش', sub: 'مقایسه فروش، سود ناخالص، وصولی و پیش‌فاکتورهای تبدیل‌نشده' };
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
      case 'BANKS_CASH_REPORT':
        return { title: 'موجودی بانک‌ها و صندوق‌ها', sub: 'گزارش تفکیکی نقدینگی و دفتر تفصیلی گردش هر حساب' };
      case 'EXPENSES_INCOMES':
        return { title: 'ثبت و گزارش هزینه و درآمد', sub: 'ثبت با روش پرداخت مشخص و محاسبه خودکار در سود و زیان' };
      case 'LOANS':
        return { title: 'مدیریت وام‌ها و اقساط', sub: 'پرداخت اقساط از بانک/صندوق و ورود اختیاری وام به‌عنوان سرمایه' };
      case 'SHAREHOLDERS':
        return { title: 'سهامداران و سود ماهانه', sub: 'محاسبه فقط‌خواندنی سهم سود ماهانه شرکا بدون تغییر در اسناد اصلی' };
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

      <div className="w-full px-3 sm:px-5 lg:px-6 h-[60px] flex items-center justify-between gap-3">
        {/* Right Section: Navigation Toggle + Clean Module Title */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          {/* Mobile Menu Drawer Button (< 768px) */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="باز کردن منوی موبایل"
            className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4.5 h-4.5" />
          </button>

          {/* Desktop Sidebar Toggle Button (>= 768px) */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'باز کردن نوار کناری' : 'بستن نوار کناری'}
            className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title={sidebarCollapsed ? 'باز کردن نوار کناری' : 'جمع‌کردن نوار کناری'}
          >
            {sidebarCollapsed ? (
              <PanelRightOpen className="w-4.5 h-4.5 text-cyan-600 dark:text-cyan-400" />
            ) : (
              <PanelRightClose className="w-4.5 h-4.5" />
            )}
          </button>

          {/* Module Title & Subtle Subtitle */}
          <div className="min-w-0 flex flex-col justify-center leading-tight">
            <h1 className="text-sm sm:text-[15px] font-black text-slate-900 dark:text-white tracking-tight truncate">
              {activeMeta.title}
            </h1>
            <p className="hidden lg:block text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm xl:max-w-lg mt-0.5 font-medium">
              {activeMeta.sub}
            </p>
          </div>
        </div>

        {/* Left Section: Balanced Utility Dock + Status Controls + Account Menu */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Group A: Unified Smart Tools Dock */}
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/70">
            {/* Global Search (Ctrl+K) */}
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 hover:shadow-xs transition-all cursor-pointer"
              title="جست‌وجوی سراسری در تمام سیستم (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="hidden sm:inline">جست‌وجو</span>
              <kbd className="hidden 2xl:inline-block text-[10px] font-mono text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200/90 dark:border-slate-700 leading-none">
                Ctrl+K
              </kbd>
            </button>

            <span className="w-px h-4 bg-slate-200/90 dark:bg-slate-700/80 hidden sm:block" aria-hidden="true" />

            {/* Natural Language Smart Actions */}
            <button
              type="button"
              onClick={onOpenNlAction}
              className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:bg-white dark:hover:bg-slate-900 hover:shadow-xs transition-all cursor-pointer"
              title="ثبت عملیات با زبان طبیعی (هوشمند)"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="hidden md:inline">عملیات هوشمند</span>
            </button>

            {/* Invoice Vision Scanner */}
            <button
              type="button"
              onClick={() => {
                if (onOpenDocScanner) onOpenDocScanner();
                else window.dispatchEvent(new CustomEvent('open-ai-doc-scanner'));
              }}
              className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-white dark:hover:bg-slate-900 hover:shadow-xs transition-all cursor-pointer"
              title="اسکن و تحلیل هوشمند عکس فاکتور و رسید"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden lg:inline">اسکن فاکتور</span>
            </button>

            {/* Voice Assistant (Mobile only, hidden on Windows desktop) */}
            {!(typeof window !== 'undefined' && Boolean((window as any).mehreganDesktop?.isDesktop)) && (
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('open-mehregan-voice-assistant', { detail: { startListening: true } })
                  )
                }
                className="flex md:hidden h-8 px-2 rounded-lg items-center gap-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-white dark:hover:bg-slate-900 transition-all cursor-pointer"
                title="دستیار صوتی هوشمند مهرگان"
                aria-label="دستیار صوتی"
              >
                <Mic className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              </button>
            )}
          </div>

          <div className="hidden sm:block w-px h-6 bg-slate-200 dark:bg-slate-700/80" aria-hidden="true" />

          {/* Group B: Inbox, Quick Backup, Theme & Connection Status */}
          <div className="flex items-center gap-1.5">
            {/* Action Inbox */}
            <button
              type="button"
              onClick={onOpenActionInbox}
              className="relative h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl flex items-center justify-center gap-1.5 bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              title="صندوق کارهای منتظر اقدام"
              aria-label="کارها"
            >
              <Inbox className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden xl:inline">کارها</span>
              {urgentActionCount > 0 && (
                <span className="absolute -top-1 -left-1 sm:static sm:translate-0 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-black bg-rose-600 text-white font-mono shadow-xs">
                  {urgentActionCount}
                </span>
              )}
            </button>

            {/* Quick Backup Popover Trigger */}
            <div className="relative" ref={backupMenuRef}>
              <button
                type="button"
                onClick={() => setBackupMenuOpen((prev) => !prev)}
                aria-expanded={backupMenuOpen}
                aria-haspopup="menu"
                aria-label="پشتیبان‌گیری سریع"
                title={`پشتیبان‌گیری سریع (${backupStatusLabel})`}
                className={`relative h-9 w-9 xl:w-auto xl:px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer border ${
                  backupOverdue
                    ? 'bg-amber-50/90 hover:bg-amber-100/90 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-800/70'
                    : 'bg-emerald-50/80 hover:bg-emerald-100/80 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200/70 dark:border-emerald-800/70'
                }`}
              >
                {backupRunning ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <DatabaseBackup className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden xl:inline">پشتیبان</span>
                <span
                  className={`w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 xl:static ring-2 ring-white dark:ring-slate-900 ${
                    backupOverdue ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
              </button>

              {backupMenuOpen && (
                <div
                  dir="rtl"
                  role="menu"
                  className="fav-menu-in absolute left-0 top-[calc(100%+8px)] z-50 w-64 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-xl shadow-slate-900/10 dark:shadow-black/40 p-2 text-xs"
                >
                  <div className="px-2.5 py-2 mb-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/70 flex items-start gap-2.5">
                    {backupOverdue ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 dark:text-white">
                        وضعیت نسخه پشتیبان
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 font-semibold ${
                          backupOverdue
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        آخرین بکاپ: {backupStatusLabel}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={backupRunning || !foundationData}
                    onClick={() => void handleQuickBackupNow()}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black cursor-pointer transition-colors shadow-xs"
                  >
                    {backupRunning ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Download className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {backupRunning ? 'در حال تهیه فایل...' : 'پشتیبان‌گیری سریع همین الان'}
                    </span>
                  </button>

                  {onOpenBackupSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setBackupMenuOpen(false);
                        onOpenBackupSettings();
                      }}
                      className="w-full mt-1 flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer transition-colors"
                    >
                      <Settings2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>تنظیمات و بازیابی پشتیبان</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Theme Selector */}
            <button
              type="button"
              onClick={openThemeModal}
              className="h-9 px-2.5 rounded-xl flex items-center justify-center gap-1.5 bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              title={`تغییر تم و رنگ (${mode === 'system' ? 'سیستم' : isDark ? 'تاریک' : 'روشن'})`}
              aria-label="تغییر تم"
            >
              {mode === 'system' ? (
                <Laptop className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              ) : isDark ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
              <span
                className="w-2.5 h-2.5 rounded-full hidden sm:inline-block ring-2 ring-white dark:ring-slate-900"
                style={{ backgroundColor: accentConfig.hex }}
              />
            </button>

            {/* Compact Network Connectivity Status */}
            <div
              className={`h-9 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
                isOnline
                  ? 'w-9 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70'
                  : 'px-2.5 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse'
              }`}
              title={
                isOnline
                  ? 'اتصال زنده دیتابیس برقرار است'
                  : 'حالت آفلاین فعال است — داده‌ها در حافظه محلی ذخیره می‌شوند'
              }
            >
              {isOnline ? (
                <span className="relative flex items-center justify-center">
                  <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 absolute -top-0.5 -right-0.5 ring-2 ring-emerald-50 dark:ring-emerald-950" />
                </span>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span className="text-[11px] font-black hidden sm:inline">آفلاین</span>
                </>
              )}
            </div>
          </div>

          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700/80" aria-hidden="true" />

          {/* Group C: Unified User Account Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className="h-9 pl-2 pr-1.5 rounded-xl flex items-center gap-2 bg-white hover:bg-slate-50 dark:bg-slate-800/90 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 shadow-2xs transition-all cursor-pointer"
              title="حساب کاربری، تغییر رمز و خروج"
            >
              <span
                style={{ backgroundColor: accentConfig.hex }}
                className="w-6.5 h-6.5 rounded-lg flex items-center justify-center text-white text-xs font-black shrink-0 shadow-xs"
              >
                {activeUser?.fullName?.charAt(0) || 'ک'}
              </span>
              {activeUser && (
                <span className="hidden lg:inline text-xs font-extrabold text-slate-800 dark:text-slate-100 max-w-[110px] truncate">
                  {activeUser.fullName}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-150 shrink-0 ${
                  userMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {userMenuOpen && (
              <div
                dir="rtl"
                role="menu"
                className="fav-menu-in absolute left-0 top-[calc(100%+8px)] z-50 w-60 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-xl shadow-slate-900/10 dark:shadow-black/40 p-1.5 text-xs"
              >
                {activeUser && (
                  <div className="px-2.5 py-2 mb-1 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: accentConfig.hex }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-sm font-black shrink-0"
                    >
                      {activeUser.fullName?.charAt(0) || 'ک'}
                    </span>
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 dark:text-white truncate">
                        {activeUser.fullName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        @{activeUser.username}
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenChangePassword();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>تغییر کلمه عبور</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenLoginModal();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span>تغییر حساب کاربری</span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-black cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>خروج از حساب کاربری</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
