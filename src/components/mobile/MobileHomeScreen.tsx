import React, { useState, useMemo } from 'react';
import {
  Store,
  ChevronDown,
  ChevronLeft,
  Bell,
  Eye,
  EyeOff,
  User,
  Plus,
  Search,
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
  Boxes,
  CheckCircle2,
  Circle,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  CreditCard,
  MessageSquare,
  Gift,
  Award,
  Sparkles,
  BarChart3,
  Monitor,
  HelpCircle,
  Video,
  Wallet,
  Settings,
  X,
  Camera,
  Layers,
  FileCheck2,
  Bot,
  TrendingUp,
  Receipt,
  WalletCards,
  HandCoins,
  PieChart,
  ClipboardList,
} from 'lucide-react';
import { FoundationDataResponse, resolveIndustryUiLabels } from '../../types/foundation';
import { WorkspaceTab } from '../layout/types';
import { useTheme } from '../../contexts/ThemeContext';

interface MobileHomeScreenProps {
  foundationData: FoundationDataResponse | null;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenQuickOperations: () => void;
  onOpenActionInbox: () => void;
  urgentActionCount: number;
  onOpenChangePassword?: () => void;
  onQuickAddItem?: () => void;
  onQuickReceiveCash?: () => void;
  onOpenDocScanner?: () => void;
}

