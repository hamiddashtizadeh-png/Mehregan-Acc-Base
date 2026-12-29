import React from 'react';
import {
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  ShoppingBag,
  Warehouse,
  UsersRound,
  Landmark,
  BookOpenCheck,
  Scale,
  Wrench,
  UtensilsCrossed,
  Truck,
  Smartphone,
  Settings2,
  ShieldCheck,
  ScrollText,
  ServerCog,
  ChevronRight,
  ChevronLeft,
  LogOut,
  FileCheck2,
  PieChart,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  UserCog,
  Receipt,
  WalletCards,
  HandCoins,
  Bot,
  TrendingUp,
  Star,
  Pin,
  PinOff,
  ExternalLink,
  LucideIcon,
} from 'lucide-react';
import { WorkspaceTab, NavItemConfig } from './types';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { useTheme } from '../../contexts/ThemeContext';
import { REPORT_CATEGORIES, ReportCategoryKey } from '../ReportsHubView';
import {
  FAVORITES_CHANGED_EVENT,
  FavoriteMenuId,
  dispatchFavoriteToast,
  loadFavoriteMenus,
  toggleFavoriteMenu,
} from '../../utils/favoriteMenus';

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

interface NavVisualStyle {
  idleIconWrap: string;
  activeIconWrap: string;
  activeButton: string;
}

const DEFAULT_ICON_STYLE: NavVisualStyle = {
  idleIconWrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  activeIconWrap: 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900',
  activeButton:
    'bg-white dark:bg-slate-900 text-slate-950 dark:text-white border-slate-300/90 dark:border-slate-700 shadow-xs',
};

