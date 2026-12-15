import React from 'react';
import {
  LayoutDashboard,
  FileText,
  Layers,
  Package,
  Users,
  Settings,
  Calendar,
  Plus,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
} from 'lucide-react';
import { FactoraProvider, useFactora } from './context/FactoraContext';
import type { MehreganInvoiceAddonState } from '../../types/foundation';
import { getTodayShamsiLong } from './utils/persianDate';
import { mehreganStoreImg } from './assets/brandingImages';
import { FactoraTab } from './types';
import DashboardView from './components/DashboardView';
import InvoiceList from './components/InvoiceList';
import TemplatesManager from './components/TemplatesManager';
import ProductsList from './components/ProductsList';
import CustomersList from './components/CustomersList';
import SettingsView from './components/SettingsView';
import InvoiceWizardModal from './components/InvoiceWizardModal';
import InvoiceModal from './components/InvoiceModal';
import PrintInvoiceModal from './components/PrintInvoiceModal';

const AddonWorkspace: React.FC = () => {
  const {
    currentTab,
    setCurrentTab,
    settings,
    openNewInvoice,
    pendingConfirm,
    dismissConfirm,
    toast,
  } = useFactora();

  const todayLong = getTodayShamsiLong();

  const menuItems: Array<{
    id: FactoraTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    highlight?: boolean;
  }> = [
    { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
    { id: 'invoices', label: 'فاکتورها', icon: FileText },
    { id: 'templates', label: 'الگوهای پروژه', icon: Layers, highlight: true },
    { id: 'products', label: 'کالا و خدمات', icon: Package },
    { id: 'customers', label: 'اشخاص و مشتریان', icon: Users },
    { id: 'settings', label: 'تنظیمات فروشگاه', icon: Settings },
  ];

  return (
    <div className="mehregan-invoice-addon space-y-5 text-slate-900" dir="rtl">
      {/* Isolated Plugin Top Header & Sub-Navigation */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-4 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-600 p-0.5 shadow-md shadow-amber-500/20 overflow-hidden">
                <img
                  src={settings.logoUrl || mehreganStoreImg}
                  alt="فاکتور اختصاصی مهرگان"
                  className="w-full h-full object-cover rounded-[14px]"
                />
              </div>
              <span className="absolute -bottom-1 -left-1 bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full border border-white">
                Tiandy
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight truncate">
                  فاکتور اختصاصی مهرگان
                </h2>
                <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                  افزونه مستقل صنف دوربین مداربسته
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {settings.shopName || 'فروشگاه دوربین مهرگان - حمید دشتی‌زاده'} · بدون تداخل با دفاتر حسابداری و انبار اصلی
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 text-slate-700 bg-slate-50 border border-slate-200/80 px-3.5 py-2 rounded-xl text-xs font-bold">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>{todayLong}</span>
            </div>
            <button
              type="button"
              onClick={openNewInvoice}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-4 py-2 rounded-xl font-black text-xs shadow-md shadow-blue-600/25 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>صدور فاکتور اختصاصی</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs Navigation */}
        <nav className="flex items-center gap-2 overflow-x-auto pb-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white stroke-[2.5]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
                {item.highlight && !isActive && (
                  <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0.5 rounded-md font-extrabold">
                    ویژه
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Sub-View */}
      <div>
        {currentTab === 'dashboard' && <DashboardView />}
        {currentTab === 'invoices' && <InvoiceList />}
        {currentTab === 'templates' && <TemplatesManager />}
        {currentTab === 'products' && <ProductsList />}
        {currentTab === 'customers' && <CustomersList />}
        {currentTab === 'settings' && <SettingsView />}
      </div>

      {/* Modals */}
      <InvoiceWizardModal />
      <InvoiceModal />
      <PrintInvoiceModal />

      {/* Inline Confirm Modal (Replaces window.confirm cleanly) */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white text-slate-800 rounded-3xl w-full max-w-sm shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">{pendingConfirm.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {pendingConfirm.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={dismissConfirm}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  pendingConfirm.onConfirm();
                  dismissConfirm();
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 cursor-pointer"
              >
                {pendingConfirm.confirmLabel || 'تایید'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast (Replaces alert cleanly) */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-6 z-[70] no-print">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold ${
              toast.tone === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : toast.tone === 'info'
                ? 'bg-slate-800 text-white border-slate-700'
                : 'bg-emerald-600 text-white border-emerald-700'
            }`}
          >
            {toast.tone === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export interface MehreganInvoiceAddonViewProps {
  serverState?: MehreganInvoiceAddonState | null;
  onServerStateSynced?: (next: MehreganInvoiceAddonState) => void;
}

export const MehreganInvoiceAddonView: React.FC<MehreganInvoiceAddonViewProps> = ({
  serverState,
  onServerStateSynced,
}) => {
  return (
    <FactoraProvider serverState={serverState} onServerStateSynced={onServerStateSynced}>
      <AddonWorkspace />
    </FactoraProvider>
  );
};
