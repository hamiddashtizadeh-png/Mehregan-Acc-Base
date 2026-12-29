import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Printer,
  Download,
  Search,
  Calendar,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  TrendingUp,
  TrendingDown,
  Package,
  AlertTriangle,
  Award,
  BarChart3,
  Layers,
  Tag,
  X,
  ChevronDown,
  CreditCard,
  Loader2,
  ClipboardList,
} from 'lucide-react';
import { FoundationDataResponse, ItemKardexEntry, PartyRecord } from '../../types/foundation';
import {
  ProfitLossReportSnapshot,
  computeDebtorsCreditorsReport,
  computeInventoryReport,
  computeItemPartySalePrices,
  computeItemProfitReport,
  computeItemPurchasePrices,
  computeMonthlyTrendReport,
  computePendingChequesReport,
  computeProfitLossReport,
} from '../../utils/agentAnalytics';
import {
  buildPrintFooterHtml,
  buildPrintHeaderHtml,
  escapePrintHtml,
  printHtmlContent,
} from '../../utils/printUtils';

export interface BaseReportPanelProps {
  foundationData: FoundationDataResponse | null;
  currencyLabel: string;
  toDisplayNum: (irr: number) => number;
  fmtIrr: (irr: number) => string;
  renderAnimatedNumber: (
    val: number,
    opts?: { decimals?: number; suffix?: string; className?: string }
  ) => React.ReactNode;
}

function csvEscape(val: string | number): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const content =
    '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

function normalizeFaSearch(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
}