const NAV_ITEM_VISUALS: Partial<Record<WorkspaceTab, NavVisualStyle>> = {
  DASHBOARD: {
    idleIconWrap: 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-300',
    activeIconWrap: 'bg-sky-600 text-white dark:bg-sky-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-sky-950 dark:text-white border-sky-300 dark:border-sky-700 shadow-xs',
  },
  SMART_AGENT: {
    idleIconWrap: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300',
    activeIconWrap: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-teal-950 dark:text-white border-teal-300 dark:border-teal-700 shadow-xs',
  },
  SALES_PERFORMANCE: {
    idleIconWrap: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/50 dark:text-cyan-300',
    activeIconWrap: 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-cyan-950 dark:text-white border-cyan-300 dark:border-cyan-700 shadow-xs',
  },
  INSTALLATION: {
    idleIconWrap: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/50 dark:text-cyan-300',
    activeIconWrap: 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-cyan-950 dark:text-white border-cyan-300 dark:border-cyan-700 shadow-xs',
  },
  SALES: {
    idleIconWrap: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300',
    activeIconWrap: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-emerald-950 dark:text-white border-emerald-300 dark:border-emerald-700 shadow-xs',
  },
  MEHREGAN_DEDICATED_INVOICE: {
    idleIconWrap: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300',
    activeIconWrap: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-teal-950 dark:text-white border-teal-300 dark:border-teal-700 shadow-xs',
  },
  PURCHASES: {
    idleIconWrap: 'bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-300',
    activeIconWrap: 'bg-green-600 text-white dark:bg-green-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-green-950 dark:text-white border-green-300 dark:border-green-700 shadow-xs',
  },
  INVENTORY: {
    idleIconWrap: 'bg-emerald-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300',
    activeIconWrap: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-teal-950 dark:text-white border-teal-300 dark:border-teal-700 shadow-xs',
  },
  PARTIES: {
    idleIconWrap: 'bg-lime-100 text-emerald-700 dark:bg-lime-900/40 dark:text-lime-300',
    activeIconWrap: 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-emerald-950 dark:text-white border-emerald-300 dark:border-emerald-700 shadow-xs',
  },
  TREASURY: {
    idleIconWrap: 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-300',
    activeIconWrap: 'bg-amber-600 text-white dark:bg-amber-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-amber-950 dark:text-white border-amber-300 dark:border-amber-700 shadow-xs',
  },
  EXPENSES_INCOMES: {
    idleIconWrap: 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300',
    activeIconWrap: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-rose-950 dark:text-white border-rose-300 dark:border-rose-700 shadow-xs',
  },
  BANKS_CASH_REPORT: {
    idleIconWrap: 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-300',
    activeIconWrap: 'bg-sky-600 text-white dark:bg-sky-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-sky-950 dark:text-white border-sky-300 dark:border-sky-700 shadow-xs',
  },
  LOANS: {
    idleIconWrap: 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300',
    activeIconWrap: 'bg-violet-600 text-white dark:bg-violet-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-violet-950 dark:text-white border-violet-300 dark:border-violet-700 shadow-xs',
  },
  SHAREHOLDERS: {
    idleIconWrap: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300',
    activeIconWrap: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-indigo-950 dark:text-white border-indigo-300 dark:border-indigo-700 shadow-xs',
  },
  ACCOUNTING: {
    idleIconWrap: 'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-300',
    activeIconWrap: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-orange-950 dark:text-white border-orange-300 dark:border-orange-700 shadow-xs',
  },
  GOLD_DUAL_LEDGER: {
    idleIconWrap: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300',
    activeIconWrap: 'bg-yellow-600 text-white dark:bg-yellow-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-yellow-950 dark:text-white border-yellow-300 dark:border-yellow-700 shadow-xs',
  },
  SERVICES_CONTRACTING: {
    idleIconWrap: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300',
    activeIconWrap: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-indigo-950 dark:text-white border-indigo-300 dark:border-indigo-700 shadow-xs',
  },
  RESTAURANT_CAFE: {
    idleIconWrap: 'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-300',
    activeIconWrap: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-orange-950 dark:text-white border-orange-300 dark:border-orange-700 shadow-xs',
  },
  WHOLESALE_DISTRIBUTION: {
    idleIconWrap: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300',
    activeIconWrap: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-teal-950 dark:text-white border-teal-300 dark:border-teal-700 shadow-xs',
  },
  MOBILE_ELECTRONICS: {
    idleIconWrap: 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-300',
    activeIconWrap: 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-blue-950 dark:text-white border-blue-300 dark:border-blue-700 shadow-xs',
  },
  BUSINESS_FEATURES_HUB: {
    idleIconWrap: 'bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-900/50 dark:text-fuchsia-300',
    activeIconWrap: 'bg-fuchsia-600 text-white dark:bg-fuchsia-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-fuchsia-950 dark:text-white border-fuchsia-300 dark:border-fuchsia-700 shadow-xs',
  },
  SETTINGS_HEALTH: {
    idleIconWrap: 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-300',
    activeIconWrap: 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-blue-950 dark:text-white border-blue-300 dark:border-blue-700 shadow-xs',
  },
  USERS: {
    idleIconWrap: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/50 dark:text-cyan-300',
    activeIconWrap: 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-cyan-950 dark:text-white border-cyan-300 dark:border-cyan-700 shadow-xs',
  },
  RBAC: {
    idleIconWrap: 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300',
    activeIconWrap: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-rose-950 dark:text-white border-rose-300 dark:border-rose-700 shadow-xs',
  },
  AUDIT: {
    idleIconWrap: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
    activeIconWrap: 'bg-amber-600 text-white dark:bg-amber-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-amber-950 dark:text-white border-amber-300 dark:border-amber-700 shadow-xs',
  },
  DEPLOYMENT: {
    idleIconWrap: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300',
    activeIconWrap: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
    activeButton:
      'bg-white dark:bg-slate-900 text-indigo-950 dark:text-white border-indigo-300 dark:border-indigo-700 shadow-xs',
  },
};

const REPORT_CATEGORY_COLORS: Record<ReportCategoryKey, { idle: string; active: string }> = {
  PROFIT_LOSS: {
    idle: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300',
    active: 'bg-emerald-600 text-white',
  },
  SALES: {
    idle: 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-300',
    active: 'bg-sky-600 text-white',
  },
  PURCHASES: {
    idle: 'bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-300',
    active: 'bg-green-600 text-white',
  },
  INVENTORY: {
    idle: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300',
    active: 'bg-teal-600 text-white',
  },
  PARTIES: {
    idle: 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-300',
    active: 'bg-blue-600 text-white',
  },
  TREASURY: {
    idle: 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-300',
    active: 'bg-amber-600 text-white',
  },
  EXPENSES_INCOMES: {
    idle: 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300',
    active: 'bg-rose-600 text-white',
  },
  PROJECTS_ACCOUNTING: {
    idle: 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300',
    active: 'bg-violet-600 text-white',
  },
  DEAD_STOCK_PROFIT: {
    idle: 'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-300',
    active: 'bg-orange-600 text-white',
  },
};