export const MobileHomeScreen: React.FC<MobileHomeScreenProps> = ({
  foundationData,
  onNavigateTab,
  onOpenQuickOperations,
  onOpenActionInbox,
  urgentActionCount,
  onOpenChangePassword,
  onQuickAddItem,
  onQuickReceiveCash,
  onOpenDocScanner,
}) => {
  const { isDark, accentConfig } = useTheme();
  const [isCashHidden, setIsCashHidden] = useState(false);
  const [selectedCashboxId, setSelectedCashboxId] = useState<number>(1);
  const [isCashboxDropdownOpen, setIsCashboxDropdownOpen] = useState(false);

  const activeUser = foundationData?.activeUser;
  const industryProfile = foundationData?.industryProfile;
  const profileCode = industryProfile?.code || 'CCTV_SECURITY';
  const uiLabels = resolveIndustryUiLabels(industryProfile);
  const companyName = foundationData?.settings?.companyName || 'سامانه حسابداری مهرگان';
  const cashBoxes = foundationData?.cashBoxes || [];
  const activeCashbox = cashBoxes.find((c) => c.id === selectedCashboxId) || cashBoxes[0] || {
    id: 1,
    titleFa: 'صندوق اصلی فروشگاه',
    balanceIrr: 0,
  };

  // Quick Start checklist calculation
  const totalParties = foundationData?.parties?.length || 0;
  const totalItems = foundationData?.items?.length || 0;
  const totalSales = foundationData?.salesInvoices?.length || 0;

  const quickStartSteps = [
    {
      id: 'step_party',
      title: 'ثبت اولین مخاطب / مشتری',
      desc: 'مشتری‌ها و همکاران را در یک جا نگه‌دار و سابقه خریدشان را ببین.',
      actionTitle: 'افزودن مخاطب',
      isCompleted: totalParties > 0,
      onClick: () => onNavigateTab('PARTIES'),
    },
    {
      id: 'step_item',
      title: 'ثبت اولین کالا یا خدمت',
      desc: 'کاتالوگ، قیمت‌ها، بارکد و موجودی انبار را تعریف کن.',
      actionTitle: 'افزودن کالا/خدمت',
      isCompleted: totalItems > 0,
      onClick: () => {
        if (onQuickAddItem) onQuickAddItem();
        else onNavigateTab('INVENTORY');
      },
    },
    {
      id: 'step_sale',
      title: 'ثبت اولین فروش و فاکتور',
      desc: 'صدور فاکتور با بارکدخوان، تسویه سریع و ارسال پیامک به مشتری.',
      actionTitle: 'صدور فاکتور',
      isCompleted: totalSales > 0,
      onClick: () => onNavigateTab('SALES'),
    },
  ];

  const completedStepsCount = quickStartSteps.filter((s) => s.isCompleted).length;

  return (
    <div className="space-y-4 pb-20 select-none">
      {/* 1. Mobile App Top Bar: Cash Register, Business Name & Notification (Desktop Theme Dark/Light) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3.5">
        {/* Row 1: Profile & Business Switcher & Alerts */}
        <div className="flex items-center justify-between gap-2">
          {/* User Profile & Alerts */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenChangePassword}
              aria-label="پروفایل کاربر"
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-200 cursor-pointer active:scale-95 transition-transform"
            >
              <User className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenActionInbox}
              aria-label="اعلان‌ها و کارها"
              className="relative w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-200 cursor-pointer active:scale-95 transition-transform"
            >
              <Bell className="w-4 h-4" />
              {urgentActionCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white font-mono text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                  {urgentActionCount}
                </span>
              )}
            </button>
          </div>

          {/* Business Name Header Badge */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700">
            <Store className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span className="text-xs font-black text-slate-900 dark:text-slate-100 truncate max-w-[170px]">
              {companyName}
            </span>
          </div>
        </div>

        {/* Row 2: Cashbox and Balance Viewer */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsCashboxDropdownOpen((prev) => !prev)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-cyan-600 cursor-pointer"
              >
                <Landmark className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span className="truncate max-w-[130px]">{activeCashbox.titleFa || 'صندوق اصلی'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Cashbox Switcher Dropdown */}
              {isCashboxDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-2 z-50 space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 px-2 py-1">انتخاب صندوق فعال:</div>
                  {(cashBoxes.length > 0 ? cashBoxes : [{ id: 1, titleFa: 'صندوق اصلی فروشگاه', balanceIrr: 0 }]).map((cb) => (
                    <button
                      key={cb.id}
                      type="button"
                      onClick={() => {
                        setSelectedCashboxId(cb.id);
                        setIsCashboxDropdownOpen(false);
                      }}
                      className={`w-full text-right px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                        activeCashbox.id === cb.id
                          ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate">{cb.titleFa}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {((cb.balanceIrr || 0) / 10).toLocaleString('fa-IR')} ت
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsCashHidden(!isCashHidden)}
              title={isCashHidden ? 'نمایش موجودی' : 'مخفی‌سازی موجودی'}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {isCashHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="text-left">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-normal">موجودی صندوق:</span>
            <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
              {isCashHidden ? '•••••••' : `${((activeCashbox.balanceIrr || 0) / 10).toLocaleString('fa-IR')} تومان`}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Quick Start Onboarding Card (شروع سریع: X از ۳) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>شروع سریع و راه‌اندازی</span>
          </span>
          <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
            {completedStepsCount.toLocaleString('fa-IR')} از ۳
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${(completedStepsCount / 3) * 100}%` }}
          />
        </div>

        {/* Steps List */}
        <div className="space-y-2 pt-1">
          {quickStartSteps.map((step) => (
            <div
              key={step.id}
              onClick={step.onClick}
              className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between gap-3 cursor-pointer ${
                step.isCompleted
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {step.isCompleted ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {step.title}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {step.desc}
                  </div>
                </div>
              </div>

              {!step.isCompleted ? (
                <button
                  type="button"
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shrink-0 transition-transform active:scale-95 shadow-xs"
                >
                  {step.actionTitle}
                </button>
              ) : (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                  انجام شد ✔
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 3. Quick Transactions Bar (تراکنش‌ها: دریافتی / پرداختی) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">تراکنش‌های سریع</span>
          <div className="flex items-center gap-4 text-[10px] font-bold">
            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" /> دریافتی
            </span>
            <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" /> پرداختی
            </span>
          </div>
        </div>

        {/* 5 Squircle Action Buttons */}
        <div className="grid grid-cols-5 gap-2 pt-1 text-center">
          {/* Button 1: نقدی (Cash Receipt) */}
          <button
            type="button"
            onClick={() => {
              if (onQuickReceiveCash) onQuickReceiveCash();
              else onNavigateTab('TREASURY');
            }}
            className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
          >
            <div className="w-13 h-13 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 group-hover:bg-emerald-700">
              <ArrowDownLeft className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">نقدی</span>
          </button>

          {/* Button 2: نسیه (Credit / Receivable) */}
          <button
            type="button"
            onClick={() => onNavigateTab('SALES')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
          >
            <div className="w-13 h-13 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 group-hover:bg-amber-600">
              <Calendar className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">نسیه</span>
          </button>

          {/* Button 3: چک (Cheques) */}
          <button
            type="button"
            onClick={() => onNavigateTab('TREASURY')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
          >
            <div className="w-13 h-13 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow-md shadow-sky-500/20 group-hover:bg-sky-600">
              <CreditCard className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">چک</span>
          </button>

          {/* Button 4: بدهی (Debt Settlement) */}
          <button
            type="button"
            onClick={() => onNavigateTab('PARTIES')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
          >
            <div className="w-13 h-13 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/20 group-hover:bg-rose-600">
              <ArrowUpRight className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">بدهی</span>
          </button>

          {/* Button 5: هزینه (Expenses) */}
          <button
            type="button"
            onClick={() => onNavigateTab('EXPENSES_INCOMES')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
          >
            <div className="w-13 h-13 rounded-2xl bg-slate-700 dark:bg-slate-800 text-white flex items-center justify-center shadow-md shadow-slate-700/20 group-hover:bg-slate-800">
              <Wallet className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">هزینه</span>
          </button>
        </div>
      </div>

      {/* Universal AI Document & Invoice Vision Scanner Mobile Card */}
      <div
        onClick={() => {
          if (onOpenDocScanner) onOpenDocScanner();
          else window.dispatchEvent(new CustomEvent('open-ai-doc-scanner'));
        }}
        className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white rounded-3xl p-4 shadow-md flex items-center justify-between gap-3 cursor-pointer active:scale-98 transition-transform"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-md shadow-inner">
            <Camera className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black truncate">اسکن هوشمند فاکتور و رسید (AI)</span>
              <span className="px-1.5 py-0.2 text-[9px] bg-amber-400 text-slate-900 font-black rounded-full shrink-0">
                ویژه صنف‌ها
              </span>
            </div>
            <p className="text-[10px] text-white/85 mt-0.5 truncate">
              عکس فاکتور کاغذی، رسید POS یا چک را بارگذاری کن تا خودکار ثبت شود
            </p>
          </div>
        </div>
        <div className="p-2 bg-white/15 rounded-xl shrink-0">
          <ChevronLeft className="w-4 h-4 text-white" />
        </div>
      </div>

      {/* 4. Complete Mobile App Squircle Grid (Icons mirroring Dycato) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Boxes className="w-4 h-4 text-cyan-600" />
            <span>ماژول‌ها و ابزارهای سیستم</span>
          </span>
          <button
            type="button"
            onClick={onOpenQuickOperations}
            className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-0.5"
          >
            <span>جستجو در عملیات</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 4-column Mobile App Launcher Grid */}
        <div className="grid grid-cols-4 gap-y-4 gap-x-2.5 text-center">
          {/* 1. ایجنت هوشمند */}
          <button
            type="button"
            onClick={() => onNavigateTab('SMART_AGENT')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-md shadow-teal-600/20 group-hover:bg-teal-700">
              <Bot className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              ایجنت هوشمند
            </span>
          </button>

          {/* 2. فاکتور فروش */}
          <button
            type="button"
            onClick={() => onNavigateTab('SALES')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-cyan-600 text-white flex items-center justify-center shadow-md shadow-cyan-600/20 group-hover:bg-cyan-700">
              <ShoppingCart className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              فاکتور فروش
            </span>
          </button>

          {/* 3. فاکتور خرید */}
          <button
            type="button"
            onClick={() => onNavigateTab('PURCHASES')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 group-hover:bg-indigo-700">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              فاکتور خرید
            </span>
          </button>

          {/* 4. کالا و انبار */}
          <button
            type="button"
            onClick={() => onNavigateTab('INVENTORY')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/20 group-hover:bg-rose-700">
              <Package className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              کالا و انبار
            </span>
          </button>

          {/* 5. اشخاص */}
          <button
            type="button"
            onClick={() => onNavigateTab('PARTIES')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 group-hover:bg-emerald-700">
              <Users className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              اشخاص
            </span>
          </button>

          {/* 6. عملکرد فروش */}
          <button
            type="button"
            onClick={() => onNavigateTab('SALES_PERFORMANCE')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20 group-hover:bg-sky-700">
              <TrendingUp className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              عملکرد فروش
            </span>
          </button>

          {/* 6. خزانه و چک */}
          <button
            type="button"
            onClick={() => onNavigateTab('TREASURY')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-600/20 group-hover:bg-purple-700">
              <Landmark className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              خزانه و چک
            </span>
          </button>

          {/* 7. بانک و صندوق */}
          <button
            type="button"
            onClick={() => onNavigateTab('BANKS_CASH_REPORT')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 group-hover:bg-blue-700">
              <WalletCards className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              بانک و صندوق
            </span>
          </button>

          {/* 8. هزینه و درآمد */}
          <button
            type="button"
            onClick={() => onNavigateTab('EXPENSES_INCOMES')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-pink-600 text-white flex items-center justify-center shadow-md shadow-pink-600/20 group-hover:bg-pink-700">
              <Receipt className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              هزینه و درآمد
            </span>
          </button>

          {/* 9. وام‌ها */}
          <button
            type="button"
            onClick={() => onNavigateTab('LOANS')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-md shadow-violet-600/20 group-hover:bg-violet-700">
              <HandCoins className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              وام و اقساط
            </span>
          </button>

          {/* 10. سهامداران */}
          <button
            type="button"
            onClick={() => onNavigateTab('SHAREHOLDERS')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 group-hover:bg-amber-600">
              <PieChart className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              سهامداران
            </span>
          </button>

          {/* 11. سفارش خدمات */}
          <button
            type="button"
            onClick={() => onNavigateTab('SERVICES_CONTRACTING')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:bg-indigo-600">
              <ClipboardList className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              سفارش خدمات
            </span>
          </button>

          {/* 9. صنف تخصصی فعال (طلا / نصب / موبایل / رستوران / پخش) */}
          {profileCode === 'GOLD_JEWELRY' && (
            <button
              type="button"
              onClick={() => onNavigateTab('GOLD_DUAL_LEDGER')}
              className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
            >
              <div className="w-14 h-14 rounded-2xl bg-yellow-500 text-white flex items-center justify-center shadow-md shadow-yellow-500/20 group-hover:bg-yellow-600">
                <Scale className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                کاردکس طلا
              </span>
            </button>
          )}

          {profileCode === 'CCTV_SECURITY' && (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab('INSTALLATION')}
                className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
              >
                <div className="w-14 h-14 rounded-2xl bg-cyan-700 text-white flex items-center justify-center shadow-md shadow-cyan-700/20 group-hover:bg-cyan-800">
                  <Wrench className="w-7 h-7" />
                </div>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                  خدمات نصب
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('MEHREGAN_DEDICATED_INVOICE')}
                className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
              >
                <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 group-hover:bg-blue-700">
                  <FileCheck2 className="w-7 h-7" />
                </div>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                  فاکتور مهرگان
                </span>
              </button>
            </>
          )}

          {profileCode === 'MOBILE_ELECTRONICS' && (
            <button
              type="button"
              onClick={() => onNavigateTab('MOBILE_ELECTRONICS')}
              className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
            >
              <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 group-hover:bg-blue-700">
                <Smartphone className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                موبایل IMEI
              </span>
            </button>
          )}

          {profileCode === 'RESTAURANT_CAFE' && (
            <button
              type="button"
              onClick={() => onNavigateTab('RESTAURANT_CAFE')}
              className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
            >
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/20 group-hover:bg-rose-600">
                <UtensilsCrossed className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                رستوران و میزها
              </span>
            </button>
          )}

          {profileCode === 'WHOLESALE_DISTRIBUTION' && (
            <button
              type="button"
              onClick={() => onNavigateTab('WHOLESALE_DISTRIBUTION')}
              className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-600/20 group-hover:bg-amber-700">
                <Truck className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                پخش و توزیع
              </span>
            </button>
          )}

          {/* 10. حسابداری دوبل */}
          <button
            type="button"
            onClick={() => onNavigateTab('ACCOUNTING')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-md shadow-emerald-700/20 group-hover:bg-emerald-800">
              <BookOpen className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              حسابداری دوبل
            </span>
          </button>

          {/* 11. گزارش‌گیری */}
          <button
            type="button"
            onClick={() => onNavigateTab('REPORTS_HUB')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-md shadow-orange-600/20 group-hover:bg-orange-700">
              <BarChart3 className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              گزارش‌ها
            </span>
          </button>

          {/* 12. تنظیمات */}
          <button
            type="button"
            onClick={() => onNavigateTab('SETTINGS_HEALTH')}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform group"
          >
            <div className="w-14 h-14 rounded-2xl bg-slate-600 dark:bg-slate-700 text-white flex items-center justify-center shadow-md shadow-slate-600/20 group-hover:bg-slate-700">
              <Settings className="w-7 h-7" />
            </div>
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
              تنظیمات
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
