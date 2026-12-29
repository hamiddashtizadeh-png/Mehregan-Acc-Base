import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  RefreshCw,
  AlertTriangle,
  BookOpen,
  Users,
} from 'lucide-react';
import { FoundationDataResponse, PublicUser, resolveIndustryUiLabels } from './types/foundation';
import { ThemeProvider } from './contexts/ThemeContext';
import { ERPLayout, WorkspaceTab } from './components/layout';
import { LoginModal } from './components/LoginModal';
import { LoginScreen } from './components/LoginScreen';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { GlobalSearchModal, CommandPaletteActionPayload } from './components/GlobalSearchModal';
import { getAuthToken, setAuthToken, setCsrfToken, clearAllAuthTokens } from './utils/authToken';
import { showToast } from './components/ui/ToastProvider';
import { NaturalLanguageActionModal } from './components/NaturalLanguageActionModal';
import { ActionInboxView } from './components/ActionInboxView';
import { BusinessFeaturesHubView } from './components/BusinessFeaturesHubView';
import { UserManagementView } from './components/UserManagementView';
import { RbacConsoleView } from './components/RbacConsoleView';
import { AuditLogView } from './components/AuditLogView';
import { SettingsAndHealthView } from './components/SettingsAndHealthView';
import { ConnectionDeploymentView } from './components/ConnectionDeploymentView';
import { PartiesManagementView } from './components/PartiesManagementView';
import { InventoryManagementView } from './components/InventoryManagementView';
import { PurchasesManagementView } from './components/PurchasesManagementView';
import { SalesManagementView } from './components/SalesManagementView';
import { InstallationManagementView } from './components/InstallationManagementView';
import { TreasuryManagementView } from './components/TreasuryManagementView';
import { ExpensesAndIncomesView } from './components/ExpensesAndIncomesView';
import { BanksAndCashBoxesView } from './components/BanksAndCashBoxesView';
import { LoansManagementView } from './components/LoansManagementView';
import { ShareholdersManagementView } from './components/ShareholdersManagementView';
import { getDisplayCurrencyMode } from './utils/currencyUtils';
import { AccountingManagementView } from './components/AccountingManagementView';
import { DashboardView } from './components/DashboardView';
import { SmartAgentWidget } from './components/SmartAgentWidget';
import { SmartAgentHubView } from './components/SmartAgentHubView';
import { SalesPerformanceView } from './components/SalesPerformanceView';
import { VoiceAssistantWidget } from './components/VoiceAssistantWidget';
import { GoldDualLedgerView } from './components/GoldDualLedgerView';
import { RestaurantCafeManagementView } from './components/RestaurantCafeManagementView';
import { WholesaleDistributionView } from './components/WholesaleDistributionView';
import { MobileElectronicsManagementView } from './components/MobileElectronicsManagementView';
import { ServicesContractingView } from './components/ServicesContractingView';
import { InstallerPortalView } from './components/InstallerPortalView';
import { MehreganInvoiceAddonView } from './addons/mehregan-invoice/MehreganInvoiceAddonView';
import {
  ensureLocalFactoraSyncedBeforeBackup,
  writeFactoraToLocalStorage,
} from './addons/mehregan-invoice/utils/factoraStorageSync';
import { ReportsHubView, ReportCategoryKey } from './components/ReportsHubView';
import { AutoBackupScheduler } from './components/AutoBackupScheduler';
import { AutoBackupOverdueBanner, downloadQuickBackupSnapshot } from './components/layout/AutoBackupOverdueBanner';
import { WorkspaceTabsBar } from './components/layout/WorkspaceTabsBar';
import { FloatingQuickActionBar } from './components/layout/FloatingQuickActionBar';
import { PrintTemplateSettingsModal } from './components/settings/PrintTemplateSettingsModal';
import { ActionDraftsWidget } from './components/dashboard/ActionDraftsWidget';
import { ActionDraftRecord } from './types/foundation';
import { diffJalaliDays, getTodayJalali } from './utils/jalaliDate';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Button, Card } from './components/ui';
import {
  autoDiscoverDesktopServerUrl,
  formatFetchErrorMessageFa,
  getDesktopServerBaseUrl,
  isFileProtocolRuntime,
  setDesktopServerBaseUrl,
} from './utils/apiClient';
import {
  createStandaloneOfflineFoundationFallback,
  loadOfflineFoundationSnapshot,
  loadOfflineFoundationSnapshotAsync,
  saveOfflineFoundationSnapshot,
  saveOfflineFoundationSnapshotAsync,
} from './utils/offlineFoundationFallback';
import { previewOrRestoreOfflineBackup } from './utils/offlineBackupRestore';

