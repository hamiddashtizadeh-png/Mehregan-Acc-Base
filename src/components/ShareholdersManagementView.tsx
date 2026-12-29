import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  PieChart,
  Landmark,
  Wallet,
  Printer,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  X,
  Banknote,
} from 'lucide-react';
import {
  FoundationDataResponse,
  ShareholderMonthlySummary,
  ShareholderMonthlySummaryRow,
  ShareholderPayoutRecord,
  ShareholderRecord,
} from '../types/foundation';
import { apiFetch } from '../utils/apiClient';
import { exportToExcel } from '../utils/exportUtils';
import { getTodayJalali, normalizeJalaliDateString } from '../utils/jalaliDate';
import { formatWithCommas, parseNumberFromCommas } from '../utils/numberFormat';
import {
  displayAmountToIrr,
  formatIrrDisplay,
  getCurrencyLabel,
  getDisplayCurrencyMode,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { FeedbackDialog, JalaliDatePicker } from './ui';

interface ShareholdersManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
}

const JALALI_MONTHS = [
  { code: '01', label: 'فروردین' },
  { code: '02', label: 'اردیبهشت' },
  { code: '03', label: 'خرداد' },
  { code: '04', label: 'تیر' },
  { code: '05', label: 'مرداد' },
  { code: '06', label: 'شهریور' },
  { code: '07', label: 'مهر' },
  { code: '08', label: 'آبان' },
  { code: '09', label: 'آذر' },
  { code: '10', label: 'دی' },
  { code: '11', label: 'بهمن' },
  { code: '12', label: 'اسفند' },
];

