import React, { useMemo, useState } from 'react';
import {
  Printer,
  Copy,
  Check,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
  ArrowUpDown,
  Download,
  AlertTriangle,
  CheckCircle2,
  Info,
  CreditCard,
  FileText,
  Landmark,
  Phone,
  Sparkles,
  Wallet,
  ShoppingBag,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  Send,
} from 'lucide-react';
import { PartyRecord } from '../../types/foundation';
import {
  DisplayCurrencyMode,
  normalizeInlineCurrencyText,
} from '../../utils/currencyUtils';
import {
  PartyLedgerCategory,
  PartyLedgerRow,
  PartyStatementSnapshot,
} from '../../utils/agentAnalytics';
import {
  buildPrintFooterHtml,
  buildPrintHeaderHtml,
  escapePrintHtml,
  printHtmlContent,
} from '../../utils/printUtils';
import { PartyShareModal } from '../shared/PartyShareModal';
import { getTodayJalali } from '../../utils/jalaliDate';

interface PartyStatementPanelProps {
  statement: PartyStatementSnapshot;
  currencyLabel: string;
  displayCurrency?: DisplayCurrencyMode;
  companyName?: string;
  toDisplayNum: (irr: number) => number;
  fmtIrr: (irr: number) => string;
  onNavigateParties: () => void;
  onRunQuickCommand: (prompt: string) => void;
  onPartyAction?: (action: 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT', party: PartyRecord) => void;
  renderAnimatedNumber: (val: number, opts?: { decimals?: number; suffix?: string; className?: string }) => React.ReactNode;
}

type FilterKey = 'ALL' | 'SALE' | 'MONEY' | 'PURCHASE_RETURN';

function csvEscape(val: string | number): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export const PartyStatementPanel: React.FC<PartyStatementPanelProps> = ({
  statement,
  currencyLabel,
  displayCurrency = 'IRT',
  companyName,
  toDisplayNum,
  fmtIrr,
  onNavigateParties,
  onRunQuickCommand,
  onPartyAction,
  renderAnimatedNumber,
}) => {
  const { party: p } = statement;
  const bal = statement.netBalanceIrr;
  const isDebtor = bal < 0;
  const isCreditor = bal > 0;
  const statusLabel = isDebtor ? 'بدهکار' : isCreditor ? 'بستانکار' : 'تسویه کامل';

  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState<'DESC' | 'ASC'>('DESC');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [copiedKey, setCopiedKey] = useState<'REMINDER' | 'SUMMARY' | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = statement.rows.filter((r) => {
      if (filter === 'SALE' && r.category !== 'SALE') return false;
      if (filter === 'MONEY' && r.category !== 'RECEIPT' && r.category !== 'PAYMENT') return false;
      if (filter === 'PURCHASE_RETURN' && r.category !== 'PURCHASE' && r.category !== 'RETURN')
        return false;
      if (!q) return true;
      return (
        r.titleFa.toLowerCase().includes(q) ||
        r.referenceNumber.toLowerCase().includes(q) ||
        r.docTypeFa.toLowerCase().includes(q) ||
        (r.dateJalali || '').includes(q) ||
        (r.lineItems || []).some((li) => li.titleFa.toLowerCase().includes(q))
      );
    });
    return sortOrder === 'DESC' ? [...list].reverse() : list;
  }, [statement.rows, filter, searchText, sortOrder]);

  const totalFlow = Math.max(1, statement.totalDebitIrr + statement.totalCreditIrr);
  const debitSharePct = Math.round((statement.totalDebitIrr / totalFlow) * 100);
  const creditSharePct = 100 - debitSharePct;

  const copyText = (text: string, type: 'REMINDER' | 'SUMMARY') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(type);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const buildReminderText = () => {
    const balTxt = `${fmtIrr(Math.abs(bal))} ${currencyLabel}`;
    if (isDebtor) {
      return `با سلام و احترام، جناب/سرکار ${p.fullName}\nیادآوری محترمانه وضعیت حساب شما:\nمانده بدهی فعلی: ${balTxt}\n${statement.openInvoicesCount > 0 ? `تعداد فاکتورهای باز: ${statement.openInvoicesCount.toLocaleString('fa-IR')} فقره\n` : ''}${statement.pendingChequesCount > 0 ? `چک‌های در جریان: ${statement.pendingChequesCount.toLocaleString('fa-IR')} فقره (${fmtIrr(statement.pendingChequesIrr)} ${currencyLabel})\n` : ''}لطفاً جهت هماهنگی و تسویه حساب اقدام فرمایید. با سپاس`;
    }
    if (isCreditor) {
      return `با سلام و احترام، جناب/سرکار ${p.fullName}\nگزارش وضعیت حساب شما:\nمانده بستانکار (طلب شما): ${balTxt}\nجمع کل گردش‌ها: ${statement.rows.length.toLocaleString('fa-IR')} ردیف.\nدر صورت نیاز به تسویه یا تهاتر در خدمتیم.`;
    }
    return `با سلام و احترام، جناب/سرکار ${p.fullName}\nبدین‌وسیله اعلام می‌گردد حساب شما در حال حاضر کاملاً تسویه بوده و مانده آن صفر است. با سپاس از خوش‌حسابی شما.`;
  };

  const handleExportCsv = () => {
    const header = ['تاریخ', 'نوع سند', 'شماره', 'شرح گردش', `بدهکار (${currencyLabel})`, `بستانکار (${currencyLabel})`, `مانده (${currencyLabel})`, 'وضعیت'];
    const lines = statement.rows.map((r) => [
      csvEscape(r.dateJalali || '-'),
      csvEscape(r.docTypeFa),
      csvEscape(r.referenceNumber),
      csvEscape(normalizeInlineCurrencyText(r.titleFa, displayCurrency)),
      csvEscape(r.debitIrr > 0 ? toDisplayNum(r.debitIrr) : 0),
      csvEscape(r.creditIrr > 0 ? toDisplayNum(r.creditIrr) : 0),
      csvEscape(toDisplayNum(Math.abs(r.runningBalanceIrr))),
      csvEscape(r.runningBalanceIrr < 0 ? 'بدهکار' : r.runningBalanceIrr > 0 ? 'بستانکار' : 'تسویه'),
    ]);
    const csvContent = '\uFEFF' + [header.map(csvEscape).join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statement-${p.partyCode || p.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPartyStatement = () => {
    const rowsHtml = statement.rows
      .map((r) => {
        const rb = r.runningBalanceIrr;
        const rbText =
          rb < 0
            ? `${fmtIrr(Math.abs(rb))} بدهکار`
            : rb > 0
            ? `${fmtIrr(rb)} بستانکار`
            : 'تسویه';
        const itemsSub =
          r.lineItems && r.lineItems.length > 0
            ? `<div style="font-size:10px;color:#475569;margin-top:3px;">${r.lineItems
                .map(
                  (li) =>
                    `• ${escapePrintHtml(li.titleFa)} (${li.quantity.toLocaleString('fa-IR')} ${escapePrintHtml(li.unitNameFa)} × ${fmtIrr(li.unitPriceIrr)})`
                )
                .join('<br/>')}</div>`
            : '';
        return `<tr>
          <td>${escapePrintHtml(r.dateJalali || '-')}</td>
          <td>${escapePrintHtml(r.docTypeFa)}</td>
          <td class="mrpt-mono mrpt-ltr">${escapePrintHtml(r.referenceNumber)}</td>
          <td>${escapePrintHtml(normalizeInlineCurrencyText(r.titleFa, displayCurrency))}${itemsSub}</td>
          <td class="mrpt-num">${r.debitIrr > 0 ? fmtIrr(r.debitIrr) : '-'}</td>
          <td class="mrpt-num">${r.creditIrr > 0 ? fmtIrr(r.creditIrr) : '-'}</td>
          <td class="mrpt-num">${escapePrintHtml(rbText)}</td>
        </tr>`;
      })
      .join('');

    const chequesHtml =
      statement.pendingChequesList.length > 0
        ? `<h4 style="margin:16px 0 6px;font-size:12px;">چک‌های باز و در جریان (${statement.pendingChequesCount.toLocaleString('fa-IR')} فقره)</h4>
           <table class="mrpt-table">
             <thead><tr><th>شماره چک</th><th>بانک</th><th>نوع</th><th>سررسید</th><th>مبلغ (${currencyLabel})</th><th>وضعیت</th></tr></thead>
             <tbody>${statement.pendingChequesList
               .map(
                 (c) =>
                   `<tr><td class="mrpt-mono">${escapePrintHtml(c.chequeNumber)}</td><td>${escapePrintHtml(c.bankNameFa)}</td><td>${c.chequeType === 'RECEIVABLE' ? 'دریافتی' : 'پرداختی'}</td><td>${escapePrintHtml(c.dueDateJalali)}</td><td class="mrpt-num">${fmtIrr(c.amountIrr)}</td><td>${c.status === 'BOUNCED' ? 'برگشتی' : c.status === 'DEPOSITED' ? 'در جریان وصول' : 'در صندوق'}</td></tr>`
               )
               .join('')}</tbody>
           </table>`
        : '';

    const bodyHtml = `${buildPrintHeaderHtml({
      title: `صورتحساب تفصیلی: ${p.fullName}`,
      subtitle: `کد معین: ${p.partyCode}${p.mobile ? ` · همراه: ${p.mobile}` : ''}${p.companyTitle ? ` · ${p.companyTitle}` : ''}`,
      metaRows: [
        { label: 'جمع بدهکار', value: `${fmtIrr(statement.totalDebitIrr)} ${currencyLabel}` },
        { label: 'جمع بستانکار', value: `${fmtIrr(statement.totalCreditIrr)} ${currencyLabel}` },
        { label: 'مانده نهایی', value: `${fmtIrr(Math.abs(bal))} ${currencyLabel} (${statusLabel})` },
        { label: 'درصد تسویه', value: `${statement.settlementPct.toLocaleString('fa-IR')}٪` },
      ],
    })}
    <table class="mrpt-table">
      <thead>
        <tr>
          <th>تاریخ</th>
          <th>نوع سند</th>
          <th>شماره</th>
          <th>شرح گردش و اقلام</th>
          <th>بدهکار (${currencyLabel})</th>
          <th>بستانکار (${currencyLabel})</th>
          <th>مانده</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || '<tr><td colspan="7" style="text-align:center;padding:16px;">گردشی ثبت نشده است.</td></tr>'}</tbody>
    </table>
    ${chequesHtml}
    ${buildPrintFooterHtml('گزارش هوشمند صادرشده از حسابدار ارشد مهرگان')}`;
    void printHtmlContent({ title: `صورتحساب ${p.fullName}`, bodyHtml });
  };

  const getCategoryDot = (cat: PartyLedgerCategory) => {
    switch (cat) {
      case 'SALE':
        return 'bg-rose-500';
      case 'RECEIPT':
        return 'bg-emerald-500';
      case 'PURCHASE':
        return 'bg-amber-500';
      case 'PAYMENT':
        return 'bg-sky-500';
      case 'RETURN':
        return 'bg-violet-500';
      case 'OPENING':
        return 'bg-slate-400';
      default:
        return 'bg-teal-500';
    }
  };

  const quickCashPrompt = isDebtor
    ? `از ${p.fullName} مبلغ ${toDisplayNum(Math.abs(bal))} ${currencyLabel === 'تومان' ? 'تومان' : 'ریال'} دریافت کردم`
    : isCreditor
    ? `به ${p.fullName} مبلغ ${toDisplayNum(Math.abs(bal))} ${currencyLabel === 'تومان' ? 'تومان' : 'ریال'} پرداخت کردم`
    : `ثبت دریافت از ${p.fullName}`;

  const counts = {
    ALL: statement.rows.length,
    SALE: statement.rows.filter((r) => r.category === 'SALE').length,
    MONEY: statement.rows.filter((r) => r.category === 'RECEIPT' || r.category === 'PAYMENT').length,
    PURCHASE_RETURN: statement.rows.filter(
      (r) => r.category === 'PURCHASE' || r.category === 'RETURN'
    ).length,
  };

  return (
    <div className="space-y-3.5 min-w-0">
      {/* 1. Cinematic Party Hero Banner */}
      <div
        className={`agent-anim-card relative overflow-hidden rounded-3xl border p-4 sm:p-5 ${
          isDebtor
            ? 'border-rose-200/90 dark:border-rose-800/70 bg-gradient-to-l from-rose-50/90 via-white to-amber-50/50 dark:from-[#1f0d12] dark:via-[#0d1518] dark:to-[#0b191d]'
            : isCreditor
            ? 'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-l from-emerald-50/90 via-white to-teal-50/60 dark:from-[#081c17] dark:via-[#0c1619] dark:to-[#0b1b20]'
            : 'border-teal-200/90 dark:border-teal-800/70 bg-gradient-to-l from-teal-50/90 via-white to-cyan-50/50 dark:from-[#081b1e] dark:via-[#0c171a] dark:to-[#091c1e]'
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-20 -left-20 w-56 h-56 rounded-full blur-3xl opacity-35 dark:opacity-25 ${
            isDebtor ? 'bg-rose-400' : isCreditor ? 'bg-emerald-400' : 'bg-teal-400'
          }`}
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Identity */}
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-white font-heading text-2xl font-black shrink-0 shadow-lg ${
                isDebtor
                  ? 'bg-gradient-to-br from-rose-500 to-orange-500 shadow-rose-500/25'
                  : isCreditor
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-emerald-500/25'
                  : 'bg-gradient-to-br from-teal-500 to-cyan-500 shadow-teal-500/25'
              }`}
            >
              {(p.fullName || 'ش').trim().charAt(0)}
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 flex-wrap">
                <span>صورتحساب تفصیلی هوشمند</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono" dir="ltr">
                  {p.partyCode}
                </span>
                {p.companyTitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{p.companyTitle}</span>
                  </>
                )}
              </div>
              <h3 className="font-heading text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                {p.fullName}
              </h3>
              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                {p.mobile && (
                  <span className="inline-flex items-center gap-1 font-medium" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    {p.mobile}
                  </span>
                )}
                {p.nationalId && (
                  <span className="text-slate-500 dark:text-slate-400">کد ملی: {p.nationalId}</span>
                )}
                {statement.lastActivityDateJalali && (
                  <span className="text-slate-500 dark:text-slate-400">
                    آخرین گردش: {statement.lastActivityDateJalali}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Net Balance Focal Callout */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-1 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-200/70 dark:border-slate-700/60">
            <span
              className={`text-xs font-extrabold ${
                isDebtor
                  ? 'text-rose-700 dark:text-rose-300'
                  : isCreditor
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-teal-700 dark:text-teal-300'
              }`}
            >
              مانده نهایی · {statusLabel}
            </span>
            <div
              className={`font-heading text-2xl sm:text-3xl font-black tabular-nums leading-none ${
                isDebtor
                  ? 'text-rose-700 dark:text-rose-300'
                  : isCreditor
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {renderAnimatedNumber(toDisplayNum(Math.abs(bal)), { suffix: currencyLabel })}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              نرخ تسویه کل: {statement.settlementPct.toLocaleString('fa-IR')}٪ ·{' '}
              {statement.rows.length.toLocaleString('fa-IR')} گردش ثبت‌شده
            </span>
          </div>
        </div>

        {/* Visual Settlement Ratio Bar */}
        <div className="relative mt-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-rose-700 dark:text-rose-300 tabular-nums">
              بدهکار ({debitSharePct.toLocaleString('fa-IR')}٪): {fmtIrr(statement.totalDebitIrr)}{' '}
              {currencyLabel}
            </span>
            <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
              بستانکار ({creditSharePct.toLocaleString('fa-IR')}٪):{' '}
              {fmtIrr(statement.totalCreditIrr)} {currencyLabel}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-emerald-200/70 dark:bg-emerald-950/80 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-l from-rose-500 to-orange-400 agent-anim-bar-x"
              style={{ width: `${Math.max(statement.totalDebitIrr > 0 ? 4 : 0, debitSharePct)}%` }}
            />
          </div>
        </div>

        {/* Quick Actions Toolbar — Direct Sale / Purchase / Receipt / Payment */}
        <div className="relative mt-4 pt-3.5 border-t border-slate-200/70 dark:border-slate-700/50 flex flex-wrap items-center gap-2">
          {onPartyAction && (
            <>
              <button
                type="button"
                onClick={() => onPartyAction('SALE', p)}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
                title="ثبت فاکتور فروش برای این شخص"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>فروش</span>
              </button>
              {(p.primaryType === 'SUPPLIER' || Boolean(p.roles?.includes('SUPPLIER')) || statement.totalPurchasesIrr > 0) && (
                <button
                  type="button"
                  onClick={() => onPartyAction('PURCHASE', p)}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
                  title="ثبت فاکتور خرید از این تأمین‌کننده"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>خرید</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onPartyAction('RECEIPT', p)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
                title="ثبت دریافت وجه از این شخص"
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>دریافت</span>
              </button>
              <button
                type="button"
                onClick={() => onPartyAction('PAYMENT', p)}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
                title="ثبت پرداخت وجه به این شخص"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>پرداخت</span>
              </button>
            </>
          )}
          {!onPartyAction && bal !== 0 && (
            <button
              type="button"
              onClick={() => onRunQuickCommand(quickCashPrompt)}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{isDebtor ? 'ثبت سریع دریافت وجه' : 'ثبت سریع پرداخت وجه'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPartyStatement}
            className="px-3.5 py-2 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-teal-400 cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>چاپ صورتحساب کامل</span>
          </button>
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] shadow-xs transition-colors"
            title="ارسال صورت‌حساب و یادآوری بدهی در واتساپ یا پیامک"
          >
            <Send className="w-3.5 h-3.5" />
            <span>واتساپ / پیامک</span>
          </button>
          <button
            type="button"
            onClick={() => copyText(buildReminderText(), 'REMINDER')}
            className="px-3.5 py-2 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-teal-400 cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
          >
            {copiedKey === 'REMINDER' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300">متن پیام کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>کپی متن یادآوری حساب</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-teal-400 cursor-pointer inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>خروجی اکسل</span>
          </button>
          <button
            type="button"
            onClick={onNavigateParties}
            className="px-3 py-2 rounded-xl text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 cursor-pointer inline-flex items-center gap-1 min-h-[40px] mr-auto"
          >
            <span>پرونده در اشخاص</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Breakdown KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'مجموع فروش به شخص',
            val: statement.totalSalesIrr,
            sub: statement.averageInvoiceIrr > 0 ? `میانگین فاکتور: ${fmtIrr(statement.averageInvoiceIrr)}` : undefined,
            tone: 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60',
            valTone: 'text-slate-900 dark:text-white',
          },
          {
            label: 'مجموع دریافتی‌ها',
            val: statement.totalReceiptsIrr,
            sub: `${statement.rows.filter((r) => r.category === 'RECEIPT').length.toLocaleString('fa-IR')} فقره دریافت`,
            tone: 'border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/30',
            valTone: 'text-emerald-800 dark:text-emerald-200',
          },
          {
            label: 'مجموع خرید / پرداخت',
            val: statement.totalPurchasesIrr + statement.totalPaymentsIrr,
            sub: `${statement.rows.filter((r) => r.category === 'PURCHASE' || r.category === 'PAYMENT').length.toLocaleString('fa-IR')} سند`,
            tone: 'border-amber-200/80 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30',
            valTone: 'text-amber-900 dark:text-amber-200',
          },
          {
            label: 'چک‌های باز و در جریان',
            val: statement.pendingChequesIrr,
            sub:
              statement.pendingChequesCount > 0
                ? `${statement.pendingChequesCount.toLocaleString('fa-IR')} فقره چک باز`
                : 'بدون چک در جریان',
            tone:
              statement.pendingChequesCount > 0
                ? 'border-sky-200/80 dark:border-sky-900/70 bg-sky-50/60 dark:bg-sky-950/30'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60',
            valTone:
              statement.pendingChequesCount > 0
                ? 'text-sky-900 dark:text-sky-200'
                : 'text-slate-600 dark:text-slate-300',
          },
        ].map((k, idx) => (
          <div
            key={k.label}
            className={`agent-anim-card rounded-2xl border p-3.5 ${k.tone}`}
            style={{ animationDelay: `${60 + idx * 55}ms` }}
          >
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {k.label}
            </div>
            <div className={`font-heading text-lg font-black mt-1 tabular-nums ${k.valTone}`}>
              {renderAnimatedNumber(toDisplayNum(k.val), { suffix: currencyLabel })}
            </div>
            {k.sub && (
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {k.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 3. Smart Accountant Insights for this Party */}
      {statement.insights.length > 0 && (
        <div
          className="agent-anim-card grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5"
          style={{ animationDelay: '160ms' }}
        >
          {statement.insights.map((ins, i) => {
            const cls =
              ins.tone === 'danger'
                ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50/75 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                : ins.tone === 'warning'
                ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                : ins.tone === 'success'
                ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                : 'border-sky-200 dark:border-sky-800/70 bg-sky-50/75 dark:bg-sky-950/35 text-sky-900 dark:text-sky-200';
            const Icon =
              ins.tone === 'danger' || ins.tone === 'warning'
                ? AlertTriangle
                : ins.tone === 'success'
                ? CheckCircle2
                : Info;
            return (
              <div key={i} className={`rounded-2xl border p-3 flex items-start gap-2.5 text-xs ${cls}`}>
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-extrabold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 opacity-70" />
                    <span>{ins.titleFa}</span>
                  </div>
                  <div className="text-[11px] opacity-85 mt-0.5 leading-relaxed">
                    {ins.detailFa}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Pending Cheques Strip (if any) */}
      {statement.pendingChequesList.length > 0 && (
        <div
          className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 p-4 space-y-2.5"
          style={{ animationDelay: '190ms' }}
        >
          <div className="flex items-center gap-2 text-xs font-black text-slate-800 dark:text-slate-100">
            <Landmark className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>چک‌های باز و در جریان این طرف حساب ({statement.pendingChequesList.length.toLocaleString('fa-IR')} فقره)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {statement.pendingChequesList.map((ch) => (
              <div
                key={ch.id}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${
                  ch.status === 'BOUNCED'
                    ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40'
                    : ch.daysLeft < 0
                    ? 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="font-mono" dir="ltr">
                      {ch.chequeNumber}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {ch.bankNameFa} · {ch.dueDateJalali}
                  </div>
                </div>
                <div className="text-left shrink-0 tabular-nums">
                  <div className="font-black text-slate-900 dark:text-white">
                    {fmtIrr(ch.amountIrr)} {currencyLabel}
                  </div>
                  <div
                    className={`text-[10px] font-bold ${
                      ch.status === 'BOUNCED'
                        ? 'text-rose-600 dark:text-rose-400'
                        : ch.daysLeft <= 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {ch.status === 'BOUNCED'
                      ? 'برگشتی'
                      : ch.daysLeft < 0
                      ? `${Math.abs(ch.daysLeft).toLocaleString('fa-IR')} روز گذشته`
                      : ch.daysLeft === 0
                      ? 'سررسید امروز'
                      : `${ch.daysLeft.toLocaleString('fa-IR')} روز مانده`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Interactive Filters + Expandable Chronological Ledger */}
      <div
        className="agent-anim-card rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] overflow-hidden"
        style={{ animationDelay: '220ms' }}
      >
        <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Interactive filter buttons */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-x-auto scrollbar-none">
            {(
              [
                { key: 'ALL', label: `همه (${counts.ALL.toLocaleString('fa-IR')})` },
                { key: 'SALE', label: `فروش (${counts.SALE.toLocaleString('fa-IR')})` },
                { key: 'MONEY', label: `دریافت و پرداخت (${counts.MONEY.toLocaleString('fa-IR')})` },
                {
                  key: 'PURCHASE_RETURN',
                  label: `خرید و مرجوعی (${counts.PURCHASE_RETURN.toLocaleString('fa-IR')})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === tab.key
                    ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="جستجو در شرح، کالا یا شماره..."
                className="w-full h-9 pr-8 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-teal-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setSortOrder((s) => (s === 'DESC' ? 'ASC' : 'DESC'))}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-teal-400 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              title="تغییر ترتیب تاریخ"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>{sortOrder === 'DESC' ? 'جدیدترین' : 'قدیمی‌ترین'}</span>
            </button>
          </div>
        </div>

        {/* Desktop: Clean Aligned Scrollable Table (Bounded Height + Sticky Header/Footer) */}
        <div className="hidden md:block max-h-[52vh] min-h-[180px] overflow-y-auto overflow-x-auto">
          <table className="w-full min-w-[840px] table-fixed text-xs text-right border-collapse tabular-nums">
            <colgroup>
              <col className="w-[96px]" />
              <col className="w-[154px]" />
              <col />
              <col className="w-[116px]" />
              <col className="w-[116px]" />
              <col className="w-[132px]" />
              <col className="w-[40px]" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 backdrop-blur-sm text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-extrabold whitespace-nowrap">تاریخ</th>
                <th className="py-2.5 px-3 font-extrabold whitespace-nowrap">نوع سند / شماره</th>
                <th className="py-2.5 px-3 font-extrabold">شرح گردش و اقلام</th>
                <th className="py-2.5 px-3 font-extrabold text-left whitespace-nowrap">بدهکار ({currencyLabel})</th>
                <th className="py-2.5 px-3 font-extrabold text-left whitespace-nowrap">بستانکار ({currencyLabel})</th>
                <th className="py-2.5 px-3 font-extrabold text-left whitespace-nowrap">مانده لحظه‌ای</th>
                <th className="py-2.5 px-2 font-extrabold text-center" aria-label="جزئیات" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/75">
              {filteredRows.map((row: PartyLedgerRow, idx: number) => {
                const hasDetails = Boolean(
                  (row.lineItems && row.lineItems.length > 0) || row.paidIrr !== undefined || row.notesFa
                );
                const isOpen = expandedKeys.has(row.key);
                const rb = row.runningBalanceIrr;
                return (
                  <React.Fragment key={row.key}>
                    <tr
                      onClick={() => hasDetails && toggleExpand(row.key)}
                      className={`agent-row-in align-top transition-colors ${
                        idx % 2 === 1 ? 'bg-slate-50/45 dark:bg-slate-900/20' : ''
                      } ${
                        hasDetails
                          ? 'cursor-pointer hover:bg-teal-50/60 dark:hover:bg-teal-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-900/35'
                      }`}
                      style={{ animationDelay: `${Math.min(idx * 25, 320)}ms` }}
                    >
                      {/* Col 1: Date */}
                      <td className="py-3 px-3 whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {row.dateJalali || '—'}
                      </td>

                      {/* Col 2: Compact Doc Type + Reference Code */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${getCategoryDot(row.category)}`}
                            aria-hidden="true"
                          />
                          <span className="font-extrabold text-slate-900 dark:text-slate-100 truncate">
                            {row.docTypeFa}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 pr-3.5 flex-wrap">
                          <span
                            className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[115px]"
                            dir="ltr"
                            title={row.referenceNumber}
                          >
                            {row.referenceNumber}
                          </span>
                          {row.statusFa && (
                            <span
                              className={`text-[10px] font-bold ${
                                row.statusFa === 'تسویه'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {row.statusFa}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Col 3: WIDE Description Column */}
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                        <div className="line-clamp-3" title={normalizeInlineCurrencyText(row.titleFa, displayCurrency)}>
                          {normalizeInlineCurrencyText(row.titleFa, displayCurrency)}
                        </div>
                        {row.lineItems && row.lineItems.length > 0 && (
                          <div className="text-[10px] font-bold text-teal-700 dark:text-teal-400 mt-1">
                            شامل {row.lineItems.length.toLocaleString('fa-IR')} قلم کالا (برای مشاهده کلیک کنید)
                          </div>
                        )}
                      </td>

                      {/* Col 4: Debit */}
                      <td className="py-3 px-3 text-left whitespace-nowrap">
                        <span className={row.debitIrr > 0 ? 'font-bold text-rose-700 dark:text-rose-400' : 'text-slate-300 dark:text-slate-600'}>
                          {row.debitIrr > 0 ? fmtIrr(row.debitIrr) : '—'}
                        </span>
                      </td>

                      {/* Col 5: Credit */}
                      <td className="py-3 px-3 text-left whitespace-nowrap">
                        <span className={row.creditIrr > 0 ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'}>
                          {row.creditIrr > 0 ? fmtIrr(row.creditIrr) : '—'}
                        </span>
                      </td>

                      {/* Col 6: Running Balance */}
                      <td className="py-3 px-3 text-left whitespace-nowrap font-black">
                        <span
                          className={
                            rb < 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : rb > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500'
                          }
                        >
                          {rb === 0 ? 'تسویه' : `${fmtIrr(Math.abs(rb))} ${rb < 0 ? 'بد' : 'بس'}`}
                        </span>
                      </td>

                      {/* Col 7: Expand chevron */}
                      <td className="py-3 px-2 text-center text-slate-400">
                        {hasDetails ? (
                          isOpen ? (
                            <ChevronUp className="w-4 h-4 text-teal-600 dark:text-teal-400 inline" />
                          ) : (
                            <ChevronDown className="w-4 h-4 inline" />
                          )
                        ) : null}
                      </td>
                    </tr>

                    {hasDetails && isOpen && (
                      <tr className="bg-slate-50/95 dark:bg-[#0c1d22]">
                        <td colSpan={7} className="agent-expand-in px-6 py-3.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                          {row.lineItems && row.lineItems.length > 0 && (
                            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950/60">
                              <table className="w-full text-[11px] text-right tabular-nums">
                                <thead className="bg-slate-100/80 dark:bg-slate-900 text-slate-600 dark:text-slate-400">
                                  <tr>
                                    <th className="p-2 font-bold">شرح کالا / خدمات</th>
                                    <th className="p-2 font-bold text-center">تعداد</th>
                                    <th className="p-2 font-bold text-left">فی ({currencyLabel})</th>
                                    <th className="p-2 font-bold text-left">تخفیف</th>
                                    <th className="p-2 font-bold text-left">جمع خالص</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                  {row.lineItems.map((li, i) => (
                                    <tr key={`${row.key}_li_${i}`}>
                                      <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{li.titleFa}</td>
                                      <td className="p-2 text-center text-slate-600 dark:text-slate-400">
                                        {li.quantity.toLocaleString('fa-IR')} {li.unitNameFa}
                                      </td>
                                      <td className="p-2 text-left text-slate-700 dark:text-slate-300">{fmtIrr(li.unitPriceIrr)}</td>
                                      <td className="p-2 text-left text-amber-700 dark:text-amber-400">
                                        {li.discountIrr > 0 ? fmtIrr(li.discountIrr) : '—'}
                                      </td>
                                      <td className="p-2 text-left font-black text-teal-700 dark:text-teal-300">{fmtIrr(li.netPriceIrr)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                            <div className="flex items-center gap-3 flex-wrap">
                              {row.paidIrr !== undefined && (
                                <span className="tabular-nums">
                                  پرداخت‌شده:{' '}
                                  <strong className="text-emerald-700 dark:text-emerald-400">
                                    {fmtIrr(row.paidIrr)} {currencyLabel}
                                  </strong>
                                </span>
                              )}
                              {row.remainingIrr !== undefined && row.remainingIrr > 0 && (
                                <span className="tabular-nums">
                                  مانده همین فاکتور:{' '}
                                  <strong className="text-rose-700 dark:text-rose-400">
                                    {fmtIrr(row.remainingIrr)} {currencyLabel}
                                  </strong>
                                </span>
                              )}
                            </div>
                            {row.notesFa && (
                              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                <FileText className="w-3 h-3 shrink-0" />
                                {normalizeInlineCurrencyText(row.notesFa, displayCurrency)}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {statement.rows.length === 0
                      ? 'هنوز هیچ فاکتور یا دریافت/پرداختی برای این طرف حساب ثبت نشده است.'
                      : 'ردیفی مطابق فیلتر یا جستجوی فعلی پیدا نشد.'}
                  </td>
                </tr>
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot className="sticky bottom-0 z-10 bg-slate-100/95 dark:bg-[#0f2228]/95 backdrop-blur-sm border-t-2 border-slate-200 dark:border-slate-700 text-xs font-black">
                <tr>
                  <td colSpan={3} className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                    جمع کل ({statement.rows.length.toLocaleString('fa-IR')} گردش ثبت‌شده)
                  </td>
                  <td className="py-2.5 px-3 text-left text-rose-700 dark:text-rose-400 whitespace-nowrap">
                    {fmtIrr(statement.totalDebitIrr)}
                  </td>
                  <td className="py-2.5 px-3 text-left text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {fmtIrr(statement.totalCreditIrr)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-left whitespace-nowrap ${
                      isDebtor
                        ? 'text-rose-700 dark:text-rose-300'
                        : isCreditor
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {bal === 0 ? 'تسویه' : `${fmtIrr(Math.abs(bal))} ${isDebtor ? 'بد' : 'بس'}`}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Mobile: Bounded Scrollable Compact Cards */}
        <div className="md:hidden max-h-[54vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/75">
          {filteredRows.map((row: PartyLedgerRow, idx: number) => {
            const hasDetails = Boolean(
              (row.lineItems && row.lineItems.length > 0) || row.paidIrr !== undefined || row.notesFa
            );
            const isOpen = expandedKeys.has(row.key);
            const rb = row.runningBalanceIrr;
            return (
              <div
                key={row.key}
                className="agent-row-in"
                style={{ animationDelay: `${Math.min(idx * 25, 300)}ms` }}
              >
                <button
                  type="button"
                  onClick={() => hasDetails && toggleExpand(row.key)}
                  className={`w-full text-right p-3.5 space-y-2 ${
                    hasDetails ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${getCategoryDot(row.category)}`}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {row.docTypeFa}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400" dir="ltr">
                        {row.referenceNumber}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {row.dateJalali || '—'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                    {normalizeInlineCurrencyText(row.titleFa, displayCurrency)}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums pt-0.5">
                    <div className="flex items-center gap-3 flex-wrap">
                      {row.debitIrr > 0 && (
                        <span className="font-bold text-rose-700 dark:text-rose-400">
                          بد: {fmtIrr(row.debitIrr)}
                        </span>
                      )}
                      {row.creditIrr > 0 && (
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          بس: {fmtIrr(row.creditIrr)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 font-black">
                      <span
                        className={
                          rb < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : rb > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {rb === 0 ? 'تسویه' : `${fmtIrr(Math.abs(rb))} ${rb < 0 ? 'بد' : 'بس'}`}
                      </span>
                      {hasDetails && (
                        isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        )
                      )}
                    </div>
                  </div>
                </button>

                {hasDetails && isOpen && (
                  <div className="agent-expand-in px-3.5 pb-3 pt-1 bg-slate-50/90 dark:bg-[#0c1d22] border-t border-slate-100 dark:border-slate-800/80 space-y-2 text-[11px]">
                    {row.lineItems && row.lineItems.length > 0 && (
                      <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-xl bg-white dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                        {row.lineItems.map((li, i) => (
                          <div key={`${row.key}_mli_${i}`} className="p-2 flex items-center justify-between gap-2 tabular-nums">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{li.titleFa}</div>
                              <div className="text-[10px] text-slate-500">
                                {li.quantity.toLocaleString('fa-IR')} {li.unitNameFa} × {fmtIrr(li.unitPriceIrr)}
                              </div>
                            </div>
                            <span className="font-black text-teal-700 dark:text-teal-300 shrink-0">
                              {fmtIrr(li.netPriceIrr)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {row.notesFa && (
                      <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <FileText className="w-3 h-3 shrink-0" />
                        <span>{normalizeInlineCurrencyText(row.notesFa, displayCurrency)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {filteredRows.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {statement.rows.length === 0
                ? 'هنوز هیچ فاکتور یا دریافت/پرداختی برای این طرف حساب ثبت نشده است.'
                : 'ردیفی مطابق فیلتر یا جستجوی فعلی پیدا نشد.'}
            </div>
          )}
        </div>
      </div>

      {statement.rows.some((r) => r.lineItems && r.lineItems.length > 0) && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
          نکته: برای مشاهده ریز اقلام، تعداد، فی و تخفیف هر فاکتور، روی همان ردیف کلیک کنید.
        </p>
      )}

      <PartyShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        companyName={companyName}
        party={p}
        netBalanceIrr={bal}
        displayCurrency={displayCurrency}
        openInvoicesCount={statement.openInvoicesCount}
        pendingChequesCount={statement.pendingChequesCount}
        pendingChequesIrr={statement.pendingChequesIrr}
        recentLines={statement.rows.map((r) => ({
          dateJalali: r.dateJalali,
          titleFa: normalizeInlineCurrencyText(r.titleFa, displayCurrency),
          debitIrr: r.debitIrr,
          creditIrr: r.creditIrr,
        }))}
        dateJalali={getTodayJalali()}
      />
    </div>
  );
};