export default function App() {
  // Industry Profiles Supported: SUPERMARKET_GROCERY, RETAIL_GENERAL, CCTV_SECURITY
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('DASHBOARD');
  const [activeReportCategory, setActiveReportCategory] = useState<ReportCategoryKey>('PROFIT_LOSS');
  const [foundationData, setFoundationData] = useState<FoundationDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [desktopServerInput, setDesktopServerInput] = useState<string>(() => getDesktopServerBaseUrl());

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isChangePassOpen, setIsChangePassOpen] = useState(false);

  // Global Search, Natural Language Actions (Gemini 3.8 Flash), and Action Inbox states
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isNlActionModalOpen, setIsNlActionModalOpen] = useState(false);
  const [isActionInboxOpen, setIsActionInboxOpen] = useState(false);
  const [isPrintTemplateModalOpen, setIsPrintTemplateModalOpen] = useState(false);
  const [isQuickDraftsModalOpen, setIsQuickDraftsModalOpen] = useState(false);
  const [nlInitialPrompt, setNlInitialPrompt] = useState('');

  // Multi-Tab Workspace: keeps visited modules mounted in DOM so active carts/forms stay intact
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>(() => {
    try {
      const raw = sessionStorage.getItem('mehregan_open_workspace_tabs_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.includes('DASHBOARD') ? parsed.slice(0, 8) : ['DASHBOARD', ...parsed.slice(0, 7)];
        }
      }
    } catch {
      // ignore
    }
    return ['DASHBOARD'];
  });

  useEffect(() => {
    setOpenTabs((prev) => {
      if (prev.includes(activeTab)) return prev;
      const next = [...prev, activeTab];
      return next.length > 8 ? ['DASHBOARD', ...next.slice(next.length - 7)] : next;
    });
  }, [activeTab]);

  useEffect(() => {
    try {
      sessionStorage.setItem('mehregan_open_workspace_tabs_v1', JSON.stringify(openTabs));
    } catch {
      // ignore
    }
  }, [openTabs]);

  const handleCloseWorkspaceTab = useCallback(
    (tabToClose: WorkspaceTab) => {
      if (tabToClose === 'DASHBOARD') return;
      setOpenTabs((prev) => {
        const idx = prev.indexOf(tabToClose);
        const next = prev.filter((t) => t !== tabToClose);
        if (activeTab === tabToClose) {
          const fallback = next[Math.max(0, idx - 1)] || 'DASHBOARD';
          setActiveTab(fallback);
        }
        return next.length > 0 ? next : ['DASHBOARD'];
      });
    },
    [activeTab]
  );

  // Global Keyboard Shortcuts: Ctrl+K (Global Search) and Ctrl+P (Print Active Tab)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        // Intercept default browser print dialog to trigger targeted print flow
        e.preventDefault();
        import('./utils/printUtils').then(({ triggerTabPrintFlow }) => {
          triggerTabPrintFlow(activeTab, foundationData);
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, foundationData]);

  // Compute urgent action count
  const urgentActionCount = useMemo(() => {
    if (!foundationData) return 0;
    let count = 0;
    foundationData.salesProformas?.forEach((p) => {
      if (p.status === 'APPROVED' || p.status === 'DRAFT') count++;
    });
    foundationData.parties?.forEach((p) => {
      if (Number(p.transactionsSummary?.netBalanceIrr || 0) < -10000000) count++;
    });
    foundationData.items?.forEach((i) => {
      if (Number(i.totalStock || 0) <= 0) count++;
    });
    foundationData.projects?.forEach((prj) => {
      if (prj.status === 'IN_PROGRESS' && !prj.installerId) count++;
    });
    const todayJalali = getTodayJalali();
    foundationData.actionDrafts?.forEach((d) => {
      if (d.status !== 'OPEN') return;
      const diff = diffJalaliDays(d.dueDateJalali, todayJalali);
      if (d.goodsHandedOver || d.priority === 'URGENT' || (diff !== null && diff > 0)) {
        count++;
      }
    });
    return count;
  }, [foundationData]);

  // Mehregan Chief Accountant Agent (AI assistant): Hidden by default, toggled via Dashboard widgets
  const [showSmartAgent, setShowSmartAgent] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mehregan_dashboard_widgets_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.smartAgent === true;
      }
    } catch {
      // fallback
    }
    return false;
  });

  useEffect(() => {
    const handleWidgetsChange = (e: Event) => {
      try {
        const customEvent = e as CustomEvent<any>;
        if (customEvent.detail && typeof customEvent.detail.smartAgent === 'boolean') {
          setShowSmartAgent(customEvent.detail.smartAgent);
          return;
        }
        const saved = localStorage.getItem('mehregan_dashboard_widgets_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          setShowSmartAgent(parsed.smartAgent === true);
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

  const fetchFoundationData = useCallback(async (retryCount = 0) => {
    try {
      setNetworkError(null);
      if (isFileProtocolRuntime() && retryCount === 0) {
        const discovered = await autoDiscoverDesktopServerUrl();
        if (discovered) {
          setDesktopServerInput(discovered);
        } else {
          const savedOffline = await loadOfflineFoundationSnapshotAsync();
          if (savedOffline) {
            setFoundationData({
              ...savedOffline,
              connection: {
                ...savedOffline.connection,
                connectionStatus: 'OFFLINE_STANDALONE',
              },
            });
            setLoading(false);
            return;
          }
        }
      }

      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['X-Session-Token'] = token;
      }

      const res = await fetch(`/api/foundation/overview?_t=${Date.now()}`, {
        headers,
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';

      if (!res.ok || !contentType.includes('application/json')) {
        if (res.status === 401) {
          setFoundationData(null);
          return;
        }
        if (retryCount < 3) {
          await new Promise((r) => setTimeout(r, 800));
          return fetchFoundationData(retryCount + 1);
        }
        throw new Error(
          `پاسخ دریافتی از سرور هنوز در دسترس نیست (${res.status} ${res.statusText}). لطفا روی «تلاش مجدد» کلیک کنید.`
        );
      }

      const json = await res.json();
      if (json.ok) {
        if (json.authenticated === false || !json.data) {
          setFoundationData(null);
        } else {
          const loaded = json.data as FoundationDataResponse;
          if (loaded.mehreganInvoiceData) {
            writeFactoraToLocalStorage(loaded.mehreganInvoiceData);
          } else {
            void ensureLocalFactoraSyncedBeforeBackup(null).then((synced) => {
              if (synced) {
                setFoundationData((prev) =>
                  prev ? { ...prev, mehreganInvoiceData: synced } : prev
                );
              }
            });
          }
          setFoundationData(loaded);
          saveOfflineFoundationSnapshot(loaded);
        }
      } else {
        if (json.errorCode === 'UNAUTHENTICATED' || json.authenticated === false) {
          setFoundationData(null);
        } else {
          setNetworkError(json.messageFa || 'خطا در دریافت اطلاعات دیتابیس.');
        }
      }
    } catch (err: unknown) {
      const maxRetries = isFileProtocolRuntime() ? 0 : 2;
      if (retryCount < maxRetries) {
        await new Promise((r) => setTimeout(r, 800));
        return fetchFoundationData(retryCount + 1);
      }
      setNetworkError(
        formatFetchErrorMessageFa(err, 'عدم دسترسی به سرور مرکزی Backend.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleConvertActionDraft = useCallback(
    async (draft: ActionDraftRecord) => {
      const markDraft = async (status: 'CONVERTED' | 'DONE', convertedTargetType?: string) => {
        try {
          const res = await fetch(`/api/action-drafts/${draft.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status,
              convertedTargetType: convertedTargetType || null,
            }),
          });
          if (res.ok) {
            await fetchFoundationData();
          }
        } catch {
          // keep UI responsive even if archive update fails transiently
        }
      };

      if (draft.draftType === 'SALE_DRAFT') {
        const payload = {
          draftId: draft.id,
          draftType: draft.draftType,
          partyId: draft.partyId,
          partyNameFa: draft.partyNameFa,
          textFa: draft.textFa,
          estimatedAmountIrr: draft.estimatedAmountIrr,
          timestamp: Date.now(),
        };
        (window as any).__mehreganPendingDraftConvert = payload;
        setActiveTab('SALES');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('mehregan:convert-draft', { detail: payload }));
        }, 80);
        showToast(
          'متن پیش‌نویس در بخش فروش سریع (تحلیل هوشمند سفارش) آماده شد.',
          'success'
        );
        await markDraft('CONVERTED', 'SALES_INVOICE');
        return;
      }

      if (draft.draftType === 'PURCHASE_DRAFT') {
        setActiveTab('PURCHASES');
        showToast(`فرم خرید باز شد: ${draft.textFa.slice(0, 60)}`, 'info');
        await markDraft('CONVERTED', 'PURCHASE_INVOICE');
        return;
      }

      if (draft.draftType === 'TREASURY_DRAFT') {
        const detail = { tab: 'TREASURY', subTab: 'TRANSACTIONS', timestamp: Date.now() };
        (window as any).__mehreganPendingVoiceSubTab = detail;
        setActiveTab('TREASURY');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('mehregan:voice-subtab', { detail }));
        }, 80);
        showToast(`بخش دریافت و پرداخت باز شد: ${draft.textFa.slice(0, 60)}`, 'info');
        await markDraft('CONVERTED', 'TREASURY_TRANSACTION');
        return;
      }

      if (draft.draftType === 'CHEQUE_DRAFT') {
        const detail = { tab: 'TREASURY', subTab: 'CHEQUES', timestamp: Date.now() };
        (window as any).__mehreganPendingVoiceSubTab = detail;
        setActiveTab('TREASURY');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('mehregan:voice-subtab', { detail }));
        }, 80);
        showToast(`مدیریت چک‌ها باز شد: ${draft.textFa.slice(0, 60)}`, 'info');
        await markDraft('CONVERTED', 'CHEQUE');
        return;
      }

      await markDraft('DONE', draft.draftType);
      showToast('مورد با موفقیت انجام‌شده ثبت شد.', 'success');
    },
    [fetchFoundationData]
  );

  useEffect(() => {
    fetchFoundationData();
    const handleUnauthenticated = () => {
      setFoundationData(null);
    };
    const handleFoundationReplace = (e: Event) => {
      const detail = (e as CustomEvent<FoundationDataResponse>).detail;
      if (detail && detail.activeUser) {
        if (detail.mehreganInvoiceData) {
          writeFactoraToLocalStorage(detail.mehreganInvoiceData);
        }
        setFoundationData(detail);
        setNetworkError(null);
      }
    };
    window.addEventListener('mehregan:unauthenticated', handleUnauthenticated);
    window.addEventListener('mehregan:foundation-data-replace', handleFoundationReplace);
    return () => {
      window.removeEventListener('mehregan:unauthenticated', handleUnauthenticated);
      window.removeEventListener('mehregan:foundation-data-replace', handleFoundationReplace);
    };
  }, [fetchFoundationData]);

  const enableInstallationServices =
    foundationData?.industryProfile?.features?.enableInstallationServices ?? true;
  const enableDoubleEntryAccounting =
    foundationData?.settings?.enableDoubleEntryAccounting !== false;
  const enableMehreganDedicatedInvoice =
    (foundationData?.industryProfile?.code || 'CCTV_SECURITY') === 'CCTV_SECURITY';

  useEffect(() => {
    if (!enableInstallationServices && activeTab === 'INSTALLATION') {
      setActiveTab('DASHBOARD');
    }
    if (!enableDoubleEntryAccounting && activeTab === 'ACCOUNTING') {
      setActiveTab('DASHBOARD');
    }
    if (!enableMehreganDedicatedInvoice && activeTab === 'MEHREGAN_DEDICATED_INVOICE') {
      setActiveTab('DASHBOARD');
    }
  }, [enableInstallationServices, enableDoubleEntryAccounting, enableMehreganDedicatedInvoice, activeTab]);

  const handleSwitchUser = async (userId: number) => {
    try {
      const res = await fetch('/api/auth/switch-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.ok) {
        if (data.token) {
          setAuthToken(data.token);
        }
        if (data.csrfToken) {
          setCsrfToken(data.csrfToken);
        }
        await fetchFoundationData();
        showToast('نشست کاربری با موفقیت تغییر یافت.', 'info');
      }
    } catch {
      // transient
    }
  };

  const handleLoginSuccess = async (user: PublicUser) => {
    await fetchFoundationData();
    showToast(`خوش‌آمدید ${user.fullName}`, 'success');
  };

  const handleLogout = async () => {
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      await fetch('/api/auth/logout', { method: 'POST', headers });
    } catch {
      // transient
    }
    clearAllAuthTokens();
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme-mode', 'light');
      document.documentElement.setAttribute('data-theme-resolved', 'light');
      document.documentElement.setAttribute('data-theme-accent', 'cyan');
    }
    setFoundationData(null);
    showToast('با موفقیت از حساب کاربری خارج شدید.', 'info');
    await fetchFoundationData();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6" dir="rtl">
        <Card variant="default" padding="lg" className="w-full max-w-md space-y-4">
          <div className="flex items-center gap-3">
            <RefreshCw className="h-5 w-5 text-cyan-600 animate-spin shrink-0" />
            <div>
              <h1 className="text-sm font-extrabold text-slate-900 dark:text-white">
                در حال راه‌اندازی و اتصال به هسته مرکزی Foundation...
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                بررسی جداول کاربران، مجوزهای RBAC و دیتابیس PostgreSQL
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-2.5 w-4/5 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        </Card>
      </div>
    );
  }

  if (!foundationData || !foundationData.activeUser) {
    if (networkError && !networkError.includes('وارد حساب')) {
      const isFileRuntime = isFileProtocolRuntime();
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6" dir="rtl">
          <Card variant="default" padding="lg" className="w-full max-w-lg border-rose-200 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-800">
              <AlertTriangle className="h-6 w-6 text-rose-600 shrink-0" />
              <div>
                <h1 className="text-sm font-extrabold">
                  {isFileRuntime
                    ? 'نسخه مستقل دسکتاپ: سرور محلی در دسترس نیست'
                    : 'خطا در برقراری ارتباط با سرور دیتابیس'}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {isFileRuntime
                    ? 'می‌توانید آدرس سرور شبکه/محلی را وارد کنید یا مستقیم وارد حالت آفلاین مستقل شوید.'
                    : 'سرویس مرکزی Backend روی پورت 3000 در دسترس نیست یا خطایی رخ داده است.'}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-950 dark:text-rose-200 font-mono">
              {networkError}
            </div>
            {isFileRuntime && (
              <div className="space-y-1.5 text-xs">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  آدرس سرور مهرگان (اختیاری):
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={desktopServerInput}
                  onChange={(e) => setDesktopServerInput(e.target.value)}
                  placeholder="http://127.0.0.1:3000"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="md"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (isFileRuntime) {
                    setDesktopServerBaseUrl(desktopServerInput);
                  }
                  setLoading(true);
                  fetchFoundationData();
                }}
              >
                تلاش مجدد
              </Button>
              {(isFileRuntime || Boolean(loadOfflineFoundationSnapshot())) && (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={async () => {
                    setNetworkError(null);
                    const loadedOffline =
                      (await loadOfflineFoundationSnapshotAsync()) ||
                      createStandaloneOfflineFoundationFallback();
                    const nextData: FoundationDataResponse = {
                      ...loadedOffline,
                      connection: {
                        ...loadedOffline.connection,
                        connectionStatus: 'OFFLINE_STANDALONE',
                      },
                    };
                    await saveOfflineFoundationSnapshotAsync(nextData);
                    setFoundationData(nextData);
                  }}
                >
                  ورود به حالت آفلاین مستقل
                </Button>
              )}
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer transition-colors">
                <span>بازیابی مستقیم فایل بکاپ (.json)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const rawText = await file.text();
                      const baseOffline =
                        (await loadOfflineFoundationSnapshotAsync()) ||
                        createStandaloneOfflineFoundationFallback();
                      const res = previewOrRestoreOfflineBackup(
                        rawText,
                        { previewOnly: false, fixTenXScanInflation: true },
                        baseOffline
                      );
                      if (res.foundationData) {
                        const restoredData: FoundationDataResponse = {
                          ...res.foundationData,
                          connection: {
                            ...res.foundationData.connection,
                            connectionStatus: 'OFFLINE_STANDALONE',
                          },
                        };
                        await saveOfflineFoundationSnapshotAsync(restoredData);
                        setNetworkError(null);
                        setFoundationData(restoredData);
                      }
                    } catch (err: unknown) {
                      setNetworkError(
                        err instanceof Error ? err.message : 'فایل بکاپ انتخاب‌شده معتبر نیست.'
                      );
                    }
                  }}
                />
              </label>
            </div>
          </Card>
          <OfflineIndicator />
        </div>
      );
    }

    return (
      <>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
        <OfflineIndicator />
      </>
    );
  }

  const activeUser = foundationData.activeUser;
  const industryProfile = foundationData.industryProfile;
  const profileCode = industryProfile?.code || 'CCTV_SECURITY';
  const features = industryProfile?.features || {
    enableInstallationServices: true,
  };

  const isAdmin =
    activeUser.isInitialAdmin ||
    activeUser.assignedRoles?.includes('ADMIN') ||
    activeUser.assignedRoles?.includes('SUPER_ADMIN');

  const isInstaller =
    !isAdmin &&
    (Boolean(activeUser.installerPartyId) ||
      activeUser.assignedRoles?.includes('INSTALLER') ||
      activeUser.jobTitle?.includes('نصاب') ||
      activeUser.jobTitle?.includes('تکنسین') ||
      Boolean(activeUser.username && activeUser.username.toLowerCase().includes('installer')) ||
      Boolean(activeUser.username && activeUser.username.includes('نصاب')) ||
      activeUser.fullName?.includes('نصاب') ||
      Boolean(
        foundationData.userRoleAssignments?.some(
          (a) => a.userId === activeUser.id && a.roleCode === 'INSTALLER'
        )
      ));

  // If the logged in user is an installer, strictly isolate them to the Installer Portal
  if (isInstaller) {
    return (
      <ThemeProvider userId={activeUser.id}>
        <div
          dir="rtl"
          data-industry-theme="cctv"
          className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white flex flex-col font-sans"
        >
          <main className="flex-1 w-full mx-auto p-0 md:p-6">
            <InstallerPortalView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onOpenChangePassword={() => setIsChangePassOpen(true)}
              onLogout={handleLogout}
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
            />
          </main>

          <LoginModal
            isOpen={isLoginModalOpen}
            onClose={() => setIsLoginModalOpen(false)}
            onLoginSuccess={handleLoginSuccess}
          />

          <ChangePasswordModal
            isOpen={isChangePassOpen}
            onClose={() => setIsChangePassOpen(false)}
            activeUser={activeUser}
          />

          <GlobalSearchModal
            isOpen={isGlobalSearchOpen}
            onClose={() => setIsGlobalSearchOpen(false)}
            onNavigate={() => {}}
            foundationData={foundationData}
          />

          <NaturalLanguageActionModal
            isOpen={isNlActionModalOpen}
            onClose={() => setIsNlActionModalOpen(false)}
            foundationData={foundationData}
            onOperationSuccess={() => fetchFoundationData()}
            initialPrompt={nlInitialPrompt}
          />

          {isActionInboxOpen && (
            <ActionInboxView
              foundationData={foundationData}
              onNavigateTab={() => setIsActionInboxOpen(false)}
              isModal={true}
              onClose={() => setIsActionInboxOpen(false)}
            />
          )}
          <OfflineIndicator />
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider userId={activeUser.id}>
      <ERPLayout
        activeTab={activeTab}
        onNavigateTab={(tab) => setActiveTab(tab)}
        activeReportCategory={activeReportCategory}
        onOpenReport={(cat) => {
          setActiveReportCategory(cat);
          setActiveTab('REPORTS_HUB');
        }}
        foundationData={foundationData}
        onRefresh={fetchFoundationData}
        onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
        onOpenNlAction={() => {
          setNlInitialPrompt('');
          setIsNlActionModalOpen(true);
        }}
        onOpenActionInbox={() => setIsActionInboxOpen(true)}
        urgentActionCount={urgentActionCount}
        onOpenChangePassword={() => setIsChangePassOpen(true)}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
      >
        {/* Overdue Backup Reminder Banner */}
        <AutoBackupOverdueBanner
          foundationData={foundationData}
          onOpenBackupSettings={() => {
            try {
              sessionStorage.setItem('mehregan_settings_subtab', 'database_admin');
            } catch {
              // ignore
            }
            setActiveTab('SETTINGS_HEALTH');
            window.dispatchEvent(
              new CustomEvent('mehregan:open-settings-tab', {
                detail: { tab: 'database_admin' },
              })
            );
          }}
        />

        {/* Multi-Tab Workspace Strip */}
        <WorkspaceTabsBar
          openTabs={openTabs}
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          onCloseTab={handleCloseWorkspaceTab}
        />

        {/* Persistent Core Operational Tabs (State Preserved When Switching Tabs) */}
        {openTabs.includes('SALES') && (
          <div className={activeTab === 'SALES' ? '' : 'hidden'}>
            <SalesManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          </div>
        )}
        {openTabs.includes('PURCHASES') && (
          <div className={activeTab === 'PURCHASES' ? '' : 'hidden'}>
            <PurchasesManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          </div>
        )}
        {openTabs.includes('PARTIES') && (
          <div className={activeTab === 'PARTIES' ? '' : 'hidden'}>
            <PartiesManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
            />
          </div>
        )}
        {openTabs.includes('INVENTORY') && (
          <div className={activeTab === 'INVENTORY' ? '' : 'hidden'}>
            <InventoryManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
            />
          </div>
        )}
        {openTabs.includes('TREASURY') && (
          <div className={activeTab === 'TREASURY' ? '' : 'hidden'}>
            <TreasuryManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          </div>
        )}
        {openTabs.includes('BANKS_CASH_REPORT') && (
          <div className={activeTab === 'BANKS_CASH_REPORT' ? '' : 'hidden'}>
            <BanksAndCashBoxesView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
            />
          </div>
        )}
        {openTabs.includes('EXPENSES_INCOMES') && (
          <div className={activeTab === 'EXPENSES_INCOMES' ? '' : 'hidden'}>
            <ExpensesAndIncomesView
              expenses={foundationData.operationalExpenses || []}
              incomes={foundationData.operationalIncomes || []}
              bankAccounts={foundationData.bankAccounts || []}
              cashBoxes={foundationData.cashBoxes || []}
              parties={foundationData.parties || []}
              displayCurrency={getDisplayCurrencyMode(foundationData.settings)}
              onRefresh={fetchFoundationData}
              onOpenProfitLoss={() => {
                setActiveReportCategory('PROFIT_LOSS');
                setActiveTab('REPORTS_HUB');
              }}
            />
          </div>
        )}
        {openTabs.includes('LOANS') && (
          <div className={activeTab === 'LOANS' ? '' : 'hidden'}>
            <LoansManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
            />
          </div>
        )}
        {openTabs.includes('SHAREHOLDERS') && (
          <div className={activeTab === 'SHAREHOLDERS' ? '' : 'hidden'}>
            <ShareholdersManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
            />
          </div>
        )}
        {openTabs.includes('SMART_AGENT') && (
          <div className={activeTab === 'SMART_AGENT' ? '' : 'hidden'}>
            <SmartAgentHubView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          </div>
        )}

        {/* Render Active Module View (All Other Workspace Modules) */}
        {activeTab === 'DASHBOARD' && (
          <DashboardView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
            onOpenReport={(cat) => {
              setActiveReportCategory(cat);
              setActiveTab('REPORTS_HUB');
            }}
            onOpenOperations={() => {}}
            onConvertDraft={(draft) => void handleConvertActionDraft(draft)}
          />
        )}
        {activeTab === 'SALES_PERFORMANCE' && (
          <SalesPerformanceView
            foundationData={foundationData}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'REPORTS_HUB' && (
          <ReportsHubView
            foundationData={foundationData}
            activeCategory={activeReportCategory}
            onSelectCategory={setActiveReportCategory}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'BUSINESS_FEATURES_HUB' && (
          <BusinessFeaturesHubView
            foundationData={foundationData}
            onNavigateTab={(tab) => setActiveTab(tab as WorkspaceTab)}
            onOpenNlAction={() => {
              setNlInitialPrompt('');
              setIsNlActionModalOpen(true);
            }}
          />
        )}
        {activeTab === 'MEHREGAN_DEDICATED_INVOICE' && enableMehreganDedicatedInvoice && (
          <MehreganInvoiceAddonView
            serverState={foundationData.mehreganInvoiceData}
            onServerStateSynced={(next) =>
              setFoundationData((prev) =>
                prev ? { ...prev, mehreganInvoiceData: next } : prev
              )
            }
          />
        )}
        {activeTab === 'ACCOUNTING' && (
          enableDoubleEntryAccounting ? (
            <AccountingManagementView
              foundationData={foundationData}
              onRefresh={fetchFoundationData}
            />
          ) : (
            <div className="py-12 flex justify-center">
              <Card variant="default" padding="lg" className="w-full max-w-xl text-center space-y-4 border-slate-200">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-600">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    ماژول حسابداری دوبل در سیستم غیرفعال است
                  </h2>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    سیستم در وضعیت عملیات ساده تجاری قرار دارد. کلیه امور فروش، خرید، انبار، چک‌ها، دریافت و پرداخت، مانده و صورت‌حساب تفصیلی مشتریان و تأمین‌کنندگان در تب «اشخاص و طرفین» به طور مستقل و کامل فعال می‌باشند.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveTab('PARTIES')}
                    leftIcon={<Users className="w-3.5 h-3.5" />}
                  >
                    مشاهده حساب و تفصیلی اشخاص
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('DASHBOARD')}
                  >
                    بازگشت به داشبورد
                  </Button>
                </div>
              </Card>
            </div>
          )
        )}
        {activeTab === 'INSTALLATION' && features.enableInstallationServices && (
          <InstallationManagementView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'DEPLOYMENT' && (
          <ConnectionDeploymentView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'USERS' && (
          <UserManagementView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
            onSwitchUser={handleSwitchUser}
          />
        )}
        {activeTab === 'RBAC' && (
          <RbacConsoleView foundationData={foundationData} onRefresh={fetchFoundationData} />
        )}
        {activeTab === 'AUDIT' && <AuditLogView logs={foundationData.auditLogs} />}
        {activeTab === 'GOLD_DUAL_LEDGER' && (
          <GoldDualLedgerView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'RESTAURANT_CAFE' && (
          <RestaurantCafeManagementView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'WHOLESALE_DISTRIBUTION' && (
          <WholesaleDistributionView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'MOBILE_ELECTRONICS' && (
          <MobileElectronicsManagementView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {activeTab === 'SERVICES_CONTRACTING' && (
          <ServicesContractingView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}
        {(activeTab === 'SETTINGS_HEALTH' || (activeTab as string) === 'SETTINGS') && (
          <SettingsAndHealthView
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
          />
        )}

        {/* Global Automatic Backup Scheduler */}
        <AutoBackupScheduler
          foundationData={foundationData}
          onBackupCompleted={() => {
            fetchFoundationData();
          }}
        />

        {/* Global Modals & Floating Tools */}
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onLoginSuccess={handleLoginSuccess}
        />
        <ChangePasswordModal
          isOpen={isChangePassOpen}
          onClose={() => setIsChangePassOpen(false)}
          activeUser={activeUser}
        />
        {showSmartAgent && activeTab !== 'SMART_AGENT' && (
          <SmartAgentWidget
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
            onNavigateTab={(tab) => {
              if (tab === 'PROFORMA' || tab === 'QUICK_SALE' || tab === 'RETURN') {
                setActiveTab('SALES');
              } else if (tab === 'PURCHASES') {
                setActiveTab('PURCHASES');
              } else if (tab === 'PARTIES') {
                setActiveTab('PARTIES');
              } else if (tab === 'INVENTORY') {
                setActiveTab('INVENTORY');
              } else if (tab === 'ACCOUNTING' || tab === 'JOURNAL' || tab === 'TRIAL_BALANCE') {
                setActiveTab('ACCOUNTING');
              } else if (tab === 'PROFITABILITY') {
                setActiveTab('REPORTS_HUB');
              } else if (tab === 'EXPENSES') {
                setActiveTab('EXPENSES_INCOMES');
              } else if (tab === 'INSTALLMENTS') {
                setActiveTab('LOANS');
              } else if (tab === 'TREASURY' || tab === 'CHEQUES') {
                setActiveTab('TREASURY');
              } else if (tab === 'INSTALLATION' || tab === 'PROJECTS' || tab === 'REQUISITION' || tab === 'INSTALLER') {
                setActiveTab('INSTALLATION');
              } else if (tab === 'DEPLOYMENT') {
                setActiveTab('DEPLOYMENT');
              } else if (tab === 'USERS') {
                setActiveTab('USERS');
              } else if (tab === 'RBAC') {
                setActiveTab('RBAC');
              } else if (tab === 'AUDIT') {
                setActiveTab('AUDIT');
              } else if (tab === 'SETTINGS_HEALTH' || tab === 'SETTINGS') {
                setActiveTab('SETTINGS_HEALTH');
              } else if (tab === 'DASHBOARD') {
                setActiveTab('DASHBOARD');
              } else if (tab === 'SERVICES_CONTRACTING') {
                setActiveTab('SERVICES_CONTRACTING');
              } else {
                setActiveTab(tab as WorkspaceTab);
              }
            }}
          />
        )}

        {/* Dedicated Offline+Online Persian Voice Assistant (Mobile Only, disabled on Windows desktop) */}
        {!(typeof window !== 'undefined' && Boolean((window as any).mehreganDesktop?.isDesktop)) && (
          <VoiceAssistantWidget
            foundationData={foundationData}
            onRefresh={fetchFoundationData}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
          />
        )}

        {/* Global Command Palette Modal (Ctrl+K) */}
        <GlobalSearchModal
          isOpen={isGlobalSearchOpen}
          onClose={() => setIsGlobalSearchOpen(false)}
          onNavigate={(tab) => {
            if (tab === 'PROFORMA' || tab === 'QUICK_SALE' || tab === 'RETURN') {
              setActiveTab('SALES');
            } else if (tab === 'PROJECTS' || tab === 'REQUISITION' || tab === 'INSTALLER') {
              setActiveTab('INSTALLATION');
            } else if (tab === 'EXPENSES') {
              setActiveTab('EXPENSES_INCOMES');
            } else if (tab === 'INSTALLMENTS') {
              setActiveTab('LOANS');
            } else if (tab === 'CHEQUES') {
              setActiveTab('TREASURY');
            } else if (tab === 'PROFITABILITY') {
              setActiveTab('REPORTS_HUB');
            } else if (tab === 'JOURNAL' || tab === 'TRIAL_BALANCE') {
              setActiveTab('ACCOUNTING');
            } else {
              setActiveTab(tab as WorkspaceTab);
            }
          }}
          onExecuteCommand={(payload: CommandPaletteActionPayload) => {
            const win = window as any;
            if (payload.subTab) {
              const subDetail = { tab: payload.tab, subTab: payload.subTab };
              win.__mehreganPendingVoiceSubTab = subDetail;
              window.dispatchEvent(new CustomEvent('mehregan:voice-subtab', { detail: subDetail }));
            }
            if (payload.partyAction) {
              win.__mehreganPendingVoicePartyAction = payload.partyAction;
              window.dispatchEvent(
                new CustomEvent('mehregan:voice-party-action', { detail: payload.partyAction })
              );
            }
            if (payload.salesCommand) {
              win.__mehreganPendingVoiceSalesCmd = payload.salesCommand;
              window.dispatchEvent(
                new CustomEvent('mehregan:voice-sales-invoice', { detail: payload.salesCommand })
              );
            }
            if (payload.openEdit) {
              win.__mehreganPendingOpenEdit = payload.openEdit;
              window.dispatchEvent(
                new CustomEvent('mehregan:open-edit-doc', { detail: payload.openEdit })
              );
            }
            setActiveTab(payload.tab as WorkspaceTab);
          }}
          foundationData={foundationData}
        />

        {/* Natural Language Actions Modal (Gemini 3.8 Flash) */}
        <NaturalLanguageActionModal
          isOpen={isNlActionModalOpen}
          onClose={() => setIsNlActionModalOpen(false)}
          foundationData={foundationData}
          onOperationSuccess={() => fetchFoundationData()}
          onNavigateTab={(tab) => {
            setActiveTab(tab as WorkspaceTab);
          }}
          initialPrompt={nlInitialPrompt}
        />

        {/* Action Inbox Modal */}
        {isActionInboxOpen && (
          <ActionInboxView
            foundationData={foundationData}
            onNavigateTab={(tab) => {
              setIsActionInboxOpen(false);
              if (tab === 'PROFORMA' || tab === 'QUICK_SALE' || tab === 'RETURN') {
                setActiveTab('SALES');
              } else if (tab === 'PROJECTS' || tab === 'REQUISITION' || tab === 'INSTALLER') {
                setActiveTab('INSTALLATION');
              } else if (tab === 'EXPENSES') {
                setActiveTab('EXPENSES_INCOMES');
              } else if (tab === 'INSTALLMENTS') {
                setActiveTab('LOANS');
              } else if (tab === 'CHEQUES') {
                setActiveTab('TREASURY');
              } else {
                setActiveTab(tab as WorkspaceTab);
              }
            }}
            isModal={true}
            onClose={() => setIsActionInboxOpen(false)}
          />
        )}
        {/* Floating Quick Action Bar (Desktop) */}
        <FloatingQuickActionBar
          onNavigateTab={(tab) => setActiveTab(tab)}
          onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
          onOpenPrintTemplates={() => setIsPrintTemplateModalOpen(true)}
          onOpenActionDrafts={() => setIsQuickDraftsModalOpen(true)}
          onRunQuickBackup={() => {
            void downloadQuickBackupSnapshot(foundationData);
          }}
        />

        {/* Quick Action Drafts Modal (accessible from anywhere) */}
        {isQuickDraftsModalOpen && (
          <div
            dir="rtl"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
            onClick={() => setIsQuickDraftsModalOpen(false)}
          >
            <div
              className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <ActionDraftsWidget
                mode="MODAL"
                foundationData={foundationData}
                onRefresh={fetchFoundationData}
                onNavigateTab={(tab) => {
                  setIsQuickDraftsModalOpen(false);
                  setActiveTab(tab as WorkspaceTab);
                }}
                onConvertDraft={(draft) => void handleConvertActionDraft(draft)}
                onCloseModal={() => setIsQuickDraftsModalOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Customizable Invoice & Cheque Print Template Modal */}
        <PrintTemplateSettingsModal
          isOpen={isPrintTemplateModalOpen}
          onClose={() => setIsPrintTemplateModalOpen(false)}
          companyName={foundationData.settings?.companyName || 'مجموعه تجاری'}
        />

        <OfflineIndicator />
      </ERPLayout>
    </ThemeProvider>
  );
}
