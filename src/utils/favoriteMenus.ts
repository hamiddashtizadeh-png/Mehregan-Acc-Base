import {
  LayoutDashboard,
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
  FileCheck2,
  PieChart,
  ClipboardList,
  UserCog,
  Receipt,
  WalletCards,
  HandCoins,
  Bot,
  TrendingUp,
  Boxes,
  BarChart3,
  LucideIcon,
} from 'lucide-react';
import type { WorkspaceTab } from '../components/layout/types';
import type { ReportCategoryKey } from '../components/ReportsHubView';

export type FavoriteMenuId = WorkspaceTab | `REPORT:${ReportCategoryKey}`;

export interface FavoriteMenuCatalogEntry {
  id: FavoriteMenuId;
  titleFa: string;
  subtitleFa: string;
  icon: LucideIcon;
  // Warm modern luxury palette (light + dark harmonious gradients)
  iconGradient: string;
  iconGlowShadow: string;
  tileHoverBorder: string;
  tileHoverTint: string;
  accentText: string;
}

const STORAGE_PREFIX = 'mehregan_favorite_menus_v1_';
export const FAVORITES_CHANGED_EVENT = 'mehregan_favorites_changed';

export const DEFAULT_FAVORITE_MENUS: FavoriteMenuId[] = [
  'SALES',
  'PURCHASES',
  'TREASURY',
  'INVENTORY',
  'PARTIES',
  'EXPENSES_INCOMES',
  'BANKS_CASH_REPORT',
  'SMART_AGENT',
];

