import React, { useMemo, useState } from 'react';
import {
  Building2,
  Wallet,
  Search,
  Plus,
  FileSpreadsheet,
  Printer,
  Eye,
  Pencil,
  Trash2,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  RotateCcw,
  BookOpen,
  Landmark,
  Banknote,
  Calendar,
} from 'lucide-react';
import {
  BankAccountRecord,
  CashBoxRecord,
  FoundationDataResponse,
  TreasuryTransactionRecord,
} from '../types/foundation';
import { exportToExcel } from '../utils/exportUtils';
import { printHtmlContent } from '../utils/printUtils';
import { apiFetch } from '../utils/apiClient';
import { getTodayJalali, normalizeJalaliDateString } from '../utils/jalaliDate';
import { formatWithCommas, parseNumberFromCommas } from '../utils/numberFormat';
import {
  displayAmountToIrr,
  formatCounterUnitEquivalent,
  getCurrencyLabel,
  getDisplayCurrencyMode,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { QuickMasterModal, QuickMasterType } from './QuickMasterModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CollapsibleReportSummary, FeedbackDialog, JalaliDatePicker } from './ui';

interface BanksAndCashBoxesViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void | Promise<void>;
}

type SelectedAccount =
  | { kind: 'BANK'; account: BankAccountRecord }
  | { kind: 'CASH'; account: CashBoxRecord };

interface LedgerEntry {
  tx: TreasuryTransactionRecord;
  dateNorm: string;
  inflowIrr: number;
  outflowIrr: number;
  runningBalanceIrr: number;
}

