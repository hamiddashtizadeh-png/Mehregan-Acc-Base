import React from 'react';
import {
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  ShoppingBag,
  Package,
  Users,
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
  ChevronRight,
  ChevronLeft,
  LogOut,
  FileCheck2,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { WorkspaceTab, NavItemConfig } from './types';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { useTheme } from '../../contexts/ThemeContext';
import { REPORT_CATEGORIES, ReportCategoryKey } from '../ReportsHubView';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onNavigateTab: (tab: WorkspaceTab) => void;
  activeReportCategory?: ReportCategoryKey;
  onOpenReport?: (category: ReportCategoryKey) => void;
  foundationData: FoundationDataResponse | null;
  urgentActionCount?: number;
  onLogout: () => void;
  onOpenChangePassword?: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onNavigateTab,
  activeReportCategory,
  onOpenReport,
  foundationData,
  onLogout,
  collapsed,
  onToggleCollapse,
}) => {
  const { openThemeModal, isDark, accentConfig } = useTheme();
  const [reportsMenuOpen, setReportsMenuOpen] = React.useState<boolean>(true);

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

  // Map industry profile to default primary core module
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

  const defaultPrimaryConfig = primaryModuleMap[profileCode] || primaryModuleMap.CCTV_SECURITY;
  const defaultPrimaryTabId = defaultPrimaryConfig.id;
  const primaryThemeColor = industryProfile?.theme?.primaryColor || accentConfig.hex;

  // Dynamic reordering logic:
  // If user is currently on a specialized industry core module, elevate activeTab to the top; otherwise elevate defaultPrimaryTabId
  const isSpecializedIndustryTab = (tab: WorkspaceTab): boolean => {
    return [
      'GOLD_DUAL_LEDGER',
      'INSTALLATION',
      'MOBILE_ELECTRONICS',
      'RESTAURANT_CAFE',
      'WHOLESALE_DISTRIBUTION',
      'SERVICES_CONTRACTING',
    ].includes(tab);
  };

  const effectivePrimaryTabId: WorkspaceTab = isSpecializedIndustryTab(activeTab)
    ? activeTab
    : defaultPrimaryTabId;

  // Primary industry module configurations dictionary
  const industryItemLookup: Record<string, NavItemConfig> = {
    GOLD_DUAL_LEDGER: {
      id: 'GOLD_DUAL_LEDGER',
      titleFa: 'کاردکس طلا و ریال',
      shortTitleFa: 'صنف طلا',
      icon: Scale,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف طلا',
    },
    INSTALLATION: {
      id: 'INSTALLATION',
      titleFa: uiLabels.installationTabTitleFa || 'خدمات و پروژه‌های نصب',
      shortTitleFa: 'نصب و خدمات',
      icon: Wrench,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف نظارت',
    },
    RESTAURANT_CAFE: {
      id: 'RESTAURANT_CAFE',
      titleFa: 'رستوران و کافی‌شاپ',
      shortTitleFa: 'رستوران',
      icon: UtensilsCrossed,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف رستوران',
    },
    WHOLESALE_DISTRIBUTION: {
      id: 'WHOLESALE_DISTRIBUTION',
      titleFa: 'پخش مویرگی و عمده‌فروشی',
      shortTitleFa: 'پخش عمده',
      icon: Truck,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف پخش',
    },
    MOBILE_ELECTRONICS: {
      id: 'MOBILE_ELECTRONICS',
      titleFa: 'موبایل و تجهیزات دیجیتال',
      shortTitleFa: 'موبایل',
      icon: Smartphone,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف موبایل',
    },
    SERVICES_CONTRACTING: {
      id: 'SERVICES_CONTRACTING',
      titleFa: 'خدمات فنی و پیمانکاری',
      shortTitleFa: 'پیمانکاری',
      icon: Wrench,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف خدمات',
    },
    SALES: {
      id: 'SALES',
      titleFa: uiLabels.salesTabTitleFa || 'فروش و فاکتورها',
      shortTitleFa: 'فروش',
      icon: ShoppingCart,
      group: 'CORE',
      visible: true,
      badgeFa: '⭐ صنف فروشگاه',
    },
  };

  const coreItems: NavItemConfig[] = [
    {
      id: 'DASHBOARD',
      titleFa: 'داشبورد مدیریتی',
      shortTitleFa: 'داشبورد',
      icon: LayoutDashboard,
      group: 'CORE',
      visible: true,
    },
  ];

  // Dynamically move the effective primary core module right to the top of navigation list after Dashboard
  const primaryModuleItem = industryItemLookup[effectivePrimaryTabId] || industryItemLookup[defaultPrimaryTabId];
  if (primaryModuleItem) {
    coreItems.push({
      ...primaryModuleItem,
      isPrimaryModule: true,
    });
  }

  coreItems.push({
    id: 'BUSINESS_FEATURES_HUB',
    titleFa: 'مرکز امکانات و افزونه‌ها',
    shortTitleFa: 'امکانات',
    icon: Boxes,
    badgeFa: 'پیشرفته',
    badgeColor: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30',
    group: 'CORE',
    visible: true,
  });

  // Configure navigation groups, filtering out effectivePrimaryTabId from secondary groups to prevent duplicate listing
  const navGroups: {
    id: string;
    titleFa: string;
    items: NavItemConfig[];
  }[] = [
    {
      id: 'CORE',
      titleFa: 'پیشخوان و صنف فعال',
      items: coreItems,
    },
    {
      id: 'COMMERCE',
      titleFa: 'عملیات تجاری و انبار',
      items: [
        {
          id: 'SALES',
          titleFa: uiLabels.salesTabTitleFa || 'فروش و فاکتورها',
          shortTitleFa: 'فروش',
          icon: ShoppingCart,
          group: 'COMMERCE',
          visible: effectivePrimaryTabId !== 'SALES',
        },
        {
          id: 'MEHREGAN_DEDICATED_INVOICE',
          titleFa: 'فاکتور اختصاصی مهرگان',
          shortTitleFa: 'فاکتور مهرگان',
          icon: FileCheck2,
          badgeFa: 'افزونه',
          badgeColor: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30',
          group: 'COMMERCE',
          visible: profileCode === 'CCTV_SECURITY' || activeTab === 'MEHREGAN_DEDICATED_INVOICE',
        },
        {
          id: 'PURCHASES',
          titleFa: uiLabels.purchasesTabTitleFa || 'خرید و تدارکات',
          shortTitleFa: 'خرید',
          icon: ShoppingBag,
          group: 'COMMERCE',
          visible: true,
        },
        {
          id: 'INVENTORY',
          titleFa: uiLabels.inventoryTabTitleFa || 'انبارداری و موجودی',
          shortTitleFa: 'انبار',
          icon: Package,
          group: 'COMMERCE',
          visible: true,
        },
        {
          id: 'PARTIES',
          titleFa: uiLabels.partiesTabTitleFa || 'اشخاص و مشتریان',
          shortTitleFa: 'اشخاص',
          icon: Users,
          group: 'COMMERCE',
          visible: !activeUser?.assignedRoles?.includes('GUEST'),
        },
      ],
    },
    {
      id: 'FINANCE',
      titleFa: 'مالی، خزانه و دفاتر',
      items: [
        {
          id: 'TREASURY',
          titleFa: uiLabels.treasuryTabTitleFa || 'خزانه‌داری و چک‌ها',
          shortTitleFa: 'خزانه',
          icon: Landmark,
          group: 'FINANCE',
          visible: true,
        },
        {
          id: 'ACCOUNTING',
          titleFa: 'حسابداری دوبل و دفاتر',
          shortTitleFa: 'حسابداری',
          icon: BookOpen,
          group: 'FINANCE',
          visible: enableDoubleEntryAccounting || activeTab === 'ACCOUNTING',
        },
        {
          id: 'GOLD_DUAL_LEDGER',
          titleFa: 'کاردکس طلا و ریال',
          shortTitleFa: 'صنف طلا',
          icon: Scale,
          group: 'FINANCE',
          visible:
            effectivePrimaryTabId !== 'GOLD_DUAL_LEDGER' &&
            (profileCode === 'GOLD_JEWELRY' || activeTab === 'GOLD_DUAL_LEDGER'),
        },
      ],
    },
    {
      id: 'INDUSTRY',
      titleFa: 'صنایع و خدمات تخصصی',
      items: [
        {
          id: 'INSTALLATION',
          titleFa: uiLabels.installationTabTitleFa || 'خدمات و پروژه‌های نصب',
          shortTitleFa: 'نصب و خدمات',
          icon: Wrench,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'INSTALLATION' &&
            (features.enableInstallationServices || activeTab === 'INSTALLATION'),
        },
        {
          id: 'RESTAURANT_CAFE',
          titleFa: 'رستوران و کافی‌شاپ',
          shortTitleFa: 'رستوران',
          icon: UtensilsCrossed,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'RESTAURANT_CAFE' &&
            (profileCode === 'RESTAURANT_CAFE' || activeTab === 'RESTAURANT_CAFE'),
        },
        {
          id: 'WHOLESALE_DISTRIBUTION',
          titleFa: 'پخش مویرگی و عمده‌فروشی',
          shortTitleFa: 'پخش عمده',
          icon: Truck,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'WHOLESALE_DISTRIBUTION' &&
            (profileCode === 'WHOLESALE_DISTRIBUTION' || activeTab === 'WHOLESALE_DISTRIBUTION'),
        },
        {
          id: 'MOBILE_ELECTRONICS',
          titleFa: 'موبایل و تجهیزات دیجیتال',
          shortTitleFa: 'موبایل',
          icon: Smartphone,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'MOBILE_ELECTRONICS' &&
            (profileCode === 'MOBILE_ELECTRONICS' || activeTab === 'MOBILE_ELECTRONICS'),
        },
        {
          id: 'SERVICES_CONTRACTING',
          titleFa: 'خدمات فنی و پیمانکاری',
          shortTitleFa: 'پیمانکاری',
          icon: Wrench,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'SERVICES_CONTRACTING' &&
            (profileCode === 'SERVICES_CONTRACTING' || activeTab === 'SERVICES_CONTRACTING'),
        },
      ],
    },
    {
      id: 'SYSTEM',
      titleFa: 'مدیریت و حاکمیت سامانه',
      items: [
        {
          id: 'SETTINGS_HEALTH',
          titleFa: 'تنظیمات و سلامت سیستم',
          shortTitleFa: 'تنظیمات',
          icon: Sliders,
          group: 'SYSTEM',
          visible: true,
        },
        {
          id: 'USERS',
          titleFa: 'مدیریت کاربران',
          shortTitleFa: 'کاربران',
          icon: Users,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'USERS',
        },
        {
          id: 'RBAC',
          titleFa: 'نقش‌ها و ماتریس دسترسی',
          shortTitleFa: 'مجوزها',
          icon: Shield,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'RBAC',
        },
        {
          id: 'AUDIT',
          titleFa: 'لاگ رویدادها و ممیزی',
          shortTitleFa: 'لاگ',
          icon: FileText,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'AUDIT',
        },
        {
          id: 'DEPLOYMENT',
          titleFa: 'استقرار و زیرساخت شبکه',
          shortTitleFa: 'استقرار',
          icon: Database,
          group: 'SYSTEM',
          visible: true,
        },
      ],
    },
  ];

  return (
    <aside
      aria-label="ناوبری اصلی سیستم"
      className={`fixed top-0 bottom-0 right-0 z-40 transition-all duration-300 ease-in-out hidden md:flex flex-col bg-white dark:bg-slate-900 border-l border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-300 shadow-xs select-none ${
        collapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      {/* Top Brand & Header Section */}
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-slate-200/90 dark:border-slate-800/90 shrink-0 bg-slate-50/90 dark:bg-slate-950">
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              style={{
                background: `linear-gradient(135deg, ${primaryThemeColor} 0%, #0f172a 100%)`,
              }}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-xs shadow-md shrink-0"
            >
              م
            </div>
            <div className="min-w-0">
              <span className="font-black text-xs text-slate-900 dark:text-white block truncate tracking-tight">
                {foundationData?.settings?.companyName || 'حسابداری مهرگان'}
              </span>
              <span
                style={{ color: primaryThemeColor }}
                className="text-[10px] font-bold block truncate"
              >
                {industryProfile?.titleFa || 'نسخه جامع سازمانی ERP'}
              </span>
            </div>
          </div>
        )}

        {collapsed && (
          <div
            style={{
              background: `linear-gradient(135deg, ${primaryThemeColor} 0%, #0f172a 100%)`,
            }}
            className="mx-auto w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-md"
          >
            م
          </div>
        )}

        {/* Desktop Collapse Toggle Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'گسترش منوی کناری' : 'جمع کردن منوی کناری'}
          className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
            collapsed ? 'hidden' : 'block'
          }`}
          title={collapsed ? 'گسترش نوار کناری' : 'جمع‌کردن نوار کناری'}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Groups List */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800 py-3 px-2 space-y-4">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => item.visible !== false);
          if (visibleItems.length === 0) return null;

          return (
            <React.Fragment key={group.id}>
              <div className="space-y-1">
                {!collapsed && (
                  <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                    <span>{group.titleFa}</span>
                  </div>
                )}

                {collapsed && (
                  <div className="w-6 h-px bg-slate-200 dark:bg-slate-800 mx-auto my-2" />
                )}

                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const isPrimaryModule = item.isPrimaryModule || item.id === effectivePrimaryTabId;

                    return (
                      <div key={item.id} className="relative group">
                        <button
                          type="button"
                          onClick={() => onNavigateTab(item.id)}
                          style={
                            isPrimaryModule
                              ? {
                                  backgroundColor: `${primaryThemeColor}18`,
                                  borderColor: `${primaryThemeColor}60`,
                                }
                              : isActive
                              ? {
                                  borderRightColor: accentConfig.hex,
                                }
                              : undefined
                          }
                          className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer text-right ${
                            isPrimaryModule
                              ? 'border-2 shadow-sm font-black ring-2 ring-emerald-500/20'
                              : isActive
                              ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-extrabold border-r-3 shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 font-medium'
                          } ${collapsed ? 'justify-center px-0' : ''}`}
                        >
                          <Icon
                            style={{
                              color: isPrimaryModule
                                ? primaryThemeColor
                                : isActive
                                ? accentConfig.hex
                                : undefined,
                            }}
                            className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                              isPrimaryModule || isActive
                                ? 'stroke-[2.5]'
                                : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                            }`}
                          />

                          {!collapsed && (
                            <div className="flex-1 flex items-center justify-between min-w-0">
                              <span
                                className={`truncate ${
                                  isPrimaryModule
                                    ? 'font-black text-slate-900 dark:text-white text-xs'
                                    : ''
                                }`}
                              >
                                {item.titleFa}
                              </span>
                              {item.badgeFa && (
                                <span
                                  style={
                                    isPrimaryModule
                                      ? { backgroundColor: primaryThemeColor, color: '#ffffff' }
                                      : undefined
                                  }
                                  className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0 shadow-2xs ${
                                    item.badgeColor ||
                                    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {item.badgeFa}
                                </span>
                              )}
                            </div>
                          )}
                        </button>

                        {/* Tooltip on hover when collapsed */}
                        {collapsed && (
                          <div className="fixed right-[80px] hidden group-hover:flex items-center z-50 pointer-events-none transition-all">
                            <div className="bg-slate-900 text-white border border-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl shadow-xl whitespace-nowrap">
                              <span>{item.titleFa}</span>
                              <span
                                style={{ color: primaryThemeColor }}
                                className="text-[10px] block font-normal"
                              >
                                {isPrimaryModule ? 'ماژول اصلی صنف فعال' : group.titleFa}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dedicated Categorized Reports Menu docked on the Right Sidebar right after FINANCE */}
              {group.id === 'FINANCE' && (
                <div className="space-y-1">
                  {!collapsed ? (
                    <button
                      type="button"
                      onClick={() => setReportsMenuOpen((prev) => !prev)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-black text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <BarChart3 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                        <span>گزارش‌های جامع (به‌تفکیک)</span>
                      </span>
                      {reportsMenuOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  ) : (
                    <div className="relative group">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('REPORTS_HUB')}
                        style={
                          activeTab === 'REPORTS_HUB'
                            ? { borderRightColor: accentConfig.hex }
                            : undefined
                        }
                        className={`w-full flex items-center justify-center py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                          activeTab === 'REPORTS_HUB'
                            ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-extrabold border-r-3 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <BarChart3
                          style={{ color: activeTab === 'REPORTS_HUB' ? accentConfig.hex : undefined }}
                          className="w-4.5 h-4.5 shrink-0"
                        />
                      </button>
                      <div className="fixed right-[80px] hidden group-hover:flex items-center z-50 pointer-events-none">
                        <div className="bg-slate-900 text-white border border-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl shadow-xl whitespace-nowrap">
                          <span>مرکز گزارش‌های جامع</span>
                          <span style={{ color: primaryThemeColor }} className="text-[10px] block font-normal">
                            فروش، خرید، انبار، اشخاص، خزانه، سود و زیان
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {!collapsed && reportsMenuOpen && (
                    <div className="space-y-0.5 pr-1">
                      {REPORT_CATEGORIES.map((cat) => {
                        const CatIcon = cat.icon;
                        const isReportActive =
                          activeTab === 'REPORTS_HUB' && activeReportCategory === cat.key;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => {
                              if (onOpenReport) {
                                onOpenReport(cat.key);
                              } else {
                                onNavigateTab('REPORTS_HUB');
                              }
                            }}
                            style={
                              isReportActive
                                ? { borderRightColor: accentConfig.hex }
                                : undefined
                            }
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer text-right ${
                              isReportActive
                                ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-extrabold border-r-3'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 font-medium'
                            }`}
                          >
                            <CatIcon
                              style={{ color: isReportActive ? accentConfig.hex : undefined }}
                              className={`w-4 h-4 shrink-0 ${
                                isReportActive ? '' : 'text-slate-400 dark:text-slate-500'
                              }`}
                            />
                            <span className="truncate">{cat.shortTitleFa}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Bottom User Profile, Theme & Action Section */}
      <div className="border-t border-slate-200/90 dark:border-slate-800/90 p-2.5 bg-slate-50/90 dark:bg-slate-950 shrink-0 space-y-2">
        {/* Quick Theme Trigger */}
        <button
          type="button"
          onClick={openThemeModal}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors cursor-pointer ${
            collapsed ? 'justify-center px-0' : ''
          }`}
          title="مدیریت تم و رنگ‌های سامانه"
        >
          <div
            className="w-4 h-4 rounded-full border border-slate-300 dark:border-white/20 shrink-0"
            style={{ backgroundColor: primaryThemeColor }}
          />
          {!collapsed && (
            <div className="flex-1 flex items-center justify-between">
              <span className="font-bold">ظاهر و تم</span>
              <span
                style={{ color: primaryThemeColor }}
                className="text-[10px] font-mono font-bold"
              >
                {isDark ? 'Dark' : 'Light'}
              </span>
            </div>
          )}
        </button>

        {/* User Card */}
        {activeUser && (
          <div
            className={`flex items-center gap-2.5 p-1.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 ${
              collapsed ? 'justify-center p-2' : ''
            }`}
          >
            <div
              style={{ color: primaryThemeColor }}
              className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 font-black text-xs"
            >
              {activeUser.fullName?.charAt(0) || 'ک'}
            </div>

            {!collapsed && (
              <div className="flex-1 min-w-0 text-right">
                <span className="text-xs font-black text-slate-900 dark:text-white block truncate">
                  {activeUser.fullName}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block truncate">
                  @{activeUser.username}
                </span>
              </div>
            )}

            {!collapsed && (
              <button
                type="button"
                onClick={onLogout}
                className="p-1 rounded-lg text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="خروج از حساب کاربری"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Expand button when collapsed */}
        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="گسترش نوار کناری"
            className="w-full py-1.5 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="گسترش نوار کناری"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