const SearchableSelect: React.FC<{
  value: string;
  onChange: (val: string) => void;
  options: SearchableOption[];
  placeholder: string;
  allLabel: string;
  className?: string;
  accent?: 'indigo' | 'amber' | 'teal';
}> = ({ value, onChange, options, placeholder, allLabel, className = '', accent = 'teal' }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeFaSearch(query);
    if (!q) return options.slice(0, 80);
    return options
      .filter((o) =>
        normalizeFaSearch(`${o.label} ${o.sublabel || ''} ${o.searchText || ''}`).includes(q)
      )
      .slice(0, 80);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const ringCls =
    accent === 'amber'
      ? 'focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/15'
      : accent === 'indigo'
      ? 'focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/15'
      : 'focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/15';

  const activeCls =
    accent === 'amber'
      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
      : accent === 'indigo'
      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
      : 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200';

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <div
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className={`flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs transition-all cursor-text ${ringCls}`}
      >
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={open ? query : selectedOption ? selectedOption.label : ''}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
            }
          }}
          placeholder={selectedOption ? selectedOption.label : placeholder}
          className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-medium outline-hidden"
        />
        {value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
              setQuery('');
            }}
            className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            title="پاک کردن انتخاب"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </div>

      {open && (
        <div className="absolute z-30 right-0 left-0 mt-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1c22] shadow-xl max-h-60 overflow-y-auto py-1">
          <button
            type="button"
            onClick={() => {
              onChange('');
              setQuery('');
              setOpen(false);
            }}
            className={`w-full text-right px-3 py-2 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between ${
              !value ? activeCls : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>{allLabel}</span>
            {!value && <span className="text-[10px]">✓</span>}
          </button>
          <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-4 text-center text-[11px] text-slate-500">
              موردی با عبارت جستجو‌شده یافت نشد.
            </div>
          ) : (
            filteredOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setQuery('');
                  setOpen(false);
                }}
                className={`w-full text-right px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer flex items-center justify-between gap-2 ${
                  value === opt.value ? `${activeCls} font-black` : 'text-slate-800 dark:text-slate-100 font-semibold'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.sublabel && (
                  <span className="font-mono text-[10px] text-slate-400 shrink-0" dir="ltr">
                    {opt.sublabel}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 1. PROFIT & LOSS REPORT PANEL (صورت سود و زیان)
// ============================================================================
export const ProfitLossPanel: React.FC<
  BaseReportPanelProps & {
    initialFromJalali?: string | null;
    initialToJalali?: string | null;
    initialLabelFa?: string;
    onOpenExpenses?: () => void;
  }
> = ({
  foundationData,
  currencyLabel,
  toDisplayNum,
  fmtIrr,
  renderAnimatedNumber,
  initialFromJalali = null,
  initialToJalali = null,
  initialLabelFa = 'کل سال مالی',
}) => {
  const [fromDate, setFromDate] = useState(initialFromJalali || '');
  const [toDate, setToDate] = useState(initialToJalali || '');
  const [subTab, setSubTab] = useState<'STATEMENT' | 'EXPENSES' | 'INVOICES' | 'MONTHLY'>('STATEMENT');

  const activeLabel = useMemo(() => {
    const f = fromDate.trim();
    const t = toDate.trim();
    if (!f && !t) return initialFromJalali || initialToJalali ? 'کل سال مالی' : initialLabelFa;
    if (f && t) return `از ${f} تا ${t}`;
    if (f) return `از ${f} به بعد`;
    return `تا تاریخ ${t}`;
  }, [fromDate, toDate, initialFromJalali, initialToJalali, initialLabelFa]);

  const report: ProfitLossReportSnapshot = useMemo(
    () =>
      computeProfitLossReport(
        foundationData,
        fromDate.trim() || null,
        toDate.trim() || null,
        activeLabel
      ),
    [foundationData, fromDate, toDate, activeLabel]
  );

  const isProfit = report.netProfitIrr >= 0;
  const maxExp = Math.max(1, ...report.expenseByCategory.map((e) => e.amountIrr));

  const handlePrint = () => {
    const rowsHtml = report.lines
      .map(
        (l) => `<tr style="${l.sign === 'TOTAL' ? 'font-weight:900;background:#f1f5f9;' : l.sign === 'SUBTOTAL' ? 'font-weight:800;background:#f8fafc;' : ''}">
          <td>${escapePrintHtml(l.labelFa)}</td>
          <td class="mrpt-num">${fmtIrr(l.amountIrr)}</td>
          <td>${escapePrintHtml(l.noteFa || (l.count !== undefined ? `${l.count.toLocaleString('fa-IR')} فقره` : '-'))}</td>
        </tr>`
      )
      .join('');
    const bodyHtml = `${buildPrintHeaderHtml({
      title: `صورت سود و زیان (${report.periodLabelFa})`,
      subtitle: `واحد مبالغ: ${currencyLabel}`,
      metaRows: [
        { label: 'فروش خالص', value: `${fmtIrr(report.netSalesIrr)} ${currencyLabel}` },
        { label: 'سود ناخالص', value: `${fmtIrr(report.grossProfitIrr)} ${currencyLabel}` },
        { label: 'هزینه‌های عملیاتی', value: `${fmtIrr(report.operatingExpensesIrr)} ${currencyLabel}` },
        { label: isProfit ? 'سود خالص' : 'زیان خالص', value: `${fmtIrr(report.netProfitIrr)} ${currencyLabel}` },
      ],
    })}
    <table class="mrpt-table">
      <thead><tr><th>سرفصل مالی</th><th>مبلغ (${currencyLabel})</th><th>توضیحات</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    ${buildPrintFooterHtml('گزارش صورت سود و زیان — حسابدار هوشمند مهرگان')}`;
    void printHtmlContent({ title: 'صورت سود و زیان', bodyHtml });
  };

  const handleCsv = () => {
    downloadCsv(
      `profit-loss-${fromDate || 'all'}.csv`,
      ['سرفصل مالی', `مبلغ (${currencyLabel})`, 'توضیحات'],
      report.lines.map((l) => [l.labelFa, toDisplayNum(l.amountIrr), l.noteFa || ''])
    );
  };

  return (
    <div className="space-y-3.5 min-w-0">
      {/* Hero Banner */}
      <div
        className={`agent-anim-card relative overflow-hidden rounded-3xl border p-4 sm:p-5 ${
          isProfit
            ? 'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-l from-emerald-50/90 via-white to-teal-50/60 dark:from-[#081c17] dark:via-[#0c1619] dark:to-[#0b1b20]'
            : 'border-rose-200/90 dark:border-rose-800/70 bg-gradient-to-l from-rose-50/90 via-white to-amber-50/50 dark:from-[#1f0d12] dark:via-[#0d1518] dark:to-[#0b191d]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg ${
                isProfit
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25'
                  : 'bg-gradient-to-br from-rose-500 to-orange-500 shadow-rose-500/25'
              }`}
            >
              {isProfit ? <TrendingUp className="w-7 h-7" /> : <TrendingDown className="w-7 h-7" />}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                صورت سود و زیان جامع · {report.periodLabelFa}
              </div>
              <h3 className="font-heading text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                {isProfit ? 'سود خالص دوره' : 'زیان خالص دوره'}
              </h3>
              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap tabular-nums">
                <span>فروش خالص: {fmtIrr(report.netSalesIrr)} {currencyLabel}</span>
                <span>·</span>
                <span>حاشیه سود ناخالص: {report.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</span>
                <span>·</span>
                <span>حاشیه سود خالص: {report.netMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</span>
              </div>
            </div>
          </div>

          <div className="text-right lg:text-left shrink-0 tabular-nums">
            <div
              className={`font-heading text-2xl sm:text-3xl font-black ${
                isProfit ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {renderAnimatedNumber(toDisplayNum(Math.abs(report.netProfitIrr)), {
                suffix: currencyLabel,
              })}
            </div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              {isProfit ? 'مازاد درآمد بر هزینه‌ها' : 'فزونی هزینه‌ها بر درآمدها'}
            </div>
          </div>
        </div>

        {/* Inline Jalali Date Range Controls + Export */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/70 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              بازه:
            </span>
            <input
              type="text"
              dir="ltr"
              placeholder="از 1404/01/01"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-28 h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />
            <span className="text-slate-400">تا</span>
            <input
              type="text"
              dir="ltr"
              placeholder="تا 1404/12/29"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-28 h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="h-9 px-3 rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                کل سال مالی
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-teal-400 inline-flex items-center gap-1.5 cursor-pointer min-h-[38px]"
            >
              <Printer className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              چاپ
            </button>
            <button
              type="button"
              onClick={handleCsv}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-teal-400 inline-flex items-center gap-1.5 cursor-pointer min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              اکسل
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'فروش خالص', val: report.netSalesIrr, sub: `${report.salesInvoicesCount.toLocaleString('fa-IR')} فاکتور فروش`, cls: 'text-slate-900 dark:text-white' },
          { label: 'بهای تمام‌شده (COGS)', val: report.totalCogsIrr, sub: `خرید دوره: ${fmtIrr(report.totalPurchasesIrr)}`, cls: 'text-amber-800 dark:text-amber-300' },
          { label: 'سود ناخالص', val: report.grossProfitIrr, sub: `${report.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪ حاشیه سود`, cls: report.grossProfitIrr >= 0 ? 'text-teal-700 dark:text-teal-300' : 'text-rose-700 dark:text-rose-300' },
          { label: 'هزینه‌های عملیاتی', val: report.operatingExpensesIrr, sub: `درآمد متفرقه: ${fmtIrr(report.otherIncomesIrr)}`, cls: 'text-rose-700 dark:text-rose-300' },
        ].map((k, idx) => (
          <div
            key={k.label}
            className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3.5"
            style={{ animationDelay: `${60 + idx * 50}ms` }}
          >
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className={`font-heading text-lg font-black mt-1 tabular-nums ${k.cls}`}>
              {renderAnimatedNumber(toDisplayNum(k.val), { suffix: currencyLabel })}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] overflow-hidden">
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto scrollbar-none">
          {(
            [
              { key: 'STATEMENT', label: 'صورت سود و زیان' },
              { key: 'EXPENSES', label: `هزینه‌ها (${report.expenseByCategory.length.toLocaleString('fa-IR')})` },
              { key: 'INVOICES', label: `پرسودترین فاکتورها (${report.topProfitInvoices.length.toLocaleString('fa-IR')})` },
              { key: 'MONTHLY', label: `تفکیک ماهانه (${report.monthlyRows.length.toLocaleString('fa-IR')})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                subTab === t.key
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="max-h-[52vh] overflow-y-auto overflow-x-auto">
          {subTab === 'STATEMENT' && (
            <table className="w-full min-w-[600px] text-xs text-right tabular-nums">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-extrabold">سرفصل حسابداری</th>
                  <th className="py-2.5 px-4 font-extrabold text-left">مبلغ ({currencyLabel})</th>
                  <th className="py-2.5 px-4 font-extrabold">توضیحات / تعداد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
                {report.lines.map((l, idx) => (
                  <tr
                    key={l.key}
                    className={`agent-row-in ${
                      l.sign === 'TOTAL'
                        ? isProfit
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/45 font-black text-sm'
                          : 'bg-rose-50/90 dark:bg-rose-950/45 font-black text-sm'
                        : l.sign === 'SUBTOTAL'
                        ? 'bg-slate-50/90 dark:bg-slate-900/60 font-extrabold'
                        : ''
                    }`}
                    style={{ animationDelay: `${idx * 35}ms` }}
                  >
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-100">{l.labelFa}</td>
                    <td
                      className={`py-3 px-4 text-left whitespace-nowrap font-bold ${
                        l.sign === 'TOTAL'
                          ? isProfit
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                          : l.sign === 'SUB'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {l.sign === 'SUB' && l.amountIrr > 0 ? '− ' : ''}
                      {fmtIrr(Math.abs(l.amountIrr))}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {l.noteFa || (l.count !== undefined ? `${l.count.toLocaleString('fa-IR')} سند` : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === 'EXPENSES' && (
            <div className="p-4 space-y-3">
              {report.expenseByCategory.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">هیچ هزینه‌ای در این بازه ثبت نشده است.</div>
              ) : (
                report.expenseByCategory.map((e, i) => (
                  <div key={e.categoryFa} className="space-y-1 agent-row-in" style={{ animationDelay: `${i * 35}ms` }}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800 dark:text-slate-200">
                        {e.categoryFa}{' '}
                        <span className="text-[10px] font-normal text-slate-400">({e.count.toLocaleString('fa-IR')} فقره)</span>
                      </span>
                      <span className="tabular-nums text-rose-700 dark:text-rose-300">
                        {fmtIrr(e.amountIrr)} {currencyLabel}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-rose-500 to-amber-400 agent-anim-bar-x"
                        style={{ width: `${Math.max(4, (e.amountIrr / maxExp) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'INVOICES' && (
            <table className="w-full min-w-[680px] text-xs text-right tabular-nums">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-extrabold">شماره فاکتور</th>
                  <th className="py-2.5 px-3 font-extrabold">تاریخ</th>
                  <th className="py-2.5 px-3 font-extrabold">مشتری</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">فروش</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">بهای تمام‌شده</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">سود</th>
                  <th className="py-2.5 px-3 font-extrabold text-center">حاشیه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
                {report.topProfitInvoices.map((inv) => (
                  <tr key={inv.invoiceNumber} className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">{inv.invoiceNumber}</td>
                    <td className="py-2.5 px-3 text-slate-500">{inv.dateJalali}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">{inv.customerTitleFa}</td>
                    <td className="py-2.5 px-3 text-left">{fmtIrr(inv.salesIrr)}</td>
                    <td className="py-2.5 px-3 text-left text-slate-500">{fmtIrr(inv.cogsIrr)}</td>
                    <td className={`py-2.5 px-3 text-left font-black ${inv.profitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                      {fmtIrr(inv.profitIrr)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold">{inv.marginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === 'MONTHLY' && (
            <table className="w-full min-w-[680px] text-xs text-right tabular-nums">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-extrabold">ماه</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">فروش</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">سود ناخالص</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">هزینه‌ها</th>
                  <th className="py-2.5 px-3 font-extrabold text-left">سود خالص</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
                {report.monthlyRows.map((m) => (
                  <tr key={m.monthKey} className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20">
                    <td className="py-2.5 px-3 font-extrabold text-slate-900 dark:text-slate-100">{m.labelFa}</td>
                    <td className="py-2.5 px-3 text-left">{fmtIrr(m.salesIrr)}</td>
                    <td className="py-2.5 px-3 text-left text-teal-700 dark:text-teal-300">{fmtIrr(m.grossProfitIrr)}</td>
                    <td className="py-2.5 px-3 text-left text-rose-600 dark:text-rose-400">{fmtIrr(m.expensesIrr)}</td>
                    <td className={`py-2.5 px-3 text-left font-black ${m.netProfitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                      {fmtIrr(m.netProfitIrr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. INVENTORY REPORT PANEL (موجودی کلی کالاها و موجودی کالای خاص)
// ============================================================================
export const InventoryReportPanel: React.FC<
  BaseReportPanelProps & {
    initialQuery?: string;
    onInspectItemProfit?: (itemId: number) => void;
    onInspectItemPurchases?: (itemId: number) => void;
  }
> = ({
  foundationData,
  currencyLabel,
  toDisplayNum,
  fmtIrr,
  renderAnimatedNumber,
  initialQuery = '',
  onInspectItemProfit,
  onInspectItemPurchases,
}) => {
  const [search, setSearch] = useState(initialQuery);
  const [filter, setFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW' | 'OUT'>('ALL');

  const snapshot = useMemo(() => computeInventoryReport(foundationData), [foundationData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.rows.filter((r) => {
      if (filter === 'IN_STOCK' && r.stock <= 0) return false;
      if (filter === 'LOW' && !r.isLow) return false;
      if (filter === 'OUT' && !r.isOut) return false;
      if (!q) return true;
      return (
        (r.item.titleFa || '').toLowerCase().includes(q) ||
        (r.item.itemCode || '').toLowerCase().includes(q) ||
        (r.item.model || '').toLowerCase().includes(q) ||
        (r.item.brandName || '').toLowerCase().includes(q)
      );
    });
  }, [snapshot.rows, search, filter]);

  const handlePrint = () => {
    const bodyHtml = `${buildPrintHeaderHtml({
      title: 'گزارش جامع موجودی و ارزش انبار',
      subtitle: `تعداد اقلام: ${filtered.length.toLocaleString('fa-IR')} | واحد: ${currencyLabel}`,
      metaRows: [
        { label: 'جمع تعداد موجودی', value: snapshot.totalUnitsOnHand.toLocaleString('fa-IR') },
        { label: 'ارزش خرید انبار', value: `${fmtIrr(snapshot.totalValuationIrr)} ${currencyLabel}` },
        { label: 'ارزش فروش بالقوه', value: `${fmtIrr(snapshot.totalPotentialRevenueIrr)} ${currencyLabel}` },
        { label: 'ناموجود / کم‌موجود', value: `${snapshot.outOfStockCount} / ${snapshot.lowStockCount}` },
      ],
    })}
    <table class="mrpt-table">
      <thead><tr><th>کد</th><th>نام کالا</th><th>موجودی</th><th>فی خرید</th><th>فی فروش</th><th>ارزش انبار (${currencyLabel})</th></tr></thead>
      <tbody>${filtered
        .map(
          (r) => `<tr><td class="mrpt-mono">${escapePrintHtml(r.item.itemCode)}</td><td>${escapePrintHtml(r.item.titleFa)}</td><td class="mrpt-num">${r.stock.toLocaleString('fa-IR')} ${escapePrintHtml(r.item.unitNameFa || 'عدد')}</td><td class="mrpt-num">${fmtIrr(r.purchasePriceIrr)}</td><td class="mrpt-num">${fmtIrr(r.salePriceIrr)}</td><td class="mrpt-num">${fmtIrr(r.valuationIrr)}</td></tr>`
        )
        .join('')}</tbody>
    </table>
    ${buildPrintFooterHtml('گزارش موجودی انبار — حسابدار هوشمند مهرگان')}`;
    void printHtmlContent({ title: 'گزارش موجودی کالاها', bodyHtml });
  };

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-teal-200/90 dark:border-teal-800/70 bg-gradient-to-l from-teal-50/90 via-white to-cyan-50/50 dark:from-[#081b1e] dark:via-[#0c171a] dark:to-[#091c1e] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-teal-500/25">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                پایش موجودی و ارزش‌گذاری انبار
              </div>
              <h3 className="font-heading text-xl font-black text-slate-900 dark:text-white">
                {snapshot.totalItemsCount.toLocaleString('fa-IR')} قلم کالا ·{' '}
                {snapshot.totalUnitsOnHand.toLocaleString('fa-IR')} واحد موجود
              </h3>
            </div>
          </div>
          <div className="text-right lg:text-left tabular-nums">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300">ارزش کل انبار (بهای خرید)</div>
            <div className="font-heading text-2xl font-black text-slate-900 dark:text-white">
              {renderAnimatedNumber(toDisplayNum(snapshot.totalValuationIrr), { suffix: currencyLabel })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[10px] text-slate-500">ارزش فروش بالقوه</div>
            <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              {fmtIrr(snapshot.totalPotentialRevenueIrr)} {currencyLabel}
            </div>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[10px] text-slate-500">سود بالقوه موجودی</div>
            <div className="text-sm font-black text-teal-700 dark:text-teal-300 tabular-nums">
              {fmtIrr(snapshot.totalPotentialRevenueIrr - snapshot.totalValuationIrr)} {currencyLabel}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-900/60 p-2.5">
            <div className="text-[10px] text-amber-700 dark:text-amber-300">در نقطه هشدار</div>
            <div className="text-sm font-black text-amber-900 dark:text-amber-200 tabular-nums">
              {snapshot.lowStockCount.toLocaleString('fa-IR')} کالا
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-900/60 p-2.5">
            <div className="text-[10px] text-rose-700 dark:text-rose-300">ناموجود</div>
            <div className="text-sm font-black text-rose-900 dark:text-rose-200 tabular-nums">
              {snapshot.outOfStockCount.toLocaleString('fa-IR')} کالا
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto scrollbar-none">
            {(
              [
                { key: 'ALL', label: `همه (${snapshot.totalItemsCount.toLocaleString('fa-IR')})` },
                { key: 'IN_STOCK', label: 'موجود' },
                { key: 'LOW', label: `کم‌موجود (${snapshot.lowStockCount.toLocaleString('fa-IR')})` },
                { key: 'OUT', label: `ناموجود (${snapshot.outOfStockCount.toLocaleString('fa-IR')})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  filter === t.key ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی نام، کد یا مدل..."
                className="w-full h-9 pr-8 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-teal-500"
              />
            </div>
            <button type="button" onClick={handlePrint} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Printer className="w-3.5 h-3.5 text-teal-600" /> چاپ
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'inventory-report.csv',
                  ['کد', 'نام کالا', 'موجودی', 'واحد', `فی خرید (${currencyLabel})`, `فی فروش (${currencyLabel})`, `ارزش انبار (${currencyLabel})`],
                  filtered.map((r) => [
                    r.item.itemCode,
                    r.item.titleFa,
                    r.stock,
                    r.item.unitNameFa || 'عدد',
                    toDisplayNum(r.purchasePriceIrr),
                    toDisplayNum(r.salePriceIrr),
                    toDisplayNum(r.valuationIrr),
                  ])
                )
              }
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
            </button>
          </div>
        </div>

        <div className="max-h-[52vh] overflow-y-auto overflow-x-auto">
          <table className="w-full min-w-[820px] table-fixed text-xs text-right tabular-nums border-collapse">
            <colgroup>
              <col className="w-[100px]" />
              <col />
              <col className="w-[108px]" />
              <col className="w-[116px]" />
              <col className="w-[116px]" />
              <col className="w-[126px]" />
              <col className="w-[130px]" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-extrabold">کد کالا</th>
                <th className="py-2.5 px-3 font-extrabold">نام کالا / انبارها</th>
                <th className="py-2.5 px-3 font-extrabold text-center">موجودی</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فی خرید</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فی فروش</th>
                <th className="py-2.5 px-3 font-extrabold text-left">ارزش ({currencyLabel})</th>
                <th className="py-2.5 px-3 font-extrabold text-center">تحلیل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {filtered.map((r, i) => (
                <tr key={r.item.id} className="agent-row-in hover:bg-teal-50/40 dark:hover:bg-teal-950/20 align-top" style={{ animationDelay: `${Math.min(i * 18, 250)}ms` }}>
                  <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate" dir="ltr">{r.item.itemCode}</td>
                  <td className="py-2.5 px-3 break-words">
                    <div className="font-bold text-slate-900 dark:text-white">{r.item.titleFa}</div>
                    {r.warehousesBreakdown.length > 0 && (
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {r.warehousesBreakdown.map((w) => `${w.warehouseTitleFa}: ${w.qty.toLocaleString('fa-IR')}`).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <span className={`font-black ${r.isOut ? 'text-rose-600 dark:text-rose-400' : r.isLow ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-300'}`}>
                      {r.stock.toLocaleString('fa-IR')}
                    </span>{' '}
                    <span className="text-[10px] text-slate-500">{r.item.unitNameFa || 'عدد'}</span>
                    {r.isOut && <AlertTriangle className="w-3 h-3 text-rose-500 inline mr-1" />}
                  </td>
                  <td className="py-2.5 px-3 text-left text-slate-600 dark:text-slate-300">{fmtIrr(r.purchasePriceIrr)}</td>
                  <td className="py-2.5 px-3 text-left text-slate-800 dark:text-slate-100 font-bold">{fmtIrr(r.salePriceIrr)}</td>
                  <td className="py-2.5 px-3 text-left font-black text-teal-700 dark:text-teal-300">{fmtIrr(r.valuationIrr)}</td>
                  <td className="py-2.5 px-2 text-center">
                    <div className="inline-flex items-center gap-1">
                      {onInspectItemProfit && (
                        <button
                          type="button"
                          onClick={() => onInspectItemProfit(r.item.id)}
                          className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold hover:bg-emerald-100 cursor-pointer"
                        >
                          سود
                        </button>
                      )}
                      {onInspectItemPurchases && (
                        <button
                          type="button"
                          onClick={() => onInspectItemPurchases(r.item.id)}
                          className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[10px] font-bold hover:bg-amber-100 cursor-pointer"
                        >
                          خرید
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">کالایی مطابق جستجوی شما یافت نشد.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. DEBTORS & CREDITORS REPORT PANEL (لیست بدهکاران و بستانکاران + عملیات)
// ============================================================================
export const DebtorsCreditorsPanel: React.FC<
  BaseReportPanelProps & {
    initialFilter?: 'ALL' | 'DEBTOR' | 'CREDITOR' | 'SETTLED';
    onOpenStatement: (party: PartyRecord) => void;
    onPartyAction: (action: 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT', party: PartyRecord) => void;
  }
> = ({
  foundationData,
  currencyLabel,
  toDisplayNum,
  fmtIrr,
  renderAnimatedNumber,
  initialFilter = 'ALL',
  onOpenStatement,
  onPartyAction,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'DEBTOR' | 'CREDITOR' | 'SETTLED'>(initialFilter);
  const [search, setSearch] = useState('');

  const report = useMemo(() => computeDebtorsCreditorsReport(foundationData), [foundationData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.rows.filter((r) => {
      if (filter === 'DEBTOR' && !(r.netBalanceIrr < 0)) return false;
      if (filter === 'CREDITOR' && !(r.netBalanceIrr > 0)) return false;
      if (filter === 'SETTLED' && r.netBalanceIrr !== 0) return false;
      if (!q) return true;
      return (
        (r.party.fullName || '').toLowerCase().includes(q) ||
        (r.party.companyTitle || '').toLowerCase().includes(q) ||
        (r.party.partyCode || '').toLowerCase().includes(q) ||
        (r.party.mobile || '').includes(q)
      );
    });
  }, [report.rows, filter, search]);

  return (
    <div className="space-y-3.5 min-w-0">
      {/* KPI Hero */}
      <div className="agent-anim-card grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-3xl border border-rose-200/90 dark:border-rose-800/70 bg-gradient-to-l from-rose-50/90 via-white to-orange-50/40 dark:from-[#1f0d12] dark:to-[#0d1518] p-4">
          <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
            مطالبات از بدهکاران ({report.debtorsCount.toLocaleString('fa-IR')} نفر)
          </div>
          <div className="font-heading text-2xl font-black text-rose-700 dark:text-rose-300 mt-1 tabular-nums">
            {renderAnimatedNumber(toDisplayNum(report.totalReceivablesIrr), { suffix: currencyLabel })}
          </div>
        </div>
        <div className="rounded-3xl border border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-l from-emerald-50/90 via-white to-teal-50/40 dark:from-[#081c17] dark:to-[#0c1619] p-4">
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            بدهی به بستانکاران ({report.creditorsCount.toLocaleString('fa-IR')} نفر)
          </div>
          <div className="font-heading text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
            {renderAnimatedNumber(toDisplayNum(report.totalPayablesIrr), { suffix: currencyLabel })}
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 p-4">
          <div className="text-xs font-bold text-slate-600 dark:text-slate-300">وضعیت خالص حساب اشخاص</div>
          <div className={`font-heading text-2xl font-black mt-1 tabular-nums ${report.netPositionIrr >= 0 ? 'text-teal-700 dark:text-teal-300' : 'text-amber-700 dark:text-amber-300'}`}>
            {renderAnimatedNumber(toDisplayNum(Math.abs(report.netPositionIrr)), { suffix: currencyLabel })}
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
            {report.netPositionIrr >= 0 ? 'خالص به نفع مجموعه (طلبکار)' : 'خالص بدهی مجموعه'}
          </div>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto scrollbar-none">
            {(
              [
                { key: 'ALL', label: `همه (${report.rows.length.toLocaleString('fa-IR')})` },
                { key: 'DEBTOR', label: `بدهکاران (${report.debtorsCount.toLocaleString('fa-IR')})` },
                { key: 'CREDITOR', label: `بستانکاران (${report.creditorsCount.toLocaleString('fa-IR')})` },
                { key: 'SETTLED', label: `تسویه (${report.settledCount.toLocaleString('fa-IR')})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  filter === t.key ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="نام، کد معین یا موبایل..."
                className="w-full h-9 pr-8 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-teal-500"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'debtors-creditors.csv',
                  ['کد معین', 'نام شخص', 'موبایل', `مانده (${currencyLabel})`, 'وضعیت'],
                  filtered.map((r) => [
                    r.party.partyCode,
                    r.party.fullName,
                    r.party.mobile || '',
                    toDisplayNum(Math.abs(r.netBalanceIrr)),
                    r.netBalanceIrr < 0 ? 'بدهکار' : r.netBalanceIrr > 0 ? 'بستانکار' : 'تسویه',
                  ])
                )
              }
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
            </button>
          </div>
        </div>

        <div className="max-h-[54vh] overflow-y-auto overflow-x-auto">
          <table className="w-full min-w-[900px] table-fixed text-xs text-right tabular-nums border-collapse">
            <colgroup>
              <col className="w-[88px]" />
              <col />
              <col className="w-[152px]" />
              <col className="w-[290px]" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-extrabold">کد</th>
                <th className="py-2.5 px-3 font-extrabold">طرف حساب / نوع</th>
                <th className="py-2.5 px-3 font-extrabold text-left">مانده رسمی ({currencyLabel})</th>
                <th className="py-2.5 px-3 font-extrabold text-center">عملیات سریع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {filtered.map((r, i) => {
                const isDeb = r.netBalanceIrr < 0;
                const isCred = r.netBalanceIrr > 0;
                return (
                  <tr key={r.party.id} className="agent-row-in hover:bg-teal-50/40 dark:hover:bg-teal-950/20" style={{ animationDelay: `${Math.min(i * 18, 260)}ms` }}>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-500" dir="ltr">{r.party.partyCode}</td>
                    <td className="py-2.5 px-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenStatement(r.party)}
                        className="font-extrabold text-slate-900 dark:text-white hover:text-teal-600 dark:hover:text-teal-300 cursor-pointer text-right block truncate max-w-full"
                      >
                        {r.party.fullName}
                      </button>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                        {r.party.companyTitle && <span>{r.party.companyTitle} ·</span>}
                        <span>{r.isSupplier && r.isCustomer ? 'مشتری / تأمین‌کننده' : r.isSupplier ? 'تأمین‌کننده' : 'مشتری'}</span>
                        {r.party.mobile && <span dir="ltr">· {r.party.mobile}</span>}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-left whitespace-nowrap">
                      <div className={`font-black ${isDeb ? 'text-rose-700 dark:text-rose-300' : isCred ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500'}`}>
                        {r.netBalanceIrr === 0 ? 'تسویه' : fmtIrr(Math.abs(r.netBalanceIrr))}
                      </div>
                      {r.netBalanceIrr !== 0 && (
                        <div className={`text-[10px] font-bold ${isDeb ? 'text-rose-600/80 dark:text-rose-400/80' : 'text-emerald-600/80 dark:text-emerald-400/80'}`}>
                          {isDeb ? 'بدهکار' : 'بستانکار'}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenStatement(r.party)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400 text-[10px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileText className="w-3 h-3 text-teal-600" /> تفصیلی
                        </button>
                        <button
                          type="button"
                          onClick={() => onPartyAction('SALE', r.party)}
                          className="px-2 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3" /> فروش
                        </button>
                        {r.isSupplier && (
                          <button
                            type="button"
                            onClick={() => onPartyAction('PURCHASE', r.party)}
                            className="px-2 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShoppingCart className="w-3 h-3" /> خرید
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPartyAction('RECEIPT', r.party)}
                          className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowDownLeft className="w-3 h-3" /> دریافت
                        </button>
                        <button
                          type="button"
                          onClick={() => onPartyAction('PAYMENT', r.party)}
                          className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3 h-3" /> پرداخت
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. ITEM SALE PRICES TO A PARTY (قیمت‌های فروخته‌شده یک کالا به یک شخص)
// ============================================================================
export const ItemPartyPricesPanel: React.FC<
  BaseReportPanelProps & {
    initialItemId?: number | null;
    initialPartyId?: number | null;
  }
> = ({ foundationData, currencyLabel, toDisplayNum, fmtIrr, initialItemId = null, initialPartyId = null }) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(initialItemId ? String(initialItemId) : '');
  const [selectedPartyId, setSelectedPartyId] = useState<string>(initialPartyId ? String(initialPartyId) : '');
  const [tableSearch, setTableSearch] = useState('');

  const itemOptions = useMemo<SearchableOption[]>(
    () =>
      (foundationData?.items || []).map((it) => ({
        value: String(it.id),
        label: it.titleFa,
        sublabel: it.itemCode,
        searchText: `${it.model || ''} ${it.brandName || ''} ${it.barcode || ''}`,
      })),
    [foundationData?.items]
  );

  const partyOptions = useMemo<SearchableOption[]>(
    () =>
      (foundationData?.parties || []).map((p) => ({
        value: String(p.id),
        label: p.fullName,
        sublabel: p.partyCode,
        searchText: `${p.mobile || ''} ${p.companyTitle || ''}`,
      })),
    [foundationData?.parties]
  );

  const snapshot = useMemo(
    () =>
      computeItemPartySalePrices(
        foundationData,
        selectedItemId ? Number(selectedItemId) : null,
        selectedPartyId ? Number(selectedPartyId) : null
      ),
    [foundationData, selectedItemId, selectedPartyId]
  );

  const visibleRows = useMemo(() => {
    const q = normalizeFaSearch(tableSearch);
    if (!q) return snapshot.rows;
    return snapshot.rows.filter((r) =>
      normalizeFaSearch(`${r.itemTitleFa} ${r.customerTitleFa} ${r.invoiceNumber} ${r.dateJalali}`).includes(q)
    );
  }, [snapshot.rows, tableSearch]);

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-l from-indigo-50/80 via-white to-teal-50/40 dark:from-[#0f1626] dark:to-[#09161a] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-teal-500 text-white flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                تاریخچه قیمت‌های فروخته‌شده کالا به اشخاص
              </h3>
              <p className="text-[11px] text-slate-500">نام، کد یا مدل کالا و مشتری را جستجو کنید تا کمترین، بیشترین و آخرین فی فروش نمایش داده شود</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'item-sale-prices.csv',
                ['تاریخ', 'شماره فاکتور', 'مشتری', 'کالا', 'تعداد', `فی فروش (${currencyLabel})`, `فی خالص (${currencyLabel})`],
                visibleRows.map((r) => [r.dateJalali, r.invoiceNumber, r.customerTitleFa, r.itemTitleFa, r.quantity, toDisplayNum(r.unitPriceIrr), toDisplayNum(r.effectiveUnitPriceIrr)])
              )
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <SearchableSelect
            value={selectedItemId}
            onChange={setSelectedItemId}
            options={itemOptions}
            placeholder="جستجو و انتخاب کالا..."
            allLabel="همه کالاها"
            accent="indigo"
          />
          <SearchableSelect
            value={selectedPartyId}
            onChange={setSelectedPartyId}
            options={partyOptions}
            placeholder="جستجو و انتخاب مشتری..."
            allLabel="همه مشتریان"
            accent="indigo"
          />
          <div className="flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/15 transition-all">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="فیلتر سریع در لیست (کالا، مشتری، فاکتور)..."
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-hidden"
            />
            {tableSearch && (
              <button
                type="button"
                onClick={() => setTableSearch('')}
                className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          {[
            { label: 'آخرین فی فروش', val: snapshot.lastPriceIrr, cls: 'text-teal-700 dark:text-teal-300' },
            { label: 'میانگین فی فروش', val: snapshot.avgPriceIrr, cls: 'text-indigo-700 dark:text-indigo-300' },
            { label: 'کمترین فی', val: snapshot.minPriceIrr, cls: 'text-amber-700 dark:text-amber-300' },
            { label: 'بیشترین فی', val: snapshot.maxPriceIrr, cls: 'text-emerald-700 dark:text-emerald-300' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800 p-2.5">
              <div className="text-[10px] text-slate-500">{k.label}</div>
              <div className={`text-sm font-black mt-0.5 ${k.cls}`}>{fmtIrr(k.val)} {currencyLabel}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] max-h-[50vh] overflow-y-auto overflow-x-auto">
        <table className="w-full min-w-[740px] text-xs text-right tabular-nums">
          <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3 font-extrabold">تاریخ</th>
              <th className="py-2.5 px-3 font-extrabold">فاکتور</th>
              <th className="py-2.5 px-3 font-extrabold">مشتری</th>
              <th className="py-2.5 px-3 font-extrabold">کالا</th>
              <th className="py-2.5 px-3 font-extrabold text-center">تعداد</th>
              <th className="py-2.5 px-3 font-extrabold text-left">فی فروش خالص ({currencyLabel})</th>
              <th className="py-2.5 px-3 font-extrabold text-left">جمع ردیف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
            {visibleRows.map((r, i) => (
              <tr key={`${r.invoiceId}_${r.itemId}_${i}`} className="agent-row-in hover:bg-indigo-50/35 dark:hover:bg-indigo-950/20">
                <td className="py-2.5 px-3 text-slate-500">{r.dateJalali}</td>
                <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{r.invoiceNumber}</td>
                <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.customerTitleFa}</td>
                <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{r.itemTitleFa}</td>
                <td className="py-2.5 px-3 text-center">{r.quantity.toLocaleString('fa-IR')} {r.unitNameFa}</td>
                <td className="py-2.5 px-3 text-left font-black text-teal-700 dark:text-teal-300">{fmtIrr(r.effectiveUnitPriceIrr)}</td>
                <td className="py-2.5 px-3 text-left font-bold">{fmtIrr(r.lineTotalIrr)}</td>
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">سابقه فروشی با فیلتر انتخاب‌شده یافت نشد.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 5. ITEM PURCHASE PRICES (قیمت‌های خرید یک کالا از تأمین‌کنندگان)
// ============================================================================
export const ItemPurchasePricesPanel: React.FC<
  BaseReportPanelProps & { initialItemId?: number | null }
> = ({ foundationData, currencyLabel, toDisplayNum, fmtIrr, initialItemId = null }) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(initialItemId ? String(initialItemId) : '');
  const [tableSearch, setTableSearch] = useState('');

  const itemOptions = useMemo<SearchableOption[]>(
    () =>
      (foundationData?.items || []).map((it) => ({
        value: String(it.id),
        label: it.titleFa,
        sublabel: it.itemCode,
        searchText: `${it.model || ''} ${it.brandName || ''} ${it.barcode || ''}`,
      })),
    [foundationData?.items]
  );

  const snapshot = useMemo(
    () => computeItemPurchasePrices(foundationData, selectedItemId ? Number(selectedItemId) : null),
    [foundationData, selectedItemId]
  );

  const visibleRows = useMemo(() => {
    const q = normalizeFaSearch(tableSearch);
    if (!q) return snapshot.rows;
    return snapshot.rows.filter((r) =>
      normalizeFaSearch(`${r.itemTitleFa} ${r.supplierTitleFa} ${r.invoiceNumber} ${r.dateJalali}`).includes(q)
    );
  }, [snapshot.rows, tableSearch]);

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-amber-200/80 dark:border-amber-900/60 bg-gradient-to-l from-amber-50/85 via-white to-orange-50/40 dark:from-[#21170a] dark:to-[#09161a] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                تاریخچه قیمت‌های خرید کالا از تأمین‌کنندگان
              </h3>
              {snapshot.bestSupplierTitleFa ? (
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> ارزان‌ترین تأمین‌کننده: {snapshot.bestSupplierTitleFa} ({fmtIrr(snapshot.minCostIrr)} {currencyLabel})
                </p>
              ) : (
                <p className="text-[11px] text-slate-500">نام، کد یا مدل کالا را جستجو کنید تا قیمت‌های خرید مقایسه شود</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'item-purchase-prices.csv',
                ['تاریخ', 'فاکتور خرید', 'تأمین‌کننده', 'کالا', 'تعداد', `بهای تمام‌شده واحد (${currencyLabel})`, `جمع (${currencyLabel})`],
                visibleRows.map((r) => [r.dateJalali, r.invoiceNumber, r.supplierTitleFa, r.itemTitleFa, r.quantity, toDisplayNum(r.landedUnitCostIrr), toDisplayNum(r.lineTotalIrr)])
              )
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <SearchableSelect
            value={selectedItemId}
            onChange={setSelectedItemId}
            options={itemOptions}
            placeholder="جستجو و انتخاب کالا..."
            allLabel="همه کالاها"
            accent="amber"
          />
          <div className="flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/15 transition-all">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="فیلتر سریع در لیست (نام کالا، تأمین‌کننده، فاکتور)..."
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-hidden"
            />
            {tableSearch && (
              <button
                type="button"
                onClick={() => setTableSearch('')}
                className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          {[
            { label: 'آخرین بهای خرید', val: snapshot.lastCostIrr, cls: 'text-amber-800 dark:text-amber-300' },
            { label: 'میانگین خرید', val: snapshot.avgCostIrr, cls: 'text-slate-900 dark:text-white' },
            { label: 'کمترین قیمت خرید', val: snapshot.minCostIrr, cls: 'text-emerald-700 dark:text-emerald-300' },
            { label: 'بیشترین قیمت خرید', val: snapshot.maxCostIrr, cls: 'text-rose-700 dark:text-rose-300' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800 p-2.5">
              <div className="text-[10px] text-slate-500">{k.label}</div>
              <div className={`text-sm font-black mt-0.5 ${k.cls}`}>{fmtIrr(k.val)} {currencyLabel}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] max-h-[50vh] overflow-y-auto overflow-x-auto">
        <table className="w-full min-w-[740px] text-xs text-right tabular-nums">
          <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3 font-extrabold">تاریخ</th>
              <th className="py-2.5 px-3 font-extrabold">فاکتور خرید</th>
              <th className="py-2.5 px-3 font-extrabold">تأمین‌کننده</th>
              <th className="py-2.5 px-3 font-extrabold">کالا</th>
              <th className="py-2.5 px-3 font-extrabold text-center">تعداد</th>
              <th className="py-2.5 px-3 font-extrabold text-left">بهای واحد ({currencyLabel})</th>
              <th className="py-2.5 px-3 font-extrabold text-left">جمع ردیف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
            {visibleRows.map((r, i) => (
              <tr key={`${r.invoiceId}_${r.itemId}_${i}`} className="agent-row-in hover:bg-amber-50/35 dark:hover:bg-amber-950/20">
                <td className="py-2.5 px-3 text-slate-500">{r.dateJalali}</td>
                <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{r.invoiceNumber}</td>
                <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.supplierTitleFa}</td>
                <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{r.itemTitleFa}</td>
                <td className="py-2.5 px-3 text-center">{r.quantity.toLocaleString('fa-IR')} {r.unitNameFa}</td>
                <td className="py-2.5 px-3 text-left font-black text-amber-800 dark:text-amber-300">{fmtIrr(r.landedUnitCostIrr)}</td>
                <td className="py-2.5 px-3 text-left font-bold">{fmtIrr(r.lineTotalIrr)}</td>
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">سابقه خریدی با فیلتر انتخاب‌شده یافت نشد.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 6. ITEM PROFIT PANEL (سود یک کالا + رتبه‌بندی سودآورترین کالاها)
// ============================================================================
export const ItemProfitPanel: React.FC<
  BaseReportPanelProps & { initialItemId?: number | null }
> = ({ foundationData, currencyLabel, toDisplayNum, fmtIrr, renderAnimatedNumber, initialItemId = null }) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(initialItemId ? String(initialItemId) : '');

  const snapshot = useMemo(
    () => computeItemProfitReport(foundationData, selectedItemId ? Number(selectedItemId) : null),
    [foundationData, selectedItemId]
  );

  const isProfit = snapshot.totalProfitIrr >= 0;

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-l from-emerald-50/85 via-white to-teal-50/40 dark:from-[#081c17] dark:to-[#09161a] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                {snapshot.item ? `تحلیل سود: ${snapshot.item.titleFa}` : 'تحلیل سود و حاشیه سود کالاها'}
              </h3>
              <p className="text-[11px] text-slate-500">مقایسه میانگین قیمت فروش و بهای تمام‌شده هر کالا</p>
            </div>
          </div>
          <div className="text-left tabular-nums">
            <div className="text-[10px] font-bold text-slate-500">سود کل</div>
            <div className={`font-heading text-xl font-black ${isProfit ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
              {renderAnimatedNumber(toDisplayNum(snapshot.totalProfitIrr), { suffix: currencyLabel })}
            </div>
          </div>
        </div>

        <select
          value={selectedItemId}
          onChange={(e) => setSelectedItemId(e.target.value)}
          className="w-full sm:w-96 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          <option value="">مشاهده رتبه‌بندی همه کالاها...</option>
          {(foundationData?.items || []).map((it) => (
            <option key={it.id} value={it.id}>
              {it.titleFa} ({it.itemCode})
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          {[
            { label: 'تعداد فروش‌رفته', val: snapshot.totalSoldQty.toLocaleString('fa-IR') },
            { label: 'میانگین فی فروش', val: `${fmtIrr(snapshot.avgSalePriceIrr)} ${currencyLabel}` },
            { label: 'میانگین بهای تمام‌شده', val: `${fmtIrr(snapshot.avgUnitCostIrr)} ${currencyLabel}` },
            { label: 'حاشیه سود', val: `${snapshot.overallMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪` },
          ].map((k) => (
            <div key={k.label} className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800 p-2.5">
              <div className="text-[10px] text-slate-500">{k.label}</div>
              <div className="text-sm font-black mt-0.5 text-slate-900 dark:text-white">{k.val}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] max-h-[50vh] overflow-y-auto overflow-x-auto">
        {!selectedItemId ? (
          <table className="w-full min-w-[680px] text-xs text-right tabular-nums">
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-extrabold">کالا</th>
                <th className="py-2.5 px-3 font-extrabold text-center">تعداد فروش</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فروش کل</th>
                <th className="py-2.5 px-3 font-extrabold text-left">سود کل ({currencyLabel})</th>
                <th className="py-2.5 px-3 font-extrabold text-center">حاشیه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {snapshot.allItemsRanked.map((rk) => (
                <tr
                  key={rk.item.id}
                  onClick={() => setSelectedItemId(String(rk.item.id))}
                  className="hover:bg-emerald-50/45 dark:hover:bg-emerald-950/20 cursor-pointer"
                >
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{rk.item.titleFa}</td>
                  <td className="py-2.5 px-3 text-center">{rk.soldQty.toLocaleString('fa-IR')}</td>
                  <td className="py-2.5 px-3 text-left">{fmtIrr(rk.revenueIrr)}</td>
                  <td className={`py-2.5 px-3 text-left font-black ${rk.profitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                    {fmtIrr(rk.profitIrr)}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold">{rk.marginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[740px] text-xs text-right tabular-nums">
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-extrabold">تاریخ</th>
                <th className="py-2.5 px-3 font-extrabold">فاکتور</th>
                <th className="py-2.5 px-3 font-extrabold">مشتری</th>
                <th className="py-2.5 px-3 font-extrabold text-center">تعداد</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فی فروش</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فی تمام‌شده</th>
                <th className="py-2.5 px-3 font-extrabold text-left">سود ردیف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {snapshot.rows.map((r, i) => (
                <tr key={`${r.invoiceId}_${i}`} className="hover:bg-emerald-50/35 dark:hover:bg-emerald-950/20">
                  <td className="py-2.5 px-3 text-slate-500">{r.dateJalali}</td>
                  <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{r.invoiceNumber}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{r.customerTitleFa}</td>
                  <td className="py-2.5 px-3 text-center">{r.quantity.toLocaleString('fa-IR')} {r.unitNameFa}</td>
                  <td className="py-2.5 px-3 text-left">{fmtIrr(r.unitSalePriceIrr)}</td>
                  <td className="py-2.5 px-3 text-left text-slate-500">{fmtIrr(r.unitCostIrr)}</td>
                  <td className={`py-2.5 px-3 text-left font-black ${r.totalProfitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                    {fmtIrr(r.totalProfitIrr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 7. MONTHLY TREND PANEL (روند ماهانه فروش، خرید و سود سال مالی)
// ============================================================================
export const MonthlyTrendPanel: React.FC<BaseReportPanelProps> = ({
  foundationData,
  currencyLabel,
  fmtIrr,
}) => {
  const trend = useMemo(() => computeMonthlyTrendReport(foundationData), [foundationData]);
  const maxSales = Math.max(1, ...trend.rows.map((r) => Math.max(r.salesIrr, r.purchasesIrr)));

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-teal-200/80 dark:border-teal-900/60 bg-gradient-to-l from-teal-50/85 via-white to-sky-50/40 dark:from-[#081b1e] dark:to-[#09161a] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
              روند ماهانه فروش، خرید و سود
            </h3>
            {trend.bestMonthLabelFa && (
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                پرسودترین ماه: {trend.bestMonthLabelFa}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span><Layers className="w-3.5 h-3.5 inline text-teal-600 ml-1" />فروش کل: <strong>{fmtIrr(trend.totalSalesIrr)}</strong></span>
          <span>سود خالص: <strong className={trend.totalNetProfitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>{fmtIrr(trend.totalNetProfitIrr)} {currencyLabel}</strong></span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] p-4 space-y-3 max-h-[54vh] overflow-y-auto">
        {trend.rows.map((m, i) => (
          <div key={m.monthKey} className="agent-row-in space-y-1.5" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-slate-900 dark:text-white">{m.labelFa}</span>
              <div className="flex items-center gap-3 tabular-nums text-[11px]">
                <span className="text-teal-700 dark:text-teal-300">فروش: {fmtIrr(m.salesIrr)}</span>
                <span className="text-amber-700 dark:text-amber-300">خرید: {fmtIrr(m.purchasesIrr)}</span>
                <span className={`font-black ${m.netProfitIrr >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                  سود: {fmtIrr(m.netProfitIrr)}
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-l from-teal-500 to-cyan-400 agent-anim-bar-x" style={{ width: `${Math.max(m.salesIrr > 0 ? 3 : 0, (m.salesIrr / maxSales) * 100)}%` }} />
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-l from-amber-500 to-orange-400 agent-anim-bar-x" style={{ width: `${Math.max(m.purchasesIrr > 0 ? 3 : 0, (m.purchasesIrr / maxSales) * 100)}%` }} />
              </div>
            </div>
          </div>
        ))}
        {trend.rows.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500">هنوز تراکنشی برای رسم روند ماهانه ثبت نشده است.</div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 8. PENDING & ACTIVE CHEQUES REPORT PANEL (گزارش چک‌های در جریان)
// ============================================================================
export const PendingChequesPanel: React.FC<
  BaseReportPanelProps & {
    onOpenStatement?: (party: PartyRecord) => void;
    onNavigateTreasury?: () => void;
  }
> = ({
  foundationData,
  currencyLabel,
  toDisplayNum,
  fmtIrr,
  renderAnimatedNumber,
  onOpenStatement,
  onNavigateTreasury,
}) => {
  const [filterTab, setFilterTab] = useState<
    'ACTIVE' | 'ALL' | 'INBOUND' | 'OUTBOUND' | 'DUE_SOON' | 'BOUNCED'
  >('ACTIVE');
  const [search, setSearch] = useState('');

  const snapshot = useMemo(
    () => computePendingChequesReport(foundationData),
    [foundationData]
  );

  const visibleRows = useMemo(() => {
    const q = normalizeFaSearch(search);
    return snapshot.rows.filter((r) => {
      const isActive = r.status === 'IN_HAND' || r.status === 'DEPOSITED';
      if (filterTab === 'ACTIVE' && !isActive) return false;
      if (filterTab === 'INBOUND' && (r.chequeType !== 'INBOUND' || !isActive)) return false;
      if (filterTab === 'OUTBOUND' && (r.chequeType !== 'OUTBOUND' || !isActive)) return false;
      if (filterTab === 'DUE_SOON' && !(r.isDueSoon || r.isOverdue)) return false;
      if (filterTab === 'BOUNCED' && r.status !== 'BOUNCED') return false;
      if (q) {
        return normalizeFaSearch(
          `${r.chequeNumber} ${r.partyNameFa} ${r.bankNameFa} ${r.dueDateJalali}`
        ).includes(q);
      }
      return true;
    });
  }, [snapshot.rows, filterTab, search]);

  const statusMeta = (st: string) => {
    switch (st) {
      case 'IN_HAND':
        return { label: 'نزد صندوق', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' };
      case 'DEPOSITED':
        return { label: 'در جریان وصول', cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' };
      case 'CLEARED':
        return { label: 'پاس شده', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' };
      case 'BOUNCED':
        return { label: 'برگشتی', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' };
      default:
        return { label: 'لغو شده', cls: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    }
  };

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-sky-200/80 dark:border-sky-900/60 bg-gradient-to-l from-sky-50/85 via-white to-teal-50/40 dark:from-[#091a24] dark:to-[#09161a] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-600 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                گزارش چک‌های در جریان، نزدیک و برگشتی
              </h3>
              <p className="text-[11px] text-slate-500">
                پایش کامل چک‌های دریافتی و پرداختی با شمارش روزهای مانده تا سررسید
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateTreasury && (
              <button
                type="button"
                onClick={onNavigateTreasury}
                className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
              >
                مدیریت چک‌ها در خزانه
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'pending-cheques.csv',
                  ['نوع', 'شماره چک', 'طرف حساب', 'بانک', 'تاریخ صدور', 'سررسید', `مبلغ (${currencyLabel})`, 'وضعیت'],
                  visibleRows.map((r) => [
                    r.chequeType === 'INBOUND' ? 'دریافتی' : 'پرداختی',
                    r.chequeNumber,
                    r.partyNameFa,
                    r.bankNameFa,
                    r.issueDateJalali,
                    r.dueDateJalali,
                    toDisplayNum(r.amountIrr),
                    statusMeta(r.status).label,
                  ])
                )
              }
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-emerald-200/80 dark:border-emerald-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">دریافتی در جریان ({snapshot.inboundPendingCount.toLocaleString('fa-IR')} فقره)</div>
            <div className="text-sm font-black mt-0.5 text-emerald-700 dark:text-emerald-300">
              {renderAnimatedNumber(toDisplayNum(snapshot.inboundPendingIrr), { suffix: currencyLabel })}
            </div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-rose-200/80 dark:border-rose-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">پرداختی در جریان ({snapshot.outboundPendingCount.toLocaleString('fa-IR')} فقره)</div>
            <div className="text-sm font-black mt-0.5 text-rose-700 dark:text-rose-300">
              {renderAnimatedNumber(toDisplayNum(snapshot.outboundPendingIrr), { suffix: currencyLabel })}
            </div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-amber-200/80 dark:border-amber-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">سررسید نزدیک / گذشته ({(snapshot.dueSoonCount + snapshot.overdueCount).toLocaleString('fa-IR')})</div>
            <div className="text-sm font-black mt-0.5 text-amber-700 dark:text-amber-300">
              {fmtIrr(snapshot.dueSoonIrr + snapshot.overdueIrr)} {currencyLabel}
            </div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[10px] text-slate-500">تراز چک‌های در جریان</div>
            <div className={`text-sm font-black mt-0.5 ${snapshot.netPendingIrr >= 0 ? 'text-teal-700 dark:text-teal-300' : 'text-rose-700 dark:text-rose-300'}`}>
              {fmtIrr(Math.abs(snapshot.netPendingIrr))} {currencyLabel} {snapshot.netPendingIrr >= 0 ? '(مثبت)' : '(تعهد)'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { k: 'ACTIVE', label: 'در جریان' },
                { k: 'INBOUND', label: 'دریافتی' },
                { k: 'OUTBOUND', label: 'پرداختی' },
                { k: 'DUE_SOON', label: 'سررسید نزدیک/عقب‌افتاده' },
                { k: 'BOUNCED', label: `برگشتی (${snapshot.bouncedCount.toLocaleString('fa-IR')})` },
                { k: 'ALL', label: 'همه چک‌ها' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => setFilterTab(tab.k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  filterTab === tab.k
                    ? 'bg-white dark:bg-sky-600 text-sky-800 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی شماره چک، بانک، طرف حساب..."
              className="w-full min-w-0 bg-transparent text-xs outline-hidden text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="text-slate-400 hover:text-rose-500 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] max-h-[52vh] overflow-y-auto overflow-x-auto">
        <table className="w-full min-w-[780px] text-xs text-right tabular-nums">
          <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3 font-extrabold">نوع</th>
              <th className="py-2.5 px-3 font-extrabold">شماره صیادی / چک</th>
              <th className="py-2.5 px-3 font-extrabold">طرف حساب</th>
              <th className="py-2.5 px-3 font-extrabold">بانک</th>
              <th className="py-2.5 px-3 font-extrabold text-center">سررسید</th>
              <th className="py-2.5 px-3 font-extrabold text-center">فاصله زمانی</th>
              <th className="py-2.5 px-3 font-extrabold text-left">مبلغ ({currencyLabel})</th>
              <th className="py-2.5 px-3 font-extrabold text-center">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
            {visibleRows.map((r) => {
              const st = statusMeta(r.status);
              const partyObj = foundationData?.parties?.find((p) => p.id === r.partyId);
              return (
                <tr key={r.id} className="agent-row-in hover:bg-sky-50/40 dark:hover:bg-sky-950/20">
                  <td className="py-2.5 px-3 font-bold">
                    {r.chequeType === 'INBOUND' ? (
                      <span className="text-emerald-700 dark:text-emerald-300">دریافتی</span>
                    ) : (
                      <span className="text-rose-700 dark:text-rose-300">پرداختی</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{r.chequeNumber}</td>
                  <td className="py-2.5 px-3">
                    {partyObj && onOpenStatement ? (
                      <button
                        type="button"
                        onClick={() => onOpenStatement(partyObj)}
                        className="font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer text-right"
                      >
                        {r.partyNameFa}
                      </button>
                    ) : (
                      <span className="font-bold text-slate-900 dark:text-white">{r.partyNameFa}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.bankNameFa}</td>
                  <td className="py-2.5 px-3 text-center font-mono font-bold" dir="ltr">{r.dueDateJalali}</td>
                  <td className="py-2.5 px-3 text-center text-[11px] font-bold">
                    {r.status === 'CLEARED' || r.status === 'CANCELLED' ? (
                      <span className="text-slate-400">—</span>
                    ) : r.isOverdue ? (
                      <span className="text-rose-600 dark:text-rose-400">{Math.abs(r.daysUntilDue).toLocaleString('fa-IR')} روز گذشته</span>
                    ) : r.daysUntilDue === 0 ? (
                      <span className="text-amber-600 dark:text-amber-400">امروز</span>
                    ) : (
                      <span className={r.isDueSoon ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500'}>
                        {r.daysUntilDue.toLocaleString('fa-IR')} روز مانده
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-left font-black text-slate-900 dark:text-white">{fmtIrr(r.amountIrr)}</td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                  </td>
                </tr>
              );
            })}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">چکی با فیلتر انتخاب‌شده یافت نشد.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 9. ITEM KARDEX PANEL (گزارش کاردکس کالا / گردش انبار)
// ============================================================================
export const ItemKardexPanel: React.FC<
  BaseReportPanelProps & { initialItemId?: number | null }
> = ({ foundationData, currencyLabel, toDisplayNum, fmtIrr, initialItemId = null }) => {
  const defaultItemId = initialItemId || foundationData?.items?.[0]?.id || null;
  const [selectedItemId, setSelectedItemId] = useState<string>(defaultItemId ? String(defaultItemId) : '');
  const [selectedWhId, setSelectedWhId] = useState<string>('ALL');
  const [entries, setEntries] = useState<ItemKardexEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const itemOptions = useMemo<SearchableOption[]>(
    () =>
      (foundationData?.items || []).map((it) => ({
        value: String(it.id),
        label: it.titleFa,
        sublabel: it.itemCode,
        searchText: `${it.model || ''} ${it.brandName || ''} ${it.barcode || ''}`,
      })),
    [foundationData?.items]
  );

  const selectedItem = useMemo(
    () => (foundationData?.items || []).find((it) => String(it.id) === selectedItemId) || null,
    [foundationData?.items, selectedItemId]
  );

  useEffect(() => {
    if (!selectedItemId) {
      setEntries([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const q = selectedWhId !== 'ALL' ? `?warehouseId=${selectedWhId}` : '';
        const res = await fetch(`/api/inventory/kardex/${selectedItemId}${q}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.ok && Array.isArray(data.kardex)) {
            setEntries(data.kardex);
            return;
          }
        }
      } catch {
        // offline fallback below
      } finally {
        if (!cancelled) setLoading(false);
      }

      // Offline fallback from purchase & sales invoices
      if (cancelled || !foundationData) return;
      const itemIdNum = Number(selectedItemId);
      const raw: ItemKardexEntry[] = [];
      let seq = 1;
      for (const pinv of foundationData.purchaseInvoices || []) {
        if (pinv.status === 'CANCELLED') continue;
        if (selectedWhId !== 'ALL' && String(pinv.targetWarehouseId) !== selectedWhId) continue;
        for (const l of pinv.lines || []) {
          if (l.itemId !== itemIdNum) continue;
          const unitCost = Number((l as any).landedUnitCostIrr || (l as any).unitPriceIrr || 0);
          raw.push({
            id: seq++,
            itemId: itemIdNum,
            timestamp: pinv.dateJalali,
            dateJalali: pinv.dateJalali,
            docId: pinv.id,
            docNumber: pinv.invoiceNumber,
            docType: 'PURCHASE_RECEIPT' as any,
            docTypeTitleFa: 'رسید خرید',
            warehouseId: pinv.targetWarehouseId,
            warehouseTitleFa:
              foundationData.warehouses?.find((w) => w.id === pinv.targetWarehouseId)?.titleFa || 'انبار',
            partyNameFa: pinv.supplierTitleFa,
            qtyIn: Number(l.quantity || 0),
            qtyOut: 0,
            runningBalance: 0,
            unitCostIrr: unitCost,
            totalCostIrr: unitCost * Number(l.quantity || 0),
          });
        }
      }
      for (const sinv of foundationData.salesInvoices || []) {
        if (sinv.status === 'CANCELLED') continue;
        if (selectedWhId !== 'ALL' && String(sinv.sourceWarehouseId) !== selectedWhId) continue;
        for (const l of sinv.lines || []) {
          if (l.itemId !== itemIdNum) continue;
          const unitCost = Number((l as any).unitCogsIrr || (l as any).unitPriceIrr || 0);
          raw.push({
            id: seq++,
            itemId: itemIdNum,
            timestamp: sinv.dateJalali,
            dateJalali: sinv.dateJalali,
            docId: sinv.id,
            docNumber: sinv.invoiceNumber,
            docType: 'SALE_ISSUE' as any,
            docTypeTitleFa: 'حواله فروش',
            warehouseId: sinv.sourceWarehouseId,
            warehouseTitleFa:
              foundationData.warehouses?.find((w) => w.id === sinv.sourceWarehouseId)?.titleFa || 'انبار',
            partyNameFa: sinv.customerTitleFa,
            qtyIn: 0,
            qtyOut: Number(l.quantity || 0),
            runningBalance: 0,
            unitCostIrr: unitCost,
            totalCostIrr: unitCost * Number(l.quantity || 0),
          });
        }
      }
      raw.sort((a, b) => (a.dateJalali || '').localeCompare(b.dateJalali || ''));
      let run = 0;
      for (const r of raw) {
        run += r.qtyIn - r.qtyOut;
        r.runningBalance = run;
      }
      setEntries(raw);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedItemId, selectedWhId, foundationData]);

  const totalIn = useMemo(() => entries.reduce((s, e) => s + Number(e.qtyIn || 0), 0), [entries]);
  const totalOut = useMemo(() => entries.reduce((s, e) => s + Number(e.qtyOut || 0), 0), [entries]);
  const finalBalance = entries.length > 0 ? entries[entries.length - 1].runningBalance : Number((selectedItem as any)?.totalStock ?? (selectedItem as any)?.inventoryOnHand ?? 0);

  return (
    <div className="space-y-3.5 min-w-0">
      <div className="agent-anim-card rounded-3xl border border-teal-200/80 dark:border-teal-900/60 bg-gradient-to-l from-teal-50/85 via-white to-emerald-50/40 dark:from-[#081f1e] dark:to-[#09161a] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                {selectedItem ? `کاردکس کالا: ${selectedItem.titleFa}` : 'کاردکس حسابداری انبار کالا'}
              </h3>
              <p className="text-[11px] text-slate-500">
                گردش دقیق ورودی، خروجی و مانده لحظه‌ای کالا به تفکیک انبار و سند
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `kardex-${selectedItem?.itemCode || 'item'}.csv`,
                ['تاریخ', 'شماره سند', 'نوع عملیات', 'انبار', 'طرف حساب', 'وارده', 'صادره', 'مانده', `فی واحد (${currencyLabel})`],
                entries.map((e) => [
                  e.dateJalali,
                  e.docNumber,
                  e.docTypeTitleFa,
                  e.warehouseTitleFa,
                  e.partyNameFa || '',
                  e.qtyIn,
                  e.qtyOut,
                  e.runningBalance,
                  toDisplayNum(e.unitCostIrr),
                ])
              )
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-600" /> اکسل
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <SearchableSelect
            value={selectedItemId}
            onChange={setSelectedItemId}
            options={itemOptions}
            placeholder="جستجو و انتخاب کالا..."
            allLabel="انتخاب کالا..."
            accent="teal"
            className="sm:col-span-2"
          />
          <select
            value={selectedWhId}
            onChange={(e) => setSelectedWhId(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            <option value="ALL">همه انبارها</option>
            {(foundationData?.warehouses || []).map((w) => (
              <option key={w.id} value={w.id}>{w.titleFa}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[10px] text-slate-500">تعداد گردش</div>
            <div className="text-sm font-black mt-0.5 text-slate-900 dark:text-white">{entries.length.toLocaleString('fa-IR')} سند</div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-emerald-200/80 dark:border-emerald-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">جمع وارده</div>
            <div className="text-sm font-black mt-0.5 text-emerald-700 dark:text-emerald-300">+{totalIn.toLocaleString('fa-IR')}</div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-rose-200/80 dark:border-rose-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">جمع صادره</div>
            <div className="text-sm font-black mt-0.5 text-rose-700 dark:text-rose-300">-{totalOut.toLocaleString('fa-IR')}</div>
          </div>
          <div className="rounded-xl bg-white/85 dark:bg-slate-900/65 border border-teal-200/80 dark:border-teal-900/60 p-2.5">
            <div className="text-[10px] text-slate-500">مانده نهایی</div>
            <div className="text-sm font-black mt-0.5 text-teal-700 dark:text-teal-300">
              {finalBalance.toLocaleString('fa-IR')} {selectedItem?.unitNameFa || 'عدد'}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] max-h-[52vh] overflow-y-auto overflow-x-auto">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            <span>در حال دریافت کاردکس کالا...</span>
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-xs text-right tabular-nums">
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-extrabold">تاریخ</th>
                <th className="py-2.5 px-3 font-extrabold">شماره سند</th>
                <th className="py-2.5 px-3 font-extrabold">نوع عملیات</th>
                <th className="py-2.5 px-3 font-extrabold">انبار</th>
                <th className="py-2.5 px-3 font-extrabold">طرف حساب</th>
                <th className="py-2.5 px-3 font-extrabold text-center">وارده</th>
                <th className="py-2.5 px-3 font-extrabold text-center">صادره</th>
                <th className="py-2.5 px-3 font-extrabold text-center">مانده</th>
                <th className="py-2.5 px-3 font-extrabold text-left">فی واحد ({currencyLabel})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {entries.map((e, i) => (
                <tr key={`${e.id}_${i}`} className="agent-row-in hover:bg-teal-50/35 dark:hover:bg-teal-950/20">
                  <td className="py-2.5 px-3 text-slate-500 font-mono" dir="ltr">{e.dateJalali}</td>
                  <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{e.docNumber}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{e.docTypeTitleFa}</td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{e.warehouseTitleFa}</td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{e.partyNameFa || '—'}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-700 dark:text-emerald-300">
                    {e.qtyIn > 0 ? `+${e.qtyIn.toLocaleString('fa-IR')}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-rose-700 dark:text-rose-300">
                    {e.qtyOut > 0 ? `-${e.qtyOut.toLocaleString('fa-IR')}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-black text-teal-700 dark:text-teal-300">
                    {e.runningBalance.toLocaleString('fa-IR')}
                  </td>
                  <td className="py-2.5 px-3 text-left font-semibold">{fmtIrr(e.unitCostIrr)}</td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    {selectedItemId ? 'گردشی برای این کالا ثبت نشده است.' : 'لطفاً یک کالا انتخاب کنید.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