const TX_TYPE_LABELS: Record<string, { label: string; badgeClass: string }> = {
  RECEIPT: {
    label: 'دریافت وجه',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  INCOME: {
    label: 'درآمد متفرقه',
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
  },
  PAYMENT: {
    label: 'پرداخت وجه',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
  EXPENSE: {
    label: 'پرداخت هزینه',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
  },
  TRANSFER: {
    label: 'انتقال داخلی',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  },
};

const METHOD_LABELS: Record<string, string> = {
  CASH: 'نقدی',
  BANK_TRANSFER: 'حواله بانکی',
  POS: 'کارتخوان',
  CHEQUE: 'چک صیادی',
};

function normDate(d?: string | null): string {
  if (!d) return '';
  return normalizeJalaliDateString(d) || d.trim();
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function BanksAndCashBoxesView({
  foundationData,
  onRefresh,
}: BanksAndCashBoxesViewProps) {
  const bankAccounts = foundationData.bankAccounts || [];
  const cashBoxes = foundationData.cashBoxes || [];
  const transactions = foundationData.treasuryTransactions || [];
  const parties = foundationData.parties || [];
  const settings = foundationData.settings;
  const displayCurrency = getDisplayCurrencyMode(settings);
  const currLabel = getCurrencyLabel(displayCurrency);

  const fmtAmt = (irr: number | null | undefined) =>
    irrToDisplayAmount(irr || 0, displayCurrency).toLocaleString('fa-IR');

  const [activeTab, setActiveTab] = useState<'BANKS' | 'CASH'>('BANKS');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<SelectedAccount | null>(null);

  // Ledger Modal filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [txSearch, setTxSearch] = useState('');

  // Quick master add
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);

  // Feedback
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // View / Edit / Create / Delete Transaction modals
  const [viewingTx, setViewingTx] = useState<TreasuryTransactionRecord | null>(null);
  const [txModalMode, setTxModalMode] = useState<'CREATE' | 'EDIT' | null>(null);
  const [editingTxId, setEditingTxId] = useState<number | null>(null);
  const [submittingTx, setSubmittingTx] = useState(false);

  const [txForm, setTxForm] = useState({
    txType: 'RECEIPT' as 'RECEIPT' | 'PAYMENT' | 'TRANSFER' | 'EXPENSE' | 'INCOME',
    dateJalali: getTodayJalali(),
    amountDisplay: '',
    paymentMethod: 'BANK_TRANSFER' as 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE',
    partyId: '',
    sourceCashBoxId: '',
    sourceBankAccountId: '',
    targetCashBoxId: '',
    targetBankAccountId: '',
    notesFa: '',
  });

  const [deleteTxTarget, setDeleteTxTarget] = useState<TreasuryTransactionRecord | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);
  const [deleteTxError, setDeleteTxError] = useState<string | null>(null);

  // Keep selectedAccount synced after refresh
  const liveSelectedAccount: SelectedAccount | null = useMemo(() => {
    if (!selectedAccount) return null;
    if (selectedAccount.kind === 'BANK') {
      const updated = bankAccounts.find((b) => b.id === selectedAccount.account.id);
      return updated ? { kind: 'BANK', account: updated } : selectedAccount;
    }
    const updated = cashBoxes.find((c) => c.id === selectedAccount.account.id);
    return updated ? { kind: 'CASH', account: updated } : selectedAccount;
  }, [selectedAccount, bankAccounts, cashBoxes]);

  // Liquidity totals
  const totalBanksIrr = useMemo(
    () => bankAccounts.reduce((s, b) => s + (b.balanceIrr || 0), 0),
    [bankAccounts]
  );
  const totalCashIrr = useMemo(
    () => cashBoxes.reduce((s, c) => s + (c.balanceIrr || 0), 0),
    [cashBoxes]
  );
  const totalLiquidityIrr = totalBanksIrr + totalCashIrr;

  // Filtered accounts
  const filteredBanks = useMemo(() => {
    if (!searchQuery.trim()) return bankAccounts;
    const q = searchQuery.trim().toLowerCase();
    return bankAccounts.filter((b) =>
      [b.bankNameFa, b.accountCode, b.accountNumber, b.shabaNumber || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [bankAccounts, searchQuery]);

  const filteredCashBoxes = useMemo(() => {
    if (!searchQuery.trim()) return cashBoxes;
    const q = searchQuery.trim().toLowerCase();
    return cashBoxes.filter((c) =>
      [c.titleFa, c.boxCode].join(' ').toLowerCase().includes(q)
    );
  }, [cashBoxes, searchQuery]);

  // Transaction count helper for each bank/cash
  const getAccountStats = (kind: 'BANK' | 'CASH', id: number) => {
    let count = 0;
    let totalIn = 0;
    let totalOut = 0;
    transactions.forEach((tx) => {
      const isTarget =
        kind === 'BANK' ? tx.targetBankAccountId === id : tx.targetCashBoxId === id;
      const isSource =
        kind === 'BANK' ? tx.sourceBankAccountId === id : tx.sourceCashBoxId === id;
      if (!isTarget && !isSource) return;
      count += 1;
      if (isTarget) totalIn += tx.amountIrr || 0;
      if (isSource) totalOut += tx.amountIrr || 0;
    });
    return { count, totalIn, totalOut };
  };

  // Detailed Ledger computation for selected account
  const ledgerData = useMemo(() => {
    if (!liveSelectedAccount) {
      return {
        openingBalanceIrr: 0,
        priorPeriodBalanceIrr: 0,
        rows: [] as LedgerEntry[],
        periodInflowIrr: 0,
        periodOutflowIrr: 0,
        endingBalanceIrr: 0,
      };
    }

    const kind = liveSelectedAccount.kind;
    const accId = liveSelectedAccount.account.id;
    const currentBal = liveSelectedAccount.account.balanceIrr || 0;

    const allRelated = transactions
      .filter((tx) =>
        kind === 'BANK'
          ? tx.sourceBankAccountId === accId || tx.targetBankAccountId === accId
          : tx.sourceCashBoxId === accId || tx.targetCashBoxId === accId
      )
      .map((tx) => {
        const isTarget =
          kind === 'BANK' ? tx.targetBankAccountId === accId : tx.targetCashBoxId === accId;
        const isSource =
          kind === 'BANK' ? tx.sourceBankAccountId === accId : tx.sourceCashBoxId === accId;
        return {
          tx,
          dateNorm: normDate(tx.dateJalali),
          inflowIrr: isTarget ? tx.amountIrr || 0 : 0,
          outflowIrr: isSource ? tx.amountIrr || 0 : 0,
        };
      })
      .sort((a, b) => {
        const cmp = (a.dateNorm || '').localeCompare(b.dateNorm || '');
        if (cmp !== 0) return cmp;
        return a.tx.id - b.tx.id;
      });

    const totalAllNet = allRelated.reduce((s, r) => s + r.inflowIrr - r.outflowIrr, 0);
    const openingBalanceIrr = currentBal - totalAllNet;

    const fNorm = normDate(fromDate);
    const tNorm = normDate(toDate);

    let priorPeriodBalanceIrr = openingBalanceIrr;
    const inPeriod: typeof allRelated = [];

    for (const item of allRelated) {
      if (fNorm && item.dateNorm && item.dateNorm < fNorm) {
        priorPeriodBalanceIrr += item.inflowIrr - item.outflowIrr;
        continue;
      }
      if (tNorm && item.dateNorm && item.dateNorm > tNorm) {
        continue;
      }
      inPeriod.push(item);
    }

    let running = priorPeriodBalanceIrr;
    let periodInflowIrr = 0;
    let periodOutflowIrr = 0;
    const rowsWithBalance: LedgerEntry[] = [];

    const q = txSearch.trim().toLowerCase();
    for (const item of inPeriod) {
      running += item.inflowIrr - item.outflowIrr;
      periodInflowIrr += item.inflowIrr;
      periodOutflowIrr += item.outflowIrr;
      if (q) {
        const hay = [
          item.tx.txNumber,
          item.tx.partyNameFa || '',
          item.tx.notesFa || '',
          TX_TYPE_LABELS[item.tx.txType]?.label || item.tx.txType,
          METHOD_LABELS[item.tx.paymentMethod] || item.tx.paymentMethod,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      rowsWithBalance.push({
        tx: item.tx,
        dateNorm: item.dateNorm,
        inflowIrr: item.inflowIrr,
        outflowIrr: item.outflowIrr,
        runningBalanceIrr: running,
      });
    }

    return {
      openingBalanceIrr,
      priorPeriodBalanceIrr,
      rows: rowsWithBalance,
      periodInflowIrr,
      periodOutflowIrr,
      endingBalanceIrr: priorPeriodBalanceIrr + periodInflowIrr - periodOutflowIrr,
    };
  }, [liveSelectedAccount, transactions, fromDate, toDate, txSearch]);

  const openAccountLedger = (sel: SelectedAccount) => {
    setFromDate('');
    setToDate('');
    setTxSearch('');
    setSelectedAccount(sel);
  };

  const openCreateTxModal = () => {
    if (!liveSelectedAccount) return;
    const isBank = liveSelectedAccount.kind === 'BANK';
    const accId = String(liveSelectedAccount.account.id);
    setEditingTxId(null);
    setTxForm({
      txType: 'RECEIPT',
      dateJalali: getTodayJalali(),
      amountDisplay: '',
      paymentMethod: isBank ? 'BANK_TRANSFER' : 'CASH',
      partyId: '',
      sourceCashBoxId: '',
      sourceBankAccountId: '',
      targetCashBoxId: isBank ? '' : accId,
      targetBankAccountId: isBank ? accId : '',
      notesFa: '',
    });
    setTxModalMode('CREATE');
  };

  const openEditTxModal = (tx: TreasuryTransactionRecord) => {
    setEditingTxId(tx.id);
    setTxForm({
      txType: tx.txType,
      dateJalali: normDate(tx.dateJalali) || getTodayJalali(),
      amountDisplay: formatWithCommas(irrToDisplayAmount(tx.amountIrr, displayCurrency)),
      paymentMethod: tx.paymentMethod,
      partyId: tx.partyId ? String(tx.partyId) : '',
      sourceCashBoxId: tx.sourceCashBoxId ? String(tx.sourceCashBoxId) : '',
      sourceBankAccountId: tx.sourceBankAccountId ? String(tx.sourceBankAccountId) : '',
      targetCashBoxId: tx.targetCashBoxId ? String(tx.targetCashBoxId) : '',
      targetBankAccountId: tx.targetBankAccountId ? String(tx.targetBankAccountId) : '',
      notesFa: tx.notesFa || '',
    });
    setTxModalMode('EDIT');
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = parseNumberFromCommas(txForm.amountDisplay);
    if (!entered || entered <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ تراکنش باید بزرگتر از صفر باشد.' });
      return;
    }
    const amountIrr = displayAmountToIrr(entered, displayCurrency);

    const payload = {
      txType: txForm.txType,
      dateJalali: normDate(txForm.dateJalali) || getTodayJalali(),
      amountIrr,
      paymentMethod: txForm.paymentMethod,
      partyId: txForm.partyId ? Number(txForm.partyId) : undefined,
      sourceCashBoxId:
        txForm.txType === 'PAYMENT' || txForm.txType === 'EXPENSE' || txForm.txType === 'TRANSFER'
          ? txForm.sourceCashBoxId
            ? Number(txForm.sourceCashBoxId)
            : undefined
          : undefined,
      sourceBankAccountId:
        txForm.txType === 'PAYMENT' || txForm.txType === 'EXPENSE' || txForm.txType === 'TRANSFER'
          ? txForm.sourceBankAccountId
            ? Number(txForm.sourceBankAccountId)
            : undefined
          : undefined,
      targetCashBoxId:
        txForm.txType === 'RECEIPT' || txForm.txType === 'INCOME' || txForm.txType === 'TRANSFER'
          ? txForm.targetCashBoxId
            ? Number(txForm.targetCashBoxId)
            : undefined
          : undefined,
      targetBankAccountId:
        txForm.txType === 'RECEIPT' || txForm.txType === 'INCOME' || txForm.txType === 'TRANSFER'
          ? txForm.targetBankAccountId
            ? Number(txForm.targetBankAccountId)
            : undefined
          : undefined,
      notesFa: txForm.notesFa.trim() || undefined,
    };

    setSubmittingTx(true);
    setFeedback(null);
    try {
      const url =
        txModalMode === 'EDIT' && editingTxId
          ? `/api/treasury/transactions/${editingTxId}`
          : '/api/treasury/transactions';
      const method = txModalMode === 'EDIT' && editingTxId ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message:
            data.messageFa ||
            (txModalMode === 'EDIT' ? 'تراکنش با موفقیت ویرایش شد.' : 'تراکنش با موفقیت ثبت شد.'),
        });
        setTxModalMode(null);
        setEditingTxId(null);
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ذخیره تراکنش.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'عدم دسترسی به سرور.' });
    } finally {
      setSubmittingTx(false);
    }
  };

  const confirmDeleteTx = async () => {
    if (!deleteTxTarget) return;
    setIsDeletingTx(true);
    setDeleteTxError(null);
    try {
      const res = await apiFetch(`/api/treasury/transactions/${deleteTxTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message: data.messageFa || 'تراکنش حذف و موجودی اصلاح شد.',
        });
        setDeleteTxTarget(null);
        await onRefresh();
      } else {
        setDeleteTxError(data.messageFa || 'خطا در حذف تراکنش.');
      }
    } catch {
      setDeleteTxError('خطا در برقراری ارتباط با سرور.');
    } finally {
      setIsDeletingTx(false);
    }
  };

  const handleExportSummaryExcel = () => {
    if (activeTab === 'BANKS') {
      exportToExcel(
        'گزارش_موجودی_بانک_ها',
        'بانک‌ها',
        [
          { header: 'کد حساب', key: 'accountCode', width: 14 },
          { header: 'نام بانک', key: 'bankNameFa', width: 22 },
          { header: 'شماره حساب', key: 'accountNumber', width: 22 },
          { header: 'شماره شبا', key: 'shabaNumber', width: 28 },
          { header: 'تعداد گردش', key: 'txCount', width: 12 },
          { header: `جمع واریز (${currLabel})`, key: 'totalIn', width: 18 },
          { header: `جمع برداشت (${currLabel})`, key: 'totalOut', width: 18 },
          { header: `موجودی فعلی (${currLabel})`, key: 'balance', width: 20 },
        ],
        filteredBanks.map((b) => {
          const st = getAccountStats('BANK', b.id);
          return {
            accountCode: b.accountCode,
            bankNameFa: b.bankNameFa,
            accountNumber: b.accountNumber,
            shabaNumber: b.shabaNumber || '-',
            txCount: st.count,
            totalIn: irrToDisplayAmount(st.totalIn, displayCurrency),
            totalOut: irrToDisplayAmount(st.totalOut, displayCurrency),
            balance: irrToDisplayAmount(b.balanceIrr || 0, displayCurrency),
          };
        })
      );
    } else {
      exportToExcel(
        'گزارش_موجودی_صندوق_ها',
        'صندوق‌ها',
        [
          { header: 'کد صندوق', key: 'boxCode', width: 14 },
          { header: 'عنوان صندوق', key: 'titleFa', width: 26 },
          { header: 'تعداد گردش', key: 'txCount', width: 12 },
          { header: `جمع واریز (${currLabel})`, key: 'totalIn', width: 18 },
          { header: `جمع برداشت (${currLabel})`, key: 'totalOut', width: 18 },
          { header: `موجودی فعلی (${currLabel})`, key: 'balance', width: 20 },
        ],
        filteredCashBoxes.map((c) => {
          const st = getAccountStats('CASH', c.id);
          return {
            boxCode: c.boxCode,
            titleFa: c.titleFa,
            txCount: st.count,
            totalIn: irrToDisplayAmount(st.totalIn, displayCurrency),
            totalOut: irrToDisplayAmount(st.totalOut, displayCurrency),
            balance: irrToDisplayAmount(c.balanceIrr || 0, displayCurrency),
          };
        })
      );
    }
  };

  // Formal Printable Summary Report (Banks & Cash Boxes)
  const handlePrintSummaryReport = async () => {
    const companyName = settings?.companyName || 'سامانه حسابداری مهرگان';
    const companyPhone = settings?.phone || '';
    const today = getTodayJalali();
    const nowTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

    const bankRowsHtml = filteredBanks
      .map((b, i) => {
        const st = getAccountStats('BANK', b.id);
        return `
          <tr class="${i % 2 === 1 ? 'zebra' : ''}">
            <td class="center">${(i + 1).toLocaleString('fa-IR')}</td>
            <td class="mono center">${escapeHtml(b.accountCode)}</td>
            <td class="bold">${escapeHtml(b.bankNameFa)}</td>
            <td class="mono ltr center">${escapeHtml(b.accountNumber || '—')}</td>
            <td class="mono ltr small center">${escapeHtml(b.shabaNumber || '—')}</td>
            <td class="center">${st.count.toLocaleString('fa-IR')}</td>
            <td class="num in">${fmtAmt(st.totalIn)}</td>
            <td class="num out">${fmtAmt(st.totalOut)}</td>
            <td class="num bal ltr">${fmtAmt(b.balanceIrr)}</td>
          </tr>
        `;
      })
      .join('');

    const bankSumIn = filteredBanks.reduce((s, b) => s + getAccountStats('BANK', b.id).totalIn, 0);
    const bankSumOut = filteredBanks.reduce((s, b) => s + getAccountStats('BANK', b.id).totalOut, 0);
    const bankSumBal = filteredBanks.reduce((s, b) => s + (b.balanceIrr || 0), 0);

    const cashRowsHtml = filteredCashBoxes
      .map((c, i) => {
        const st = getAccountStats('CASH', c.id);
        return `
          <tr class="${i % 2 === 1 ? 'zebra' : ''}">
            <td class="center">${(i + 1).toLocaleString('fa-IR')}</td>
            <td class="mono center">${escapeHtml(c.boxCode)}</td>
            <td class="bold">${escapeHtml(c.titleFa)}</td>
            <td class="center">${c.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}</td>
            <td class="center">${st.count.toLocaleString('fa-IR')}</td>
            <td class="num in">${fmtAmt(st.totalIn)}</td>
            <td class="num out">${fmtAmt(st.totalOut)}</td>
            <td class="num bal ltr">${fmtAmt(c.balanceIrr)}</td>
          </tr>
        `;
      })
      .join('');

    const cashSumIn = filteredCashBoxes.reduce((s, c) => s + getAccountStats('CASH', c.id).totalIn, 0);
    const cashSumOut = filteredCashBoxes.reduce((s, c) => s + getAccountStats('CASH', c.id).totalOut, 0);
    const cashSumBal = filteredCashBoxes.reduce((s, c) => s + (c.balanceIrr || 0), 0);

    const bodyHtml = `
      <style>
        .rpt { font-family: 'Vazirmatn', Tahoma, sans-serif; direction: rtl; color: #0f172a; font-size: 11px; line-height: 1.5; }
        .rpt-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0369a1; padding-bottom: 14px; margin-bottom: 16px; }
        .rpt-brand { font-size: 18px; font-weight: 900; color: #0c4a6e; }
        .rpt-title { font-size: 13px; font-weight: 700; color: #334155; margin-top: 3px; }
        .rpt-meta { text-align: left; font-size: 10px; color: #475569; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; }
        .rpt-kpis { display: table; width: 100%; table-layout: fixed; border-spacing: 10px 0; margin: 0 -10px 18px; }
        .kpi { display: table-cell; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; background: #f8fafc; vertical-align: top; }
        .kpi.bank { border-right: 4px solid #0284c7; background: #f0f9ff; }
        .kpi.cash { border-right: 4px solid #059669; background: #ecfdf5; }
        .kpi.total { border-right: 4px solid #d97706; background: #fffbeb; }
        .kpi-lbl { font-size: 10px; font-weight: 700; color: #475569; }
        .kpi-val { font-size: 16px; font-weight: 900; color: #0f172a; margin-top: 4px; font-variant-numeric: tabular-nums; }
        .kpi-sub { font-size: 9.5px; color: #64748b; margin-top: 2px; }
        .sec-title { font-size: 12px; font-weight: 800; color: #0f172a; background: #e2e8f0; padding: 6px 12px; border-radius: 6px; margin: 16px 0 6px; border-right: 4px solid #0369a1; }
        .sec-title.cash-sec { border-right-color: #059669; }
        table.rpt-tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10.5px; }
        table.rpt-tbl th { background: #0f172a; color: #ffffff; font-weight: 700; padding: 7px 6px; border: 1px solid #0f172a; text-align: center; }
        table.rpt-tbl td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: middle; }
        table.rpt-tbl tr.zebra td { background: #f8fafc; }
        table.rpt-tbl tfoot td { background: #f1f5f9; font-weight: 900; border-top: 2px solid #0f172a; padding: 8px 6px; }
        .center { text-align: center; }
        .bold { font-weight: 700; }
        .mono { font-family: 'JetBrains Mono', monospace; font-size: 10px; }
        .ltr { direction: ltr; unicode-bidi: embed; }
        .small { font-size: 9px; color: #475569; }
        .num { text-align: left; font-variant-numeric: tabular-nums; font-weight: 700; white-space: nowrap; }
        .num.in { color: #047857; }
        .num.out { color: #be123c; }
        .num.bal { color: #0c4a6e; font-weight: 900; }
        .sigs { display: table; width: 100%; table-layout: fixed; margin-top: 34px; text-align: center; font-size: 10.5px; }
        .sig-box { display: table-cell; padding: 0 18px; }
        .sig-line { border-top: 1px dashed #64748b; margin-top: 38px; padding-top: 6px; font-weight: 700; color: #334155; }
        .rpt-foot { margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 8px; text-align: center; font-size: 9px; color: #94a3b8; }
      </style>
      <div class="rpt">
        <div class="rpt-header">
          <div>
            <div class="rpt-brand">${escapeHtml(companyName)}</div>
            <div class="rpt-title">گزارش رسمی موجودی حساب‌های بانکی و صندوق‌ها</div>
            ${companyPhone ? `<div style="font-size:10px; color:#64748b; margin-top:2px;">تلفن: ${escapeHtml(companyPhone)}</div>` : ''}
          </div>
          <div class="rpt-meta">
            <div><strong>تاریخ گزارش:</strong> ${escapeHtml(today)}</div>
            <div><strong>ساعت تهیه:</strong> ${escapeHtml(nowTime)}</div>
            <div><strong>واحد پول:</strong> ${escapeHtml(currLabel)}</div>
          </div>
        </div>

        <div class="rpt-kpis">
          <div class="kpi bank">
            <div class="kpi-lbl">جمع موجودی بانک‌ها</div>
            <div class="kpi-val">${fmtAmt(totalBanksIrr)} <span style="font-size:10px;">${escapeHtml(currLabel)}</span></div>
            <div class="kpi-sub">${bankAccounts.length.toLocaleString('fa-IR')} حساب بانکی</div>
          </div>
          <div class="kpi cash">
            <div class="kpi-lbl">جمع موجودی صندوق‌ها</div>
            <div class="kpi-val">${fmtAmt(totalCashIrr)} <span style="font-size:10px;">${escapeHtml(currLabel)}</span></div>
            <div class="kpi-sub">${cashBoxes.length.toLocaleString('fa-IR')} صندوق فعال</div>
          </div>
          <div class="kpi total">
            <div class="kpi-lbl">جمع کل نقدینگی قابل دسترس</div>
            <div class="kpi-val">${fmtAmt(totalLiquidityIrr)} <span style="font-size:10px;">${escapeHtml(currLabel)}</span></div>
            <div class="kpi-sub">${transactions.length.toLocaleString('fa-IR')} تراکنش ثبت‌شده</div>
          </div>
        </div>

        <div class="sec-title">۱. موجودی حساب‌های بانکی (واحد: ${escapeHtml(currLabel)})</div>
        <table class="rpt-tbl">
          <thead>
            <tr>
              <th style="width:32px;">ردیف</th>
              <th style="width:66px;">کد حساب</th>
              <th>نام بانک</th>
              <th>شماره حساب</th>
              <th>شماره شبا</th>
              <th style="width:52px;">گردش</th>
              <th>جمع واریز</th>
              <th>جمع برداشت</th>
              <th>موجودی فعلی</th>
            </tr>
          </thead>
          <tbody>
            ${bankRowsHtml || '<tr><td colspan="9" class="center">حساب بانکی ثبت نشده است.</td></tr>'}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="6" style="text-align:left;">جمع کل بانک‌ها (${escapeHtml(currLabel)}):</td>
              <td class="num in">${fmtAmt(bankSumIn)}</td>
              <td class="num out">${fmtAmt(bankSumOut)}</td>
              <td class="num bal ltr">${fmtAmt(bankSumBal)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="sec-title cash-sec">۲. موجودی صندوق‌ها (واحد: ${escapeHtml(currLabel)})</div>
        <table class="rpt-tbl">
          <thead>
            <tr>
              <th style="width:32px;">ردیف</th>
              <th style="width:74px;">کد صندوق</th>
              <th>عنوان صندوق</th>
              <th style="width:62px;">وضعیت</th>
              <th style="width:52px;">گردش</th>
              <th>جمع واریز</th>
              <th>جمع برداشت</th>
              <th>موجودی فعلی</th>
            </tr>
          </thead>
          <tbody>
            ${cashRowsHtml || '<tr><td colspan="8" class="center">صندوقی ثبت نشده است.</td></tr>'}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5" style="text-align:left;">جمع کل صندوق‌ها (${escapeHtml(currLabel)}):</td>
              <td class="num in">${fmtAmt(cashSumIn)}</td>
              <td class="num out">${fmtAmt(cashSumOut)}</td>
              <td class="num bal ltr">${fmtAmt(cashSumBal)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="sigs">
          <div class="sig-box"><div class="sig-line">تنظیم‌کننده / حسابدار</div></div>
          <div class="sig-box"><div class="sig-line">مدیر مالی</div></div>
          <div class="sig-box"><div class="sig-line">مدیریت مجموعه</div></div>
        </div>
        <div class="rpt-foot">این گزارش به‌صورت سیستمی از سامانه حسابداری مهرگان تولید شده است.</div>
      </div>
    `;

    await printHtmlContent({
      title: `گزارش موجودی بانک‌ها و صندوق‌ها — ${today}`,
      bodyHtml,
      isThermal: false,
    });
  };

  const handleExportLedgerExcel = () => {
    if (!liveSelectedAccount) return;
    const accName =
      liveSelectedAccount.kind === 'BANK'
        ? liveSelectedAccount.account.bankNameFa
        : liveSelectedAccount.account.titleFa;
    exportToExcel(
      `تفصیلی_${accName.replace(/\s+/g, '_')}`,
      'گردش تفصیلی',
      [
        { header: 'شماره تراکنش', key: 'txNumber', width: 16 },
        { header: 'تاریخ', key: 'dateJalali', width: 13 },
        { header: 'نوع', key: 'txTypeFa', width: 16 },
        { header: 'روش', key: 'methodFa', width: 14 },
        { header: 'طرف حساب / شرح', key: 'desc', width: 32 },
        { header: `واریز / بدهکار (${currLabel})`, key: 'inflow', width: 18 },
        { header: `برداشت / بستانکار (${currLabel})`, key: 'outflow', width: 18 },
        { header: `مانده (${currLabel})`, key: 'balance', width: 18 },
      ],
      [
        {
          txNumber: '-',
          dateJalali: fromDate || 'ابتدای دوره',
          txTypeFa: 'مانده دوره قبل',
          methodFa: '-',
          desc: 'مانده انتقالی از قبل',
          inflow: 0,
          outflow: 0,
          balance: irrToDisplayAmount(ledgerData.priorPeriodBalanceIrr, displayCurrency),
        },
        ...ledgerData.rows.map((r) => ({
          txNumber: r.tx.txNumber,
          dateJalali: r.dateNorm,
          txTypeFa: TX_TYPE_LABELS[r.tx.txType]?.label || r.tx.txType,
          methodFa: METHOD_LABELS[r.tx.paymentMethod] || r.tx.paymentMethod,
          desc: [r.tx.partyNameFa, r.tx.notesFa].filter(Boolean).join(' — ') || '-',
          inflow: irrToDisplayAmount(r.inflowIrr, displayCurrency),
          outflow: irrToDisplayAmount(r.outflowIrr, displayCurrency),
          balance: irrToDisplayAmount(r.runningBalanceIrr, displayCurrency),
        })),
      ]
    );
  };

  const handlePrintLedger = async () => {
    if (!liveSelectedAccount) return;
    const companyName = settings?.companyName || 'سامانه حسابداری مهرگان';
    const today = getTodayJalali();
    const accName =
      liveSelectedAccount.kind === 'BANK'
        ? `${liveSelectedAccount.account.bankNameFa} (${liveSelectedAccount.account.accountNumber})`
        : liveSelectedAccount.account.titleFa;

    const rowsHtml = ledgerData.rows
      .map(
        (r, i) => `
          <tr class="${i % 2 === 1 ? 'zebra' : ''}">
            <td class="center mono">${escapeHtml(r.tx.txNumber)}</td>
            <td class="center">${escapeHtml(r.dateNorm)}</td>
            <td class="center">${escapeHtml(TX_TYPE_LABELS[r.tx.txType]?.label || r.tx.txType)}</td>
            <td>${escapeHtml([r.tx.partyNameFa, r.tx.notesFa].filter(Boolean).join(' — ') || '—')}</td>
            <td class="num in">${r.inflowIrr > 0 ? fmtAmt(r.inflowIrr) : '—'}</td>
            <td class="num out">${r.outflowIrr > 0 ? fmtAmt(r.outflowIrr) : '—'}</td>
            <td class="num bal ltr">${fmtAmt(r.runningBalanceIrr)}</td>
          </tr>
        `
      )
      .join('');

    const bodyHtml = `
      <style>
        .rpt { font-family: 'Vazirmatn', Tahoma, sans-serif; direction: rtl; color: #0f172a; font-size: 10.5px; }
        .hdr { display:flex; justify-content:space-between; border-bottom:3px solid #0369a1; padding-bottom:10px; margin-bottom:12px; }
        .brand { font-size:17px; font-weight:900; color:#0c4a6e; }
        .sub { font-size:12px; font-weight:700; color:#334155; margin-top:3px; }
        .meta { text-align:left; font-size:10px; color:#475569; }
        .sum { display:table; width:100%; table-layout:fixed; border-spacing:8px 0; margin:0 -8px 14px; }
        .sc { display:table-cell; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 10px; }
        .sc .lbl { font-size:9.5px; color:#64748b; font-weight:700; }
        .sc .val { font-size:13px; font-weight:900; margin-top:3px; font-variant-numeric:tabular-nums; }
        table.tbl { width:100%; border-collapse:collapse; font-size:10px; }
        table.tbl th { background:#0f172a; color:#fff; padding:6px; border:1px solid #0f172a; }
        table.tbl td { border:1px solid #cbd5e1; padding:5px 6px; }
        table.tbl tr.zebra td { background:#f8fafc; }
        table.tbl tr.prior td { background:#fffbeb; font-weight:800; color:#92400e; }
        .center { text-align:center; }
        .mono { font-family:'JetBrains Mono', monospace; font-size:9.5px; }
        .ltr { direction:ltr; unicode-bidi:embed; }
        .num { text-align:left; font-variant-numeric:tabular-nums; font-weight:700; white-space:nowrap; }
        .num.in { color:#047857; }
        .num.out { color:#be123c; }
        .num.bal { color:#0c4a6e; font-weight:900; }
      </style>
      <div class="rpt">
        <div class="hdr">
          <div>
            <div class="brand">${escapeHtml(companyName)}</div>
            <div class="sub">دفتر تفصیلی ${liveSelectedAccount.kind === 'BANK' ? 'حساب بانکی' : 'صندوق'}: ${escapeHtml(accName)}</div>
          </div>
          <div class="meta">
            <div><strong>تاریخ تهیه:</strong> ${escapeHtml(today)}</div>
            <div><strong>بازه:</strong> ${escapeHtml(fromDate || 'ابتدا')} تا ${escapeHtml(toDate || 'اکنون')}</div>
            <div><strong>واحد پول:</strong> ${escapeHtml(currLabel)}</div>
          </div>
        </div>
        <div class="sum">
          <div class="sc"><div class="lbl">مانده دوره قبل</div><div class="val ltr">${fmtAmt(ledgerData.priorPeriodBalanceIrr)}</div></div>
          <div class="sc"><div class="lbl">جمع واریز دوره</div><div class="val" style="color:#047857;">+${fmtAmt(ledgerData.periodInflowIrr)}</div></div>
          <div class="sc"><div class="lbl">جمع برداشت دوره</div><div class="val" style="color:#be123c;">-${fmtAmt(ledgerData.periodOutflowIrr)}</div></div>
          <div class="sc"><div class="lbl">مانده پایان دوره</div><div class="val ltr" style="color:#0c4a6e;">${fmtAmt(ledgerData.endingBalanceIrr)}</div></div>
        </div>
        <table class="tbl">
          <thead>
            <tr>
              <th style="width:92px;">شماره</th>
              <th style="width:74px;">تاریخ</th>
              <th style="width:82px;">نوع</th>
              <th>شرح / طرف حساب</th>
              <th>واریز (${escapeHtml(currLabel)})</th>
              <th>برداشت (${escapeHtml(currLabel)})</th>
              <th>مانده (${escapeHtml(currLabel)})</th>
            </tr>
          </thead>
          <tbody>
            <tr class="prior">
              <td class="center">—</td>
              <td class="center">${escapeHtml(fromDate || 'ابتدا')}</td>
              <td class="center">مانده قبل</td>
              <td>مانده انتقالی قبل از بازه انتخاب‌شده</td>
              <td class="num">—</td>
              <td class="num">—</td>
              <td class="num ltr">${fmtAmt(ledgerData.priorPeriodBalanceIrr)}</td>
            </tr>
            ${rowsHtml || '<tr><td colspan="7" class="center">تراکنشی در این بازه یافت نشد.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    await printHtmlContent({
      title: `دفتر تفصیلی ${accName}`,
      bodyHtml,
      isThermal: false,
    });
  };

  return (
    <div className="space-y-4 pb-8" dir="rtl">
      {feedback && (
        <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Landmark className="w-5 h-5 text-amber-600" />
            گزارش موجودی بانک‌ها و صندوق‌ها
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              واحد: {currLabel}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            با دوبل‌کلیک روی هر بانک یا صندوق، دفتر تفصیلی آن باز شده و امکان نمایش، ویرایش و حذف گردش‌ها وجود دارد.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handlePrintSummaryReport()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-100 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            چاپ گزارش رسمی موجودی
          </button>
          <button
            type="button"
            onClick={() =>
              setQuickMasterType(activeTab === 'BANKS' ? 'BANK_ACCOUNT' : 'CASH_BOX')
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'BANKS' ? 'افزودن حساب بانکی' : 'افزودن صندوق جدید'}
          </button>
        </div>
      </div>

      {/* KPI Liquidity Summary */}
      <CollapsibleReportSummary label="خلاصه نقدینگی کل بانک‌ها و صندوق‌ها">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                موجودی کل بانک‌ها
              </div>
              <div className="text-lg font-black text-sky-900 dark:text-sky-100 mt-1 tabular-nums">
                {fmtAmt(totalBanksIrr)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-0.5">
                {bankAccounts.length.toLocaleString('fa-IR')} حساب بانکی فعال
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-600/15 flex items-center justify-center text-sky-600">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                موجودی کل صندوق‌ها
              </div>
              <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1 tabular-nums">
                {fmtAmt(totalCashIrr)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                {cashBoxes.length.toLocaleString('fa-IR')} صندوق فعال
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 flex items-center justify-center text-emerald-600">
              <Wallet className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                جمع نقدینگی قابل دسترس
              </div>
              <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1 tabular-nums">
                {fmtAmt(totalLiquidityIrr)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                {transactions.length.toLocaleString('fa-IR')} تراکنش ثبت‌شده
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-600/15 flex items-center justify-center text-amber-600">
              <Banknote className="w-5 h-5" />
            </div>
          </div>
        </div>
      </CollapsibleReportSummary>

      {/* Main Card with Two Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('BANKS')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'BANKS'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Building2 className="w-4 h-4" />
              موجودی بانک‌ها ({bankAccounts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('CASH')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'CASH'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Wallet className="w-4 h-4" />
              موجودی صندوق‌ها ({cashBoxes.length})
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'BANKS'
                    ? 'جستجوی نام بانک، شماره حساب یا شبا...'
                    : 'جستجوی نام یا کد صندوق...'
                }
                className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleExportSummaryExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              اکسل
            </button>
          </div>
        </div>

        {/* Banks Table */}
        {activeTab === 'BANKS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3 font-bold">کد حساب</th>
                  <th className="py-2.5 px-3 font-bold">نام بانک</th>
                  <th className="py-2.5 px-3 font-bold">شماره حساب</th>
                  <th className="py-2.5 px-3 font-bold">شماره شبا</th>
                  <th className="py-2.5 px-3 font-bold text-center">تعداد گردش</th>
                  <th className="py-2.5 px-3 font-bold text-left">جمع واریز ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-left">جمع برداشت ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-left">موجودی فعلی ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-center">تفصیلی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBanks.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      حساب بانکی یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredBanks.map((bank) => {
                    const stats = getAccountStats('BANK', bank.id);
                    return (
                      <tr
                        key={bank.id}
                        onDoubleClick={() => openAccountLedger({ kind: 'BANK', account: bank })}
                        title="برای باز کردن دفتر تفصیلی بانک دوبل‌کلیک کنید"
                        className="hover:bg-sky-50/70 dark:hover:bg-sky-950/30 transition-colors cursor-pointer select-none"
                      >
                        <td className="py-3 px-3 font-mono font-bold text-slate-500 whitespace-nowrap">
                          {bank.accountCode}
                        </td>
                        <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-sky-600" />
                            {bank.bankNameFa}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap" dir="ltr">
                          {bank.accountNumber}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap" dir="ltr">
                          {bank.shabaNumber || '—'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300">
                            {stats.count.toLocaleString('fa-IR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums text-emerald-600 font-bold whitespace-nowrap">
                          {fmtAmt(stats.totalIn)}
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums text-rose-600 font-bold whitespace-nowrap">
                          {fmtAmt(stats.totalOut)}
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums font-black text-sky-700 dark:text-sky-300 whitespace-nowrap" dir="ltr">
                          {fmtAmt(bank.balanceIrr)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openAccountLedger({ kind: 'BANK', account: bank })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-bold hover:bg-sky-100 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            تفصیلی
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Cash Boxes Table */}
        {activeTab === 'CASH' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3 font-bold">کد صندوق</th>
                  <th className="py-2.5 px-3 font-bold">عنوان صندوق</th>
                  <th className="py-2.5 px-3 font-bold text-center">وضعیت</th>
                  <th className="py-2.5 px-3 font-bold text-center">تعداد گردش</th>
                  <th className="py-2.5 px-3 font-bold text-left">جمع واریز ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-left">جمع برداشت ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-left">موجودی فعلی ({currLabel})</th>
                  <th className="py-2.5 px-3 font-bold text-center">تفصیلی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCashBoxes.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      صندوقی یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredCashBoxes.map((cash) => {
                    const stats = getAccountStats('CASH', cash.id);
                    return (
                      <tr
                        key={cash.id}
                        onDoubleClick={() => openAccountLedger({ kind: 'CASH', account: cash })}
                        title="برای باز کردن دفتر تفصیلی صندوق دوبل‌کلیک کنید"
                        className="hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer select-none"
                      >
                        <td className="py-3 px-3 font-mono font-bold text-slate-500 whitespace-nowrap">
                          {cash.boxCode}
                        </td>
                        <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Wallet className="w-4 h-4 text-emerald-600" />
                            {cash.titleFa}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                              cash.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                            }`}
                          >
                            {cash.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300">
                            {stats.count.toLocaleString('fa-IR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums text-emerald-600 font-bold whitespace-nowrap">
                          {fmtAmt(stats.totalIn)}
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums text-rose-600 font-bold whitespace-nowrap">
                          {fmtAmt(stats.totalOut)}
                        </td>
                        <td className="py-3 px-3 text-left tabular-nums font-black text-emerald-700 dark:text-emerald-300 whitespace-nowrap" dir="ltr">
                          {fmtAmt(cash.balanceIrr)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openAccountLedger({ kind: 'CASH', account: cash })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            تفصیلی
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* DETAILED LEDGER MODAL (دفتر تفصیلی بانک / صندوق)                  */}
      {/* ================================================================= */}
      {liveSelectedAccount && (
        <div className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  {liveSelectedAccount.kind === 'BANK' ? (
                    <Building2 className="w-4 h-4 text-sky-600" />
                  ) : (
                    <Wallet className="w-4 h-4 text-emerald-600" />
                  )}
                  دفتر تفصیلی{' '}
                  {liveSelectedAccount.kind === 'BANK'
                    ? `${liveSelectedAccount.account.bankNameFa} — ${liveSelectedAccount.account.accountNumber}`
                    : liveSelectedAccount.account.titleFa}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  موجودی فعلی حساب:{' '}
                  <strong className="text-slate-900 dark:text-white tabular-nums" dir="ltr">
                    {fmtAmt(liveSelectedAccount.account.balanceIrr)}
                  </strong>{' '}
                  {currLabel}{' '}
                  <span className="text-[10px] text-slate-400">
                    ({formatCounterUnitEquivalent(liveSelectedAccount.account.balanceIrr, displayCurrency)})
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={openCreateTxModal}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ثبت تراکنش جدید
                </button>
                <button
                  type="button"
                  onClick={handleExportLedgerExcel}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  اکسل
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintLedger()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  چاپ تفصیلی
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAccount(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter & Summary Bar */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">از تاریخ</label>
                  <JalaliDatePicker value={fromDate} onChange={setFromDate} placeholder="1405/01/01" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">تا تاریخ</label>
                  <JalaliDatePicker value={toDate} onChange={setToDate} placeholder="1405/12/29" />
                </div>
                <div className="sm:col-span-2 flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      جستجو در گردش‌ها
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="شماره سند، طرف حساب، توضیحات..."
                        className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                  {(fromDate || toDate || txSearch) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromDate('');
                        setToDate('');
                        setTxSearch('');
                      }}
                      title="پاک کردن فیلترها"
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-2">
                  <div className="text-[10px] text-slate-500">مانده دوره قبل ({currLabel})</div>
                  <div className="font-black tabular-nums text-slate-800 dark:text-slate-100 mt-0.5" dir="ltr">
                    {fmtAmt(ledgerData.priorPeriodBalanceIrr)}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 p-2">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-300">جمع واریز دوره ({currLabel})</div>
                  <div className="font-black tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                    +{fmtAmt(ledgerData.periodInflowIrr)}
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60 p-2">
                  <div className="text-[10px] text-rose-700 dark:text-rose-300">جمع برداشت دوره ({currLabel})</div>
                  <div className="font-black tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
                    -{fmtAmt(ledgerData.periodOutflowIrr)}
                  </div>
                </div>
                <div className="rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/60 p-2">
                  <div className="text-[10px] text-sky-700 dark:text-sky-300">مانده پایان دوره ({currLabel})</div>
                  <div className="font-black tabular-nums text-sky-800 dark:text-sky-200 mt-0.5" dir="ltr">
                    {fmtAmt(ledgerData.endingBalanceIrr)}
                  </div>
                </div>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="flex-1 overflow-auto">
              <table className="w-full text-xs text-right">
                <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 z-10">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">شماره تراکنش</th>
                    <th className="py-2.5 px-3 font-bold">تاریخ</th>
                    <th className="py-2.5 px-3 font-bold">نوع</th>
                    <th className="py-2.5 px-3 font-bold">روش</th>
                    <th className="py-2.5 px-3 font-bold">طرف حساب و شرح</th>
                    <th className="py-2.5 px-3 font-bold text-left">واریز ({currLabel})</th>
                    <th className="py-2.5 px-3 font-bold text-left">برداشت ({currLabel})</th>
                    <th className="py-2.5 px-3 font-bold text-left">مانده ({currLabel})</th>
                    <th className="py-2.5 px-3 font-bold text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="bg-amber-50/70 dark:bg-amber-950/25 font-bold">
                    <td className="py-2.5 px-3 text-amber-700 dark:text-amber-300">—</td>
                    <td className="py-2.5 px-3 tabular-nums text-amber-700 dark:text-amber-300">
                      {fromDate || 'ابتدای دوره'}
                    </td>
                    <td className="py-2.5 px-3" colSpan={3}>
                      <span className="text-amber-800 dark:text-amber-200">
                        مانده دوره قبل (انتقالی)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-left text-slate-400">—</td>
                    <td className="py-2.5 px-3 text-left text-slate-400">—</td>
                    <td className="py-2.5 px-3 text-left tabular-nums font-black text-amber-900 dark:text-amber-200" dir="ltr">
                      {fmtAmt(ledgerData.priorPeriodBalanceIrr)}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-400">—</td>
                  </tr>

                  {ledgerData.rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-400">
                        تراکنشی در بازه انتخاب‌شده یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    ledgerData.rows.map((row) => {
                      const typeMeta = TX_TYPE_LABELS[row.tx.txType] || {
                        label: row.tx.txType,
                        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                      };
                      return (
                        <tr
                          key={row.tx.id}
                          className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {row.tx.txNumber}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {row.dateNorm}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${typeMeta.badgeClass}`}
                            >
                              {row.tx.txType === 'TRANSFER' ? (
                                <ArrowLeftRight className="w-3 h-3" />
                              ) : row.inflowIrr > 0 ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3" />
                              )}
                              {typeMeta.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                            {METHOD_LABELS[row.tx.paymentMethod] || row.tx.paymentMethod}
                          </td>
                          <td className="py-2.5 px-3 min-w-[200px]">
                            {row.tx.partyNameFa && (
                              <div className="font-bold text-slate-900 dark:text-white">
                                {row.tx.partyNameFa}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {row.tx.notesFa || '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-bold text-emerald-600 whitespace-nowrap">
                            {row.inflowIrr > 0 ? fmtAmt(row.inflowIrr) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-bold text-rose-600 whitespace-nowrap">
                            {row.outflowIrr > 0 ? fmtAmt(row.outflowIrr) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-black text-slate-900 dark:text-white whitespace-nowrap" dir="ltr">
                            {fmtAmt(row.runningBalanceIrr)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingTx(row.tx)}
                                title="نمایش"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/50 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditTxModal(row.tx)}
                                title="ویرایش"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTxTarget(row.tx)}
                                title="حذف"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW TRANSACTION MODAL */}
      {viewingTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-sky-600" />
                جزئیات تراکنش {viewingTx.txNumber}
              </h3>
              <button
                type="button"
                onClick={() => setViewingTx(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">نوع تراکنش:</span>
                <span className="font-bold">
                  {TX_TYPE_LABELS[viewingTx.txType]?.label || viewingTx.txType}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">تاریخ:</span>
                <span className="font-bold tabular-nums flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {normDate(viewingTx.dateJalali)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">روش پرداخت / دریافت:</span>
                <span className="font-bold">
                  {METHOD_LABELS[viewingTx.paymentMethod] || viewingTx.paymentMethod}
                </span>
              </div>
              {viewingTx.partyNameFa && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">طرف حساب:</span>
                  <span className="font-bold">{viewingTx.partyNameFa}</span>
                </div>
              )}
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">مبلغ:</span>
                <div className="text-left">
                  <div className="text-sm font-black tabular-nums text-sky-700 dark:text-sky-300">
                    {fmtAmt(viewingTx.amountIrr)} {currLabel}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatCounterUnitEquivalent(viewingTx.amountIrr, displayCurrency)}
                  </div>
                </div>
              </div>
              {viewingTx.notesFa && (
                <div>
                  <div className="text-slate-500 mb-1">شرح تراکنش:</div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 leading-relaxed">
                    {viewingTx.notesFa}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const t = viewingTx;
                  setViewingTx(null);
                  openEditTxModal(t);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                ویرایش
              </button>
              <button
                type="button"
                onClick={() => setViewingTx(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT TRANSACTION MODAL */}
      {txModalMode && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {txModalMode === 'EDIT' ? 'ویرایش تراکنش خزانه' : 'ثبت تراکنش جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setTxModalMode(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveTx(e)} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    نوع تراکنش
                  </label>
                  <select
                    value={txForm.txType}
                    onChange={(e) =>
                      setTxForm((p) => ({
                        ...p,
                        txType: e.target.value as typeof txForm.txType,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="RECEIPT">دریافت وجه</option>
                    <option value="PAYMENT">پرداخت وجه</option>
                    <option value="TRANSFER">انتقال بین حساب/صندوق</option>
                    <option value="INCOME">درآمد متفرقه</option>
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    برای ثبت هزینه‌های جاری از منوی «ثبت هزینه و درآمد» استفاده کنید.
                  </p>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    تاریخ
                  </label>
                  <JalaliDatePicker
                    value={txForm.dateJalali}
                    onChange={(v) => setTxForm((p) => ({ ...p, dateJalali: v }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    مبلغ ({currLabel}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={txForm.amountDisplay}
                    onChange={(e) =>
                      setTxForm((p) => ({
                        ...p,
                        amountDisplay: formatWithCommas(parseNumberFromCommas(e.target.value) || ''),
                      }))
                    }
                    className="w-full px-3 py-2 font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
                    dir="ltr"
                  />
                  {parseNumberFromCommas(txForm.amountDisplay) > 0 && (
                    <div className="text-[10px] text-slate-400 mt-1">
                      {formatCounterUnitEquivalent(
                        displayAmountToIrr(parseNumberFromCommas(txForm.amountDisplay), displayCurrency),
                        displayCurrency
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    روش پرداخت / دریافت
                  </label>
                  <select
                    value={txForm.paymentMethod}
                    onChange={(e) =>
                      setTxForm((p) => ({
                        ...p,
                        paymentMethod: e.target.value as typeof txForm.paymentMethod,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="CASH">نقدی</option>
                    <option value="BANK_TRANSFER">حواله بانکی</option>
                    <option value="POS">کارتخوان</option>
                    <option value="CHEQUE">چک صیادی</option>
                  </select>
                </div>
              </div>

              {(txForm.txType === 'PAYMENT' ||
                txForm.txType === 'EXPENSE' ||
                txForm.txType === 'TRANSFER') && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">برداشت از صندوق</label>
                    <select
                      value={txForm.sourceCashBoxId}
                      onChange={(e) =>
                        setTxForm((p) => ({
                          ...p,
                          sourceCashBoxId: e.target.value,
                          sourceBankAccountId: e.target.value ? '' : p.sourceBankAccountId,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— انتخاب نشده —</option>
                      {cashBoxes.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.titleFa}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">برداشت از بانک</label>
                    <select
                      value={txForm.sourceBankAccountId}
                      onChange={(e) =>
                        setTxForm((p) => ({
                          ...p,
                          sourceBankAccountId: e.target.value,
                          sourceCashBoxId: e.target.value ? '' : p.sourceCashBoxId,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— انتخاب نشده —</option>
                      {bankAccounts.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.bankNameFa} - {b.accountNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {(txForm.txType === 'RECEIPT' ||
                txForm.txType === 'INCOME' ||
                txForm.txType === 'TRANSFER') && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">واریز به صندوق</label>
                    <select
                      value={txForm.targetCashBoxId}
                      onChange={(e) =>
                        setTxForm((p) => ({
                          ...p,
                          targetCashBoxId: e.target.value,
                          targetBankAccountId: e.target.value ? '' : p.targetBankAccountId,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— انتخاب نشده —</option>
                      {cashBoxes.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.titleFa}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">واریز به بانک</label>
                    <select
                      value={txForm.targetBankAccountId}
                      onChange={(e) =>
                        setTxForm((p) => ({
                          ...p,
                          targetBankAccountId: e.target.value,
                          targetCashBoxId: e.target.value ? '' : p.targetCashBoxId,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— انتخاب نشده —</option>
                      {bankAccounts.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.bankNameFa} - {b.accountNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  طرف حساب (اختیاری)
                </label>
                <select
                  value={txForm.partyId}
                  onChange={(e) => setTxForm((p) => ({ ...p, partyId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">— انتخاب نشده —</option>
                  {parties.map((pt) => (
                    <option key={pt.id} value={String(pt.id)}>
                      {pt.fullName} ({pt.partyCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  شرح / یادداشت
                </label>
                <textarea
                  rows={2}
                  value={txForm.notesFa}
                  onChange={(e) => setTxForm((p) => ({ ...p, notesFa: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTxModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submittingTx}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {submittingTx ? 'در حال ذخیره...' : 'ذخیره تراکنش'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Master Add Bank / Cash Box */}
      {quickMasterType && (
        <QuickMasterModal
          isOpen={Boolean(quickMasterType)}
          type={quickMasterType}
          onClose={() => setQuickMasterType(null)}
          onSuccess={async () => {
            setQuickMasterType(null);
            await onRefresh();
          }}
        />
      )}

      {/* Delete Transaction Confirmation */}
      {deleteTxTarget && (
        <ConfirmDeleteModal
          isOpen={Boolean(deleteTxTarget)}
          title="حذف تراکنش خزانه"
          message={`آیا از حذف تراکنش «${deleteTxTarget.txNumber}» اطمینان دارید؟`}
          details={`مبلغ ${fmtAmt(deleteTxTarget.amountIrr)} ${currLabel} از موجودی حساب/صندوق مرتبط برگشت داده می‌شود.`}
          isLoading={isDeletingTx}
          errorMessage={deleteTxError}
          onClose={() => {
            setDeleteTxTarget(null);
            setDeleteTxError(null);
          }}
          onConfirm={() => void confirmDeleteTx()}
        />
      )}
    </div>
  );
}
