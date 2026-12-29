import React from 'react';
import { X, Layers } from 'lucide-react';
import { WorkspaceTab } from './types';

export const WORKSPACE_TAB_LABELS: Record<WorkspaceTab, string> = {
  DASHBOARD: 'داشبورد',
  SMART_AGENT: 'ایجنت هوشمند',
  SALES_PERFORMANCE: 'عملکرد فروش',
  BUSINESS_FEATURES_HUB: 'امکانات کسب‌وکار',
  REPORTS_HUB: 'مرکز گزارشات',
  SALES: 'فروش و فاکتور',
  PURCHASES: 'خرید و تأمین',
  PARTIES: 'اشخاص و حساب‌ها',
  INVENTORY: 'کالا و انبار',
  ACCOUNTING: 'حسابداری دوبل',
  TREASURY: 'خزانه‌داری و چک',
  EXPENSES_INCOMES: 'ثبت هزینه و درآمد',
  BANKS_CASH_REPORT: 'بانک‌ها و صندوق‌ها',
  LOANS: 'وام‌ها و اقساط',
  SHAREHOLDERS: 'سهامداران و سود',
  INSTALLATION: 'نصب و پروژه‌ها',
  DEPLOYMENT: 'استقرار و شبکه',
  USERS: 'کاربران',
  RBAC: 'دسترسی‌ها',
  AUDIT: 'لاگ فعالیت‌ها',
  SETTINGS_HEALTH: 'تنظیمات و پشتیبان',
  GOLD_DUAL_LEDGER: 'دفتر طلا',
  RESTAURANT_CAFE: 'رستوران و کافه',
  WHOLESALE_DISTRIBUTION: 'پخش عمده',
  MOBILE_ELECTRONICS: 'موبایل و دیجیتال',
  SERVICES_CONTRACTING: 'خدمات و پیمانکاری',
  MEHREGAN_DEDICATED_INVOICE: 'فاکتور اختصاصی',
};

interface WorkspaceTabsBarProps {
  openTabs: WorkspaceTab[];
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onCloseTab: (tab: WorkspaceTab) => void;
}

export const WorkspaceTabsBar: React.FC<WorkspaceTabsBarProps> = ({
  openTabs,
  activeTab,
  onSelectTab,
  onCloseTab,
}) => {
  if (openTabs.length <= 1) return null;

  return (
    <div
      dir="rtl"
      className="no-print hidden md:flex items-center gap-1.5 mb-3 px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-x-auto"
    >
      <div
        className="flex items-center gap-1 px-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 shrink-0 select-none"
        title="چندتب کاری هم‌زمان — اطلاعات هر تب بدون از دست رفتن حفظ می‌شود"
      >
        <Layers className="w-3.5 h-3.5" />
        <span>تب‌های باز</span>
      </div>
      <div className="flex items-center gap-1 min-w-0">
        {openTabs.map((tab) => {
          const isActive = tab === activeTab;
          const label = WORKSPACE_TAB_LABELS[tab] || tab;
          return (
            <div
              key={tab}
              onClick={() => onSelectTab(tab)}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab);
                }
              }}
              className={`group inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 border ${
                isActive
                  ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="truncate max-w-[140px]">{label}</span>
              {tab !== 'DASHBOARD' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab);
                  }}
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  title="بستن تب"
                  aria-label={`بستن تب ${label}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
