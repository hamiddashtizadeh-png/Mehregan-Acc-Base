import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Landmark,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  Receipt,
  FileCheck2,
  Calendar,
  AlertCircle,
  Plus,
  Search,
  DollarSign,
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  Coins,
  CreditCard,
  Tag,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Filter,
  Trash2,
  Pencil,
  Edit3,
  X,
  Copy,
  Check,
  RefreshCw,
  Eye,
  SlidersHorizontal,
  Printer,
  ChevronDown,
  Scale,
} from 'lucide-react';
import {
  FoundationDataResponse,
  CashBoxRecord,
  BankAccountRecord,
  ChequeRecord,
  TreasuryTransactionRecord,
  InstallmentRecord,
  OperationalExpenseRecord,
  ChequeStatus,
} from '../types/foundation';
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Badge,
  Modal,
  StatCard,
  CollapsibleReportSummary,
  FeedbackDialog,
  JalaliDatePicker,
} from './ui';
import { getTodayJalali, addJalaliMonths, diffJalaliDays, normalizeJalaliDateString } from '../utils/jalaliDate';
import { numberToWordsPersian } from '../utils/numberToWords';
import { ChequePrintModal } from './treasury/ChequePrintModal';
import { BankReconciliationModal } from './treasury/BankReconciliationModal';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { PriceInput } from './PriceInput';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
  formatCounterUnitEquivalent,
  normalizeInlineCurrencyText,
} from '../utils/currencyUtils';
import {
  PARTY_ACTION_EVENT,
  PartyActionPayload,
  consumePendingPartyAction,
  emitPartyUpdated,
} from '../utils/partyActionBridge';
import { WorkspaceTab } from './layout/types';
import { ReturnToPartyBanner } from './shared/ReturnToPartyBanner';

interface TreasuryManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

type TreasurySubTab = 'OVERVIEW' | 'TRANSACTIONS' | 'CHEQUES' | 'INSTALLMENTS' | 'EXPENSES';