const GROUP_THEME: Record<
  string,
  {
    containerClass: string;
    headerClass: string;
    hoverItemClass: string;
  }
> = {
  CORE: {
    containerClass:
      'bg-sky-50/90 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/45',
    headerClass: 'text-sky-800 dark:text-sky-300',
    hoverItemClass: 'hover:bg-white/80 dark:hover:bg-slate-900/60',
  },
  COMMERCE: {
    containerClass:
      'bg-emerald-50/95 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-800/50',
    headerClass: 'text-emerald-800 dark:text-emerald-300',
    hoverItemClass: 'hover:bg-white/85 dark:hover:bg-slate-900/60',
  },
  FINANCE: {
    containerClass:
      'bg-amber-50/90 dark:bg-amber-950/25 border border-amber-200/85 dark:border-amber-800/45',
    headerClass: 'text-amber-800 dark:text-amber-300',
    hoverItemClass: 'hover:bg-white/85 dark:hover:bg-slate-900/60',
  },
  INDUSTRY: {
    containerClass:
      'bg-indigo-50/85 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/45',
    headerClass: 'text-indigo-800 dark:text-indigo-300',
    hoverItemClass: 'hover:bg-white/85 dark:hover:bg-slate-900/60',
  },
  REPORTS: {
    containerClass:
      'bg-violet-50/90 dark:bg-violet-950/25 border border-violet-200/85 dark:border-violet-800/45',
    headerClass: 'text-violet-800 dark:text-violet-300',
    hoverItemClass: 'hover:bg-white/85 dark:hover:bg-slate-900/60',
  },
  SYSTEM: {
    containerClass:
      'bg-slate-100/90 dark:bg-slate-800/45 border border-slate-200/90 dark:border-slate-700/60',
    headerClass: 'text-slate-700 dark:text-slate-300',
    hoverItemClass: 'hover:bg-white/85 dark:hover:bg-slate-900/60',
  },
};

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
  // Folded (collapsed) by default so user expands Reports only when needed
  const [reportsMenuOpen, setReportsMenuOpen] = React.useState<boolean>(false);

  const activeUser = foundationData?.activeUser;

  // Favorite daily menus state & right-click context menu
  const [favoriteIds, setFavoriteIds] = React.useState<FavoriteMenuId[]>(() =>
    loadFavoriteMenus(activeUser?.id),
  );
  const [ctxMenu, setCtxMenu] = React.useState<{
    x: number;
    y: number;
    id: FavoriteMenuId;
    titleFa: string;
    tab?: WorkspaceTab;
    reportCategory?: ReportCategoryKey;
  } | null>(null);
  const [sidebarToast, setSidebarToast] = React.useState<{
    messageFa: string;
    added: boolean;
  } | null>(null);
  const sidebarToastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    setFavoriteIds(loadFavoriteMenus(activeUser?.id));
    const syncFavorites = () => setFavoriteIds(loadFavoriteMenus(activeUser?.id));
    window.addEventListener(FAVORITES_CHANGED_EVENT, syncFavorites);
    return () => window.removeEventListener(FAVORITES_CHANGED_EVENT, syncFavorites);
  }, [activeUser?.id]);

  React.useEffect(() => {
    if (!ctxMenu) return;
    const closeMenu = () => setCtxMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCtxMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [ctxMenu]);

  React.useEffect(() => {
    return () => {
      if (sidebarToastTimerRef.current) clearTimeout(sidebarToastTimerRef.current);
    };
  }, []);

  const openSidebarContextMenu = React.useCallback(
    (
      e: React.MouseEvent,
      payload: {
        id: FavoriteMenuId;
        titleFa: string;
        tab?: WorkspaceTab;
        reportCategory?: ReportCategoryKey;
      },
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const menuW = 244;
      const menuH = 148;
      const x = Math.max(8, Math.min(e.clientX, window.innerWidth - menuW - 8));
      const y = Math.max(8, Math.min(e.clientY, window.innerHeight - menuH - 8));
      setCtxMenu({ x, y, ...payload });
    },
    [],
  );

  const handleToggleFavoriteFromSidebar = React.useCallback(
    (id: FavoriteMenuId, titleFa: string) => {
      const { ids, added } = toggleFavoriteMenu(id, activeUser?.id);
      setFavoriteIds(ids);
      const messageFa = added
        ? `«${titleFa}» به کارهای پرتکرار داشبورد اضافه شد`
        : `«${titleFa}» از کارهای پرتکرار داشبورد حذف شد`;
      dispatchFavoriteToast(messageFa, added);
      if (activeTab !== 'DASHBOARD') {
        setSidebarToast({ messageFa, added });
        if (sidebarToastTimerRef.current) clearTimeout(sidebarToastTimerRef.current);
        sidebarToastTimerRef.current = setTimeout(() => setSidebarToast(null), 2600);
      }
      setCtxMenu(null);
    },
    [activeUser?.id, activeTab],
  );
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
    GOLD_JEWELRY: { id: 'GOLD_DUAL_LEDGER', badgeFa: 'صنف طلا' },
    CCTV_SECURITY: { id: 'INSTALLATION', badgeFa: 'صنف نظارت' },
    MOBILE_ELECTRONICS: { id: 'MOBILE_ELECTRONICS', badgeFa: 'صنف موبایل' },
    WHOLESALE_DISTRIBUTION: { id: 'WHOLESALE_DISTRIBUTION', badgeFa: 'صنف پخش' },
    SERVICES_CONTRACTING: { id: 'SERVICES_CONTRACTING', badgeFa: 'صنف خدمات' },
    RESTAURANT_CAFE: { id: 'RESTAURANT_CAFE', badgeFa: 'صنف رستوران' },
    SUPERMARKET_GROCERY: { id: 'SALES', badgeFa: 'صنف سوپرمارکت' },
    RETAIL_GENERAL: { id: 'SALES', badgeFa: 'صنف فروشگاه' },
  };

  const defaultPrimaryConfig = primaryModuleMap[profileCode] || primaryModuleMap.CCTV_SECURITY;
  const defaultPrimaryTabId = defaultPrimaryConfig.id;
  const primaryThemeColor = industryProfile?.theme?.primaryColor || accentConfig.hex;

  // Keep the primary module slot fixed to the active industry profile so clicking
  // other sidebar modules (such as SERVICES_CONTRACTING) never swaps labels or slots.
  const effectivePrimaryTabId: WorkspaceTab = defaultPrimaryTabId;

  const industryItemLookup: Record<string, NavItemConfig> = {
    GOLD_DUAL_LEDGER: {
      id: 'GOLD_DUAL_LEDGER',
      titleFa: 'کاردکس طلا و ریال',
      shortTitleFa: 'صنف طلا',
      icon: Scale,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    INSTALLATION: {
      id: 'INSTALLATION',
      titleFa: uiLabels.installationTabTitleFa || 'خدمات و پروژه‌های نصب',
      shortTitleFa: 'نصب و خدمات',
      icon: Wrench,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    RESTAURANT_CAFE: {
      id: 'RESTAURANT_CAFE',
      titleFa: 'رستوران و کافی‌شاپ',
      shortTitleFa: 'رستوران',
      icon: UtensilsCrossed,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    WHOLESALE_DISTRIBUTION: {
      id: 'WHOLESALE_DISTRIBUTION',
      titleFa: 'پخش مویرگی و عمده‌فروشی',
      shortTitleFa: 'پخش عمده',
      icon: Truck,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    MOBILE_ELECTRONICS: {
      id: 'MOBILE_ELECTRONICS',
      titleFa: 'موبایل و تجهیزات دیجیتال',
      shortTitleFa: 'موبایل',
      icon: Smartphone,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    SERVICES_CONTRACTING: {
      id: 'SERVICES_CONTRACTING',
      titleFa: 'سفارشات خدمات و تیکت کار',
      shortTitleFa: 'سفارش خدمات',
      icon: ClipboardList,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
    },
    SALES: {
      id: 'SALES',
      titleFa: uiLabels.salesTabTitleFa || 'فروش و فاکتورها',
      shortTitleFa: 'فروش',
      icon: ShoppingCart,
      group: 'CORE',
      visible: true,
      badgeFa: 'اصلی',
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
    {
      id: 'SMART_AGENT',
      titleFa: 'ایجنت هوشمند',
      shortTitleFa: 'ایجنت',
      icon: Bot,
      group: 'CORE',
      visible: true,
      badgeFa: 'جدید',
    },
  ];

  const primaryModuleItem = industryItemLookup[defaultPrimaryTabId];
  if (primaryModuleItem) {
    coreItems.push({
      ...primaryModuleItem,
      isPrimaryModule: true,
    });
  }

  // Ordered by daily workflow frequency & operational priority:
  // 1. Core (Dashboard + Active Industry Primary Module)
  // 2. Commerce & Inventory (Sales -> Mehregan Dedicated Invoice -> Purchases -> Inventory -> Parties) [Light Green]
  // 3. Finance & Treasury (Treasury -> Accounting -> Gold Ledger) [Warm Amber]
  // 4. Specialized Industry Services & Extensions [Soft Indigo]
  // 5. Reports Hub (Folded Accordion) [Soft Violet]
  // 6. System Governance & Settings [Cool Slate]
  const navGroups: {
    id: string;
    titleFa: string;
    items: NavItemConfig[];
  }[] = [
    {
      id: 'CORE',
      titleFa: 'پیشخوان و عملیات اصلی',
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
          id: 'SALES_PERFORMANCE',
          titleFa: 'عملکرد کاربران و فروش',
          shortTitleFa: 'عملکرد فروش',
          icon: TrendingUp,
          group: 'COMMERCE',
          visible: !activeUser?.assignedRoles?.includes('GUEST'),
        },
        {
          id: 'MEHREGAN_DEDICATED_INVOICE',
          titleFa: 'فاکتور اختصاصی مهرگان',
          shortTitleFa: 'فاکتور مهرگان',
          icon: FileCheck2,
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
          icon: Warehouse,
          group: 'COMMERCE',
          visible: true,
        },
        {
          id: 'PARTIES',
          titleFa: uiLabels.partiesTabTitleFa || 'اشخاص و مشتریان',
          shortTitleFa: 'اشخاص',
          icon: UsersRound,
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
          id: 'BANKS_CASH_REPORT',
          titleFa: 'موجودی بانک‌ها و صندوق‌ها',
          shortTitleFa: 'بانک و صندوق',
          icon: WalletCards,
          group: 'FINANCE',
          visible: true,
        },
        {
          id: 'EXPENSES_INCOMES',
          titleFa: 'ثبت هزینه و درآمد',
          shortTitleFa: 'هزینه و درآمد',
          icon: Receipt,
          group: 'FINANCE',
          visible: true,
        },
        {
          id: 'LOANS',
          titleFa: 'مدیریت وام‌ها و اقساط',
          shortTitleFa: 'وام‌ها',
          icon: HandCoins,
          group: 'FINANCE',
          visible: true,
        },
        {
          id: 'SHAREHOLDERS',
          titleFa: 'سهامداران و سود ماهانه',
          shortTitleFa: 'سهامداران',
          icon: PieChart,
          group: 'FINANCE',
          visible: true,
        },
        {
          id: 'ACCOUNTING',
          titleFa: 'حسابداری دوبل و دفاتر',
          shortTitleFa: 'حسابداری',
          icon: BookOpenCheck,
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
      titleFa: 'خدمات تخصصی و امکانات',
      items: [
        {
          id: 'SERVICES_CONTRACTING',
          titleFa: 'سفارشات خدمات و تیکت کار',
          shortTitleFa: 'سفارش خدمات',
          icon: ClipboardList,
          group: 'INDUSTRY',
          visible:
            effectivePrimaryTabId !== 'SERVICES_CONTRACTING' &&
            (features.enableInstallationServices ||
              profileCode === 'SERVICES_CONTRACTING' ||
              profileCode === 'CCTV_SECURITY' ||
              activeTab === 'SERVICES_CONTRACTING'),
        },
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
          id: 'BUSINESS_FEATURES_HUB',
          titleFa: 'مرکز امکانات و افزونه‌ها',
          shortTitleFa: 'امکانات',
          icon: Boxes,
          group: 'INDUSTRY',
          visible: true,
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
          icon: Settings2,
          group: 'SYSTEM',
          visible: true,
        },
        {
          id: 'USERS',
          titleFa: 'مدیریت کاربران',
          shortTitleFa: 'کاربران',
          icon: UserCog,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'USERS',
        },
        {
          id: 'RBAC',
          titleFa: 'نقش‌ها و ماتریس دسترسی',
          shortTitleFa: 'مجوزها',
          icon: ShieldCheck,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'RBAC',
        },
        {
          id: 'AUDIT',
          titleFa: 'لاگ رویدادها و ممیزی',
          shortTitleFa: 'لاگ',
          icon: ScrollText,
          group: 'SYSTEM',
          visible: isAdminOrManager || activeTab === 'AUDIT',
        },
        {
          id: 'DEPLOYMENT',
          titleFa: 'استقرار و زیرساخت شبکه',
          shortTitleFa: 'استقرار',
          icon: ServerCog,
          group: 'SYSTEM',
          visible: true,
        },
      ],
    },
  ];

  const reportsTheme = GROUP_THEME.REPORTS;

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
              <span className="font-heading font-black text-xs text-slate-900 dark:text-white block truncate tracking-tight">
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

      {/* Navigation Groups List (Color-separated modular sections) */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800 py-3 px-2.5 space-y-2.5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => item.visible !== false);
          if (visibleItems.length === 0) return null;
          const groupStyle = GROUP_THEME[group.id] || GROUP_THEME.SYSTEM;

          return (
            <React.Fragment key={group.id}>
              <div
                className={`rounded-2xl p-1.5 space-y-1 transition-colors ${groupStyle.containerClass}`}
              >
                {!collapsed && (
                  <div
                    className={`font-heading px-2 pt-0.5 pb-1 text-[10px] font-black tracking-tight flex items-center justify-between ${groupStyle.headerClass}`}
                  >
                    <span>{group.titleFa}</span>
                  </div>
                )}

                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon as LucideIcon;
                    const isActive = activeTab === item.id;
                    const isPrimaryModule = item.isPrimaryModule || item.id === effectivePrimaryTabId;
                    const visual = NAV_ITEM_VISUALS[item.id] || DEFAULT_ICON_STYLE;
                    const isPinnedFavorite = favoriteIds.includes(item.id);

                    return (
                      <div key={item.id} className="relative group">
                        <button
                          type="button"
                          onClick={() => onNavigateTab(item.id)}
                          onContextMenu={(e) =>
                            openSidebarContextMenu(e, {
                              id: item.id,
                              titleFa: item.titleFa,
                              tab: item.id,
                            })
                          }
                          title={
                            isPinnedFavorite
                              ? `${item.titleFa} (سنجاق‌شده به داشبورد — راست‌کلیک برای مدیریت)`
                              : `${item.titleFa} (راست‌کلیک برای افزودن به کارهای پرتکرار داشبورد)`
                          }
                          className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-xs transition-all cursor-pointer text-right border ${
                            isActive
                              ? `${visual.activeButton} font-black`
                              : isPrimaryModule
                              ? 'bg-white/75 dark:bg-slate-900/60 border-sky-300/70 dark:border-sky-800/60 text-slate-900 dark:text-white font-extrabold hover:bg-white dark:hover:bg-slate-900'
                              : `border-transparent text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white ${groupStyle.hoverItemClass} font-semibold`
                          } ${collapsed ? 'justify-center px-0 py-1.5' : ''}`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                              isActive ? `${visual.activeIconWrap} shadow-xs` : visual.idleIconWrap
                            }`}
                          >
                            <Icon className="w-4 h-4 stroke-[2.2]" />
                          </span>

                          {!collapsed && (
                            <div className="flex-1 flex items-center justify-between gap-1.5 min-w-0">
                              <span
                                className={`truncate ${
                                  isPrimaryModule || isActive
                                    ? 'font-black text-slate-900 dark:text-white'
                                    : ''
                                }`}
                              >
                                {item.titleFa}
                              </span>
                              <span className="flex items-center gap-1 shrink-0">
                                {isPinnedFavorite && item.id !== 'DASHBOARD' && (
                                  <Star
                                    className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0"
                                    aria-label="سنجاق‌شده در کارهای پرتکرار داشبورد"
                                  />
                                )}
                                {item.badgeFa && (
                                  <span
                                    style={{ color: primaryThemeColor }}
                                    className="text-[10px] font-extrabold shrink-0"
                                  >
                                    {item.badgeFa}
                                  </span>
                                )}
                              </span>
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

              {/* Folded (Collapsible) Reports Menu docked right after INDUSTRY & before SYSTEM */}
              {group.id === 'INDUSTRY' && (
                <div
                  className={`rounded-2xl p-1.5 space-y-1 transition-colors ${reportsTheme.containerClass}`}
                >
                  {!collapsed ? (
                    <button
                      type="button"
                      onClick={() => setReportsMenuOpen((prev) => !prev)}
                      aria-expanded={reportsMenuOpen}
                      className={`w-full px-2 py-1.5 rounded-xl text-xs font-black flex items-center justify-between cursor-pointer transition-colors ${reportsTheme.headerClass} ${reportsTheme.hoverItemClass}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'REPORTS_HUB'
                              ? 'bg-violet-600 text-white shadow-xs'
                              : 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300'
                          }`}
                        >
                          <PieChart className="w-4 h-4 stroke-[2.2]" />
                        </span>
                        <span className="font-heading truncate">گزارش‌های جامع</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold text-violet-600/80 dark:text-violet-300/80 tabular-nums">
                          {REPORT_CATEGORIES.length.toLocaleString('fa-IR')} مورد
                        </span>
                        {reportsMenuOpen ? (
                          <ChevronUp className="w-4 h-4 text-violet-600 dark:text-violet-300" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-violet-600 dark:text-violet-300" />
                        )}
                      </span>
                    </button>
                  ) : (
                    <div className="relative group">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('REPORTS_HUB')}
                        className={`w-full flex items-center justify-center py-1.5 rounded-xl text-xs transition-all cursor-pointer border ${
                          activeTab === 'REPORTS_HUB'
                            ? 'bg-white dark:bg-slate-900 border-violet-300 dark:border-violet-700 shadow-xs'
                            : `border-transparent ${reportsTheme.hoverItemClass}`
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'REPORTS_HUB'
                              ? 'bg-violet-600 text-white shadow-xs'
                              : 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300'
                          }`}
                        >
                          <PieChart className="w-4 h-4 stroke-[2.2]" />
                        </span>
                      </button>
                      <div className="fixed right-[80px] hidden group-hover:flex items-center z-50 pointer-events-none">
                        <div className="bg-slate-900 text-white border border-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl shadow-xl whitespace-nowrap">
                          <span>مرکز گزارش‌های جامع</span>
                          <span className="text-[10px] text-violet-300 block font-normal">
                            فروش، خرید، انبار، اشخاص، خزانه، سود و زیان
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {!collapsed && reportsMenuOpen && (
                    <div className="space-y-1 pt-1">
                      {REPORT_CATEGORIES.map((cat) => {
                        const CatIcon = cat.icon;
                        const isReportActive =
                          activeTab === 'REPORTS_HUB' && activeReportCategory === cat.key;
                        const catColors = REPORT_CATEGORY_COLORS[cat.key];
                        const reportFavId = `REPORT:${cat.key}` as FavoriteMenuId;
                        const isReportPinned = favoriteIds.includes(reportFavId);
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
                            onContextMenu={(e) =>
                              openSidebarContextMenu(e, {
                                id: reportFavId,
                                titleFa: `گزارش ${cat.shortTitleFa}`,
                                reportCategory: cat.key,
                              })
                            }
                            title={
                              isReportPinned
                                ? `گزارش ${cat.shortTitleFa} (سنجاق‌شده به داشبورد — راست‌کلیک برای مدیریت)`
                                : `گزارش ${cat.shortTitleFa} (راست‌کلیک برای افزودن به کارهای پرتکرار داشبورد)`
                            }
                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-xs transition-all cursor-pointer text-right border ${
                              isReportActive
                                ? 'bg-white dark:bg-slate-900 text-violet-950 dark:text-white font-black border-violet-300 dark:border-violet-700 shadow-xs'
                                : `border-transparent text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white ${reportsTheme.hoverItemClass} font-semibold`
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                isReportActive ? `${catColors.active} shadow-2xs` : catColors.idle
                              }`}
                            >
                              <CatIcon className="w-3.5 h-3.5 stroke-[2.2]" />
                            </span>
                            <span className="truncate flex-1">{cat.shortTitleFa}</span>
                            {isReportPinned && (
                              <Star
                                className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0"
                                aria-label="سنجاق‌شده در کارهای پرتکرار داشبورد"
                              />
                            )}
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
      {/* Floating Right-Click Context Menu */}
      {ctxMenu && (
        <div
          dir="rtl"
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          className="fav-menu-in fixed z-[120] w-[244px] rounded-2xl bg-white/95 dark:bg-stone-900/95 backdrop-blur-xl border border-amber-200/90 dark:border-amber-800/70 shadow-2xl shadow-amber-900/15 dark:shadow-black/50 p-1.5 text-xs"
        >
          <div className="px-2.5 py-1.5 border-b border-amber-100 dark:border-stone-800 mb-1 flex items-center justify-between gap-2">
            <span className="font-black text-stone-900 dark:text-amber-50 truncate">
              {ctxMenu.titleFa}
            </span>
            {favoriteIds.includes(ctxMenu.id) && (
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (ctxMenu.reportCategory) {
                if (onOpenReport) {
                  onOpenReport(ctxMenu.reportCategory);
                } else {
                  onNavigateTab('REPORTS_HUB');
                }
              } else if (ctxMenu.tab) {
                onNavigateTab(ctxMenu.tab);
              }
              setCtxMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-stone-800 font-bold cursor-pointer transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>باز کردن منو</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleToggleFavoriteFromSidebar(ctxMenu.id, ctxMenu.titleFa)}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl font-black cursor-pointer transition-colors ${
              favoriteIds.includes(ctxMenu.id)
                ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                : 'text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
            }`}
          >
            {favoriteIds.includes(ctxMenu.id) ? (
              <>
                <PinOff className="w-3.5 h-3.5 shrink-0" />
                <span>حذف از کارهای پرتکرار داشبورد</span>
              </>
            ) : (
              <>
                <Pin className="w-3.5 h-3.5 shrink-0" />
                <span>افزودن به کارهای پرتکرار داشبورد</span>
              </>
            )}
          </button>

          {activeTab !== 'DASHBOARD' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onNavigateTab('DASHBOARD');
                setCtxMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold cursor-pointer transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>رفتن به داشبورد</span>
            </button>
          )}
        </div>
      )}

      {/* Non-blocking Toast Feedback when outside Dashboard */}
      {sidebarToast && activeTab !== 'DASHBOARD' && (
        <div
          dir="rtl"
          role="status"
          className="fav-menu-in fixed bottom-5 left-1/2 -translate-x-1/2 z-[130] px-4 py-2.5 rounded-2xl shadow-2xl border backdrop-blur-md flex items-center gap-2 text-xs font-black bg-stone-900/95 text-amber-50 border-amber-500/40 dark:bg-amber-50/95 dark:text-stone-900 dark:border-amber-400"
        >
          <Star
            className={`w-4 h-4 shrink-0 ${
              sidebarToast.added
                ? 'text-amber-400 fill-amber-400 dark:text-orange-500 dark:fill-orange-500'
                : 'text-rose-400 dark:text-rose-600'
            }`}
          />
          <span>{sidebarToast.messageFa}</span>
        </div>
      )}
    </aside>
  );
};
