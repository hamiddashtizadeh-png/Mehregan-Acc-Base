import React, { useState, useEffect } from 'react';
import { Zap } from 'lucide-react';
import { ERPLayoutProps, WorkspaceTab } from './types';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNavigation } from './MobileNavigation';
import { ThemeSelectorModal } from '../theme/ThemeSelectorModal';
import { QuickAccessMobileDrawer } from '../QuickAccessMobileDrawer';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from '../ui';
import { MobileHomeScreen } from '../mobile/MobileHomeScreen';
import { MobileDashboardView } from '../mobile/MobileDashboardView';
import { MobileSettingsView } from '../mobile/MobileSettingsView';
import { MobileQuickItemModal } from '../mobile/MobileQuickItemModal';
import { MobileCashReceiveModal } from '../mobile/MobileCashReceiveModal';
import { AiDocumentScanModal } from '../AiDocumentScanModal';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'mehregan_erp_sidebar_collapsed';

export const ERPLayout: React.FC<ERPLayoutProps> = ({
  activeTab,
  onNavigateTab,
  activeReportCategory,
  onOpenReport,
  foundationData,
  onRefresh,
  onOpenGlobalSearch,
  onOpenNlAction,
  onOpenActionInbox,
  urgentActionCount,
  onOpenChangePassword,
  onOpenLoginModal,
  onLogout,
  children,
}) => {
  const { isThemeModalOpen, closeThemeModal, isDark, accentConfig } = useTheme();

  // Desktop sidebar collapse state with persistence
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Mobile drawer & operations states
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isQuickOperationsOpen, setIsQuickOperationsOpen] = useState(false);
  const [isQuickItemOpen, setIsQuickItemOpen] = useState(false);
  const [isQuickCashReceiveOpen, setIsQuickCashReceiveOpen] = useState(false);
  const [isDocScanModalOpen, setIsDocScanModalOpen] = useState(false);
  const [showFullErpSettingsMobile, setShowFullErpSettingsMobile] = useState(false);

  useEffect(() => {
    if (activeTab !== 'SETTINGS_HEALTH') {
      setShowFullErpSettingsMobile(false);
    }
  }, [activeTab]);

  useEffect(() => {
    const handleOpenScanner = () => setIsDocScanModalOpen(true);
    window.addEventListener('open-ai-doc-scanner', handleOpenScanner);
    return () => {
      window.removeEventListener('open-ai-doc-scanner', handleOpenScanner);
    };
  }, []);

  const activeUser = foundationData?.activeUser;
  const isDefaultAdminPass = activeUser?.isInitialAdmin;

  return (
    <div
      dir="rtl"
      data-layout="modern-erp"
      className="min-h-screen flex flex-col font-sans transition-colors duration-200 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-cyan-500/30"
    >
      {/* 1. Desktop Fixed Sidebar (Docked to Right in RTL, hidden on mobile) */}
      <Sidebar
        activeTab={activeTab}
        onNavigateTab={onNavigateTab}
        activeReportCategory={activeReportCategory}
        onOpenReport={onOpenReport}
        foundationData={foundationData}
        urgentActionCount={urgentActionCount}
        onLogout={onLogout}
        onOpenChangePassword={onOpenChangePassword}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      {/* 2. Main Content Wrapper: Shifted left in RTL when desktop sidebar is present */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? 'md:mr-[72px]' : 'md:mr-[260px]'
        }`}
      >
        {/* Topbar Header */}
        <Topbar
          activeTab={activeTab}
          foundationData={foundationData}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          onOpenMobileMenu={() => setIsMobileDrawerOpen(true)}
          onOpenGlobalSearch={onOpenGlobalSearch}
          onOpenNlAction={onOpenNlAction}
          onOpenDocScanner={() => setIsDocScanModalOpen(true)}
          onOpenActionInbox={onOpenActionInbox}
          urgentActionCount={urgentActionCount}
          onOpenBackupSettings={() => {
            try {
              sessionStorage.setItem('mehregan_settings_subtab', 'database_admin');
            } catch {
              // ignore
            }
            setShowFullErpSettingsMobile(true);
            onNavigateTab('SETTINGS_HEALTH');
            window.dispatchEvent(
              new CustomEvent('mehregan:open-settings-tab', {
                detail: { tab: 'database_admin' },
              })
            );
          }}
          onOpenChangePassword={onOpenChangePassword}
          onOpenLoginModal={onOpenLoginModal}
          onLogout={onLogout}
        />

        {/* Initial Default Admin Password Alert Banner */}
        {isDefaultAdminPass && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 sm:px-6 py-2.5">
            <div className="w-full flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  <strong>راه‌اندازی سریع اولیه:</strong> هم‌اکنون با کاربر ادمین پیش‌فرض (
                  <span className="font-mono font-bold">admin / admin</span>) وارد شده‌اید. جهت امنیت
                  داده‌ها، لطفاً کلمه عبور را تغییر دهید.
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={onOpenChangePassword}
              >
                تغییر فوری کلمه عبور
              </Button>
            </div>
          </div>
        )}

        {/* 3. Responsive Main Viewport: Dedicated Dycato Mobile Experience on Mobile (< md) */}
        <main className="flex-1 w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-5 pb-[calc(env(safe-area-inset-bottom,0px)+5.5rem)] md:pb-6 focus:outline-none">
          {/* A. Mobile Native View (< 768px): Tailored Views */}
          <div className="block md:hidden">
            {activeTab === 'DASHBOARD' ? (
              <MobileHomeScreen
                foundationData={foundationData}
                onNavigateTab={onNavigateTab}
                onOpenQuickOperations={() => setIsQuickOperationsOpen(true)}
                onOpenActionInbox={onOpenActionInbox}
                urgentActionCount={urgentActionCount}
                onOpenChangePassword={onOpenChangePassword}
                onQuickAddItem={() => setIsQuickItemOpen(true)}
                onQuickReceiveCash={() => setIsQuickCashReceiveOpen(true)}
                onOpenDocScanner={() => setIsDocScanModalOpen(true)}
              />
            ) : activeTab === 'SETTINGS_HEALTH' && !showFullErpSettingsMobile ? (
              <MobileSettingsView
                foundationData={foundationData}
                onNavigateTab={onNavigateTab}
                onRefresh={onRefresh}
                onOpenChangePassword={onOpenChangePassword}
                onOpenFullSettings={() => setShowFullErpSettingsMobile(true)}
              />
            ) : activeTab === 'SETTINGS_HEALTH' && showFullErpSettingsMobile ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowFullErpSettingsMobile(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 min-h-[44px]"
                >
                  بازگشت به تنظیمات سریع موبایل
                </button>
                {children}
              </div>
            ) : (
              children
            )}
          </div>

          {/* B. Desktop/Tablet View (>= 768px): Standard Full Power View */}
          <div className="hidden md:block">
            {children}
          </div>
        </main>

        {/* 4. ERP Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div>
              سامانه جامع <strong>حسابداری و مدیریت سازمانی مهرگان</strong> — برنامه‌نویس و مالک فنی:{' '}
              <strong className="text-slate-800 dark:text-slate-200">حمید دشتی‌زاده</strong> (پشتیبانی:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                09171791315
              </span>
              )
            </div>
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
              Mehregan ERP Suite · Enterprise Edition · Ready
            </div>
          </div>
        </footer>
      </div>

      {/* 5. Mobile Navigation & Drawers */}
      <MobileNavigation
        activeTab={activeTab}
        onNavigateTab={onNavigateTab}
        foundationData={foundationData}
        urgentActionCount={urgentActionCount}
        onOpenActionInbox={onOpenActionInbox}
        onOpenQuickOperations={() => setIsQuickOperationsOpen(true)}
        onOpenChangePassword={onOpenChangePassword}
        onLogout={onLogout}
        isMobileDrawerOpen={isMobileDrawerOpen}
        onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
        onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
      />

      {/* Quick Access Mobile Drawer (Flyout / Bottom Sheet) */}
      <QuickAccessMobileDrawer
        isOpen={isQuickOperationsOpen}
        onClose={() => setIsQuickOperationsOpen(false)}
        onNavigate={(tab) => {
          setIsQuickOperationsOpen(false);
          if (tab === 'PROFORMA' || tab === 'QUICK_SALE' || tab === 'RETURN') {
            onNavigateTab('SALES');
          } else if (tab === 'PROJECTS' || tab === 'REQUISITION' || tab === 'INSTALLER') {
            onNavigateTab('INSTALLATION');
          } else if (tab === 'EXPENSES') {
            onNavigateTab('EXPENSES_INCOMES');
          } else if (tab === 'INSTALLMENTS') {
            onNavigateTab('LOANS');
          } else if (tab === 'CHEQUES') {
            onNavigateTab('TREASURY');
          } else if (tab === 'PROFITABILITY') {
            onNavigateTab('REPORTS_HUB');
          } else if (tab === 'JOURNAL' || tab === 'TRIAL_BALANCE') {
            onNavigateTab('ACCOUNTING');
          } else {
            onNavigateTab(tab as WorkspaceTab);
          }
        }}
        foundationData={foundationData}
        companyName={foundationData?.settings?.companyName}
      />

      {/* Quick New Item Bottom Sheet (Modal from Screenshot 3) */}
      <MobileQuickItemModal
        isOpen={isQuickItemOpen}
        onClose={() => setIsQuickItemOpen(false)}
        foundationData={foundationData}
        onRefresh={onRefresh}
      />

      {/* Quick Cash Receive Bottom Sheet (Modal from Screenshot 6) */}
      <MobileCashReceiveModal
        isOpen={isQuickCashReceiveOpen}
        onClose={() => setIsQuickCashReceiveOpen(false)}
        foundationData={foundationData}
        onRefresh={onRefresh}
        onNavigateTab={onNavigateTab}
      />

      {/* AI Document & Invoice Scanner Modal (Universal for All Profiles) */}
      <AiDocumentScanModal
        isOpen={isDocScanModalOpen}
        onClose={() => setIsDocScanModalOpen(false)}
        onSuccess={async (committedAction) => {
          await Promise.resolve(onRefresh());
          if (committedAction === 'REGISTER_PURCHASE') {
            onNavigateTab('PURCHASES');
          } else if (committedAction === 'REGISTER_SALE') {
            onNavigateTab('SALES');
          } else if (
            committedAction === 'REGISTER_EXPENSE' ||
            committedAction === 'REGISTER_PAYMENT' ||
            committedAction === 'REGISTER_RECEIPT'
          ) {
            onNavigateTab('TREASURY');
          }
        }}
        currentProfileName={foundationData?.industryProfile?.titleFa}
      />

      {/* Central Theme System Selector Modal */}
      <ThemeSelectorModal isOpen={isThemeModalOpen} onClose={closeThemeModal} />
    </div>
  );
};