export const FAVORITE_MENU_CATALOG: Record<string, FavoriteMenuCatalogEntry> = {
  SALES: {
    id: 'SALES',
    titleFa: 'فروش و فاکتورها',
    subtitleFa: 'صدور سریع فاکتور و پیش‌فاکتور',
    icon: ShoppingCart,
    iconGradient: 'from-amber-500 via-orange-500 to-rose-500',
    iconGlowShadow: 'shadow-orange-500/35 dark:shadow-orange-500/25',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/70 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  PURCHASES: {
    id: 'PURCHASES',
    titleFa: 'خرید و تدارکات',
    subtitleFa: 'ثبت فاکتور خرید و تأمین کالا',
    icon: ShoppingBag,
    iconGradient: 'from-orange-500 via-amber-500 to-yellow-500',
    iconGlowShadow: 'shadow-amber-500/35 dark:shadow-amber-500/25',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/70 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
  TREASURY: {
    id: 'TREASURY',
    titleFa: 'دریافت، پرداخت و چک',
    subtitleFa: 'عملیات خزانه و مدیریت چک‌ها',
    icon: Landmark,
    iconGradient: 'from-rose-500 via-orange-500 to-amber-500',
    iconGlowShadow: 'shadow-rose-500/35 dark:shadow-rose-500/25',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/70 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  INVENTORY: {
    id: 'INVENTORY',
    titleFa: 'موجودی کالا و انبار',
    subtitleFa: 'کاردکس، ورود و خروج انبار',
    icon: Warehouse,
    iconGradient: 'from-amber-600 via-orange-500 to-amber-400',
    iconGlowShadow: 'shadow-amber-600/35 dark:shadow-amber-500/25',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/70 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-800 dark:text-amber-300',
  },
  PARTIES: {
    id: 'PARTIES',
    titleFa: 'اشخاص و مشتریان',
    subtitleFa: 'حساب تفصیلی، بدهی و طلب',
    icon: UsersRound,
    iconGradient: 'from-red-500 via-rose-500 to-orange-400',
    iconGlowShadow: 'shadow-rose-500/30 dark:shadow-rose-500/25',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/60 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  EXPENSES_INCOMES: {
    id: 'EXPENSES_INCOMES',
    titleFa: 'هزینه و درآمد',
    subtitleFa: 'ثبت سریع مخارج روزمره',
    icon: Receipt,
    iconGradient: 'from-rose-600 via-red-500 to-amber-500',
    iconGlowShadow: 'shadow-red-500/30 dark:shadow-red-500/25',
    tileHoverBorder: 'hover:border-red-300 dark:hover:border-red-800/80',
    tileHoverTint: 'hover:bg-red-50/60 dark:hover:bg-red-950/25',
    accentText: 'text-red-700 dark:text-red-300',
  },
  BANKS_CASH_REPORT: {
    id: 'BANKS_CASH_REPORT',
    titleFa: 'موجودی بانک و صندوق',
    subtitleFa: 'نمای لحظه‌ای نقدینگی',
    icon: WalletCards,
    iconGradient: 'from-yellow-500 via-amber-500 to-orange-500',
    iconGlowShadow: 'shadow-yellow-500/35 dark:shadow-amber-500/25',
    tileHoverBorder: 'hover:border-yellow-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-yellow-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
  SMART_AGENT: {
    id: 'SMART_AGENT',
    titleFa: 'دستیار هوشمند',
    subtitleFa: 'تحلیل صوتی و اجرای دستور',
    icon: Bot,
    iconGradient: 'from-orange-500 via-amber-500 to-rose-400',
    iconGlowShadow: 'shadow-orange-500/35 dark:shadow-orange-500/25',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/70 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  SALES_PERFORMANCE: {
    id: 'SALES_PERFORMANCE',
    titleFa: 'عملکرد فروش',
    subtitleFa: 'رتبه‌بندی کاربران و فروشندگان',
    icon: TrendingUp,
    iconGradient: 'from-amber-500 via-orange-600 to-red-500',
    iconGlowShadow: 'shadow-orange-500/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  LOANS: {
    id: 'LOANS',
    titleFa: 'وام‌ها و اقساط',
    subtitleFa: 'سررسید اقساط، مضاربه و دیرکرد',
    icon: HandCoins,
    iconGradient: 'from-amber-600 via-yellow-600 to-orange-500',
    iconGlowShadow: 'shadow-amber-600/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-800 dark:text-amber-300',
  },
  SHAREHOLDERS: {
    id: 'SHAREHOLDERS',
    titleFa: 'سهامداران و سود',
    subtitleFa: 'تسهیم سود و پرداخت ماهانه',
    icon: PieChart,
    iconGradient: 'from-rose-500 via-pink-500 to-amber-400',
    iconGlowShadow: 'shadow-rose-500/30',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/60 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  ACCOUNTING: {
    id: 'ACCOUNTING',
    titleFa: 'حسابداری و دفاتر',
    subtitleFa: 'اسناد دوبل، تراز و معین',
    icon: BookOpenCheck,
    iconGradient: 'from-orange-600 via-amber-600 to-yellow-500',
    iconGlowShadow: 'shadow-orange-600/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-800 dark:text-orange-300',
  },
  REPORTS_HUB: {
    id: 'REPORTS_HUB',
    titleFa: 'گزارش‌های جامع',
    subtitleFa: 'مرکز گزارش‌های تحلیلی و سود',
    icon: BarChart3,
    iconGradient: 'from-amber-500 via-rose-500 to-orange-500',
    iconGlowShadow: 'shadow-rose-500/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  MEHREGAN_DEDICATED_INVOICE: {
    id: 'MEHREGAN_DEDICATED_INVOICE',
    titleFa: 'فاکتور اختصاصی مهرگان',
    subtitleFa: 'ثبت فاکتور تخصصی با چیدمان ویژه',
    icon: FileCheck2,
    iconGradient: 'from-amber-500 via-orange-500 to-red-400',
    iconGlowShadow: 'shadow-orange-500/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  INSTALLATION: {
    id: 'INSTALLATION',
    titleFa: 'خدمات و پروژه‌های نصب',
    subtitleFa: 'مدیریت پروژه‌ها و نصاب‌ها',
    icon: Wrench,
    iconGradient: 'from-orange-500 via-amber-500 to-orange-400',
    iconGlowShadow: 'shadow-orange-500/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  SERVICES_CONTRACTING: {
    id: 'SERVICES_CONTRACTING',
    titleFa: 'سفارشات خدمات',
    subtitleFa: 'تیکت کار و تعمیرات',
    icon: ClipboardList,
    iconGradient: 'from-amber-600 via-orange-500 to-rose-400',
    iconGlowShadow: 'shadow-amber-500/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
  GOLD_DUAL_LEDGER: {
    id: 'GOLD_DUAL_LEDGER',
    titleFa: 'کاردکس طلا و ریال',
    subtitleFa: 'معاملات وزنی و ریالی طلا',
    icon: Scale,
    iconGradient: 'from-yellow-500 via-amber-500 to-yellow-600',
    iconGlowShadow: 'shadow-yellow-500/35',
    tileHoverBorder: 'hover:border-yellow-400 dark:hover:border-yellow-700/80',
    tileHoverTint: 'hover:bg-yellow-50/70 dark:hover:bg-yellow-950/25',
    accentText: 'text-yellow-700 dark:text-yellow-300',
  },
  RESTAURANT_CAFE: {
    id: 'RESTAURANT_CAFE',
    titleFa: 'رستوران و کافی‌شاپ',
    subtitleFa: 'سفارش‌گیری، میز و آشپزخانه',
    icon: UtensilsCrossed,
    iconGradient: 'from-red-500 via-orange-500 to-amber-400',
    iconGlowShadow: 'shadow-orange-500/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  WHOLESALE_DISTRIBUTION: {
    id: 'WHOLESALE_DISTRIBUTION',
    titleFa: 'پخش مویرگی',
    subtitleFa: 'توزیع عمده و ویزیتوری',
    icon: Truck,
    iconGradient: 'from-amber-600 via-orange-600 to-amber-500',
    iconGlowShadow: 'shadow-orange-500/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  MOBILE_ELECTRONICS: {
    id: 'MOBILE_ELECTRONICS',
    titleFa: 'موبایل و دیجیتال',
    subtitleFa: 'سریال، گارانتی و تعمیرات',
    icon: Smartphone,
    iconGradient: 'from-rose-500 via-orange-500 to-amber-400',
    iconGlowShadow: 'shadow-rose-500/30',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/60 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  BUSINESS_FEATURES_HUB: {
    id: 'BUSINESS_FEATURES_HUB',
    titleFa: 'امکانات و افزونه‌ها',
    subtitleFa: 'مدیریت ماژول‌های کسب‌وکار',
    icon: Boxes,
    iconGradient: 'from-orange-500 via-rose-500 to-pink-500',
    iconGlowShadow: 'shadow-rose-500/30',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/60 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  SETTINGS_HEALTH: {
    id: 'SETTINGS_HEALTH',
    titleFa: 'تنظیمات سیستم',
    subtitleFa: 'پیکربندی، پشتیبان و سلامت',
    icon: Settings2,
    iconGradient: 'from-stone-600 via-amber-700 to-orange-600',
    iconGlowShadow: 'shadow-amber-700/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-800 dark:text-amber-300',
  },
  USERS: {
    id: 'USERS',
    titleFa: 'مدیریت کاربران',
    subtitleFa: 'حساب‌های کاربری و رمز عبور',
    icon: UserCog,
    iconGradient: 'from-orange-600 via-rose-600 to-red-500',
    iconGlowShadow: 'shadow-rose-600/30',
    tileHoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700/80',
    tileHoverTint: 'hover:bg-rose-50/60 dark:hover:bg-rose-950/25',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  RBAC: {
    id: 'RBAC',
    titleFa: 'نقش‌ها و دسترسی‌ها',
    subtitleFa: 'ماتریس مجوزهای سیستم',
    icon: ShieldCheck,
    iconGradient: 'from-red-600 via-rose-500 to-orange-500',
    iconGlowShadow: 'shadow-red-500/30',
    tileHoverBorder: 'hover:border-red-300 dark:hover:border-red-800/80',
    tileHoverTint: 'hover:bg-red-50/60 dark:hover:bg-red-950/25',
    accentText: 'text-red-700 dark:text-red-300',
  },
  AUDIT: {
    id: 'AUDIT',
    titleFa: 'لاگ رویدادها',
    subtitleFa: 'تاریخچه عملیات کاربران',
    icon: ScrollText,
    iconGradient: 'from-amber-600 via-yellow-600 to-stone-500',
    iconGlowShadow: 'shadow-amber-600/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-800 dark:text-amber-300',
  },
  DEPLOYMENT: {
    id: 'DEPLOYMENT',
    titleFa: 'استقرار و شبکه',
    subtitleFa: 'تنظیمات اتصال و پایگاه داده',
    icon: ServerCog,
    iconGradient: 'from-stone-600 via-orange-700 to-amber-600',
    iconGlowShadow: 'shadow-orange-700/30',
    tileHoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700/80',
    tileHoverTint: 'hover:bg-orange-50/60 dark:hover:bg-orange-950/25',
    accentText: 'text-orange-800 dark:text-orange-300',
  },
  DASHBOARD: {
    id: 'DASHBOARD',
    titleFa: 'داشبورد اصلی',
    subtitleFa: 'نمای کلان کسب‌وکار',
    icon: LayoutDashboard,
    iconGradient: 'from-amber-500 via-orange-500 to-yellow-500',
    iconGlowShadow: 'shadow-amber-500/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
};

export function resolveFavoriteMeta(
  id: FavoriteMenuId,
  customTitle?: string
): FavoriteMenuCatalogEntry {
  const known = FAVORITE_MENU_CATALOG[id];
  if (known) {
    return customTitle ? { ...known, titleFa: customTitle } : known;
  }
  if (id.startsWith('REPORT:')) {
    const labelMap: Record<string, string> = {
      PROFIT_LOSS: 'گزارش سود و زیان',
      SALES: 'گزارش فروش',
      PURCHASES: 'گزارش خرید',
      INVENTORY: 'گزارش انبار',
      PARTIES: 'گزارش اشخاص',
      TREASURY: 'گزارش خزانه',
      EXPENSES_INCOMES: 'گزارش هزینه و درآمد',
      PROJECTS_ACCOUNTING: 'گزارش پروژه و حسابداری',
      DEAD_STOCK_PROFIT: 'کالای راکد و سودآوری',
    };
    const key = id.replace('REPORT:', '');
    return {
      id,
      titleFa: customTitle || labelMap[key] || 'گزارش تحلیلی',
      subtitleFa: 'گزارش سریع مرکز گزارش‌ها',
      icon: BarChart3,
      iconGradient: 'from-rose-500 via-amber-500 to-orange-500',
      iconGlowShadow: 'shadow-orange-500/30',
      tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
      tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
      accentText: 'text-orange-700 dark:text-orange-300',
    };
  }
  return {
    id,
    titleFa: customTitle || id,
    subtitleFa: 'میانبر سفارشی شما',
    icon: LayoutDashboard,
    iconGradient: 'from-amber-500 via-orange-500 to-rose-500',
    iconGlowShadow: 'shadow-amber-500/30',
    tileHoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700/80',
    tileHoverTint: 'hover:bg-amber-50/60 dark:hover:bg-amber-950/25',
    accentText: 'text-amber-700 dark:text-amber-300',
  };
}

function getStorageKey(userId?: number | null): string {
  return `${STORAGE_PREFIX}${userId || 'default'}`;
}

export function loadFavoriteMenus(userId?: number | null): FavoriteMenuId[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [...DEFAULT_FAVORITE_MENUS];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is FavoriteMenuId => typeof x === 'string' && x.length > 0);
    }
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_FAVORITE_MENUS];
}

export function saveFavoriteMenus(ids: FavoriteMenuId[], userId?: number | null): void {
  const unique = Array.from(new Set(ids));
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(FAVORITES_CHANGED_EVENT, { detail: { ids: unique, userId: userId || 'default' } })
    );
  }
}

export function toggleFavoriteMenu(
  id: FavoriteMenuId,
  userId?: number | null
): { added: boolean; ids: FavoriteMenuId[] } {
  const current = loadFavoriteMenus(userId);
  const exists = current.includes(id);
  const next = exists ? current.filter((x) => x !== id) : [...current, id];
  saveFavoriteMenus(next, userId);
  return { added: !exists, ids: next };
}

export function reorderFavoriteMenus(
  fromIndex: number,
  toIndex: number,
  userId?: number | null
): FavoriteMenuId[] {
  const current = [...loadFavoriteMenus(userId)];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= current.length ||
    toIndex >= current.length ||
    fromIndex === toIndex
  ) {
    return current;
  }
  const [moved] = current.splice(fromIndex, 1);
  current.splice(toIndex, 0, moved);
  saveFavoriteMenus(current, userId);
  return current;
}

export function resetFavoriteMenus(userId?: number | null): FavoriteMenuId[] {
  saveFavoriteMenus([...DEFAULT_FAVORITE_MENUS], userId);
  return [...DEFAULT_FAVORITE_MENUS];
}

export function dispatchFavoriteToast(messageFa: string, added = true): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mehregan_favorite_toast', { detail: { messageFa, added } })
    );
  }
}
