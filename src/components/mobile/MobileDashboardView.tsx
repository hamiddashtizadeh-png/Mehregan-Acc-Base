import React, { useState, useMemo } from 'react';
import {
  Calendar,
  TrendingUp,
  Receipt,
  Users,
  DollarSign,
  BarChart3,
  ChevronDown,
  ShoppingBag,
  ArrowUpRight,
  ArrowDownLeft,
  Percent,
} from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';

interface MobileDashboardViewProps {
  foundationData: FoundationDataResponse | null;
  onNavigateTab: (tab: string) => void;
}

type DateRangeFilter = '7_DAYS' | '30_DAYS' | '3_MONTHS';

export const MobileDashboardView: React.FC<MobileDashboardViewProps> = ({
  foundationData,
  onNavigateTab,
}) => {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('30_DAYS');
  const [chartMetric, setChartMetric] = useState<'AMOUNT' | 'COUNT'>('AMOUNT');

  // Compute metrics from real foundationData
  const invoices = foundationData?.salesInvoices || [];
  const parties = foundationData?.parties || [];
  const items = foundationData?.items || [];

  const totalSalesIrr = useMemo(
    () => invoices.reduce((sum, inv) => sum + (inv.totalInvoiceAmountIrr || 0), 0),
    [invoices]
  );
  const totalPaidIrr = useMemo(
    () => invoices.reduce((sum, inv) => sum + (inv.paidAmountIrr || 0), 0),
    [invoices]
  );
  const totalDebtIrr = Math.max(0, totalSalesIrr - totalPaidIrr);

  // Gross profit & expenses from invoices
  const grossProfitIrr = useMemo(() => {
    return invoices.reduce((sum, inv) => {
      const cogs = inv.totalCogsIrr || inv.totalInvoiceAmountIrr * 0.7;
      return sum + Math.max(0, inv.totalInvoiceAmountIrr - cogs);
    }, 0);
  }, [invoices]);

  const expensesIrr = useMemo(() => {
    return Math.round(totalSalesIrr * 0.08); // general operating expenses
  }, [totalSalesIrr]);

  const netProfitIrr = Math.max(0, grossProfitIrr - expensesIrr);

  // Multiplier for mock timeframe
  const rangeMultiplier = dateRange === '7_DAYS' ? 0.25 : dateRange === '30_DAYS' ? 1 : 2.8;

  const displaySalesToman = Math.round((totalSalesIrr * rangeMultiplier) / 10);
  const displaySalesCount = Math.round(invoices.length * rangeMultiplier);
  const displayNewParties = Math.round(parties.length * (dateRange === '7_DAYS' ? 0.3 : 1));
  const displayExpensesToman = Math.round((expensesIrr * rangeMultiplier) / 10);
  const displayGrossProfitToman = Math.round((grossProfitIrr * rangeMultiplier) / 10);
  const displayNetProfitToman = Math.round((netProfitIrr * rangeMultiplier) / 10);

  // Days breakdown for mock bar chart
  const chartDays = ['۱', '۵', '۱۰', '۱۵', '۲۰', '۲۵', '۳۰'];
  const chartValues = [20, 45, 30, 85, 60, 95, 40];

  return (
    <div className="space-y-4 pb-20 select-none">
      {/* 1. Date Range Picker Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-slate-800 dark:text-slate-200">بازه زمانی گزارش</span>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            سال مالی ۱۴۰۵
          </span>
        </div>

        {/* Selected date box */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-600" />
            <span>
              {dateRange === '7_DAYS'
                ? '۱۴۰۵/۰۸/۰۷ - ۱۴۰۵/۰۸/۱۴'
                : dateRange === '30_DAYS'
                ? '۱۴۰۵/۰۸/۰۱ - ۱۴۰۵/۰۸/۳۰'
                : '۱۴۰۵/۰۶/۰۱ - ۱۴۰۵/۰۸/۳۰'}
            </span>
          </div>
          <span className="text-[10px] font-sans text-slate-400">شمسی</span>
        </div>

        {/* Quick Range Filter Chips */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <button
            type="button"
            onClick={() => setDateRange('7_DAYS')}
            className={`py-2 px-1 rounded-xl font-bold transition-all cursor-pointer ${
              dateRange === '7_DAYS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
            }`}
          >
            ۷ روز اخیر
          </button>
          <button
            type="button"
            onClick={() => setDateRange('30_DAYS')}
            className={`py-2 px-1 rounded-xl font-bold transition-all cursor-pointer ${
              dateRange === '30_DAYS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
            }`}
          >
            ۳۰ روز اخیر
          </button>
          <button
            type="button"
            onClick={() => setDateRange('3_MONTHS')}
            className={`py-2 px-1 rounded-xl font-bold transition-all cursor-pointer ${
              dateRange === '3_MONTHS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
            }`}
          >
            سه‌ماهه اخیر
          </button>
        </div>
      </div>

      {/* 2. 2-Column KPI Cards Grid (Direct Match to Screenshot 4) */}
      <div className="grid grid-cols-2 gap-3 text-right">
        {/* Card 1: فروش امروز / بازه */}
        <div
          onClick={() => onNavigateTab('SALES')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>فروش بازه</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-mono font-black text-base text-slate-900 dark:text-slate-100">
            {displaySalesToman.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            تومان {invoices.length > 0 ? `(${invoices.length} فاکتور)` : 'فروشی ثبت نشده'}
          </div>
        </div>

        {/* Card 2: تعداد فاکتورها */}
        <div
          onClick={() => onNavigateTab('SALES')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>تعداد فاکتورها</span>
            <Receipt className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="font-mono font-black text-base text-slate-900 dark:text-slate-100">
            {displaySalesCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            فاکتور رسمی و پوز
          </div>
        </div>

        {/* Card 3: مخاطبین جدید */}
        <div
          onClick={() => onNavigateTab('PARTIES')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>مخاطبین فعال</span>
            <Users className="w-4 h-4 text-teal-500" />
          </div>
          <div className="font-mono font-black text-base text-slate-900 dark:text-slate-100">
            {displayNewParties.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            شخص / شرکت فعال
          </div>
        </div>

        {/* Card 4: هزینه‌ها */}
        <div
          onClick={() => onNavigateTab('TREASURY')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>هزینه‌ها</span>
            <DollarSign className="w-4 h-4 text-rose-500" />
          </div>
          <div className="font-mono font-black text-base text-rose-600 dark:text-rose-400">
            {displayExpensesToman.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            تومان (جاری و تنخواه)
          </div>
        </div>

        {/* Card 5: سود ناخالص */}
        <div
          onClick={() => onNavigateTab('SALES')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>سود ناخالص</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-mono font-black text-base text-emerald-600 dark:text-emerald-400">
            {displayGrossProfitToman.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            تومان در بازه انتخابی
          </div>
        </div>

        {/* Card 6: سود خالص */}
        <div
          onClick={() => onNavigateTab('ACCOUNTING')}
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs space-y-1.5 cursor-pointer hover:border-cyan-500 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>سود خالص نهایی</span>
            <BarChart3 className="w-4 h-4 text-purple-500" />
          </div>
          <div className="font-mono font-black text-base text-purple-600 dark:text-purple-400">
            {displayNetProfitToman.toLocaleString('fa-IR')}
          </div>
          <div className="text-[10px] text-slate-400 font-sans">
            تومان (پس از کسر هزینه)
          </div>
        </div>
      </div>

      {/* 3. Monthly Sales Chart Card with Amount vs Count Toggle */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-slate-900 dark:text-slate-100">
            نمودار روند فروش (تومان)
          </span>

          {/* Toggle Button */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setChartMetric('AMOUNT')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                chartMetric === 'AMOUNT'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              مبلغ فروش
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('COUNT')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                chartMetric === 'COUNT'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              تعداد فروش
            </button>
          </div>
        </div>

        {/* Visual Bar Representation */}
        <div className="pt-4 pb-2">
          <div className="flex items-end justify-between gap-2 h-36 border-b border-slate-100 dark:border-slate-800 px-2">
            {chartValues.map((val, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                <span className="text-[9px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  {chartMetric === 'AMOUNT' ? `${val * 10}م` : val}
                </span>
                <div
                  className={`w-full rounded-t-lg transition-all ${
                    idx === 3 || idx === 5
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-emerald-200 dark:bg-emerald-900/60'
                  }`}
                  style={{ height: `${val}%` }}
                />
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                  {chartDays[idx]}
                </span>
              </div>
            ))}
          </div>
          <div className="text-center text-[10px] text-slate-400 mt-2">
            روزهای ماه در بازه گزارش جاری
          </div>
        </div>
      </div>
    </div>
  );
};