const escapeHtml = (val: string | number | null | undefined): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const ShareholdersManagementView: React.FC<ShareholdersManagementViewProps> = ({
  foundationData,
  onRefresh,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const fmtAmt = (irr: number | null | undefined) => formatIrrDisplay(irr ?? 0, displayCurrency);

  const today = getTodayJalali();
  const [selectedYear, setSelectedYear] = useState(today.slice(0, 4));
  const [selectedMonth, setSelectedMonth] = useState(today.slice(5, 7));
  const activeMonthKey = `${selectedYear}/${selectedMonth}`;

  const [activeTab, setActiveTab] = useState<'REPORT' | 'MANAGE'>('REPORT');
  const [summary, setSummary] = useState<ShareholderMonthlySummary | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const shareholders = foundationData.shareholders || [];
  const payouts = foundationData.shareholderPayouts || [];
  const parties = foundationData.parties || [];
  const bankAccounts = foundationData.bankAccounts || [];
  const cashBoxes = foundationData.cashBoxes || [];

  // Shareholder modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShareholder, setEditingShareholder] = useState<ShareholderRecord | null>(null);
  const [form, setForm] = useState({
    partyId: '',
    fullNameFa: '',
    mobile: '',
    sharePercent: '',
    startDateJalali: today,
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    notesFa: '',
  });

  // Payout modal
  const [payoutTarget, setPayoutTarget] = useState<ShareholderMonthlySummaryRow | null>(null);
  const [payoutForm, setPayoutForm] = useState({
    sourceType: 'BANK' as 'BANK' | 'CASH',
    bankAccountId: '',
    cashBoxId: '',
    dateJalali: today,
    amountDisplay: '',
    notesFa: '',
  });

  // Delete confirmations
  const [deleteShareholderTarget, setDeleteShareholderTarget] = useState<ShareholderRecord | null>(null);
  const [deletePayoutTarget, setDeletePayoutTarget] = useState<ShareholderPayoutRecord | null>(null);

  const fetchMonthlyReport = useCallback(async (monthKey: string) => {
    setLoadingReport(true);
    try {
      const res = await apiFetch(
        `/api/shareholders/monthly-report?month=${encodeURIComponent(monthKey)}`
      );
      const json = await res.json();
      if (res.ok && json.ok && json.summary) {
        setSummary(json.summary);
      } else {
        setFeedback({ type: 'error', message: json.messageFa || 'خطا در محاسبه سود ماهانه.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور برای محاسبه گزارش سود.' });
    } finally {
      setLoadingReport(false);
    }
  }, []);

  useEffect(() => {
    void fetchMonthlyReport(activeMonthKey);
  }, [activeMonthKey, fetchMonthlyReport, shareholders.length, payouts.length]);

  const totalActivePercent = useMemo(
    () =>
      Number(
        shareholders
          .filter((s) => s.status === 'ACTIVE')
          .reduce((sum, s) => sum + (Number(s.sharePercent) || 0), 0)
          .toFixed(2)
      ),
    [shareholders]
  );

  const yearOptions = useMemo(() => {
    const currentY = parseInt(today.slice(0, 4), 10) || 1405;
    return [currentY - 2, currentY - 1, currentY, currentY + 1].map(String);
  }, [today]);

  const openCreateModal = () => {
    const remaining = Math.max(0, Number((100 - totalActivePercent).toFixed(2)));
    setEditingShareholder(null);
    setForm({
      partyId: '',
      fullNameFa: '',
      mobile: '',
      sharePercent: remaining > 0 ? String(Math.min(remaining, 10)) : '',
      startDateJalali: getTodayJalali(),
      status: 'ACTIVE',
      notesFa: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (sh: ShareholderRecord) => {
    setEditingShareholder(sh);
    setForm({
      partyId: sh.partyId ? String(sh.partyId) : '',
      fullNameFa: sh.fullNameFa,
      mobile: sh.mobile || '',
      sharePercent: String(sh.sharePercent),
      startDateJalali: normalizeJalaliDateString(sh.startDateJalali) || getTodayJalali(),
      status: sh.status,
      notesFa: sh.notesFa || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveShareholder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullNameFa.trim()) {
      setFeedback({ type: 'error', message: 'نام و نام خانوادگی سهامدار الزامی است.' });
      return;
    }
    const pct = Number(form.sharePercent);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      setFeedback({ type: 'error', message: 'درصد سهم باید عددی بین ۰.۰۱ تا ۱۰۰ باشد.' });
      return;
    }
    setIsBusy(true);
    try {
      const payload = {
        partyId: form.partyId ? Number(form.partyId) : null,
        fullNameFa: form.fullNameFa.trim(),
        mobile: form.mobile.trim() || null,
        sharePercent: pct,
        startDateJalali: normalizeJalaliDateString(form.startDateJalali) || getTodayJalali(),
        status: form.status,
        notesFa: form.notesFa.trim() || null,
      };
      const url = editingShareholder
        ? `/api/shareholders/${editingShareholder.id}`
        : '/api/shareholders';
      const method = editingShareholder ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ذخیره‌سازی سهامدار.');
      }
      setIsModalOpen(false);
      await onRefresh();
      await fetchMonthlyReport(activeMonthKey);
      setFeedback({
        type: 'success',
        message: json.messageFa || 'اطلاعات سهامدار ذخیره شد.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const openPayoutModal = (row: ShareholderMonthlySummaryRow) => {
    const defaultSource: 'BANK' | 'CASH' = bankAccounts.length > 0 ? 'BANK' : 'CASH';
    setPayoutTarget(row);
    setPayoutForm({
      sourceType: defaultSource,
      bankAccountId: bankAccounts[0] ? String(bankAccounts[0].id) : '',
      cashBoxId: cashBoxes[0] ? String(cashBoxes[0].id) : '',
      dateJalali: getTodayJalali(),
      amountDisplay:
        row.remainingShareIrr > 0
          ? formatWithCommas(irrToDisplayAmount(row.remainingShareIrr, displayCurrency))
          : '',
      notesFa: '',
    });
  };

  const handleConfirmPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutTarget) return;
    const amountIrr = displayAmountToIrr(
      parseNumberFromCommas(payoutForm.amountDisplay),
      displayCurrency
    );
    if (amountIrr <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ پرداختی باید بزرگ‌تر از صفر باشد.' });
      return;
    }
    const body: Record<string, unknown> = {
      monthJalali: activeMonthKey,
      dateJalali: normalizeJalaliDateString(payoutForm.dateJalali) || getTodayJalali(),
      amountIrr,
      notesFa: payoutForm.notesFa.trim() || null,
    };
    if (payoutForm.sourceType === 'BANK') {
      if (!payoutForm.bankAccountId) {
        setFeedback({ type: 'error', message: 'لطفاً یک حساب بانکی انتخاب کنید.' });
        return;
      }
      body.bankAccountId = Number(payoutForm.bankAccountId);
    } else {
      if (!payoutForm.cashBoxId) {
        setFeedback({ type: 'error', message: 'لطفاً یک صندوق انتخاب کنید.' });
        return;
      }
      body.cashBoxId = Number(payoutForm.cashBoxId);
    }

    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/shareholders/${payoutTarget.shareholderId}/payout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت پرداخت سود.');
      }
      setPayoutTarget(null);
      await onRefresh();
      await fetchMonthlyReport(activeMonthKey);
      setFeedback({ type: 'success', message: json.messageFa || 'پرداخت سود ثبت شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDeleteShareholder = async () => {
    if (!deleteShareholderTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/shareholders/${deleteShareholderTarget.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در حذف سهامدار.');
      }
      setDeleteShareholderTarget(null);
      await onRefresh();
      await fetchMonthlyReport(activeMonthKey);
      setFeedback({ type: 'success', message: json.messageFa || 'سهامدار حذف شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در حذف سهامدار.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDeletePayout = async () => {
    if (!deletePayoutTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/shareholders/payouts/${deletePayoutTarget.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در حذف پرداخت.');
      }
      setDeletePayoutTarget(null);
      await onRefresh();
      await fetchMonthlyReport(activeMonthKey);
      setFeedback({ type: 'success', message: json.messageFa || 'پرداخت لغو و مبلغ بازگردانده شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در حذف پرداخت.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportExcel = () => {
    if (!summary) return;
    exportToExcel(
      `shareholders-profit-${activeMonthKey.replace('/', '-')}`,
      'سهم سود ماهانه',
      [
        { header: 'کد', key: 'code', width: 12 },
        { header: 'نام سهامدار', key: 'name', width: 24 },
        { header: 'درصد سهم (%)', key: 'pct', width: 14 },
        { header: `سهم سود ماه (${currLabel})`, key: 'share', width: 20 },
        { header: `پرداخت‌شده در ماه (${currLabel})`, key: 'paid', width: 20 },
        { header: `مانده سهم (${currLabel})`, key: 'rem', width: 20 },
      ],
      summary.rows.map((r) => ({
        code: r.shareholderCode,
        name: r.fullNameFa,
        pct: r.sharePercent,
        share: irrToDisplayAmount(r.calculatedShareIrr, displayCurrency),
        paid: irrToDisplayAmount(r.paidInMonthIrr, displayCurrency),
        rem: irrToDisplayAmount(r.remainingShareIrr, displayCurrency),
      }))
    );
  };

  const handlePrintReport = () => {
    if (!summary) return;
    const companyName = foundationData.settings?.companyName || 'سامانه حسابداری مهرگان';
    const monthTitle =
      JALALI_MONTHS.find((m) => m.code === selectedMonth)?.label || selectedMonth;
    const rowsHtml = summary.rows
      .map(
        (r, i) => `<tr class="${i % 2 === 1 ? 'zebra' : ''}">
          <td class="center">${i + 1}</td>
          <td class="center">${escapeHtml(r.shareholderCode)}</td>
          <td>${escapeHtml(r.fullNameFa)}</td>
          <td class="center">${r.sharePercent}٪</td>
          <td class="num">${escapeHtml(fmtAmt(r.calculatedShareIrr))}</td>
          <td class="num">${escapeHtml(fmtAmt(r.paidInMonthIrr))}</td>
          <td class="num bold">${escapeHtml(fmtAmt(r.remainingShareIrr))}</td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>گزارش سهم سود سهامداران</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; direction: rtl; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
  .title { font-size: 17px; font-weight: 900; margin: 0; }
  .sub { font-size: 11px; color: #475569; margin-top: 3px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
  .lbl { font-size: 10px; color: #475569; }
  .val { font-size: 13px; font-weight: 900; margin-top: 4px; direction: ltr; text-align: left; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th { background: #0f172a; color: #fff; padding: 7px 6px; font-size: 10px; }
  td { border: 1px solid #cbd5e1; padding: 6px; font-size: 10px; }
  tr.zebra td { background: #f8fafc; }
  .num { text-align: left; direction: ltr; font-family: Tahoma, monospace; }
  .center { text-align: center; }
  .bold { font-weight: 800; }
  .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 10px; color: #475569; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">${escapeHtml(companyName)} — گزارش سهم سود ماهانه سهامداران</h1>
      <div class="sub">دوره: ${escapeHtml(monthTitle)} ${escapeHtml(selectedYear)} (${escapeHtml(activeMonthKey)}) | واحد پول: ${escapeHtml(currLabel)}</div>
    </div>
    <div>تاریخ چاپ: ${escapeHtml(getTodayJalali())}</div>
  </div>
  <div class="grid">
    <div class="box"><div class="lbl">فروش ماه</div><div class="val">${escapeHtml(fmtAmt(summary.salesRevenueIrr))}</div></div>
    <div class="box"><div class="lbl">بهای تمام‌شده</div><div class="val">${escapeHtml(fmtAmt(summary.salesCogsIrr))}</div></div>
    <div class="box"><div class="lbl">سود ناخالص</div><div class="val">${escapeHtml(fmtAmt(summary.grossProfitIrr))}</div></div>
    <div class="box"><div class="lbl">درآمد عملیاتی</div><div class="val">${escapeHtml(fmtAmt(summary.operationalIncomeIrr))}</div></div>
    <div class="box"><div class="lbl">هزینه‌های عملیاتی</div><div class="val">${escapeHtml(fmtAmt(summary.operationalExpenseIrr))}</div></div>
    <div class="box" style="background:#ecfdf5;border-color:#6ee7b7;"><div class="lbl">سود خالص ماه</div><div class="val">${escapeHtml(fmtAmt(summary.netProfitIrr))}</div></div>
  </div>
  <table>
    <thead>
      <tr><th>ردیف</th><th>کد</th><th>سهامدار</th><th>درصد</th><th>سهم سود</th><th>پرداخت‌شده</th><th>مانده</th></tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="7" class="center">سهامداری ثبت نشده است.</td></tr>'}</tbody>
  </table>
  <div class="footer">
    <div>تنظیم‌کننده: ..........................</div>
    <div>تایید مدیریت / شرکا: ..........................</div>
  </div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      iframe.contentWindow?.focus();
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1200);
      }, 250);
    } else {
      iframe.remove();
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
            <PieChart className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              سهامداران و محاسبه سود ماهانه
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              ماژول کاملاً ایزوله — محاسبه فقط‌خواندنی از فروش و هزینه‌ها بدون تغییر در فاکتورها، انبار یا حساب اشخاص ({currLabel})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('REPORT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              activeTab === 'REPORT'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            گزارش سهم سود ماهانه
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('MANAGE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              activeTab === 'MANAGE'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            مدیریت سهامداران و پرداخت‌ها ({shareholders.length})
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            افزودن سهامدار
          </button>
        </div>
      </div>

      {/* Allocation Indicator */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Users className="w-4 h-4 text-indigo-500" />
          مجموع سهام تخصیص‌یافته فعال:
          <span className="text-indigo-700 dark:text-indigo-300 font-black">
            {totalActivePercent}٪ از ۱۰۰٪
          </span>
          <span className="text-slate-400 font-normal">
            (ظرفیت باقی‌مانده: {Math.max(0, Number((100 - totalActivePercent).toFixed(2)))}٪)
          </span>
        </div>
        <div className="w-full sm:w-64 h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 rounded-full transition-all"
            style={{ width: `${Math.min(100, totalActivePercent)}%` }}
          />
        </div>
      </div>

      {activeTab === 'REPORT' ? (
        <div className="space-y-4">
          {/* Month Selector & Actions */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">دوره محاسبه:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                {JALALI_MONTHS.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void fetchMonthlyReport(activeMonthKey)}
                disabled={loadingReport}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
                بروزرسانی
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintReport}
                disabled={!summary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                چاپ گزارش
              </button>
              <button
                type="button"
                onClick={() => void handleExportExcel()}
                disabled={!summary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                اکسل
              </button>
            </div>
          </div>

          {/* Read-only P&L Cards */}
          {summary && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-bold text-slate-500">فروش ماه</div>
                <div className="text-sm font-black text-slate-900 dark:text-white mt-1" dir="ltr">
                  {fmtAmt(summary.salesRevenueIrr)}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-bold text-slate-500">بهای تمام‌شده</div>
                <div className="text-sm font-black text-slate-700 dark:text-slate-300 mt-1" dir="ltr">
                  {fmtAmt(summary.salesCogsIrr)}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-bold text-sky-600">سود ناخالص</div>
                <div className="text-sm font-black text-sky-700 dark:text-sky-300 mt-1" dir="ltr">
                  {fmtAmt(summary.grossProfitIrr)}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-bold text-emerald-600">سایر درآمدها</div>
                <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-1" dir="ltr">
                  {fmtAmt(summary.operationalIncomeIrr)}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-bold text-rose-600">هزینه‌های عملیاتی</div>
                <div className="text-sm font-black text-rose-700 dark:text-rose-300 mt-1" dir="ltr">
                  {fmtAmt(summary.operationalExpenseIrr)}
                </div>
              </div>
              <div
                className={`rounded-2xl border p-3.5 ${
                  summary.netProfitIrr >= 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700'
                }`}
              >
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  سود خالص ماه
                </div>
                <div
                  className={`text-sm font-black mt-1 ${
                    summary.netProfitIrr >= 0
                      ? 'text-emerald-800 dark:text-emerald-200'
                      : 'text-rose-800 dark:text-rose-200'
                  }`}
                  dir="ltr"
                >
                  {fmtAmt(summary.netProfitIrr)}
                </div>
              </div>
            </div>
          )}

          {/* Monthly Shareholder Shares Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                  <tr className="text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-3 text-right font-black">کد / سهامدار</th>
                    <th className="py-3 px-3 text-center font-black">درصد سهم</th>
                    <th className="py-3 px-3 text-center font-black">وضعیت</th>
                    <th className="py-3 px-3 text-right font-black">سهم سود ماه ({currLabel})</th>
                    <th className="py-3 px-3 text-right font-black">پرداخت‌شده در ماه</th>
                    <th className="py-3 px-3 text-right font-black">مانده سهم</th>
                    <th className="py-3 px-3 text-center font-black">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {!summary || summary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        هنوز سهامداری تعریف نشده است. از دکمه «افزودن سهامدار» استفاده کنید.
                      </td>
                    </tr>
                  ) : (
                    summary.rows.map((row) => (
                      <tr key={row.shareholderId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3">
                          <div className="font-black text-slate-900 dark:text-white">{row.fullNameFa}</div>
                          <div className="text-[10px] text-slate-400">{row.shareholderCode}</div>
                        </td>
                        <td className="py-3 px-3 text-center font-black text-indigo-700 dark:text-indigo-300">
                          {row.sharePercent}٪
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              row.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {row.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                          {fmtAmt(row.calculatedShareIrr)}
                        </td>
                        <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-300" dir="ltr">
                          {fmtAmt(row.paidInMonthIrr)}
                        </td>
                        <td className="py-3 px-3 font-black text-indigo-700 dark:text-indigo-300" dir="ltr">
                          {fmtAmt(row.remainingShareIrr)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => openPayoutModal(row)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            ثبت پرداخت سهم
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Shareholders CRUD List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 font-black text-xs text-slate-800 dark:text-white">
              فهرست سهامداران تعریف‌شده
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {shareholders.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  سهامداری ثبت نشده است.
                </div>
              ) : (
                shareholders.map((sh) => (
                  <div
                    key={sh.id}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div>
                      <div className="font-black text-xs text-slate-900 dark:text-white flex items-center gap-2">
                        {sh.fullNameFa}
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px]">
                          {sh.sharePercent}٪
                        </span>
                        {sh.status === 'INACTIVE' && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600 text-[10px]">
                            غیرفعال
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {sh.shareholderCode} | شروع: {sh.startDateJalali}
                        {sh.mobile ? ` | ${sh.mobile}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(sh)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                        title="ویرایش"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteShareholderTarget(sh)}
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Payout History */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 font-black text-xs text-slate-800 dark:text-white">
              سوابق پرداخت سهم سود (خارج از هزینه‌های سود و زیان)
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
              {payouts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  هنوز پرداختی ثبت نشده است.
                </div>
              ) : (
                payouts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div>
                      <div className="font-black text-xs text-slate-900 dark:text-white">
                        {p.shareholderNameFa}{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          (ماه {p.monthJalali})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        {p.sourceLabel} | تاریخ: {p.dateJalali}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-xs text-emerald-700 dark:text-emerald-300" dir="ltr">
                        {fmtAmt(p.amountIrr)} {currLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeletePayoutTarget(p)}
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 cursor-pointer"
                        title="حذف و برگشت به حساب"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Shareholder Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {editingShareholder ? 'ویرایش سهامدار' : 'افزودن سهامدار جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveShareholder} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  انتخاب از اشخاص (اختیاری)
                </label>
                <select
                  value={form.partyId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const matched = parties.find((p) => String(p.id) === pid);
                    setForm({
                      ...form,
                      partyId: pid,
                      fullNameFa: matched ? matched.fullName : form.fullNameFa,
                      mobile: matched?.mobile || form.mobile,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="">تعریف مستقل (بدون اتصال به شخص)</option>
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نام و نام خانوادگی *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.fullNameFa}
                    onChange={(e) => setForm({ ...form, fullNameFa: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    درصد سهم (٪) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    dir="ltr"
                    value={form.sharePercent}
                    onChange={(e) => setForm({ ...form, sharePercent: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    موبایل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    وضعیت
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="ACTIVE">فعال</option>
                    <option value="INACTIVE">غیرفعال</option>
                  </select>
                </div>
              </div>
              <JalaliDatePicker
                label="تاریخ شروع شراکت"
                value={form.startDateJalali}
                onChange={(val) => setForm({ ...form, startDateJalali: val })}
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  یادداشت
                </label>
                <textarea
                  rows={2}
                  value={form.notesFa}
                  onChange={(e) => setForm({ ...form, notesFa: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'در حال ذخیره...' : 'ذخیره سهامدار'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payout Modal */}
      {payoutTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/30">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                پرداخت سهم سود {payoutTarget.fullNameFa} — {activeMonthKey}
              </h3>
              <button
                type="button"
                onClick={() => setPayoutTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPayout} className="p-5 space-y-4">
              <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-900 dark:text-sky-200">
                پرداخت سود از موجودی بانک یا صندوق کسر می‌شود و به‌عنوان هزینه عملیاتی ثبت <strong>نمی‌گردد</strong> تا سود ماه‌های بعدی تحریف نشود.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutForm({ ...payoutForm, sourceType: 'BANK' })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    payoutForm.sourceType === 'BANK'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  از بانک
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutForm({ ...payoutForm, sourceType: 'CASH' })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    payoutForm.sourceType === 'CASH'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  از صندوق
                </button>
              </div>
              {payoutForm.sourceType === 'BANK' ? (
                <select
                  required
                  value={payoutForm.bankAccountId}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bankAccountId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="">انتخاب حساب بانکی...</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankNameFa} — موجودی: {fmtAmt(b.balanceIrr)} {currLabel}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  required
                  value={payoutForm.cashBoxId}
                  onChange={(e) => setPayoutForm({ ...payoutForm, cashBoxId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="">انتخاب صندوق...</option>
                  {cashBoxes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titleFa} — موجودی: {fmtAmt(c.balanceIrr)} {currLabel}
                    </option>
                  ))}
                </select>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  مبلغ پرداخت ({currLabel}) *
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={payoutForm.amountDisplay}
                  onChange={(e) =>
                    setPayoutForm({
                      ...payoutForm,
                      amountDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>
              <JalaliDatePicker
                label="تاریخ پرداخت *"
                value={payoutForm.dateJalali}
                onChange={(val) => setPayoutForm({ ...payoutForm, dateJalali: val })}
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات
                </label>
                <input
                  type="text"
                  value={payoutForm.notesFa}
                  onChange={(e) => setPayoutForm({ ...payoutForm, notesFa: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayoutTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'در حال ثبت...' : 'تایید و پرداخت سهم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteShareholderTarget)}
        title="حذف سهامدار"
        message={
          deleteShareholderTarget
            ? `آیا از حذف سهامدار «${deleteShareholderTarget.fullNameFa}» مطمئن هستید؟`
            : ''
        }
        isLoading={isBusy}
        onConfirm={() => void handleConfirmDeleteShareholder()}
        onClose={() => setDeleteShareholderTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deletePayoutTarget)}
        title="حذف پرداخت سهم سود"
        message={
          deletePayoutTarget
            ? `آیا پرداخت ${fmtAmt(deletePayoutTarget.amountIrr)} ${currLabel} به «${deletePayoutTarget.shareholderNameFa}» حذف و مبلغ به ${deletePayoutTarget.sourceLabel} بازگردانده شود؟`
            : ''
        }
        isLoading={isBusy}
        onConfirm={() => void handleConfirmDeletePayout()}
        onClose={() => setDeletePayoutTarget(null)}
      />
    </div>
  );
};
