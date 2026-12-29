import React, { useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  Sparkles,
  Users,
  TrendingUp,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import { FoundationDataResponse } from '../types/foundation';
import { WorkspaceTab } from './layout/types';
import {
  AnalyticsPeriodKey,
  computeBusinessAnalytics,
  getPeriodLabelFa,
} from '../utils/agentAnalytics';
import {
  getCurrencyLabel,
  getDisplayCurrencyMode,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { exportToExcel, ExportColumn } from '../utils/exportUtils';
import {
  buildPrintFooterHtml,
  buildPrintHeaderHtml,
  buildPrintSignaturesHtml,
  escapePrintHtml,
  printHtmlContent,
} from '../utils/printUtils';

interface SalesPerformanceViewProps {
  foundationData: FoundationDataResponse | null;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const SalesPerformanceView: React.FC<SalesPerformanceViewProps> = ({
  foundationData,
  onNavigateTab,
}) => {
  const [periodKey, setPeriodKey] = useState<AnalyticsPeriodKey>('90');
  const [attributionMode, setAttributionMode] = useState<'SALESPERSON' | 'ACTOR'>('SALESPERSON');

  const displayCurrency = getDisplayCurrencyMode(foundationData?.settings);
  const currencyLabel = getCurrencyLabel(displayCurrency);
  const fmtIrr = (irr: number) =>
    Math.round(irrToDisplayAmount(irr, displayCurrency)).toLocaleString('fa-IR');

  const snapshot = useMemo(
    () => computeBusinessAnalytics(foundationData, periodKey, attributionMode),
    [foundationData, periodKey, attributionMode]
  );

  const maxSalesIrr = Math.max(1, ...snapshot.salespeople.map((s) => s.totalSalesIrr));

  const handleExportExcel = () => {
    const columns: ExportColumn[] = [
      { header: 'نام کاربر / کارشناس', key: 'fullName' },
      { header: 'نام کاربری', key: 'username' },
      { header: 'تعداد فاکتور', key: 'invoiceCount' },
      { header: `فروش کل (${currencyLabel})`, key: 'totalSalesDisplay' },
      { header: `سود ناخالص (${currencyLabel})`, key: 'grossProfitDisplay' },
      { header: 'حاشیه سود (%)', key: 'grossMarginStr' },
      { header: `تخفیف (${currencyLabel})`, key: 'discountDisplay' },
      { header: `وصول‌شده (${currencyLabel})`, key: 'collectedDisplay' },
      { header: `مانده نسیه (${currencyLabel})`, key: 'remainingDisplay' },
      { header: 'نرخ وصول (%)', key: 'collectionRateStr' },
      { header: 'پیش‌فاکتور تبدیل‌نشده', key: 'unconvertedProformaCount' },
      { header: `ارزش از دست‌رفته (${currencyLabel})`, key: 'missedValueDisplay' },
    ];
    const rows = snapshot.salespeople.map((sp) => ({
      ...sp,
      totalSalesDisplay: Math.round(irrToDisplayAmount(sp.totalSalesIrr, displayCurrency)),
      grossProfitDisplay: Math.round(irrToDisplayAmount(sp.grossProfitIrr, displayCurrency)),
      grossMarginStr: sp.grossMarginPct.toFixed(1),
      discountDisplay: Math.round(irrToDisplayAmount(sp.totalDiscountIrr, displayCurrency)),
      collectedDisplay: Math.round(irrToDisplayAmount(sp.collectedIrr, displayCurrency)),
      remainingDisplay: Math.round(irrToDisplayAmount(sp.remainingCreditIrr, displayCurrency)),
      collectionRateStr: sp.collectionRatePct.toFixed(1),
      missedValueDisplay: Math.round(irrToDisplayAmount(sp.unconvertedProformaValueIrr, displayCurrency)),
    }));
    exportToExcel(`عملکرد-فروش-${periodKey}`, 'عملکرد فروش', columns, rows);
  };

  const handlePrint = () => {
    const settings = foundationData?.settings;
    const companyName = settings?.companyName || 'سامانه حسابداری مهرگان';
    const headerHtml = buildPrintHeaderHtml({
      companyName,
      companyMeta: settings?.phone ? `تلفن: ${settings.phone}` : undefined,
      title: 'گزارش عملکرد کاربران و کارشناسان فروش',
      accentColor: '#0f766e',
      metaRows: [
        { label: 'بازه زمانی', value: getPeriodLabelFa(periodKey) },
        { label: 'مبنای انتساب', value: attributionMode === 'SALESPERSON' ? 'کارشناس فروش' : 'کاربر ثبت‌کننده' },
        { label: 'واحد مبلغ', value: currencyLabel },
      ],
    });

    const rowsHtml = snapshot.salespeople
      .map(
        (sp, i) => `
        <tr>
          <td class="center">${(i + 1).toLocaleString('fa-IR')}</td>
          <td><strong>${escapePrintHtml(sp.fullName)}</strong></td>
          <td class="center">${sp.invoiceCount.toLocaleString('fa-IR')}</td>
          <td class="num">${fmtIrr(sp.totalSalesIrr)}</td>
          <td class="num">${fmtIrr(sp.grossProfitIrr)}</td>
          <td class="center">${sp.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</td>
          <td class="num mrpt-in">${fmtIrr(sp.collectedIrr)}</td>
          <td class="num mrpt-out">${fmtIrr(sp.remainingCreditIrr)}</td>
          <td class="center">${sp.unconvertedProformaCount.toLocaleString('fa-IR')}</td>
          <td class="num">${fmtIrr(sp.unconvertedProformaValueIrr)}</td>
        </tr>`
      )
      .join('');

    const html = `
      <div class="mrpt-doc">
        ${headerHtml}
        <div class="mrpt-kpis">
          <div class="mrpt-kpi tone-blue">
            <div class="mrpt-kpi-lbl">فروش کل</div>
            <div class="mrpt-kpi-val">${fmtIrr(snapshot.totalRevenueIrr)} ${currencyLabel}</div>
          </div>
          <div class="mrpt-kpi tone-emerald">
            <div class="mrpt-kpi-lbl">سود ناخالص</div>
            <div class="mrpt-kpi-val">${fmtIrr(snapshot.totalGrossProfitIrr)} ${currencyLabel}</div>
          </div>
          <div class="mrpt-kpi tone-slate">
            <div class="mrpt-kpi-lbl">نرخ وصولی</div>
            <div class="mrpt-kpi-val">${snapshot.overallCollectionRatePct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪</div>
          </div>
          <div class="mrpt-kpi tone-amber">
            <div class="mrpt-kpi-lbl">فروش از دست‌رفته</div>
            <div class="mrpt-kpi-val">${fmtIrr(snapshot.unconvertedProformasValueIrr)} ${currencyLabel}</div>
          </div>
        </div>
        <table class="mrpt-table">
          <thead>
            <tr>
              <th class="center">ردیف</th>
              <th>نام</th>
              <th class="center">فاکتور</th>
              <th class="num">فروش کل</th>
              <th class="num">سود ناخالص</th>
              <th class="center">حاشیه</th>
              <th class="num">وصول‌شده</th>
              <th class="num">مانده نسیه</th>
              <th class="center">پیش‌فاکتور باز</th>
              <th class="num">ارزش از دست‌رفته</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="10" class="center">داده‌ای ثبت نشده است.</td></tr>'}</tbody>
        </table>
        ${buildPrintSignaturesHtml([
          { title: 'تهیه‌کننده گزارش' },
          { title: 'مدیر فروش' },
          { title: 'مدیریت مجموعه' },
        ])}
        ${buildPrintFooterHtml(companyName)}
      </div>`;

    void printHtmlContent({
      title: 'گزارش عملکرد کاربران و کارشناسان فروش',
      bodyHtml: html,
    });
  };

  return (
    <div className="space-y-5 pb-8" dir="rtl">
      {/* Header & Controls */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span>عملکرد کاربران و کارشناسان فروش</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مقایسه فروش، سود ناخالص، تخفیف، وصولی و پیش‌فاکتورهای تبدیل‌نشده
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('SMART_AGENT')}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 hover:bg-teal-100 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>تحلیل هوشمند</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>خروجی اکسل</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-teal-600 text-white hover:bg-slate-800 dark:hover:bg-teal-500 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپ گزارش</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Period filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {(
              [
                { key: '30', label: '۳۰ روز' },
                { key: '90', label: '۳ ماه' },
                { key: '365', label: '۱ سال' },
                { key: 'ALL', label: 'همه' },
              ] as Array<{ key: AnalyticsPeriodKey; label: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriodKey(opt.key)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  periodKey === opt.key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Attribution toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setAttributionMode('SALESPERSON')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                attributionMode === 'SALESPERSON'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              کارشناس فروش
            </button>
            <button
              type="button"
              onClick={() => setAttributionMode('ACTOR')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                attributionMode === 'ACTOR'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              کاربر ثبت‌کننده
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>فروش کل دوره</span>
            <TrendingUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {fmtIrr(snapshot.totalRevenueIrr)} {currencyLabel}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {snapshot.totalInvoicesCount.toLocaleString('fa-IR')} فاکتور
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>سود ناخالص</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-heading text-xl font-black text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums">
            {fmtIrr(snapshot.totalGrossProfitIrr)} {currencyLabel}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            حاشیه سود {snapshot.overallGrossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>نرخ وصولی</span>
            <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="font-heading text-xl font-black text-sky-700 dark:text-sky-300 mt-1.5 tabular-nums">
            {snapshot.overallCollectionRatePct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            مانده نسیه: {fmtIrr(snapshot.totalRemainingCreditIrr)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>فروش از دست‌رفته</span>
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-heading text-xl font-black text-amber-700 dark:text-amber-300 mt-1.5 tabular-nums">
            {fmtIrr(snapshot.unconvertedProformasValueIrr)} {currencyLabel}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {snapshot.unconvertedProformasCount.toLocaleString('fa-IR')} پیش‌فاکتور تبدیل‌نشده
          </div>
        </div>
      </div>

      {/* Comparative Visual Ranking */}
      {snapshot.salespeople.length > 0 && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
            نمودار مقایسه فروش ({getPeriodLabelFa(periodKey)})
          </div>
          <div className="space-y-3">
            {snapshot.salespeople.map((sp) => {
              const widthPct = Math.max(4, Math.round((sp.totalSalesIrr / maxSalesIrr) * 100));
              return (
                <div key={sp.userId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                      {sp.fullName}
                    </span>
                    <span className="font-bold text-teal-700 dark:text-teal-300 tabular-nums shrink-0">
                      {fmtIrr(sp.totalSalesIrr)} {currencyLabel}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-teal-600 to-emerald-400"
                      style={{ width: `${sp.totalSalesIrr > 0 ? widthPct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Ranking Table */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right tabular-nums min-w-[760px]">
            <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-3 font-extrabold text-center">رتبه</th>
                <th className="p-3 font-extrabold">نام کاربر / کارشناس</th>
                <th className="p-3 font-extrabold text-center">فاکتور</th>
                <th className="p-3 font-extrabold">فروش کل ({currencyLabel})</th>
                <th className="p-3 font-extrabold">سود ناخالص</th>
                <th className="p-3 font-extrabold text-center">حاشیه</th>
                <th className="p-3 font-extrabold">تخفیف</th>
                <th className="p-3 font-extrabold">وصول‌شده</th>
                <th className="p-3 font-extrabold">مانده نسیه</th>
                <th className="p-3 font-extrabold text-center">پیش‌فاکتور باز</th>
                <th className="p-3 font-extrabold">ارزش از دست‌رفته</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {snapshot.salespeople.map((sp, i) => (
                <tr key={sp.userId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="p-3 text-center font-bold text-slate-500">{(i + 1).toLocaleString('fa-IR')}</td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900 dark:text-white">{sp.fullName}</div>
                    <div className="text-[10px] text-slate-400 font-mono">@{sp.username}</div>
                  </td>
                  <td className="p-3 text-center">{sp.invoiceCount.toLocaleString('fa-IR')}</td>
                  <td className="p-3 font-black text-teal-700 dark:text-teal-300">{fmtIrr(sp.totalSalesIrr)}</td>
                  <td className="p-3 font-bold text-emerald-700 dark:text-emerald-400">{fmtIrr(sp.grossProfitIrr)}</td>
                  <td className="p-3 text-center">
                    {sp.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
                  </td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">{fmtIrr(sp.totalDiscountIrr)}</td>
                  <td className="p-3 text-emerald-700 dark:text-emerald-400">{fmtIrr(sp.collectedIrr)}</td>
                  <td className="p-3 text-rose-700 dark:text-rose-400">{fmtIrr(sp.remainingCreditIrr)}</td>
                  <td className="p-3 text-center font-bold text-amber-700 dark:text-amber-300">
                    {sp.unconvertedProformaCount.toLocaleString('fa-IR')}
                  </td>
                  <td className="p-3 font-bold text-rose-700 dark:text-rose-400">
                    {fmtIrr(sp.unconvertedProformaValueIrr)}
                  </td>
                </tr>
              ))}
              {snapshot.salespeople.length === 0 && (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    در بازه انتخاب‌شده داده‌ای برای نمایش عملکرد ثبت نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
