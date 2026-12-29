import React, { useState, useMemo } from 'react';
import {
  Home,
  Inbox,
  LayoutGrid,
  Users,
  ShoppingCart,
  MoreHorizontal,
  X,
  Search,
  LayoutDashboard,
  Boxes,
  ShoppingBag,
  Package,
  Landmark,
  BookOpen,
  Scale,
  Wrench,
  UtensilsCrossed,
  Truck,
  Smartphone,
  Sliders,
  Shield,
  FileText,
  Database,
  KeyRound,
  LogOut,
  Palette,
  ChevronLeft,
  Bot,
  FileCheck2,
  BarChart3,
  TrendingUp,
  Menu,
} from 'lucide-react';
import { WorkspaceTab } from './types';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { useTheme } from '../../contexts/ThemeContext';

interface MobileNavigationProps {
  activeTab: WorkspaceTab;
  onNavigateTab: (tab: WorkspaceTab) => void;
  foundationData: FoundationDataResponse | null;
  urgentActionCount: number;
  onOpenActionInbox: () => void;
  onOpenQuickOperations: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
  isMobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onOpenMobileDrawer: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeTab,
  onNavigateTab,
  foundationData,
  urgentActionCount,
  onOpenActionInbox,
  onOpenQuickOperations,
  onOpenChangePassword,
  onLogout,
  isMobileDrawerOpen,
  onCloseMobileDrawer,
  onOpenMobileDrawer,
}) => {
  const { openThemeModal, isDark, accentConfig } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');

  const [isSmartAgentActive, setIsSmartAgentActive] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mehregan_dashboard_widgets_v1');
      if (saved) {
        return JSON.parse(saved).smartAgent === true;
      }
    } catch {
      // fallback
    }
    return false;
  });

  React.useEffect(() => {
    const handleWidgetsChange = (e: Event) => {
      try {
        const customEvent = e as CustomEvent<{ smartAgent?: boolean }>;
        if (customEvent.detail && typeof customEvent.detail.smartAgent === 'boolean') {
          setIsSmartAgentActive(customEvent.detail.smartAgent);
          return;
        }
        const saved = localStorage.getItem('mehregan_dashboard_widgets_v1');
        if (saved) {
          setIsSmartAgentActive(JSON.parse(saved).smartAgent === true);
        }
      } catch {
        // fallback
      }
    };
    window.addEventListener('mehregan_widgets_changed', handleWidgetsChange);
    window.addEventListener('storage', handleWidgetsChange);
    return () => {
      window.removeEventListener('mehregan_widgets_changed', handleWidgetsChange);
      window.removeEventListener('storage', handleWidgetsChange);
    };
  }, []);

  const handleToggleSmartAgentMobile = () => {
    const next = !isSmartAgentActive;
    setIsSmartAgentActive(next);
    try {
      const saved = localStorage.getItem('mehregan_dashboard_widgets_v1');
      const parsed = saved ? JSON.parse(saved) : {};
      parsed.smartAgent = next;
      localStorage.setItem('mehregan_dashboard_widgets_v1', JSON.stringify(parsed));
      window.dispatchEvent(
        new CustomEvent('mehregan_widgets_changed', { detail: { smartAgent: next } })
      );
    } catch {
      // fallback
    }
  };

  const activeUser = foundationData?.activeUser;
  const industryProfile = foundationData?.industryProfile;
  const profileCode = industryProfile?.code || 'CCTV_SECURITY';
  const features = industryProfile?.features || {
    enableInstallationServices: true,
  };
  const uiLabels = resolveIndustryUiLabels(industryProfile);
  const enableDoubleEntryAccounting =
    foundationData?.settings?.enableDoubleEntryAccounting !== false;

  const isAdminOrManager =
    Boolean(activeUser?.isInitialAdmin) ||
    Boolean(activeUser?.assignedRoles?.includes('ADMIN')) ||
    Boolean(activeUser?.assignedRoles?.includes('SUPER_ADMIN')) ||
    Boolean(activeUser?.assignedRoles?.includes('FINANCE_MANAGER'));

  const primaryModuleMap: Record<
    string,
    { id: WorkspaceTab; badgeFa: string }
  > = {
    GOLD_JEWELRY: { id: 'GOLD_DUAL_LEDGER', badgeFa: '⭐ صنف طلا' },
    CCTV_SECURITY: { id: 'INSTALLATION', badgeFa: '⭐ صنف نظارت' },
    MOBILE_ELECTRONICS: { id: 'MOBILE_ELECTRONICS', badgeFa: '⭐ صنف موبایل' },
    WHOLESALE_DISTRIBUTION: { id: 'WHOLESALE_DISTRIBUTION', badgeFa: '⭐ صنف پخش' },
    SERVICES_CONTRACTING: { id: 'SERVICES_CONTRACTING', badgeFa: '⭐ صنف خدمات' },
    RESTAURANT_CAFE: { id: 'RESTAURANT_CAFE', badgeFa: '⭐ صنف رستوران' },
    SUPERMARKET_GROCERY: { id: 'SALES', badgeFa: '⭐ صنف سوپرمارکت' },
    RETAIL_GENERAL: { id: 'SALES', badgeFa: '⭐ صنف فروشگاه' },
  };

  const primaryConfig = primaryModuleMap[profileCode] || primaryModuleMap.CCTV_SECURITY;
  const primaryTabId = primaryConfig.id;
  const primaryThemeColor = industryProfile?.theme?.primaryColor || accentConfig.hex;

  // All 17 workspace modules for the complete mobile drawer
  const allModules: {
    id: WorkspaceTab;
    titleFa: string;
    subFa: string;
    icon: React.ElementType;
    groupFa: string;
    visible: boolean;
  }[] = useMemo(
    () => [
      {
        id: 'DASHBOARD',
        titleFa: 'داشبورد مدیریتی',
        subFa: 'شاخص‌های کلیدی و سود',
        icon: LayoutDashboard,
        groupFa: 'پیشخوان',
        visible: true,
      },
      {
        id: 'SMART_AGENT',
        titleFa: 'ایجنت هوشمند',
        subFa: 'تحلیل، صدا و اجرای دستورات',
        icon: Bot,
        groupFa: 'پیشخوان',
        visible: true,
      },
      {
        id: 'SALES_PERFORMANCE',
        titleFa: 'عملکرد کاربران و فروش',
        subFa: 'مقایسه فروش، سود و وصولی',
        icon: TrendingUp,
        groupFa: 'عملیات تجاری',
        visible: !activeUser?.assignedRoles?.includes('GUEST'),
      },
      {
        id: 'BUSINESS_FEATURES_HUB',
        titleFa: 'مرکز امکانات و افزونه‌ها',
        subFa: 'ابزارهای پیشرفته سیستم',
        icon: Boxes,
        groupFa: 'پیشخوان',
        visible: true,
      },
      {
        id: 'SALES',
        titleFa: uiLabels.salesTabTitleFa || 'فروش و فاکتورها',
        subFa: 'صدور فاکتور، تسویه و پیش‌فاکتور',
        icon: ShoppingCart,
        groupFa: 'عملیات تجاری',
        visible: true,
      },
      {
        id: 'MEHREGAN_DEDICATED_INVOICE',
        titleFa: 'فاکتور اختصاصی مهرگان',
        subFa: 'افزونه مستقل صدور فاکتور و الگوهای دوربین مداربسته',
        icon: FileCheck2,
        groupFa: 'عملیات تجاری',
        visible: profileCode === 'CCTV_SECURITY' || activeTab === 'MEHREGAN_DEDICATED_INVOICE',
      },
      {
        id: 'PURCHASES',
        titleFa: uiLabels.purchasesTabTitleFa || 'خرید و تدارکات',
        subFa: 'فاکتور خرید، هزینه‌ها و انبارداری',
        icon: ShoppingBag,
        groupFa: 'عملیات تجاری',
        visible: true,
      },
      {
        id: 'INVENTORY',
        titleFa: uiLabels.inventoryTabTitleFa || 'انبارداری و موجودی',
        subFa: 'موجودی انبار، کاردکس و بارکد',
        icon: Package,
        groupFa: 'عملیات تجاری',
        visible: true,
      },
      {
        id: 'PARTIES',
        titleFa: uiLabels.partiesTabTitleFa || 'اشخاص و حساب‌ها',
        subFa: 'تفصیلی مشتریان، همکاران و تأمین‌کنندگان',
        icon: Users,
        groupFa: 'عملیات تجاری',
        visible: !activeUser?.assignedRoles?.includes('GUEST'),
      },
      {
        id: 'TREASURY',
        titleFa: uiLabels.treasuryTabTitleFa || 'خزانه‌داری و چک‌ها',
        subFa: 'حساب‌های بانکی، صندوق و صیاد',
        icon: Landmark,
        groupFa: 'مالی و خزانه',
        visible: true,
      },
      {
        id: 'BANKS_CASH_REPORT',
        titleFa: 'بانک‌ها و صندوق‌ها',
        subFa: 'موجودی و دفتر تفصیلی گردش بانک و صندوق',
        icon: Landmark,
        groupFa: 'مالی و خزانه',
        visible: true,
      },
      {
        id: 'EXPENSES_INCOMES',
        titleFa: 'ثبت هزینه و درآمد',
        subFa: 'ثبت با نحوه پرداخت و گزارش جامع سود و زیان',
        icon: BarChart3,
        groupFa: 'مالی و خزانه',
        visible: true,
      },
      {
        id: 'LOANS',
        titleFa: 'وام‌ها و اقساط',
        subFa: 'پرداخت قسط از بانک/صندوق و ورود اختیاری به‌عنوان سرمایه',
        icon: Landmark,
        groupFa: 'مالی و خزانه',
        visible: true,
      },
      {
        id: 'SHAREHOLDERS',
        titleFa: 'سهامداران و سود ماهانه',
        subFa: 'محاسبه فقط‌خواندنی سهم سود ماهانه هر شریک',
        icon: Users,
        groupFa: 'مالی و خزانه',
        visible: true,
      },
      {
        id: 'ACCOUNTING',
        titleFa: 'حسابداری دوبل و دفاتر',
        subFa: 'سند دوبل، تراز و دفاتر قانونی',
        icon: BookOpen,
        groupFa: 'مالی و خزانه',
        visible: enableDoubleEntryAccounting || activeTab === 'ACCOUNTING',
      },
      {
        id: 'REPORTS_HUB',
        titleFa: 'مرکز گزارش‌های جامع',
        subFa: 'فروش، خرید، انبار، اشخاص، خزانه و سود و زیان',
        icon: BarChart3,
        groupFa: 'گزارش‌ها و تحلیل‌ها',
        visible: true,
      },
      {
        id: 'GOLD_DUAL_LEDGER',
        titleFa: 'کاردکس طلا و ریال',
        subFa: 'تراز دوگانه وزنی و ریالی',
        icon: Scale,
        groupFa: 'صنایع تخصصی',
        visible: profileCode === 'GOLD_JEWELRY' || activeTab === 'GOLD_DUAL_LEDGER',
      },
      {
        id: 'INSTALLATION',
        titleFa: uiLabels.installationTabTitleFa || 'خدمات و پروژه‌های نصب',
        subFa: 'سفارشات نصب، نصاب‌ها و پروژه‌ها',
        icon: Wrench,
        groupFa: 'صنایع تخصصی',
        visible: features.enableInstallationServices || activeTab === 'INSTALLATION',
      },
      {
        id: 'RESTAURANT_CAFE',
        titleFa: 'رستوران و کافی‌شاپ',
        subFa: 'سالن، میزها و بن آشپزخانه',
        icon: UtensilsCrossed,
        groupFa: 'صنایع تخصصی',
        visible: profileCode === 'RESTAURANT_CAFE' || activeTab === 'RESTAURANT_CAFE',
      },
      {
        id: 'WHOLESALE_DISTRIBUTION',
        titleFa: 'پخش مویرگی و عمده‌فروشی',
        subFa: 'کارتن‌ها و ناوگان توزیع',
        icon: Truck,
        groupFa: 'صنایع تخصصی',
        visible: profileCode === 'WHOLESALE_DISTRIBUTION' || activeTab === 'WHOLESALE_DISTRIBUTION',
      },
      {
        id: 'MOBILE_ELECTRONICS',
        titleFa: 'موبایل و تجهیزات دیجیتال',
        subFa: 'IMEI، رجیستری و تعمیرات',
        icon: Smartphone,
        groupFa: 'صنایع تخصصی',
        visible: profileCode === 'MOBILE_ELECTRONICS' || activeTab === 'MOBILE_ELECTRONICS',
      },
      {
        id: 'SERVICES_CONTRACTING',
        titleFa: 'سفارشات خدمات و تیکت کار',
        subFa: 'ثبت، ویرایش و ادغام سفارش خدمات در فاکتور',
        icon: Wrench,
        groupFa: 'صنایع تخصصی',
        visible:
          features.enableInstallationServices ||
          profileCode === 'SERVICES_CONTRACTING' ||
          profileCode === 'CCTV_SECURITY' ||
          activeTab === 'SERVICES_CONTRACTING',
      },
      {
        id: 'SETTINGS_HEALTH',
        titleFa: 'تنظیمات و سلامت سیستم',
        subFa: 'پیکربندی صنف و پارامترها',
        icon: Sliders,
        groupFa: 'مدیریت و سیستم',
        visible: true,
      },
      {
        id: 'USERS',
        titleFa: 'مدیریت کاربران',
        subFa: 'تعریف کاربران و دسترسی‌ها',
        icon: Users,
        groupFa: 'مدیریت و سیستم',
        visible: isAdminOrManager || activeTab === 'USERS',
      },
      {
        id: 'RBAC',
        titleFa: 'نقش‌ها و ماتریس دسترسی',
        subFa: 'پیکربندی امنیت و اختیارات',
        icon: Shield,
        groupFa: 'مدیریت و سیستم',
        visible: isAdminOrManager || activeTab === 'RBAC',
      },
      {
        id: 'AUDIT',
        titleFa: 'لاگ رویدادها و ممیزی',
        subFa: 'ردگیری تاریخچه عملیات سیستم',
        icon: FileText,
        groupFa: 'مدیریت و سیستم',
        visible: isAdminOrManager || activeTab === 'AUDIT',
      },
      {
        id: 'DEPLOYMENT',
        titleFa: 'استقرار و زیرساخت شبکه',
        subFa: 'پیکربندی اتصال دیتابیس و کلاینت',
        icon: Database,
        groupFa: 'مدیریت و سیستم',
        visible: true,
      },
    ],
    [
      uiLabels,
      activeUser,
      enableDoubleEntryAccounting,
      activeTab,
      profileCode,
      features,
      isAdminOrManager,
    ]
  );

  const filteredModules = useMemo(() => {
    const list = allModules.filter((m) => m.visible);
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter(
      (m) =>
        m.titleFa.toLowerCase().includes(term) ||
        m.subFa.toLowerCase().includes(term) ||
        m.groupFa.toLowerCase().includes(term)
    );
  }, [allModules, searchTerm]);

  return (
    <>
      {/* 1. Mobile 5-Tab Fixed Bottom Bar (< 768px) */}
      <nav
        aria-label="ناوبری همراه"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 px-1.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] shadow-[0_-4px_25px_rgba(0,0,0,0.07)] grid grid-cols-5 items-end justify-items-center md:hidden select-none"
      >
        {/* Tab 1: خانه (Dashboard) */}
        <button
          type="button"
          onClick={() => {
            onCloseMobileDrawer();
            onNavigateTab('DASHBOARD');
          }}
          className={`w-full flex flex-col items-center justify-center py-1 rounded-xl transition-all min-h-[48px] touch-manipulation active:scale-95 cursor-pointer ${
            activeTab === 'DASHBOARD' && !isMobileDrawerOpen
              ? 'text-teal-600 dark:text-teal-400 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Home
            className={`w-5 h-5 mb-0.5 ${
              activeTab === 'DASHBOARD' && !isMobileDrawerOpen
                ? 'text-teal-600 dark:text-teal-400 stroke-[2.5]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="text-[10px] tracking-tight">خانه</span>
        </button>

        {/* Tab 2: فروش (Sales Invoices) */}
        <button
          type="button"
          onClick={() => {
            onCloseMobileDrawer();
            onNavigateTab('SALES');
          }}
          className={`w-full flex flex-col items-center justify-center py-1 rounded-xl transition-all min-h-[48px] touch-manipulation active:scale-95 cursor-pointer ${
            activeTab === 'SALES' && !isMobileDrawerOpen
              ? 'text-teal-600 dark:text-teal-400 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShoppingCart
            className={`w-5 h-5 mb-0.5 ${
              activeTab === 'SALES' && !isMobileDrawerOpen
                ? 'text-teal-600 dark:text-teal-400 stroke-[2.5]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="text-[10px] tracking-tight">فروش</span>
        </button>

        {/* Tab 3: ایجنت هوشمند (Elevated Center Action) */}
        <div className="relative -mt-6 flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => {
              onCloseMobileDrawer();
              onNavigateTab('SMART_AGENT');
            }}
            aria-label="ایجنت هوشمند"
            className={`w-13 h-13 rounded-full text-white shadow-lg ring-4 ring-white dark:ring-slate-900 flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation ${
              activeTab === 'SMART_AGENT'
                ? 'bg-cyan-600 shadow-cyan-600/35'
                : 'bg-teal-600 hover:bg-teal-700 shadow-teal-600/30'
            }`}
          >
            <Bot className="w-6 h-6 stroke-[2.2]" />
          </button>
          <span
            className={`text-[10px] font-black mt-1 tracking-tight ${
              activeTab === 'SMART_AGENT'
                ? 'text-cyan-600 dark:text-cyan-400'
                : 'text-teal-600 dark:text-teal-400'
            }`}
          >
            ایجنت
          </span>
        </div>

        {/* Tab 4: اشخاص (Parties) */}
        <button
          type="button"
          onClick={() => {
            onCloseMobileDrawer();
            onNavigateTab('PARTIES');
          }}
          className={`w-full flex flex-col items-center justify-center py-1 rounded-xl transition-all min-h-[48px] touch-manipulation active:scale-95 cursor-pointer ${
            activeTab === 'PARTIES' && !isMobileDrawerOpen
              ? 'text-teal-600 dark:text-teal-400 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Users
            className={`w-5 h-5 mb-0.5 ${
              activeTab === 'PARTIES' && !isMobileDrawerOpen
                ? 'text-teal-600 dark:text-teal-400 stroke-[2.5]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="text-[10px] tracking-tight">اشخاص</span>
        </button>

        {/* Tab 5: منو (Open Full Mobile Drawer) */}
        <button
          type="button"
          onClick={() => {
            if (isMobileDrawerOpen) onCloseMobileDrawer();
            else onOpenMobileDrawer();
          }}
          aria-label="منوی کامل"
          className={`w-full flex flex-col items-center justify-center py-1 rounded-xl transition-all min-h-[48px] touch-manipulation active:scale-95 cursor-pointer ${
            isMobileDrawerOpen
              ? 'text-teal-600 dark:text-teal-400 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Menu
            className={`w-5 h-5 mb-0.5 ${
              isMobileDrawerOpen
                ? 'text-teal-600 dark:text-teal-400 stroke-[2.5]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="text-[10px] tracking-tight">منو</span>
        </button>
      </nav>

      {/* 2. Comprehensive Mobile Drawer */}
      {isMobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/60 backdrop-blur-sm md:hidden animate-in fade-in duration-200"
          onClick={onCloseMobileDrawer}
        >
          <div
            className="w-full max-h-[88vh] bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden text-right dir-rtl animate-in slide-in-from-bottom duration-250"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Top Grab Handle & Header */}
            <div className="p-4 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    منوی کامل سیستم
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    دسترسی سریع به همه بخش‌ها و ابزارها
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobileDrawer}
                  className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Instant Search in Modules */}
              <div className="relative mt-3">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="جست‌وجوی ماژول یا ابزار..."
                  className="w-full pr-9 pl-4 py-2 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>

            {/* Modules List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredModules
                .slice()
                .sort((a, b) => {
                  if (a.id === primaryTabId) return b.id === 'DASHBOARD' ? 1 : -1;
                  if (b.id === primaryTabId) return a.id === 'DASHBOARD' ? -1 : 1;
                  return 0;
                })
                .map((mod) => {
                  const Icon = mod.icon;
                  const isActive = activeTab === mod.id;
                  const isPrimary = mod.id === primaryTabId;

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        onCloseMobileDrawer();
                        onNavigateTab(mod.id);
                      }}
                      style={
                        isPrimary
                          ? {
                              backgroundColor: `${primaryThemeColor}20`,
                              borderColor: `${primaryThemeColor}60`,
                            }
                          : undefined
                      }
                      className={`w-full p-3 rounded-2xl border text-right flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isPrimary
                          ? 'border-2 shadow-sm font-black'
                          : isActive
                          ? 'border-cyan-500/80 bg-cyan-50/60 dark:bg-cyan-950/40 text-cyan-900 dark:text-cyan-200 font-bold'
                          : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={
                            isPrimary
                              ? { backgroundColor: primaryThemeColor, color: '#ffffff' }
                              : undefined
                          }
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isPrimary
                              ? 'shadow-xs font-bold'
                              : isActive
                              ? 'bg-cyan-600 text-white'
                              : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-black block truncate">{mod.titleFa}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                            {mod.subFa}
                          </span>
                        </div>
                      </div>
                      <span
                        style={
                          isPrimary
                            ? { backgroundColor: primaryThemeColor, color: '#ffffff' }
                            : undefined
                        }
                        className={`text-[10px] shrink-0 font-bold px-2 py-0.5 rounded-full ${
                          isPrimary
                            ? 'shadow-2xs'
                            : 'text-slate-400 font-medium'
                        }`}
                      >
                        {isPrimary ? primaryConfig.badgeFa : mod.groupFa}
                      </span>
                    </button>
                  );
                })}
            </div>

            {/* Smart Agent Mobile Quick Toggle */}
            <div className="px-3.5 py-2.5 bg-emerald-50/80 dark:bg-emerald-950/30 border-t border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ایجنت حسابدار ارشد (AI)
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleSmartAgentMobile}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  isSmartAgentActive
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isSmartAgentActive ? 'فعال و نمایان' : 'نمایش ایجنت'}
              </button>
            </div>

            {/* Bottom Actions: Theme Selector, Password Change, Logout */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onCloseMobileDrawer();
                  openThemeModal();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <Palette className="w-3.5 h-3.5 text-cyan-500" />
                <span>تم و رنگ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onCloseMobileDrawer();
                  onOpenChangePassword();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                <span>رمز عبور</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onCloseMobileDrawer();
                  onLogout();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