export const TreasuryManagementView: React.FC<TreasuryManagementViewProps> = ({
  foundationData,
  onRefresh,
  onNavigateTab,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const [activeSubTab, setActiveSubTab] = useState<TreasurySubTab>('OVERVIEW');

  useEffect(() => {
    const applySubTab = (detail: any) => {
      if (detail?.tab === 'TREASURY' && detail?.subTab) {
        setActiveSubTab(detail.subTab as TreasurySubTab);
      }
    };
    const pending = (window as any).__mehreganPendingVoiceSubTab;
    if (pending?.tab === 'TREASURY') {
      delete (window as any).__mehreganPendingVoiceSubTab;
      applySubTab(pending);
    }
    const listener = (e: Event) => applySubTab((e as CustomEvent).detail);
    window.addEventListener('mehregan:voice-subtab', listener);

    const applyPartyAction = (detail: PartyActionPayload | null) => {
      if (!detail || (detail.action !== 'RECEIPT' && detail.action !== 'PAYMENT')) return;
      setActiveSubTab('TRANSACTIONS');
      setTxType(detail.action);
      if (detail.partyId > 0) {
        setTxPartyId(detail.partyId);
      }
      if (detail.amountIrr && detail.amountIrr > 0) {
        setTxAmountTomans(irrToDisplayAmount(detail.amountIrr, displayCurrency));
      }
      if (detail.noteFa) {
        setTxNotes(detail.noteFa);
      }
      setTxPartySearch('');
      setTxPartyDropdownOpen(false);
      setShowNewTxModal(true);
    };

    const pendingPartyAction = consumePendingPartyAction(['RECEIPT', 'PAYMENT']);
    if (pendingPartyAction) {
      applyPartyAction(pendingPartyAction);
    }

    const partyActionListener = (e: Event) => {
      const consumed = consumePendingPartyAction(['RECEIPT', 'PAYMENT']);
      applyPartyAction(consumed || ((e as CustomEvent<PartyActionPayload>).detail ?? null));
    };
    window.addEventListener(PARTY_ACTION_EVENT, partyActionListener);

    return () => {
      window.removeEventListener('mehregan:voice-subtab', listener);
      window.removeEventListener(PARTY_ACTION_EVENT, partyActionListener);
    };
  }, [displayCurrency]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Copy Sheba/Account notification
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Delete Modal States
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'CHEQUE' | 'TRANSACTION' | 'INSTALLMENT' | 'EXPENSE';
    title: string;
    message: string;
    details: string;
    id: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Cheque View / Edit / Print Modal States
  const [viewingCheque, setViewingCheque] = useState<ChequeRecord | null>(null);
  const [printingCheque, setPrintingCheque] = useState<ChequeRecord | null>(null);
  const [editingCheque, setEditingCheque] = useState<ChequeRecord | null>(null);
  const [editChqNumber, setEditChqNumber] = useState('');
  const [editChqType, setEditChqType] = useState<'INBOUND' | 'OUTBOUND'>('INBOUND');
  const [editChqPartyId, setEditChqPartyId] = useState<number>(1);
  const [editChqBankName, setEditChqBankName] = useState('');
  const [editChqBranchName, setEditChqBranchName] = useState('');
  const [editChqAccountNumber, setEditChqAccountNumber] = useState('');
  const [editChqAmountDisplay, setEditChqAmountDisplay] = useState<number>(0);
  const [editChqIssueDate, setEditChqIssueDate] = useState(() => getTodayJalali());
  const [editChqDueDate, setEditChqDueDate] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [editChqNotes, setEditChqNotes] = useState('');
  const [isUpdatingCheque, setIsUpdatingCheque] = useState(false);

  // Edit Transaction Modal States
  const [editingTransaction, setEditingTransaction] = useState<TreasuryTransactionRecord | null>(null);
  const [editAmountToman, setEditAmountToman] = useState<number>(0);
  const [editDateJalali, setEditDateJalali] = useState<string>(() => getTodayJalali());
  const [editPartyId, setEditPartyId] = useState<number | undefined>(undefined);
  const [editPaymentMethod, setEditPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE'>('POS');
  const [editNotesFa, setEditNotesFa] = useState<string>('');
  const [isUpdatingTx, setIsUpdatingTx] = useState<boolean>(false);

  // Raw lists from store
  const cashBoxes = foundationData.cashBoxes || [];
  const bankAccounts = foundationData.bankAccounts || [];
  const cheques = foundationData.cheques || [];
  const treasuryTransactions = foundationData.treasuryTransactions || [];
  const installments = foundationData.installments || [];
  const operationalExpenses = foundationData.operationalExpenses || [];
  const parties = foundationData.parties || [];
  const todayJalali = useMemo(() => getTodayJalali(), []);

  // Summary Metrics
  const totalCashBalance = useMemo(
    () => cashBoxes.reduce((acc, c) => acc + (c.balanceIrr || 0), 0),
    [cashBoxes]
  );
  const totalBankBalance = useMemo(
    () => bankAccounts.reduce((acc, b) => acc + (b.balanceIrr || 0), 0),
    [bankAccounts]
  );
  const totalLiquidity = totalCashBalance + totalBankBalance;

  const pendingReceivedCheques = useMemo(
    () =>
      cheques
        .filter((c) => c.chequeType === 'INBOUND' && (c.status === 'IN_HAND' || c.status === 'DEPOSITED'))
        .reduce((acc, c) => acc + (c.amountIrr || 0), 0),
    [cheques]
  );

  const pendingIssuedCheques = useMemo(
    () =>
      cheques
        .filter((c) => c.chequeType === 'OUTBOUND' && (c.status === 'IN_HAND' || c.status === 'DEPOSITED'))
        .reduce((acc, c) => acc + (c.amountIrr || 0), 0),
    [cheques]
  );

  const overdueInstallments = useMemo(
    () => installments.filter((i) => i.status === 'OVERDUE' || (i.status === 'PENDING' && i.dueDateJalali < todayJalali)),
    [installments, todayJalali]
  );

  const overdueInstallmentsTotal = useMemo(
    () => overdueInstallments.reduce((acc, i) => acc + (i.amountIrr || 0), 0),
    [overdueInstallments]
  );

  // Search & Filter state for Transactions
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [txFilterType, setTxFilterType] = useState<string>('ALL');
  const [txFilterMethod, setTxFilterMethod] = useState<string>('ALL');

  // Search & Filter state for Cheques
  const [chequeFilterType, setChequeFilterType] = useState<'ALL' | 'INBOUND' | 'OUTBOUND'>('ALL');
  const [chequeFilterStatus, setChequeFilterStatus] = useState<string>('ALL');
  const [chequeSearchQuery, setChequeSearchQuery] = useState('');
  const [chequeSavedView, setChequeSavedView] = useState<'ALL' | 'PENDING_MONTH' | 'DUE_SOON' | 'BOUNCED'>('ALL');
  const [splitChequeId, setSplitChequeId] = useState<number | null>(null);
  const [showBankReconciliation, setShowBankReconciliation] = useState(false);

  // Installments filter & modals
  const [instFilterStatus, setInstFilterStatus] = useState<'ALL' | 'PENDING' | 'OVERDUE' | 'PAID'>('ALL');
  const [showNewInstallmentModal, setShowNewInstallmentModal] = useState(false);
  const [instPartyId, setInstPartyId] = useState<number>(parties[0]?.id || 1);
  const [instTitle, setInstTitle] = useState('');
  const [instDirection, setInstDirection] = useState<'RECEIVABLE' | 'PAYABLE'>('RECEIVABLE');
  const [instTotalDisplay, setInstTotalDisplay] = useState<number>(0);
  const [instCount, setInstCount] = useState<number>(4);
  const [instFirstDueDate, setInstFirstDueDate] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [instNotes, setInstNotes] = useState('');
  const [isSubmittingInst, setIsSubmittingInst] = useState(false);

  const [payingInstallment, setPayingInstallment] = useState<InstallmentRecord | null>(null);
  const [payInstDate, setPayInstDate] = useState(() => getTodayJalali());
  const [payInstMethod, setPayInstMethod] = useState<'POS' | 'CASH' | 'BANK_TRANSFER'>('POS');
  const [payInstBankId, setPayInstBankId] = useState<number>(bankAccounts[0]?.id || 1);
  const [payInstCashId, setPayInstCashId] = useState<number>(cashBoxes[0]?.id || 1);
  const [isPayingInst, setIsPayingInst] = useState(false);

  // Modals state
  const [showNewBoxModal, setShowNewBoxModal] = useState(false);
  const [showNewBankModal, setShowNewBankModal] = useState(false);
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [showNewChequeModal, setShowNewChequeModal] = useState(false);
  const [showNewExpenseModal, setShowNewExpenseModal] = useState(false);
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [quickMasterPartyRole, setQuickMasterPartyRole] = useState<'CUSTOMER' | 'SUPPLIER' | 'INSTALLER' | 'OTHER'>('CUSTOMER');

  // Forms State
  const [newBoxTitle, setNewBoxTitle] = useState('');
  const [newBoxInitialBalance, setNewBoxInitialBalance] = useState<number>(0);
  const [isSubmittingBox, setIsSubmittingBox] = useState(false);

  const [newBankName, setNewBankName] = useState('');
  const [newBankAccountNo, setNewBankAccountNo] = useState('');
  const [newBankShaba, setNewBankShaba] = useState('');
  const [newBankInitialBalance, setNewBankInitialBalance] = useState<number>(0);
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  // Transaction Form State
  const [txType, setTxType] = useState<'RECEIPT' | 'PAYMENT' | 'TRANSFER'>('RECEIPT');
  const [txPartyId, setTxPartyId] = useState<number>(parties[0]?.id || 1);
  const [txPartySearch, setTxPartySearch] = useState('');
  const [txPartyDropdownOpen, setTxPartyDropdownOpen] = useState(false);
  const [txDateJalali, setTxDateJalali] = useState<string>(() => getTodayJalali());
  const [txAmountTomans, setTxAmountTomans] = useState<number>(1000000);
  const [txPaymentMethod, setTxPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE'>('POS');
  const [txSourceAccountType, setTxSourceAccountType] = useState<'CASH' | 'BANK'>('BANK');
  const [txSourceAccountId, setTxSourceAccountId] = useState<number>(bankAccounts[0]?.id || 1);
  const [txTargetAccountType, setTxTargetAccountType] = useState<'CASH' | 'BANK'>('CASH');
  const [txTargetAccountId, setTxTargetAccountId] = useState<number>(cashBoxes[0]?.id || 1);
  const [txChequeNo, setTxChequeNo] = useState('');
  const [txChequeBankName, setTxChequeBankName] = useState('');
  const [txChequeAccountNo, setTxChequeAccountNo] = useState('');
  const [txChequeDueDate, setTxChequeDueDate] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [txNotes, setTxNotes] = useState('');
  const [isSubmittingTx, setIsSubmittingTx] = useState(false);

  // Cheque Form State
  const [chequeNo, setChequeNo] = useState('');
  const [chequeType, setChequeType] = useState<'INBOUND' | 'OUTBOUND'>('INBOUND');
  const [chequePartyId, setChequePartyId] = useState<number>(parties[0]?.id || 1);
  const [chequeBankName, setChequeBankName] = useState('');
  const [chequeAccountNumber, setChequeAccountNumber] = useState('');
  const [chequeAmountTomans, setChequeAmountTomans] = useState<number>(0);
  const [chequeIssueDate, setChequeIssueDate] = useState(() => getTodayJalali());
  const [chequeDueDate, setChequeDueDate] = useState(() => addJalaliMonths(getTodayJalali(), 1));
  const [chequeNotes, setChequeNotes] = useState('');
  const [isSubmittingCheque, setIsSubmittingCheque] = useState(false);

  // Expense Form State
  const [expenseCategory, setExpenseCategory] = useState('اجاره');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseDateJalali, setExpenseDateJalali] = useState(() => getTodayJalali());
  const [expenseAmountTomans, setExpenseAmountTomans] = useState<number>(500000);
  const [expensePaymentMethod, setExpensePaymentMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'POS'>('CASH');
  const [expenseNotes, setExpenseNotes] = useState('');
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // Copy helper
  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Quick Open Modal with Pre-selection
  const handleOpenTxModal = (
    type: 'RECEIPT' | 'PAYMENT' | 'TRANSFER',
    accType?: 'CASH' | 'BANK',
    accId?: number
  ) => {
    setTxType(type);
    if (accType && accId) {
      if (type === 'RECEIPT') {
        setTxSourceAccountType(accType);
        setTxSourceAccountId(accId);
      } else {
        setTxSourceAccountType(accType);
        setTxSourceAccountId(accId);
      }
    }
    setTxPartySearch('');
    setTxPartyDropdownOpen(false);
    setShowNewTxModal(true);
  };

  const selectedTxParty = useMemo(
    () => parties.find((p) => p.id === txPartyId) || null,
    [parties, txPartyId]
  );

  const filteredTxParties = useMemo(() => {
    const q = txPartySearch.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter((p) => {
      const name = (p.fullName || (p as { nameFa?: string }).nameFa || '').toLowerCase();
      const company = (p.companyTitle || '').toLowerCase();
      const code = (p.partyCode || (p as { code?: string }).code || String(p.id)).toLowerCase();
      const mobile = (p.mobile || '').toLowerCase();
      return name.includes(q) || company.includes(q) || code.includes(q) || mobile.includes(q);
    });
  }, [parties, txPartySearch]);

  // --------------------------------------------------------------------------
  // HANDLERS
  // --------------------------------------------------------------------------
  const handleCreateCashBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoxTitle.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً عنوان صندوق را وارد نمایید.' });
      return;
    }
    setIsSubmittingBox(true);
    try {
      const res = await fetch('/api/treasury/cash-boxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: newBoxTitle.trim(),
          balanceIrr: displayAmountToIrr(newBoxInitialBalance, displayCurrency),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'صندوق جدید با موفقیت ایجاد گردید.' });
        setShowNewBoxModal(false);
        setNewBoxTitle('');
        setNewBoxInitialBalance(0);
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت صندوق جدید.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطای شبکه در ثبت صندوق جدید.' });
    } finally {
      setIsSubmittingBox(false);
    }
  };

  const handleCreateBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankName.trim() || !newBankAccountNo.trim()) {
      setFeedback({ type: 'error', message: 'نام بانک و شماره حساب الزامی است.' });
      return;
    }
    setIsSubmittingBank(true);
    try {
      const res = await fetch('/api/treasury/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankNameFa: newBankName.trim(),
          accountNumber: newBankAccountNo.trim(),
          shabaNumber: newBankShaba.trim(),
          balanceIrr: displayAmountToIrr(newBankInitialBalance, displayCurrency),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'حساب بانکی با موفقیت اضافه شد.' });
        setShowNewBankModal(false);
        setNewBankName('');
        setNewBankAccountNo('');
        setNewBankShaba('');
        setNewBankInitialBalance(0);
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت حساب بانکی.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطای ارتباط با سرور در ثبت حساب بانکی.' });
    } finally {
      setIsSubmittingBank(false);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txAmountTomans <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ تراکنش باید بزرگتر از صفر باشد.' });
      return;
    }
    if (
      txType === 'TRANSFER' &&
      txSourceAccountType === txTargetAccountType &&
      txSourceAccountId === txTargetAccountId
    ) {
      setFeedback({ type: 'error', message: 'حساب مبدا و مقصد انتقال نمی‌توانند یکسان باشند.' });
      return;
    }

    setIsSubmittingTx(true);
    try {
      const effectiveDate = txDateJalali || getTodayJalali();
      const payload: Record<string, unknown> = {
        txType,
        partyId: txType !== 'TRANSFER' ? txPartyId : undefined,
        amountIrr: displayAmountToIrr(txAmountTomans, displayCurrency),
        paymentMethod: txPaymentMethod,
        notesFa: txNotes.trim(),
        dateJalali: effectiveDate,
      };

      if (txPaymentMethod === 'CHEQUE' && txType !== 'TRANSFER') {
        payload.chequeNumber = txChequeNo.trim() || undefined;
        payload.bankNameFa = txChequeBankName.trim() || undefined;
        payload.accountNumber = txChequeAccountNo.trim() || undefined;
        payload.chequeDueDateJalali = txChequeDueDate || effectiveDate;
      } else if (txType === 'RECEIPT') {
        if (txSourceAccountType === 'BANK') payload.targetBankAccountId = txSourceAccountId;
        else payload.targetCashBoxId = txSourceAccountId;
      } else if (txType === 'PAYMENT') {
        if (txSourceAccountType === 'BANK') payload.sourceBankAccountId = txSourceAccountId;
        else payload.sourceCashBoxId = txSourceAccountId;
      } else if (txType === 'TRANSFER') {
        if (txSourceAccountType === 'BANK') payload.sourceBankAccountId = txSourceAccountId;
        else payload.sourceCashBoxId = txSourceAccountId;

        if (txTargetAccountType === 'BANK') payload.targetBankAccountId = txTargetAccountId;
        else payload.targetCashBoxId = txTargetAccountId;
      }

      const res = await fetch('/api/treasury/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message:
            txPaymentMethod === 'CHEQUE'
              ? `${data.messageFa || 'تراکنش چکی با موفقیت ثبت شد.'} این چک در بخش «چک‌های صیادی» نیز قابل مشاهده و چاپ است.`
              : data.messageFa || 'تراکنش مالی با موفقیت ثبت گردید.',
        });
        setShowNewTxModal(false);
        setTxNotes('');
        setTxChequeNo('');
        setTxChequeBankName('');
        setTxChequeAccountNo('');
        emitPartyUpdated(txType !== 'TRANSFER' ? txPartyId : null);
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت تراکنش مالی.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطای شبکه در ثبت تراکنش مالی.' });
    } finally {
      setIsSubmittingTx(false);
    }
  };

  const handleCreateCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (chequeAmountTomans <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ چک باید بزرگتر از صفر باشد.' });
      return;
    }
    setIsSubmittingCheque(true);
    try {
      const res = await fetch('/api/treasury/cheques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chequeNumber: chequeNo.trim() || undefined,
          chequeType,
          partyId: chequePartyId,
          bankNameFa: chequeBankName.trim() || undefined,
          accountNumber: chequeAccountNumber.trim() || undefined,
          amountIrr: displayAmountToIrr(chequeAmountTomans, displayCurrency),
          issueDateJalali: chequeIssueDate || getTodayJalali(),
          dueDateJalali: chequeDueDate || chequeIssueDate || getTodayJalali(),
          notesFa: chequeNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'چک صیادی با موفقیت در سیستم ثبت گردید.' });
        setShowNewChequeModal(false);
        setChequeNo('');
        setChequeBankName('');
        setChequeAccountNumber('');
        setChequeAmountTomans(0);
        setChequeNotes('');
        emitPartyUpdated(chequePartyId);
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت چک.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطای ارتباط با سرور در ثبت چک.' });
    } finally {
      setIsSubmittingCheque(false);
    }
  };

  const handleUpdateChequeStatus = async (chequeId: number, status: ChequeStatus) => {
    try {
      const res = await fetch(`/api/treasury/cheques/${chequeId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          clearedDateJalali: status === 'CLEARED' ? getTodayJalali() : undefined,
          depositBankAccountId: bankAccounts[0]?.id || 1,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'وضعیت چک با موفقیت به‌روزرسانی شد.' });
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در به‌روزرسانی وضعیت چک.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در به‌روزرسانی وضعیت چک.' });
    }
  };

  const handleOpenEditChequeModal = (chq: ChequeRecord) => {
    setEditingCheque(chq);
    setEditChqNumber(chq.chequeNumber || '');
    setEditChqType(chq.chequeType);
    setEditChqPartyId(chq.partyId);
    setEditChqBankName(chq.bankNameFa === 'ثبت‌نشده' ? '' : chq.bankNameFa || '');
    setEditChqBranchName(chq.branchNameFa || '');
    setEditChqAccountNumber(chq.accountNumber || '');
    setEditChqAmountDisplay(irrToDisplayAmount(chq.amountIrr, displayCurrency));
    setEditChqIssueDate(normalizeJalaliDateString(chq.issueDateJalali, getTodayJalali()));
    setEditChqDueDate(normalizeJalaliDateString(chq.dueDateJalali, getTodayJalali()));
    setEditChqNotes(chq.notesFa || '');
  };

  const handleUpdateCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCheque) return;
    if (editChqAmountDisplay <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ چک باید بزرگتر از صفر باشد.' });
      return;
    }
    setIsUpdatingCheque(true);
    try {
      const res = await fetch(`/api/treasury/cheques/${editingCheque.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chequeNumber: editChqNumber.trim() || undefined,
          chequeType: editChqType,
          partyId: editChqPartyId,
          bankNameFa: editChqBankName.trim() || 'ثبت‌نشده',
          branchNameFa: editChqBranchName.trim() || null,
          accountNumber: editChqAccountNumber.trim() || null,
          amountIrr: displayAmountToIrr(editChqAmountDisplay, displayCurrency),
          issueDateJalali: editChqIssueDate || getTodayJalali(),
          dueDateJalali: editChqDueDate || editChqIssueDate || getTodayJalali(),
          notesFa: editChqNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ویرایش چک.');
      }
      setFeedback({ type: 'success', message: data.messageFa || 'چک با موفقیت ویرایش شد.' });
      setEditingCheque(null);
      onRefresh();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطا در ویرایش چک.' });
    } finally {
      setIsUpdatingCheque(false);
    }
  };

  const handleCreateInstallmentPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (instTotalDisplay <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ کل طرح اقساطی باید بزرگتر از صفر باشد.' });
      return;
    }
    setIsSubmittingInst(true);
    try {
      const res = await fetch('/api/treasury/installments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partyId: instPartyId || parties[0]?.id,
          titleFa: instTitle.trim() || 'طرح اقساطی',
          direction: instDirection,
          totalAmountIrr: displayAmountToIrr(instTotalDisplay, displayCurrency),
          installmentCount: instCount,
          firstDueDateJalali: instFirstDueDate || addJalaliMonths(getTodayJalali(), 1),
          notesFa: instNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ثبت طرح اقساطی.');
      }
      setFeedback({ type: 'success', message: data.messageFa || 'طرح اقساطی با موفقیت ایجاد شد.' });
      setShowNewInstallmentModal(false);
      setInstTitle('');
      setInstTotalDisplay(0);
      setInstNotes('');
      onRefresh();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطا در ایجاد طرح اقساطی.' });
    } finally {
      setIsSubmittingInst(false);
    }
  };

  const handleOpenPayInstallmentModal = (inst: InstallmentRecord) => {
    setPayingInstallment(inst);
    setPayInstDate(getTodayJalali());
    setPayInstMethod('POS');
    setPayInstBankId(bankAccounts[0]?.id || 1);
    setPayInstCashId(cashBoxes[0]?.id || 1);
  };

  const handleConfirmPayInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInstallment) return;
    setIsPayingInst(true);
    try {
      const isBank = payInstMethod === 'POS' || payInstMethod === 'BANK_TRANSFER';
      const res = await fetch(`/api/treasury/installments/${payingInstallment.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paidDateJalali: payInstDate || getTodayJalali(),
          paymentMethod: payInstMethod,
          targetBankAccountId: isBank ? payInstBankId : undefined,
          targetCashBoxId: !isBank ? payInstCashId : undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'قسط با موفقیت تسویه گردید.' });
        setPayingInstallment(null);
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در تسویه قسط.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در پرداخت قسط.' });
    } finally {
      setIsPayingInst(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle.trim()) {
      setFeedback({ type: 'error', message: 'شرح هزینه الزامی است.' });
      return;
    }
    if (expenseAmountTomans <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ هزینه باید بزرگتر از صفر باشد.' });
      return;
    }
    setIsSubmittingExpense(true);
    try {
      const res = await fetch('/api/treasury/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryFa: expenseCategory,
          titleFa: expenseTitle.trim(),
          amountIrr: displayAmountToIrr(expenseAmountTomans, displayCurrency),
          dateJalali: expenseDateJalali || getTodayJalali(),
          paymentMethod: expensePaymentMethod,
          notesFa: expenseNotes.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'هزینه عملیاتی ثبت و از خزانه کسر گردید.' });
        setShowNewExpenseModal(false);
        setExpenseTitle('');
        setExpenseNotes('');
        onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت هزینه.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطای شبکه در ثبت هزینه.' });
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const handleOpenEditTxModal = (tx: TreasuryTransactionRecord) => {
    setEditingTransaction(tx);
    setEditAmountToman(irrToDisplayAmount(tx.amountIrr, displayCurrency));
    setEditDateJalali(normalizeJalaliDateString(tx.dateJalali, getTodayJalali()));
    setEditPartyId(tx.partyId || undefined);
    setEditPaymentMethod(tx.paymentMethod || 'POS');
    setEditNotesFa(tx.notesFa || '');
  };

  const treasuryTransactionsRef = useRef<TreasuryTransactionRecord[]>(treasuryTransactions);
  treasuryTransactionsRef.current = treasuryTransactions;
  const chequesRef = useRef<ChequeRecord[]>(cheques);
  chequesRef.current = cheques;
  const handleOpenEditTxModalRef = useRef(handleOpenEditTxModal);
  handleOpenEditTxModalRef.current = handleOpenEditTxModal;
  const handleOpenEditChequeModalRef = useRef(handleOpenEditChequeModal);
  handleOpenEditChequeModalRef.current = handleOpenEditChequeModal;

  useEffect(() => {
    const applyOpenEdit = (detail: any) => {
      if (detail?.target === 'TREASURY_TX') {
        setActiveSubTab('TRANSACTIONS');
        const target = treasuryTransactionsRef.current.find(
          (t) =>
            (detail.id && t.id === Number(detail.id)) ||
            (detail.txNumber && t.txNumber === detail.txNumber)
        );
        if (target) handleOpenEditTxModalRef.current(target);
      } else if (detail?.target === 'TREASURY_CHEQUE') {
        setActiveSubTab('CHEQUES');
        const target = chequesRef.current.find(
          (c) =>
            (detail.id && c.id === Number(detail.id)) ||
            (detail.chequeNumber && c.chequeNumber === detail.chequeNumber)
        );
        if (target) handleOpenEditChequeModalRef.current(target);
      }
    };
    const pendingOpenEdit = (window as any).__mehreganPendingOpenEdit;
    if (pendingOpenEdit?.target === 'TREASURY_TX' || pendingOpenEdit?.target === 'TREASURY_CHEQUE') {
      delete (window as any).__mehreganPendingOpenEdit;
      applyOpenEdit(pendingOpenEdit);
    }
    const openEditListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.target === 'TREASURY_TX' || detail?.target === 'TREASURY_CHEQUE') {
        if ((window as any).__mehreganPendingOpenEdit) delete (window as any).__mehreganPendingOpenEdit;
        applyOpenEdit(detail);
      }
    };
    window.addEventListener('mehregan:open-edit-doc', openEditListener);
    return () => window.removeEventListener('mehregan:open-edit-doc', openEditListener);
  }, []);

  const handleUpdateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction) return;

    if (editAmountToman <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ تراکنش باید بزرگتر از صفر باشد.' });
      return;
    }

    setIsUpdatingTx(true);
    try {
      const res = await fetch(`/api/treasury/transactions/${editingTransaction.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountIrr: displayAmountToIrr(editAmountToman, displayCurrency),
          dateJalali: editDateJalali,
          partyId: editPartyId,
          paymentMethod: editPaymentMethod,
          notesFa: editNotesFa.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ویرایش تراکنش خزانه.');
      }

      setFeedback({
        type: 'success',
        message: data.messageFa || `تراکنش مالی [${editingTransaction.txNumber}] با موفقیت اصلاح گردید.`,
      });

      setEditingTransaction(null);
      await onRefresh();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ویرایش تراکنش خزانه.',
      });
    } finally {
      setIsUpdatingTx(false);
    }
  };

  const handleDeleteCheque = (chq: ChequeRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'CHEQUE',
      title: 'تایید حذف چک صیادی',
      message: `آیا از حذف چک صیادی شماره «${chq.chequeNumber}» اطمینان دارید؟`,
      details: `بانک: ${chq.bankNameFa || '-'}\nمبلغ: ${formatIrrDisplay(chq.amountIrr, displayCurrency)}`,
      id: chq.id,
    });
  };

  const handleDeleteTransaction = (tx: TreasuryTransactionRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'TRANSACTION',
      title: 'تایید حذف تراکنش خزانه',
      message: `آیا از حذف تراکنش مالی «${tx.txNumber}» اطمینان دارید؟`,
      details: `عنوان: ${(tx as { titleFa?: string }).titleFa || tx.partyNameFa || 'تراکنش خزانه'}\nمبلغ: ${formatIrrDisplay(tx.amountIrr, displayCurrency)}`,
      id: tx.id,
    });
  };

  const handleDeleteInstallment = (inst: InstallmentRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'INSTALLMENT',
      title: 'تایید حذف قسط',
      message: `آیا از حذف قسط «${inst.installmentCode}» اطمینان دارید؟`,
      details: `${inst.titleFa}\nطرف حساب: ${inst.partyNameFa}\nمبلغ: ${formatIrrDisplay(inst.amountIrr, displayCurrency)}`,
      id: inst.id,
    });
  };

  const handleDeleteExpense = (exp: OperationalExpenseRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'EXPENSE',
      title: 'تایید حذف هزینه عملیاتی',
      message: `آیا از حذف هزینه «${exp.titleFa}» اطمینان دارید؟`,
      details: `کد: ${exp.expenseCode}\nمبلغ: ${formatIrrDisplay(exp.amountIrr, displayCurrency)}`,
      id: exp.id,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const url =
        deleteTarget.type === 'CHEQUE'
          ? `/api/treasury/cheques/${deleteTarget.id}`
          : deleteTarget.type === 'INSTALLMENT'
          ? `/api/treasury/installments/${deleteTarget.id}`
          : deleteTarget.type === 'EXPENSE'
          ? `/api/treasury/expenses/${deleteTarget.id}`
          : `/api/treasury/transactions/${deleteTarget.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'حذف با موفقیت انجام گردید.' });
        setDeleteTarget(null);
        setDeleteError(null);
        onRefresh();
      } else {
        const msg = data.messageFa || 'امکان حذف وجود ندارد.';
        setDeleteError(msg);
        setFeedback({ type: 'error', message: msg });
      }
    } catch {
      const msg = 'خطای شبکه در ارتباط با سرور.';
      setDeleteError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered Cheques
  const todayMonthPrefix = todayJalali.slice(0, 7);
  const filteredCheques = useMemo(() => {
    return cheques.filter((c) => {
      if (chequeFilterType !== 'ALL' && c.chequeType !== chequeFilterType) return false;
      if (chequeFilterStatus !== 'ALL' && c.status !== chequeFilterStatus) return false;
      if (chequeSavedView === 'PENDING_MONTH') {
        const isPending = c.status === 'IN_HAND' || c.status === 'DEPOSITED';
        if (!isPending || !c.dueDateJalali?.startsWith(todayMonthPrefix)) return false;
      } else if (chequeSavedView === 'DUE_SOON') {
        const isPending = c.status === 'IN_HAND' || c.status === 'DEPOSITED';
        const delta = diffJalaliDays(todayJalali, c.dueDateJalali);
        if (!isPending || delta === null || delta > 7) return false;
      } else if (chequeSavedView === 'BOUNCED') {
        if (c.status !== 'BOUNCED') return false;
      }
      if (chequeSearchQuery.trim()) {
        const q = chequeSearchQuery.trim().toLowerCase();
        const hay = [
          c.chequeNumber,
          c.partyNameFa,
          c.bankNameFa,
          c.accountNumber || '',
          c.notesFa || '',
          c.dueDateJalali,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cheques, chequeFilterType, chequeFilterStatus, chequeSavedView, chequeSearchQuery, todayJalali, todayMonthPrefix]);

  const activeSplitCheque = useMemo(
    () => filteredCheques.find((c) => c.id === splitChequeId) || null,
    [filteredCheques, splitChequeId]
  );

  // Filtered Installments
  const filteredInstallments = useMemo(() => {
    return installments.filter((inst) => {
      const isOverdue = inst.status === 'OVERDUE' || (inst.status === 'PENDING' && inst.dueDateJalali < todayJalali);
      if (instFilterStatus === 'ALL') return true;
      if (instFilterStatus === 'PAID') return inst.status === 'PAID';
      if (instFilterStatus === 'OVERDUE') return isOverdue;
      return inst.status === 'PENDING' && !isOverdue;
    });
  }, [installments, instFilterStatus, todayJalali]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    return treasuryTransactions.filter((tx) => {
      if (txFilterType !== 'ALL' && tx.txType !== txFilterType) return false;
      if (txFilterMethod !== 'ALL' && tx.paymentMethod !== txFilterMethod) return false;
      if (txSearchQuery.trim()) {
        const query = txSearchQuery.trim().toLowerCase();
        const party = (tx.partyNameFa || '').toLowerCase();
        const num = (tx.txNumber || '').toLowerCase();
        const notes = (tx.notesFa || '').toLowerCase();
        if (!party.includes(query) && !num.includes(query) && !notes.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [treasuryTransactions, txFilterType, txFilterMethod, txSearchQuery]);

  return (
    <div className="space-y-6 dir-rtl text-right">
      <ReturnToPartyBanner actions={['RECEIPT', 'PAYMENT']} onNavigateTab={onNavigateTab} />
      {/* Feedback Alert */}
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* --------------------------------------------------------------------- */}
      {/* 1. DASHBOARD & STATISTICAL KPI OVERVIEW                                */}
      {/* --------------------------------------------------------------------- */}
      <CollapsibleReportSummary
        label="خلاصه گزارش"
        subtitleFa="موجودی نقد و بانک، اسناد دریافتنی و پرداختنی و اقساط"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Liquidity Command Card */}
          <StatCard
            title="مجموع موجودی نقد و بانک"
            value={irrToDisplayAmount(totalLiquidity, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<Landmark className="w-5 h-5 text-emerald-500" />}
            description={`صندوق‌ها: ${irrToDisplayAmount(totalCashBalance, displayCurrency).toLocaleString('fa-IR')} • بانک‌ها: ${irrToDisplayAmount(totalBankBalance, displayCurrency).toLocaleString('fa-IR')} (${cashBoxes.length + bankAccounts.length} حساب)`}
            variant="emerald"
          />

          {/* Pending Inbound Cheques */}
          <StatCard
            title="چک‌های دریافتی در انتظار وصول"
            value={irrToDisplayAmount(pendingReceivedCheques, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<Coins className="w-5 h-5 text-blue-500" />}
            description={`${cheques.filter((c) => c.chequeType === 'INBOUND' && (c.status === 'IN_HAND' || c.status === 'DEPOSITED')).length.toLocaleString('fa-IR')} فقره سند اسناد نزد صندوق`}
            variant="primary"
          />

          {/* Pending Outbound Cheques */}
          <StatCard
            title="چک‌های پرداختی سررسید آتی"
            value={irrToDisplayAmount(pendingIssuedCheques, displayCurrency).toLocaleString('fa-IR')}
            unit={currLabel}
            icon={<CreditCard className="w-5 h-5 text-amber-500" />}
            description={`${cheques.filter((c) => c.chequeType === 'OUTBOUND' && c.status === 'IN_HAND').length.toLocaleString('fa-IR')} فقره تعهد صادره به تأمین‌کنندگان`}
            variant="warning"
          />

          {/* Overdue Installments */}
          <StatCard
            title="برنامه اقساط و سررسیدها"
            value={installments.filter((i) => i.status === 'PENDING').length.toLocaleString('fa-IR')}
            unit="قسط فعال"
            icon={<Calendar className="w-5 h-5 text-rose-500" />}
            description={overdueInstallments.length > 0 ? `${overdueInstallments.length.toLocaleString('fa-IR')} قسط معوق (${formatIrrDisplay(overdueInstallmentsTotal, displayCurrency)})` : 'کلیه سررسیدها منظم'}
            variant={overdueInstallments.length > 0 ? 'danger' : 'default'}
          />
        </div>
      </CollapsibleReportSummary>

      {/* --------------------------------------------------------------------- */}
      {/* 2. MAIN SUBTABS NAVIGATION & ACTIONS BAR                             */}
      {/* --------------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Navigation Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveSubTab('OVERVIEW')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
              activeSubTab === 'OVERVIEW'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>صندوق‌ها و حساب‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('TRANSACTIONS')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
              activeSubTab === 'TRANSACTIONS'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>گردش دریافت و پرداخت</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeSubTab === 'TRANSACTIONS'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {treasuryTransactions.length.toLocaleString('fa-IR')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('CHEQUES')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
              activeSubTab === 'CHEQUES'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>چک‌های صیادی</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeSubTab === 'CHEQUES'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {cheques.length.toLocaleString('fa-IR')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('INSTALLMENTS')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
              activeSubTab === 'INSTALLMENTS'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>اقساط و مطالبات</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeSubTab === 'INSTALLMENTS'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {installments.length.toLocaleString('fa-IR')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('EXPENSES')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
              activeSubTab === 'EXPENSES'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>هزینه‌های جاری</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeSubTab === 'EXPENSES'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {operationalExpenses.length.toLocaleString('fa-IR')}
            </span>
          </button>
        </div>

        {/* Global Action Shortcuts */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="success"
            size="sm"
            onClick={() => handleOpenTxModal('RECEIPT')}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            ثبت دریافت / پرداخت
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenTxModal('TRANSFER')}
            leftIcon={<ArrowRightLeft className="w-4 h-4" />}
          >
            انتقال وجه
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowNewChequeModal(true)}
            leftIcon={<CreditCard className="w-4 h-4" />}
          >
            ثبت چک
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowBankReconciliation(true)}
            leftIcon={<Scale className="w-4 h-4 text-emerald-600" />}
            title="مغایرت‌گیری خودکار واریزی‌های فایل اکسل گردش بانک"
          >
            مغایرت‌گیری بانکی
          </Button>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 1: OVERVIEW & ACCOUNTS (صندوق‌ها و حساب‌های بانکی)              */}
      {/* --------------------------------------------------------------------- */}
      {activeSubTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Grids: Cash Boxes & Bank Accounts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* CASH BOXES */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    صندوق‌های نقدی و تنخواه‌گردان
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {cashBoxes.length} صندوق فعال در سیستم
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewBoxModal(true)}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  تعریف صندوق
                </Button>
              </CardHeader>

              <CardContent className="p-4 space-y-3">
                {cashBoxes.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    هیچ صندوقی تعریف نشده است.
                  </div>
                ) : (
                  cashBoxes.map((box) => (
                    <div
                      key={box.id}
                      className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100">
                            {box.titleFa}
                          </span>
                          <Badge variant="neutral" size="sm" className="font-mono font-bold">
                            {box.boxCode}
                          </Badge>
                          <Badge variant="success" size="sm">
                            فعال
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatCounterUnitEquivalent(box.balanceIrr, displayCurrency) || formatIrrDisplay(box.balanceIrr, displayCurrency)}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2">
                        <div className="text-left font-mono">
                          <span className="text-base font-black text-emerald-700 dark:text-emerald-400">
                            {irrToDisplayAmount(box.balanceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </span>{' '}
                          <span className="text-xs text-slate-500 font-sans">{currLabel}</span>
                        </div>

                        {/* Quick Action Shortcuts */}
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50"
                            onClick={() => handleOpenTxModal('RECEIPT', 'CASH', box.id)}
                            title="واریز وجه به این صندوق"
                          >
                            + واریز
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                            onClick={() => handleOpenTxModal('PAYMENT', 'CASH', box.id)}
                            title="برداشت وجه از این صندوق"
                          >
                            - برداشت
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-blue-700 hover:bg-blue-50"
                            onClick={() => handleOpenTxModal('TRANSFER', 'CASH', box.id)}
                            title="انتقال بین‌حسابی"
                          >
                            انتقال
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* BANK ACCOUNTS */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    حساب‌های بانکی و کارتخوان‌ها
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {bankAccounts.length} حساب بانکی متصل
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewBankModal(true)}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  افزودن حساب
                </Button>
              </CardHeader>

              <CardContent className="p-4 space-y-3">
                {bankAccounts.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    هیچ حساب بانکی تعریف نشده است.
                  </div>
                ) : (
                  bankAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100">
                            {acc.bankNameFa}
                          </span>
                          <Badge variant="blue" size="sm" className="font-mono font-bold">
                            {acc.accountCode}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>ش حساب: {acc.accountNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(acc.accountNumber)}
                            className="text-slate-400 hover:text-slate-700"
                            title="کپی شماره حساب"
                          >
                            {copiedText === acc.accountNumber ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 inline" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 inline" />
                            )}
                          </button>
                        </div>
                        {acc.shabaNumber && (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                            <span>شبا: {acc.shabaNumber}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(acc.shabaNumber)}
                              className="text-slate-400 hover:text-slate-700"
                              title="کپی شماره شبا"
                            >
                              {copiedText === acc.shabaNumber ? (
                                <Check className="w-3 h-3 text-emerald-600 inline" />
                              ) : (
                                <Copy className="w-3 h-3 inline" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2">
                        <div className="text-left font-mono">
                          <span className="text-base font-black text-blue-700 dark:text-blue-400">
                            {irrToDisplayAmount(acc.balanceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </span>{' '}
                          <span className="text-xs text-slate-500 font-sans">{currLabel}</span>
                        </div>

                        {/* Quick Action Shortcuts */}
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50"
                            onClick={() => handleOpenTxModal('RECEIPT', 'BANK', acc.id)}
                            title="واریز وجه به این حساب"
                          >
                            + واریز
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                            onClick={() => handleOpenTxModal('PAYMENT', 'BANK', acc.id)}
                            title="برداشت وجه از این حساب"
                          >
                            - برداشت
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-blue-700 hover:bg-blue-50"
                            onClick={() => handleOpenTxModal('TRANSFER', 'BANK', acc.id)}
                            title="انتقال بین‌حسابی"
                          >
                            انتقال
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* RECENT CASH FLOW FEED */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  سوابق اخیر گردش وجوه نقد و بانک
                </CardTitle>
                <CardDescription className="text-xs">
                  نمایش ۱۰ تراکنش مالی اخیر ثبت‌شده در سیستم
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                onClick={() => setActiveSubTab('TRANSACTIONS')}
              >
                مشاهده همه ({treasuryTransactions.length})
              </Button>
            </CardHeader>

            <CardContent className="p-0">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>شماره تراکنش</TableHead>
                      <TableHead>نوع رویداد</TableHead>
                      <TableHead>طرف حساب / شرح</TableHead>
                      <TableHead>تاریخ</TableHead>
                      <TableHead>روش پرداخت</TableHead>
                      <TableHead>مبلغ ({currLabel})</TableHead>
                      <TableHead className="text-center">تاییدیه Audit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {treasuryTransactions.slice(0, 10).map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="font-mono font-bold text-blue-700 dark:text-blue-400">
                          {tx.txNumber}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              tx.txType === 'RECEIPT'
                                ? 'success'
                                : tx.txType === 'PAYMENT' || tx.txType === 'EXPENSE'
                                ? 'danger'
                                : 'info'
                            }
                            size="sm"
                          >
                            {tx.txType === 'RECEIPT'
                              ? 'دریافت وجه'
                              : tx.txType === 'PAYMENT'
                              ? 'پرداخت وجه'
                              : tx.txType === 'EXPENSE'
                              ? 'هزینه عملیاتی'
                              : 'انتقال بین‌حسابی'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-800 dark:text-slate-200">
                          {tx.partyNameFa || normalizeInlineCurrencyText(tx.notesFa, displayCurrency) || 'تراکنش عمومی خزانه'}
                        </TableCell>
                        <TableCell className="font-mono text-slate-500 text-xs">
                          {tx.dateJalali}
                        </TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-300">
                          {tx.paymentMethod === 'POS'
                            ? 'کارتخوان'
                            : tx.paymentMethod === 'CASH'
                            ? 'نقدی'
                            : tx.paymentMethod === 'CHEQUE'
                            ? 'چک صیادی'
                            : 'حواله پایا/ساتنا'}
                        </TableCell>
                        <TableCell
                          className={`font-mono font-black ${
                            tx.txType === 'RECEIPT'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {irrToDisplayAmount(tx.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                        </TableCell>
                        <TableCell className="text-center">
                          <span title="ثبت‌شده در Audit Log و اسناد رسمی حسابداری">
                            <ShieldCheck className="w-4 h-4 text-emerald-600 inline-block" />
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card-based View */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {treasuryTransactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400">
                        {tx.txNumber}
                      </span>
                      <Badge
                        variant={
                          tx.txType === 'RECEIPT'
                            ? 'success'
                            : tx.txType === 'PAYMENT' || tx.txType === 'EXPENSE'
                            ? 'danger'
                            : 'info'
                        }
                        size="sm"
                      >
                        {tx.txType === 'RECEIPT'
                          ? 'دریافت وجه'
                          : tx.txType === 'PAYMENT'
                          ? 'پرداخت وجه'
                          : tx.txType === 'EXPENSE'
                          ? 'هزینه عملیاتی'
                          : 'انتقال بین‌حسابی'}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {tx.partyNameFa || normalizeInlineCurrencyText(tx.notesFa, displayCurrency) || 'تراکنش عمومی'}
                      </span>
                      <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                        {formatIrrDisplay(tx.amountIrr, displayCurrency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>{tx.dateJalali}</span>
                      <span>
                        {tx.paymentMethod === 'POS'
                          ? 'کارتخوان'
                          : tx.paymentMethod === 'CASH'
                          ? 'نقدی'
                          : 'حواله/چک'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 2: TRANSACTIONS (ریز گردش و تراکنش‌ها)                         */}
      {/* --------------------------------------------------------------------- */}
      {activeSubTab === 'TRANSACTIONS' && (
        <Card>
          {/* Filter Toolbar */}
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  دفتر جامع دریافت و پرداخت‌های خزانه
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredTransactions.length} تراکنش منطبق با فیلترها (از مجموع {treasuryTransactions.length})
                </CardDescription>
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleOpenTxModal('RECEIPT')}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                ثبت تراکنش جدید
              </Button>
            </div>

            {/* Filter Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="جستجو در طرف حساب، شماره یا شرح..."
                  value={txSearchQuery}
                  onChange={(e) => setTxSearchQuery(e.target.value)}
                  rightIcon={<Search className="w-4 h-4" />}
                />
              </div>

              <div>
                <Select
                  value={txFilterType}
                  onChange={(e) => setTxFilterType(e.target.value)}
                >
                  <option value="ALL">همه انواع رویدادها</option>
                  <option value="RECEIPT">دریافت وجه (واریز به خزانه)</option>
                  <option value="PAYMENT">پرداخت وجه (برداشت از خزانه)</option>
                  <option value="TRANSFER">انتقال بین‌حسابی</option>
                  <option value="EXPENSE">هزینه‌های جاری</option>
                </Select>
              </div>

              <div>
                <Select
                  value={txFilterMethod}
                  onChange={(e) => setTxFilterMethod(e.target.value)}
                >
                  <option value="ALL">همه روش‌های پرداخت</option>
                  <option value="POS">کارتخوان متصل به بانک (POS)</option>
                  <option value="CASH">نقدی از صندوق</option>
                  <option value="BANK_TRANSFER">حواله پایا / ساتنا / کارت</option>
                  <option value="CHEQUE">چک صیادی</option>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredTransactions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                تراکنشی بر اساس فیلترهای مشخص‌شده یافت نشد.
              </div>
            ) : (
              <>
                {/* Desktop Professional Table */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>شماره تراکنش</TableHead>
                        <TableHead>نوع رویداد</TableHead>
                        <TableHead>طرف حساب</TableHead>
                        <TableHead>تاریخ</TableHead>
                        <TableHead>روش پرداخت</TableHead>
                        <TableHead>مبلغ ({currLabel})</TableHead>
                        <TableHead>شرح و توضیحات</TableHead>
                        <TableHead className="text-center">عملیات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTransactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="font-mono font-bold text-blue-700 dark:text-blue-400">
                            {tx.txNumber}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                tx.txType === 'RECEIPT'
                                  ? 'success'
                                  : tx.txType === 'PAYMENT' || tx.txType === 'EXPENSE'
                                  ? 'danger'
                                  : 'info'
                              }
                              size="sm"
                            >
                              {tx.txType === 'RECEIPT'
                                ? 'دریافت وجه'
                                : tx.txType === 'PAYMENT'
                                ? 'پرداخت وجه'
                                : tx.txType === 'EXPENSE'
                                ? 'هزینه عملیاتی'
                                : 'انتقال بین‌حسابی'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-slate-800 dark:text-slate-200">
                            {tx.partyNameFa || 'سایر طرفین / عمومی'}
                          </TableCell>
                          <TableCell className="font-mono text-slate-500 text-xs">
                            {tx.dateJalali}
                          </TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">
                            {tx.paymentMethod === 'POS'
                              ? 'کارتخوان'
                              : tx.paymentMethod === 'CASH'
                              ? 'نقدی'
                              : tx.paymentMethod === 'CHEQUE'
                              ? 'چک صیادی'
                              : 'حواله پایا/ساتنا'}
                          </TableCell>
                          <TableCell
                            className={`font-mono font-black ${
                              tx.txType === 'RECEIPT'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {irrToDisplayAmount(tx.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                            {normalizeInlineCurrencyText(tx.notesFa, displayCurrency) || '-'}
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                onClick={() => handleOpenEditTxModal(tx)}
                                title="ویرایش و اصلاح تراکنش مالی"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                onClick={() => handleDeleteTransaction(tx)}
                                title="حذف تراکنش مالی"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Responsive Cards */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTransactions.map((tx) => (
                    <div key={tx.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400">
                          {tx.txNumber}
                        </span>
                        <Badge
                          variant={
                            tx.txType === 'RECEIPT'
                              ? 'success'
                              : tx.txType === 'PAYMENT' || tx.txType === 'EXPENSE'
                              ? 'danger'
                              : 'info'
                          }
                          size="sm"
                        >
                          {tx.txType === 'RECEIPT'
                            ? 'دریافت وجه'
                            : tx.txType === 'PAYMENT'
                            ? 'پرداخت وجه'
                            : tx.txType === 'EXPENSE'
                            ? 'هزینه عملیاتی'
                            : 'انتقال بین‌حسابی'}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-800 dark:text-slate-100">
                          {tx.partyNameFa || 'سایر طرفین / عمومی'}
                        </span>
                        <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                          {formatIrrDisplay(tx.amountIrr, displayCurrency)}
                        </span>
                      </div>

                      {tx.notesFa && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {normalizeInlineCurrencyText(tx.notesFa, displayCurrency)}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 font-mono">
                        <span>{tx.dateJalali}</span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="subtle"
                            size="sm"
                            className="h-7 px-2.5 text-xs text-blue-700"
                            onClick={() => handleOpenEditTxModal(tx)}
                          >
                            ویرایش
                          </Button>
                          <Button
                            type="button"
                            variant="subtle"
                            size="sm"
                            className="h-7 px-2.5 text-xs text-rose-700"
                            onClick={() => handleDeleteTransaction(tx)}
                          >
                            حذف
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 3: CHEQUES (مدیریت چک‌های صیادی)                               */}
      {/* --------------------------------------------------------------------- */}
      {activeSubTab === 'CHEQUES' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <CreditCard className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  دفتر چک‌های دریافتی و پرداختی صیادی
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredCheques.length} فقره چک موجود بر اساس فیلترها
                </CardDescription>
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setShowNewChequeModal(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                ثبت چک جدید
              </Button>
            </div>

            {/* Filter toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <Button
                  type="button"
                  variant={chequeFilterType === 'ALL' ? 'primary' : 'ghost'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setChequeFilterType('ALL')}
                >
                  همه ({cheques.length.toLocaleString('fa-IR')})
                </Button>
                <Button
                  type="button"
                  variant={chequeFilterType === 'INBOUND' ? 'primary' : 'ghost'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setChequeFilterType('INBOUND')}
                >
                  دریافتی ({cheques.filter((c) => c.chequeType === 'INBOUND').length.toLocaleString('fa-IR')})
                </Button>
                <Button
                  type="button"
                  variant={chequeFilterType === 'OUTBOUND' ? 'primary' : 'ghost'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setChequeFilterType('OUTBOUND')}
                >
                  پرداختی ({cheques.filter((c) => c.chequeType === 'OUTBOUND').length.toLocaleString('fa-IR')})
                </Button>
              </div>

              <div className="w-44">
                <Select
                  value={chequeFilterStatus}
                  onChange={(e) => setChequeFilterStatus(e.target.value)}
                >
                  <option value="ALL">همه وضعیت‌ها</option>
                  <option value="IN_HAND">در نزد صندوق / صادرشده</option>
                  <option value="DEPOSITED">واگذارشده به بانک</option>
                  <option value="CLEARED">وصول / پاس‌شده</option>
                  <option value="BOUNCED">برگشت‌خورده</option>
                </Select>
              </div>

              <div className="flex-1 min-w-[200px]">
                <Input
                  type="text"
                  placeholder="جستجو در شماره صیادی، طرف حساب، بانک، حساب یا شرح..."
                  value={chequeSearchQuery}
                  onChange={(e) => setChequeSearchQuery(e.target.value)}
                  rightIcon={<Search className="w-4 h-4" />}
                />
              </div>
            </div>

            {/* Saved Views Quick Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
              <span className="font-bold text-slate-500 dark:text-slate-400 pl-1">فیلترهای آماده:</span>
              {[
                { id: 'ALL' as const, label: 'همه چک‌ها' },
                { id: 'PENDING_MONTH' as const, label: 'پاس‌نشده این ماه' },
                { id: 'DUE_SOON' as const, label: 'سررسید تا ۷ روز / معوق' },
                { id: 'BOUNCED' as const, label: 'برگشتی‌ها' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setChequeSavedView(preset.id)}
                  className={`h-7 px-2.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                    chequeSavedView === preset.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredCheques.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                هیچ چکی بر اساس فیلترهای انتخابی یافت نشد.
              </div>
            ) : (
              <>
                {/* Desktop Split View */}
                <div className={`hidden md:grid gap-4 items-start ${activeSplitCheque ? 'lg:grid-cols-[1fr_320px]' : 'grid-cols-1'}`}>
                <div className="overflow-x-auto min-w-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>شماره صیادی</TableHead>
                        <TableHead>نوع چک</TableHead>
                        <TableHead>طرف حساب</TableHead>
                        <TableHead>بانک / حساب</TableHead>
                        <TableHead>صدور / سررسید</TableHead>
                        <TableHead>مبلغ ({currLabel})</TableHead>
                        <TableHead>وضعیت</TableHead>
                        <TableHead className="text-center">عملیات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCheques.map((c) => (
                        <TableRow
                          key={c.id}
                          onClick={() => setSplitChequeId(c.id)}
                          className={`cursor-pointer transition-colors ${
                            splitChequeId === c.id ? 'bg-indigo-50/70 dark:bg-indigo-950/35' : ''
                          }`}
                        >
                          <TableCell className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {c.chequeNumber}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={c.chequeType === 'INBOUND' ? 'blue' : 'amber'}
                              size="sm"
                            >
                              {c.chequeType === 'INBOUND' ? 'دریافتی' : 'پرداختی'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-slate-800 dark:text-slate-200">
                            {c.partyNameFa}
                          </TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">
                            <div className="text-xs font-semibold">
                              {c.bankNameFa} {c.branchNameFa ? `(${c.branchNameFa})` : ''}
                            </div>
                            {c.accountNumber && (
                              <div className="text-[10px] font-mono text-slate-400">
                                حساب: {c.accountNumber}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                            <div className="font-bold">{c.dueDateJalali}</div>
                            <div className="text-[10px] text-slate-400">صدور: {c.issueDateJalali}</div>
                          </TableCell>
                          <TableCell className="font-mono font-black tabular-nums text-slate-900 dark:text-slate-100">
                            {irrToDisplayAmount(c.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                c.status === 'CLEARED'
                                  ? 'success'
                                  : c.status === 'BOUNCED'
                                  ? 'danger'
                                  : c.status === 'DEPOSITED'
                                  ? 'info'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {c.status === 'CLEARED'
                                ? 'وصول / پاس شده'
                                : c.status === 'BOUNCED'
                                ? 'برگشت خورده'
                                : c.status === 'DEPOSITED'
                                ? 'واگذار به بانک'
                                : 'در نزد صندوق'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                                onClick={() => setViewingCheque(c)}
                                title="نمایش جزئیات کامل چک"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                onClick={() => handleOpenEditChequeModal(c)}
                                title="ویرایش چک"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                                onClick={() => setPrintingCheque(c)}
                                title="چاپ روی برگ چک"
                              >
                                <Printer className="w-4 h-4" />
                              </Button>
                              {c.status !== 'CLEARED' && c.status !== 'BOUNCED' && (
                                <>
                                  <Button
                                    type="button"
                                    variant="success"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleUpdateChequeStatus(c.id, 'CLEARED')}
                                    title="ثبت وصول قطعی چک و افزایش/کاهش موجودی بانک"
                                  >
                                    وصول
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleUpdateChequeStatus(c.id, 'BOUNCED')}
                                    title="ثبت برگشت چک"
                                  >
                                    برگشت
                                  </Button>
                                </>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                onClick={() => handleDeleteCheque(c)}
                                title="حذف کامل چک"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {activeSplitCheque && (
                  <aside className="hidden lg:block sticky top-4 m-2 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-800/70 bg-slate-50/90 dark:bg-slate-800/70 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2.5">
                      <div>
                        <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">نمای سریع چک</div>
                        <div className="font-mono font-black text-sm tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {activeSplitCheque.chequeNumber}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSplitChequeId(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        aria-label="بستن پنل کنار"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">طرف حساب:</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{activeSplitCheque.partyNameFa}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">مبلغ چک:</span>
                        <span className="font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
                          {irrToDisplayAmount(activeSplitCheque.amountIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">بانک / شعبه:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {activeSplitCheque.bankNameFa} {activeSplitCheque.branchNameFa ? `(${activeSplitCheque.branchNameFa})` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">تاریخ سررسید:</span>
                        <span className="font-mono font-bold tabular-nums">{activeSplitCheque.dueDateJalali}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">تاریخ صدور:</span>
                        <span className="font-mono tabular-nums">{activeSplitCheque.issueDateJalali}</span>
                      </div>
                      {activeSplitCheque.notesFa && (
                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {activeSplitCheque.notesFa}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="flex-1 h-8 text-[11px]"
                        onClick={() => setPrintingCheque(activeSplitCheque)}
                        leftIcon={<Printer className="w-3.5 h-3.5" />}
                      >
                        چاپ چک
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 h-8 text-[11px]"
                        onClick={() => handleOpenEditChequeModal(activeSplitCheque)}
                        leftIcon={<Pencil className="w-3.5 h-3.5" />}
                      >
                        ویرایش
                      </Button>
                    </div>
                  </aside>
                )}
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCheques.map((c) => (
                    <div key={c.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
                          {c.chequeNumber}
                        </span>
                        <Badge
                          variant={
                            c.status === 'CLEARED'
                              ? 'success'
                              : c.status === 'BOUNCED'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {c.status === 'CLEARED'
                            ? 'وصول‌شده'
                            : c.status === 'BOUNCED'
                            ? 'برگشت‌خورده'
                            : 'در نزد صندوق'}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {c.partyNameFa}
                        </span>
                        <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                          {formatIrrDisplay(c.amountIrr, displayCurrency)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                        <span>سررسید: {c.dueDateJalali}</span>
                        <span>{c.bankNameFa}{c.accountNumber ? ` · ${c.accountNumber}` : ''}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <Badge variant={c.chequeType === 'INBOUND' ? 'blue' : 'amber'} size="sm">
                          {c.chequeType === 'INBOUND' ? 'دریافتی' : 'پرداختی'}
                        </Badge>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-indigo-600"
                            onClick={() => setViewingCheque(c)}
                            title="نمایش"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-blue-600"
                            onClick={() => handleOpenEditChequeModal(c)}
                            title="ویرایش"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-emerald-700"
                            onClick={() => setPrintingCheque(c)}
                            title="چاپ روی چک"
                          >
                            <Printer className="w-4 h-4" />
                          </Button>
                          {c.status !== 'CLEARED' && c.status !== 'BOUNCED' && (
                            <>
                              <Button
                                type="button"
                                variant="success"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => handleUpdateChequeStatus(c.id, 'CLEARED')}
                              >
                                وصول
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => handleUpdateChequeStatus(c.id, 'BOUNCED')}
                              >
                                برگشت
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600"
                            onClick={() => handleDeleteCheque(c)}
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 4: INSTALLMENTS (برنامه اقساط و سررسیدها)                      */}
      {/* --------------------------------------------------------------------- */}
      {activeSubTab === 'INSTALLMENTS' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <Calendar className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  جدول زمان‌بندی اقساط و مطالبات مالی
                </CardTitle>
                <CardDescription className="text-xs">
                  {filteredInstallments.length} قسط مطابق فیلتر (از مجموع {installments.length})
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setInstPartyId(parties[0]?.id || 1);
                  setShowNewInstallmentModal(true);
                }}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                تعریف طرح اقساطی جدید
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
              {(
                [
                  { id: 'ALL', label: 'همه' },
                  { id: 'PENDING', label: 'در انتظار سررسید' },
                  { id: 'OVERDUE', label: 'معوق' },
                  { id: 'PAID', label: 'تسویه‌شده' },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  variant={instFilterStatus === opt.id ? 'primary' : 'ghost'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setInstFilterStatus(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredInstallments.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                هیچ قسطی با فیلتر انتخابی ثبت نشده است.
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>کد قسط</TableHead>
                        <TableHead>نوع</TableHead>
                        <TableHead>عنوان قسط</TableHead>
                        <TableHead>طرف حساب</TableHead>
                        <TableHead>قسط</TableHead>
                        <TableHead>سررسید</TableHead>
                        <TableHead>مبلغ ({currLabel})</TableHead>
                        <TableHead>وضعیت</TableHead>
                        <TableHead className="text-center">عملیات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInstallments.map((inst) => {
                        const isOverdue = inst.status === 'OVERDUE' || (inst.status === 'PENDING' && inst.dueDateJalali < todayJalali);
                        return (
                          <TableRow key={inst.id}>
                            <TableCell className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {inst.installmentCode}
                            </TableCell>
                            <TableCell>
                              <Badge variant={inst.direction === 'PAYABLE' ? 'amber' : 'blue'} size="sm">
                                {inst.direction === 'PAYABLE' ? 'پرداختی' : 'دریافتی'}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                              {inst.titleFa}
                            </TableCell>
                            <TableCell className="text-slate-700 dark:text-slate-300 font-medium">
                              {inst.partyNameFa}
                            </TableCell>
                            <TableCell className="font-mono">
                              {inst.installmentNumber} از {inst.totalInstallments}
                            </TableCell>
                            <TableCell className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
                              {inst.dueDateJalali}
                            </TableCell>
                            <TableCell className="font-mono font-black text-slate-900 dark:text-slate-100">
                              {irrToDisplayAmount(inst.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  inst.status === 'PAID'
                                    ? 'success'
                                    : isOverdue
                                    ? 'danger'
                                    : 'warning'
                                }
                                size="sm"
                              >
                                {inst.status === 'PAID'
                                  ? 'تسویه‌شده'
                                  : isOverdue
                                  ? 'سررسید گذشته (معوق)'
                                  : 'در انتظار سررسید'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                {inst.status !== 'PAID' && (
                                  <Button
                                    type="button"
                                    variant="success"
                                    size="sm"
                                    className="h-7 px-2.5 text-xs"
                                    onClick={() => handleOpenPayInstallmentModal(inst)}
                                  >
                                    تسویه قسط
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  onClick={() => handleDeleteInstallment(inst)}
                                  title="حذف قسط"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInstallments.map((inst) => {
                    const isOverdue = inst.status === 'OVERDUE' || (inst.status === 'PENDING' && inst.dueDateJalali < todayJalali);
                    return (
                      <div key={inst.id} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
                            {inst.installmentCode}
                          </span>
                          <div className="flex items-center gap-1">
                            <Badge variant={inst.direction === 'PAYABLE' ? 'amber' : 'blue'} size="sm">
                              {inst.direction === 'PAYABLE' ? 'پرداختی' : 'دریافتی'}
                            </Badge>
                            <Badge
                              variant={
                                inst.status === 'PAID'
                                  ? 'success'
                                  : isOverdue
                                  ? 'danger'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {inst.status === 'PAID'
                                ? 'تسویه‌شده'
                                : isOverdue
                                ? 'معوق'
                                : 'در انتظار'}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {inst.titleFa}
                          </span>
                          <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                            {formatIrrDisplay(inst.amountIrr, displayCurrency)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                          <span>سررسید: {inst.dueDateJalali}</span>
                          <span>قسط {inst.installmentNumber} از {inst.totalInstallments}</span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                          {inst.status !== 'PAID' && (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              className="flex-1 text-xs"
                              onClick={() => handleOpenPayInstallmentModal(inst)}
                            >
                              تسویه قسط
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                            onClick={() => handleDeleteInstallment(inst)}
                            title="حذف قسط"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* SUBTAB 5: OPERATIONAL EXPENSES (هزینه‌های جاری)                        */}
      {/* --------------------------------------------------------------------- */}
      {activeSubTab === 'EXPENSES' && (
        <Card>
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                <Tag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                مدیریت هزینه‌های عملیاتی و جاری کسب‌وکار
              </CardTitle>
              <CardDescription className="text-xs">
                {operationalExpenses.length} هزینه عملیاتی ثبت‌شده
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="warning"
              size="sm"
              onClick={() => setShowNewExpenseModal(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              ثبت هزینه جدید
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            {operationalExpenses.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                هیچ هزینه جاری ثبت نشده است.
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>کد هزینه</TableHead>
                        <TableHead>سرفصل هزینه</TableHead>
                        <TableHead>شرح کامل هزینه</TableHead>
                        <TableHead>تاریخ پرداخت</TableHead>
                        <TableHead>منبع پرداخت</TableHead>
                        <TableHead>مبلغ ({currLabel})</TableHead>
                        <TableHead className="text-center">عملیات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {operationalExpenses.map((exp) => (
                        <TableRow key={exp.id}>
                          <TableCell className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {exp.expenseCode}
                          </TableCell>
                          <TableCell>
                            <Badge variant="amber" size="sm">
                              {exp.categoryFa}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-slate-800 dark:text-slate-200">
                            {exp.titleFa}
                          </TableCell>
                          <TableCell className="font-mono text-slate-500 text-xs">
                            {exp.dateJalali}
                          </TableCell>
                          <TableCell className="text-slate-600 dark:text-slate-300">
                            {exp.sourceBankOrCash}
                          </TableCell>
                          <TableCell className="font-mono font-black text-slate-900 dark:text-slate-100">
                            {irrToDisplayAmount(exp.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </TableCell>
                          <TableCell className="text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              onClick={() => handleDeleteExpense(exp)}
                              title="حذف هزینه و بازگرداندن موجودی"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {operationalExpenses.map((exp) => (
                    <div key={exp.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
                          {exp.expenseCode}
                        </span>
                        <Badge variant="amber" size="sm">
                          {exp.categoryFa}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {exp.titleFa}
                        </span>
                        <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                          {formatIrrDisplay(exp.amountIrr, displayCurrency)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span>{exp.dateJalali}</span>
                        <div className="flex items-center gap-2">
                          <span>{exp.sourceBankOrCash}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600"
                            onClick={() => handleDeleteExpense(exp)}
                            title="حذف هزینه"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 1: CREATE CASH BOX                                              */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewBoxModal}
        onClose={() => setShowNewBoxModal(false)}
        title={
          <span className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            تعریف صندوق نقدی / تنخواه‌گردان جدید
          </span>
        }
        subtitle="ایجاد سرفصل صندوق برای دریافت‌ها و پرداخت‌های خرد"
      >
        <form onSubmit={handleCreateCashBox} className="space-y-4">
          <Input
            label="عنوان صندوق:"
            placeholder="مثلاً: صندوق دوم فروشگاه یا تنخواه مدیر فنی"
            value={newBoxTitle}
            onChange={(e) => setNewBoxTitle(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
              مبلغ موجودی اولیه ({currLabel}):
            </label>
            <PriceInput
              value={newBoxInitialBalance}
              onChange={(val) => setNewBoxInitialBalance(val)}
              className="w-full font-bold"
              unit={currLabel}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowNewBoxModal(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmittingBox}
            >
              ثبت و ایجاد صندوق
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 2: CREATE BANK ACCOUNT                                          */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewBankModal}
        onClose={() => setShowNewBankModal(false)}
        title={
          <span className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            افتتاح و ثبت حساب بانکی جدید
          </span>
        }
        subtitle="اتصال حساب‌های بانکی و دستگاه‌های کارتخوان به سامانه"
      >
        <form onSubmit={handleCreateBankAccount} className="space-y-4">
          <Input
            label="نام بانک و شعبه:"
            placeholder="مثلاً: بانک تجارت - شعبه مرکزی"
            value={newBankName}
            onChange={(e) => setNewBankName(e.target.value)}
            required
          />

          <Input
            label="شماره حساب / شماره پایانه کارتخوان:"
            placeholder="010203040506"
            value={newBankAccountNo}
            onChange={(e) => setNewBankAccountNo(e.target.value)}
            className="font-mono"
            required
          />

          <Input
            label="شماره شبا (اختیاری):"
            placeholder="IR000000000000000000000000"
            value={newBankShaba}
            onChange={(e) => setNewBankShaba(e.target.value)}
            className="font-mono"
          />

          <div>
            <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
              موجودی اولیه ({currLabel}):
            </label>
            <PriceInput
              value={newBankInitialBalance}
              onChange={(val) => setNewBankInitialBalance(val)}
              className="w-full font-bold"
              unit={currLabel}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowNewBankModal(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmittingBank}
            >
              ثبت و اضافه حساب بانکی
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 3: CREATE TREASURY TRANSACTION (RECEIPT, PAYMENT, TRANSFER)     */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewTxModal}
        onClose={() => {
          setTxPartyDropdownOpen(false);
          setTxPartySearch('');
          setShowNewTxModal(false);
        }}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            {txType === 'RECEIPT'
              ? 'ثبت دریافت وجه (افزایش موجودی)'
              : txType === 'PAYMENT'
              ? 'ثبت پرداخت وجه (کاهش موجودی)'
              : 'ثبت انتقال بین‌حسابی'}
          </span>
        }
        subtitle="ثبت دقیق رویداد مالی با به‌روزرسانی خودکار موجودی و مانده حساب طرفین"
      >
        <form onSubmit={handleCreateTransaction} className="space-y-4">
          {/* Transaction Type Segmented Switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            <Button
              type="button"
              variant={txType === 'RECEIPT' ? 'success' : 'ghost'}
              size="sm"
              onClick={() => setTxType('RECEIPT')}
              leftIcon={<ArrowDownLeft className="w-4 h-4" />}
            >
              دریافت وجه
            </Button>
            <Button
              type="button"
              variant={txType === 'PAYMENT' ? 'danger' : 'ghost'}
              size="sm"
              onClick={() => setTxType('PAYMENT')}
              leftIcon={<ArrowUpRight className="w-4 h-4" />}
            >
              پرداخت وجه
            </Button>
            <Button
              type="button"
              variant={txType === 'TRANSFER' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setTxType('TRANSFER')}
              leftIcon={<ArrowRightLeft className="w-4 h-4" />}
            >
              انتقال بین‌حسابی
            </Button>
          </div>

          {/* Counterparty (Only for RECEIPT / PAYMENT) */}
          {txType !== 'TRANSFER' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  طرف حساب / شخص:
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setQuickMasterPartyRole(txType === 'RECEIPT' ? 'CUSTOMER' : 'SUPPLIER');
                    setQuickMasterType('PARTY');
                  }}
                  className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ شخص جدید</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  {txPartyDropdownOpen && (
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setTxPartyDropdownOpen(false)}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setTxPartyDropdownOpen((prev) => !prev)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 hover:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30 transition-colors cursor-pointer"
                  >
                    <span className="truncate text-right">
                      {selectedTxParty ? (
                        <>
                          {selectedTxParty.fullName ||
                            (selectedTxParty as { nameFa?: string }).nameFa ||
                            'بدون نام'}{' '}
                          <span className="text-slate-400 font-mono text-[11px]">
                            (
                            {selectedTxParty.partyCode ||
                              (selectedTxParty as { code?: string }).code ||
                              'کد ' + selectedTxParty.id}
                            )
                          </span>
                          {selectedTxParty.mobile ? (
                            <span className="text-slate-500 font-mono text-[11px] mr-1">
                              · {selectedTxParty.mobile}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-slate-400">جستجو و انتخاب طرف حساب...</span>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        txPartyDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {txPartyDropdownOpen && (
                    <div className="absolute top-full right-0 left-0 mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
                      <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            autoFocus
                            value={txPartySearch}
                            onChange={(e) => setTxPartySearch(e.target.value)}
                            placeholder="جستجو نام، شرکت، کد یا موبایل..."
                            className="w-full h-9 pr-8 pl-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                          />
                          {txPartySearch && (
                            <button
                              type="button"
                              onClick={() => setTxPartySearch('')}
                              className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                        {filteredTxParties.length === 0 ? (
                          <div className="px-3 py-4 text-center text-xs text-slate-400">
                            شخصی با این مشخصات یافت نشد.
                          </div>
                        ) : (
                          filteredTxParties.map((p) => {
                            const rawName =
                              p.fullName || (p as { nameFa?: string }).nameFa || 'بدون نام';
                            const code =
                              p.partyCode || (p as { code?: string }).code || 'کد ' + p.id;
                            const isSelected = p.id === txPartyId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setTxPartyId(p.id);
                                  setTxPartyDropdownOpen(false);
                                  setTxPartySearch('');
                                }}
                                className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 font-bold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="truncate font-bold">{rawName}</div>
                                  <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                                    <span>{code}</span>
                                    {p.companyTitle ? <span>· {p.companyTitle}</span> : null}
                                    {p.mobile ? <span>· {p.mobile}</span> : null}
                                  </div>
                                </div>
                                {isSelected && (
                                  <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <QuickAddButton
                  onClick={() => {
                    setQuickMasterPartyRole(txType === 'RECEIPT' ? 'CUSTOMER' : 'SUPPLIER');
                    setQuickMasterType('PARTY');
                  }}
                  title="افزودن سریع شخص جدید"
                />
              </div>
            </div>
          )}

          {/* Amount & Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
              مبلغ تراکنش ({currLabel}): <span className="text-rose-500">*</span>
            </label>
            <PriceInput
              value={txAmountTomans}
              onChange={(val) => setTxAmountTomans(val)}
              className="w-full font-black text-base text-slate-900 dark:text-slate-100"
              unit={currLabel}
              required
            />
            {/* Quick Amount Presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[500000, 1000000, 2000000, 5000000, 10000000, 50000000].map((preset) => {
                const presetVal = displayCurrency === 'IRR' ? preset * 10 : preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTxAmountTomans(presetVal)}
                    className="px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    {presetVal >= 1000000
                      ? `${(presetVal / 1000000).toLocaleString('fa-IR')} میلیون`
                      : `${(presetVal / 1000).toLocaleString('fa-IR')} هزار`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Selection logic */}
          {txType === 'TRANSFER' ? (
            /* TRANSFER: SOURCE TO TARGET */
            <div className="p-3.5 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300">
                <ArrowRightLeft className="w-4 h-4 text-blue-600" />
                مشخصات حساب مبدا و مقصد انتقال
              </div>

              {/* Source Account */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  حساب یا صندوق مبدا (کسر وجه):
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <Select
                    value={txSourceAccountType}
                    onChange={(e) => setTxSourceAccountType(e.target.value as 'CASH' | 'BANK')}
                  >
                    <option value="BANK">بانک</option>
                    <option value="CASH">صندوق</option>
                  </Select>

                  <div className="col-span-2">
                    <Select
                      value={txSourceAccountId}
                      onChange={(e) => setTxSourceAccountId(Number(e.target.value))}
                    >
                      {txSourceAccountType === 'BANK'
                        ? bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.bankNameFa} (مانده: {formatIrrDisplay(b.balanceIrr, displayCurrency)})
                            </option>
                          ))
                        : cashBoxes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.titleFa} (مانده: {formatIrrDisplay(c.balanceIrr, displayCurrency)})
                            </option>
                          ))}
                    </Select>
                  </div>
                </div>
              </div>

              {/* Visual Flow Arrow */}
              <div className="flex items-center justify-center text-blue-600 py-0.5">
                <ArrowDownLeft className="w-5 h-5 animate-bounce" />
              </div>

              {/* Target Account */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  حساب یا صندوق مقصد (واریز وجه):
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <Select
                    value={txTargetAccountType}
                    onChange={(e) => setTxTargetAccountType(e.target.value as 'CASH' | 'BANK')}
                  >
                    <option value="BANK">بانک</option>
                    <option value="CASH">صندوق</option>
                  </Select>

                  <div className="col-span-2">
                    <Select
                      value={txTargetAccountId}
                      onChange={(e) => setTxTargetAccountId(Number(e.target.value))}
                    >
                      {txTargetAccountType === 'BANK'
                        ? bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.bankNameFa} (مانده: {formatIrrDisplay(b.balanceIrr, displayCurrency)})
                            </option>
                          ))
                        : cashBoxes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.titleFa} (مانده: {formatIrrDisplay(c.balanceIrr, displayCurrency)})
                            </option>
                          ))}
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          ) : txPaymentMethod === 'CHEQUE' ? (
            /* CHEQUE: Zero bank balance check, saved directly to Cheques ledger */
            <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl space-y-3">
              <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                چک صیادی بدون بررسی موجودی بانک ثبت می‌شود و به‌طور خودکار در لیست «چک‌های صیادی» ({txType === 'RECEIPT' ? 'دریافتی' : 'پرداختی'}) قرار می‌گیرد.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <JalaliDatePicker
                  label="تاریخ سررسید چک:"
                  value={txChequeDueDate}
                  onChange={(val) => setTxChequeDueDate(val)}
                />
                <Input
                  label="نام بانک (اختیاری):"
                  placeholder="مثلاً: بانک ملت"
                  value={txChequeBankName}
                  onChange={(e) => setTxChequeBankName(e.target.value)}
                />
                <Input
                  label="شماره حساب (اختیاری):"
                  placeholder="مثلاً: 1234567890"
                  value={txChequeAccountNo}
                  onChange={(e) => setTxChequeAccountNo(e.target.value)}
                  className="font-mono"
                />
                <Input
                  label="شماره صیادی (اختیاری):"
                  placeholder="خودکار در صورت خالی بودن"
                  value={txChequeNo}
                  onChange={(e) => setTxChequeNo(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
          ) : (
            /* RECEIPT / PAYMENT: SINGLE ACCOUNT SELECTION */
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  {txType === 'RECEIPT' ? 'واریز به حساب / صندوق مقصد:' : 'برداشت از حساب / صندوق مبدا:'}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setQuickMasterType(txSourceAccountType === 'BANK' ? 'BANK_ACCOUNT' : 'CASH_BOX')
                  }
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{txSourceAccountType === 'BANK' ? '+ بانک جدید' : '+ صندوق جدید'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Select
                  value={txSourceAccountType}
                  onChange={(e) => setTxSourceAccountType(e.target.value as 'CASH' | 'BANK')}
                >
                  <option value="BANK">حساب بانکی</option>
                  <option value="CASH">صندوق نقدی</option>
                </Select>

                <div className="col-span-2">
                  <Select
                    value={txSourceAccountId}
                    onChange={(e) => setTxSourceAccountId(Number(e.target.value))}
                  >
                    {txSourceAccountType === 'BANK'
                      ? bankAccounts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.bankNameFa} (مانده: {formatIrrDisplay(b.balanceIrr, displayCurrency)})
                          </option>
                        ))
                      : cashBoxes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.titleFa} (مانده: {formatIrrDisplay(c.balanceIrr, displayCurrency)})
                          </option>
                        ))}
                  </Select>
                </div>
              </div>
            </div>
          )}

          {/* Date, Payment Method & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <JalaliDatePicker
              label="تاریخ ثبت / پرداخت:"
              value={txDateJalali}
              onChange={(val) => setTxDateJalali(val)}
            />

            <Select
              label="روش پرداخت / تسویه:"
              value={txPaymentMethod}
              onChange={(e) =>
                setTxPaymentMethod(e.target.value as 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')
              }
            >
              <option value="POS">کارتخوان بانکی (POS)</option>
              <option value="CASH">نقدی</option>
              <option value="BANK_TRANSFER">حواله پایا / ساتنا / کارت به کارت</option>
              <option value="CHEQUE">چک صیادی</option>
            </Select>

            <Input
              label="توضیحات و بابت رویداد:"
              placeholder="مثلاً: تسویه فاکتور فروش"
              value={txNotes}
              onChange={(e) => setTxNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTxPartyDropdownOpen(false);
                setTxPartySearch('');
                setShowNewTxModal(false);
              }}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant={txType === 'RECEIPT' ? 'success' : txType === 'PAYMENT' ? 'danger' : 'primary'}
              size="sm"
              isLoading={isSubmittingTx}
            >
              {txType === 'RECEIPT'
                ? 'ثبت دریافت وجه'
                : txType === 'PAYMENT'
                ? 'ثبت پرداخت وجه'
                : 'ثبت نهایی انتقال وجه'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 4: CREATE CHEQUE                                                */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewChequeModal}
        onClose={() => setShowNewChequeModal(false)}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            ثبت چک صیادی دریافتی / پرداختی جدید
          </span>
        }
        subtitle="ثبت اسناد تجاری با شماره صیادی ۱۶ رقمی و سررسید مشخص"
      >
        <form onSubmit={handleCreateCheque} className="space-y-4">
          {/* Cheque Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            <Button
              type="button"
              variant={chequeType === 'INBOUND' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setChequeType('INBOUND')}
            >
              چک دریافتی (از مشتری)
            </Button>
            <Button
              type="button"
              variant={chequeType === 'OUTBOUND' ? 'warning' : 'ghost'}
              size="sm"
              onClick={() => setChequeType('OUTBOUND')}
            >
              چک پرداختی (به تأمین‌کننده)
            </Button>
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
            ثبت چک صیادی نیازی به بررسی موجودی بانک ندارد و بلافاصله روی مانده حساب طرف حساب و فاکتورهای باز اعمال می‌شود.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                مبلغ چک ({currLabel}): <span className="text-rose-500">*</span>
              </label>
              <PriceInput
                value={chequeAmountTomans}
                onChange={(val) => setChequeAmountTomans(val)}
                className="w-full font-black text-indigo-900 dark:text-indigo-300"
                unit={currLabel}
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  طرف حساب:
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setQuickMasterPartyRole(chequeType === 'INBOUND' ? 'CUSTOMER' : 'SUPPLIER');
                    setQuickMasterType('PARTY');
                  }}
                  className="text-xs text-emerald-600 dark:text-emerald-400 font-bold"
                >
                  + شخص جدید
                </button>
              </div>
              <Select
                value={chequePartyId}
                onChange={(e) => setChequePartyId(Number(e.target.value))}
              >
                {parties.map((p) => {
                  const rawName = p.fullName || (p as { nameFa?: string }).nameFa || 'بدون نام';
                  const code = p.partyCode || (p as { code?: string }).code || 'کد ' + p.id;
                  return (
                    <option key={p.id} value={p.id}>
                      {rawName} ({code})
                    </option>
                  );
                })}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <JalaliDatePicker
              label="تاریخ پرداخت / صدور چک:"
              value={chequeIssueDate}
              onChange={(val) => setChequeIssueDate(val)}
            />
            <JalaliDatePicker
              label="تاریخ سررسید چک:"
              value={chequeDueDate}
              onChange={(val) => setChequeDueDate(val)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="نام بانک (اختیاری):"
              placeholder="مثلاً: بانک ملت"
              value={chequeBankName}
              onChange={(e) => setChequeBankName(e.target.value)}
            />

            <Input
              label="شماره حساب (اختیاری):"
              placeholder="مثلاً: 1234567890"
              value={chequeAccountNumber}
              onChange={(e) => setChequeAccountNumber(e.target.value)}
              className="font-mono text-center"
            />

            <Input
              label="شماره صیادی (اختیاری):"
              placeholder="خودکار در صورت خالی بودن"
              value={chequeNo}
              onChange={(e) => setChequeNo(e.target.value)}
              className="font-mono text-center tracking-wide"
            />
          </div>

          <Input
            label="توضیحات و بابت چک (اختیاری):"
            placeholder="مثلاً: بابت تسویه فاکتور خرید یا تضمین قرارداد"
            value={chequeNotes}
            onChange={(e) => setChequeNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowNewChequeModal(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmittingCheque}
            >
              ثبت نهایی چک در دفتر
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 5: CREATE OPERATIONAL EXPENSE                                   */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewExpenseModal}
        onClose={() => setShowNewExpenseModal(false)}
        title={
          <span className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            ثبت هزینه عملیاتی / جاری جدید
          </span>
        }
        subtitle="ثبت هزینه‌های دوره‌ای و کسر آنی از موجودی صندوق یا حساب"
      >
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <Select
            label="سرفصل هزینه:"
            value={expenseCategory}
            onChange={(e) => setExpenseCategory(e.target.value)}
          >
            <option value="اجاره">اجاره دفتر و فروشگاه</option>
            <option value="قبوض">قبوض آب، برق، گاز و اینترنت</option>
            <option value="حقوق و دستمزد">حقوق، مزایا و دستمزد پرسنل</option>
            <option value="بازاریابی">بازاریابی و تبلیغات</option>
            <option value="ملزومات">ملزومات اداری و مصرفی</option>
            <option value="سایر">سایر هزینه‌های متفرقه</option>
          </Select>

          <Input
            label="عنوان و شرح کامل هزینه:"
            placeholder="مثلاً: اجاره فروردین‌ماه دفتر مرکزی"
            value={expenseTitle}
            onChange={(e) => setExpenseTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                مبلغ هزینه ({currLabel}):
              </label>
              <PriceInput
                value={expenseAmountTomans}
                onChange={(val) => setExpenseAmountTomans(val)}
                className="w-full font-black text-amber-900 dark:text-amber-400"
                unit={currLabel}
                required
              />
            </div>

            <Select
              label="روش پرداخت / منبع کسر:"
              value={expensePaymentMethod}
              onChange={(e) =>
                setExpensePaymentMethod(e.target.value as 'CASH' | 'BANK_TRANSFER' | 'POS')
              }
            >
              <option value="CASH">نقدی از صندوق</option>
              <option value="BANK_TRANSFER">حواله پایا / کارت به کارت</option>
              <option value="POS">کارتخوان متصل به بانک</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <JalaliDatePicker
              label="تاریخ هزینه:"
              value={expenseDateJalali}
              onChange={(val) => setExpenseDateJalali(val)}
            />
            <Input
              label="توضیحات تکمیلی:"
              placeholder="یادداشت‌های اضافی بابت این سند هزینه"
              value={expenseNotes}
              onChange={(e) => setExpenseNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowNewExpenseModal(false)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="warning"
              size="sm"
              isLoading={isSubmittingExpense}
            >
              ثبت هزینه و کسر از خزانه
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 6: EDIT TRANSACTION MODAL                                       */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={editingTransaction !== null}
        onClose={() => setEditingTransaction(null)}
        title={
          <span className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            ویرایش تراکنش مالی {editingTransaction?.txNumber}
          </span>
        }
        subtitle="اصلاح مبالغ، طرف حساب و توضیحات رویداد مالی ثبت‌شده"
      >
        <form onSubmit={handleUpdateTransaction} className="space-y-4">
          {editingTransaction && (
            <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400 font-semibold">نوع رویداد مالی:</span>
              <Badge
                variant={
                  editingTransaction.txType === 'RECEIPT'
                    ? 'success'
                    : editingTransaction.txType === 'PAYMENT' || editingTransaction.txType === 'EXPENSE'
                    ? 'danger'
                    : 'info'
                }
                size="sm"
              >
                {editingTransaction.txType === 'RECEIPT'
                  ? 'دریافت وجه (افزایش خزانه)'
                  : editingTransaction.txType === 'PAYMENT'
                  ? 'پرداخت وجه (کاهش خزانه)'
                  : editingTransaction.txType === 'EXPENSE'
                  ? 'هزینه عملیاتی'
                  : 'انتقال بین‌حسابی'}
              </Badge>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                مبلغ اصلاح‌شده ({currLabel}): <span className="text-rose-500">*</span>
              </label>
              <PriceInput
                value={editAmountToman}
                onChange={(val) => setEditAmountToman(val)}
                className="w-full font-bold"
                unit={currLabel}
                required
                min={1}
              />
            </div>

            <JalaliDatePicker
              label="تاریخ ثبت (شمسی):"
              value={editDateJalali}
              onChange={(val) => setEditDateJalali(val)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="طرف حساب مرتبط:"
              value={editPartyId || ''}
              onChange={(e) => setEditPartyId(e.target.value ? Number(e.target.value) : undefined)}
            >
              <option value="">بدون طرف حساب (عمومی / متفرقه)</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName || (p as { nameFa?: string }).nameFa} ({p.partyCode || (p as { code?: string }).code || 'کد ' + p.id})
                </option>
              ))}
            </Select>

            <Select
              label="روش پرداخت / تسویه:"
              value={editPaymentMethod}
              onChange={(e) =>
                setEditPaymentMethod(e.target.value as 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')
              }
            >
              <option value="POS">کارتخوان متصل به بانک</option>
              <option value="CASH">نقدی (صندوق)</option>
              <option value="BANK_TRANSFER">حواله پایا / کارت به کارت / ساتنا</option>
              <option value="CHEQUE">چک صیادی</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
              توضیحات و بابت:
            </label>
            <textarea
              rows={3}
              value={editNotesFa}
              onChange={(e) => setEditNotesFa(e.target.value)}
              placeholder="شرح کامل علت اصلاح یا جزئیات تراکنش..."
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 rounded-xl text-xs focus-ring"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingTransaction(null)}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isUpdatingTx}
            >
              ذخیره و ثبت اصلاحات
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 7: VIEW CHEQUE DETAILS                                          */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={viewingCheque !== null}
        onClose={() => setViewingCheque(null)}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            جزئیات چک صیادی {viewingCheque?.chequeNumber}
          </span>
        }
        subtitle="مشاهده کامل مشخصات سند تجاری، مبلغ به حروف و اقدامات سریع"
      >
        {viewingCheque && (
          <div className="space-y-4 text-xs dir-rtl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700">
              <div>
                <div className="text-[11px] text-slate-500">شماره صیادی / چک:</div>
                <div className="font-mono font-black text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                  {viewingCheque.chequeNumber}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">نوع چک و وضعیت:</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Badge variant={viewingCheque.chequeType === 'INBOUND' ? 'blue' : 'amber'} size="sm">
                    {viewingCheque.chequeType === 'INBOUND' ? 'دریافتی از مشتری' : 'پرداختی به تأمین‌کننده'}
                  </Badge>
                  <Badge
                    variant={
                      viewingCheque.status === 'CLEARED'
                        ? 'success'
                        : viewingCheque.status === 'BOUNCED'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {viewingCheque.status === 'CLEARED'
                      ? 'وصول / پاس شده'
                      : viewingCheque.status === 'BOUNCED'
                      ? 'برگشت خورده'
                      : viewingCheque.status === 'DEPOSITED'
                      ? 'واگذار به بانک'
                      : 'در نزد صندوق'}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">طرف حساب:</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{viewingCheque.partyNameFa}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">بانک و شماره حساب:</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {viewingCheque.bankNameFa || 'ثبت‌نشده'}
                  {viewingCheque.branchNameFa ? ` (${viewingCheque.branchNameFa})` : ''}
                  {viewingCheque.accountNumber ? ` · حساب ${viewingCheque.accountNumber}` : ''}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">تاریخ صدور / پرداخت:</div>
                <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {viewingCheque.issueDateJalali}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">تاریخ سررسید:</div>
                <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400 mt-0.5">
                  {viewingCheque.dueDateJalali}
                </div>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-500">مبلغ چک:</div>
                <div className="font-mono font-black text-lg text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatIrrDisplay(viewingCheque.amountIrr, displayCurrency)}
                  <span className="text-xs font-normal text-slate-500 mr-2">
                    ({Number(viewingCheque.amountIrr || 0).toLocaleString('fa-IR')} ریال)
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  به حروف: {numberToWordsPersian(Math.round(Number(viewingCheque.amountIrr) || 0))} ریال تمام
                </div>
              </div>
              {viewingCheque.notesFa && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] text-slate-500">بابت / توضیحات:</div>
                  <div className="text-slate-800 dark:text-slate-200 mt-0.5">{viewingCheque.notesFa}</div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const chq = viewingCheque;
                    setViewingCheque(null);
                    setPrintingCheque(chq);
                  }}
                  leftIcon={<Printer className="w-4 h-4" />}
                >
                  چاپ روی چک
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const chq = viewingCheque;
                    setViewingCheque(null);
                    handleOpenEditChequeModal(chq);
                  }}
                  leftIcon={<Pencil className="w-4 h-4" />}
                >
                  ویرایش چک
                </Button>
              </div>
              <Button type="button" variant="primary" size="sm" onClick={() => setViewingCheque(null)}>
                بستن
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 8: EDIT CHEQUE MODAL                                            */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={editingCheque !== null}
        onClose={() => setEditingCheque(null)}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            ویرایش چک صیادی {editingCheque?.chequeNumber}
          </span>
        }
        subtitle="تمام تغییرات بلافاصله در حساب طرف مقابل و مانده فاکتورهای مرتبط همگام‌سازی می‌شوند"
      >
        <form onSubmit={handleUpdateCheque} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            <Button
              type="button"
              variant={editChqType === 'INBOUND' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setEditChqType('INBOUND')}
            >
              چک دریافتی (از مشتری)
            </Button>
            <Button
              type="button"
              variant={editChqType === 'OUTBOUND' ? 'warning' : 'ghost'}
              size="sm"
              onClick={() => setEditChqType('OUTBOUND')}
            >
              چک پرداختی (به تأمین‌کننده)
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                مبلغ چک ({currLabel}): <span className="text-rose-500">*</span>
              </label>
              <PriceInput
                value={editChqAmountDisplay}
                onChange={(val) => setEditChqAmountDisplay(val)}
                className="w-full font-black"
                unit={currLabel}
                required
              />
            </div>
            <Select
              label="طرف حساب:"
              value={editChqPartyId}
              onChange={(e) => setEditChqPartyId(Number(e.target.value))}
            >
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName || (p as { nameFa?: string }).nameFa} ({p.partyCode || p.id})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <JalaliDatePicker
              label="تاریخ صدور / پرداخت:"
              value={editChqIssueDate}
              onChange={(val) => setEditChqIssueDate(val)}
            />
            <JalaliDatePicker
              label="تاریخ سررسید:"
              value={editChqDueDate}
              onChange={(val) => setEditChqDueDate(val)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="نام بانک (اختیاری):"
              value={editChqBankName}
              onChange={(e) => setEditChqBankName(e.target.value)}
            />
            <Input
              label="شماره حساب (اختیاری):"
              value={editChqAccountNumber}
              onChange={(e) => setEditChqAccountNumber(e.target.value)}
              className="font-mono text-center"
            />
            <Input
              label="شماره صیادی (اختیاری):"
              value={editChqNumber}
              onChange={(e) => setEditChqNumber(e.target.value)}
              className="font-mono text-center"
            />
          </div>

          <Input
            label="توضیحات و بابت چک (اختیاری):"
            value={editChqNotes}
            onChange={(e) => setEditChqNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingCheque(null)}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isUpdatingCheque}>
              ذخیره تغییرات چک
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 9: PRINT ON CHEQUE OVERLAY                                      */}
      {/* --------------------------------------------------------------------- */}
      <ChequePrintModal
        cheque={printingCheque}
        onClose={() => setPrintingCheque(null)}
        companyName={foundationData.settings?.companyName}
      />

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 10: CREATE INSTALLMENT PLAN                                     */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={showNewInstallmentModal}
        onClose={() => setShowNewInstallmentModal(false)}
        size="lg"
        title={
          <span className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            تعریف طرح اقساطی جدید
          </span>
        }
        subtitle="تقسیم خودکار مبلغ کل به اقساط ماهانه دریافتی یا پرداختی"
      >
        <form onSubmit={handleCreateInstallmentPlan} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            <Button
              type="button"
              variant={instDirection === 'RECEIVABLE' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setInstDirection('RECEIVABLE')}
            >
              دریافتی (از مشتری)
            </Button>
            <Button
              type="button"
              variant={instDirection === 'PAYABLE' ? 'warning' : 'ghost'}
              size="sm"
              onClick={() => setInstDirection('PAYABLE')}
            >
              پرداختی (به تأمین‌کننده)
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="طرف حساب:"
              value={instPartyId}
              onChange={(e) => setInstPartyId(Number(e.target.value))}
            >
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName || (p as { nameFa?: string }).nameFa} ({p.partyCode || p.id})
                </option>
              ))}
            </Select>
            <Input
              label="عنوان طرح اقساطی:"
              placeholder="مثلاً: فروش اقساطی پروژه دوربین"
              value={instTitle}
              onChange={(e) => setInstTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                مبلغ کل ({currLabel}): <span className="text-rose-500">*</span>
              </label>
              <PriceInput
                value={instTotalDisplay}
                onChange={(val) => setInstTotalDisplay(val)}
                className="w-full font-black"
                unit={currLabel}
                required
              />
            </div>
            <Input
              type="number"
              label="تعداد اقساط:"
              min={1}
              max={60}
              value={instCount}
              onChange={(e) => setInstCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
              className="font-mono text-center"
            />
            <JalaliDatePicker
              label="سررسید قسط اول:"
              value={instFirstDueDate}
              onChange={(val) => setInstFirstDueDate(val)}
            />
          </div>

          {instTotalDisplay > 0 && instCount > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              مبلغ هر قسط تقریبی:{' '}
              <strong className="font-mono text-indigo-700 dark:text-indigo-400">
                {Math.round(instTotalDisplay / instCount).toLocaleString('fa-IR')} {currLabel}
              </strong>
            </div>
          )}

          <Input
            label="توضیحات (اختیاری):"
            value={instNotes}
            onChange={(e) => setInstNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowNewInstallmentModal(false)}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmittingInst}>
              ثبت طرح اقساطی
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* MODAL 11: PAY INSTALLMENT                                             */}
      {/* --------------------------------------------------------------------- */}
      <Modal
        isOpen={payingInstallment !== null}
        onClose={() => setPayingInstallment(null)}
        title={
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            تسویه قسط {payingInstallment?.installmentCode}
          </span>
        }
        subtitle={
          payingInstallment
            ? `${payingInstallment.titleFa} — مبلغ: ${formatIrrDisplay(payingInstallment.amountIrr, displayCurrency)}`
            : ''
        }
      >
        <form onSubmit={handleConfirmPayInstallment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <JalaliDatePicker
              label="تاریخ تسویه قسط:"
              value={payInstDate}
              onChange={(val) => setPayInstDate(val)}
            />
            <Select
              label="روش پرداخت / دریافت:"
              value={payInstMethod}
              onChange={(e) => setPayInstMethod(e.target.value as 'POS' | 'CASH' | 'BANK_TRANSFER')}
            >
              <option value="POS">کارتخوان بانکی (POS)</option>
              <option value="BANK_TRANSFER">حواله بانکی / کارت به کارت</option>
              <option value="CASH">نقدی (صندوق)</option>
            </Select>
          </div>

          {payInstMethod === 'CASH' ? (
            <Select
              label={payingInstallment?.direction === 'PAYABLE' ? 'صندوق مبدا پرداخت:' : 'صندوق مقصد دریافت:'}
              value={payInstCashId}
              onChange={(e) => setPayInstCashId(Number(e.target.value))}
            >
              {cashBoxes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleFa} (مانده: {formatIrrDisplay(c.balanceIrr, displayCurrency)})
                </option>
              ))}
            </Select>
          ) : (
            <Select
              label={payingInstallment?.direction === 'PAYABLE' ? 'حساب بانکی مبدا پرداخت:' : 'حساب بانکی مقصد دریافت:'}
              value={payInstBankId}
              onChange={(e) => setPayInstBankId(Number(e.target.value))}
            >
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankNameFa} (مانده: {formatIrrDisplay(b.balanceIrr, displayCurrency)})
                </option>
              ))}
            </Select>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setPayingInstallment(null)}>
              انصراف
            </Button>
            <Button type="submit" variant="success" size="sm" isLoading={isPayingInst}>
              ثبت تسویه نهایی قسط
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------------------------------------------------- */}
      {/* QUICK MASTER CREATION MODAL                                           */}
      {/* --------------------------------------------------------------------- */}
      <QuickMasterModal
        isOpen={quickMasterType !== null}
        onClose={() => setQuickMasterType(null)}
        type={quickMasterType || 'PARTY'}
        defaultPartyRole={quickMasterPartyRole}
        displayCurrency={displayCurrency}
        onSuccess={(result) => {
          if (result.type === 'PARTY') {
            setTxPartyId(result.id);
            setTxPartySearch('');
            setTxPartyDropdownOpen(false);
            setChequePartyId(result.id);
          } else if (result.type === 'BANK_ACCOUNT') {
            setTxSourceAccountType('BANK');
            setTxSourceAccountId(result.id);
            setChequeBankName(result.entity?.bankNameFa || result.title);
          } else if (result.type === 'CASH_BOX') {
            setTxSourceAccountType('CASH');
            setTxSourceAccountId(result.id);
          }
          setFeedback({
            type: 'success',
            message: `«${result.title}» با موفقیت ثبت و بلافاصله انتخاب گردید.`,
          });
        }}
        onRefresh={onRefresh}
      />

      {/* --------------------------------------------------------------------- */}
      {/* CONFIRM DELETE MODAL                                                  */}
      {/* --------------------------------------------------------------------- */}
      <ConfirmDeleteModal
        isOpen={deleteTarget !== null}
        title={deleteTarget?.title || 'تایید حذف'}
        message={deleteTarget?.message || ''}
        details={deleteTarget?.details}
        errorMessage={deleteError}
        confirmText="حذف قطعی"
        cancelText="انصراف"
        isLoading={isDeleting}
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />

      <BankReconciliationModal
        isOpen={showBankReconciliation}
        onClose={() => setShowBankReconciliation(false)}
        foundationData={foundationData}
        displayCurrency={displayCurrency}
      />
    </div>
  );
};
