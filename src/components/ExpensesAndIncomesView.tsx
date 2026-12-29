import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Plus,
  Search,
  Printer,
  Download,
  X,
  FileSpreadsheet,
  Calendar,
  Wallet,
  Building2,
  Tag,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Eye,
  Pencil,
  CreditCard,
  FileCheck2,
  Clock,
  Banknote,
  BarChart3,
  Users,
  Filter,
  RotateCcw,
} from 'lucide-react';
import {
  OperationalExpenseRecord,
  OperationalIncomeRecord,
  BankAccountRecord,
  CashBoxRecord,
  PartyRecord,
  ExpensePaymentMethod,
} from '../types/foundation';
import { exportToExcel, exportToPdf } from '../utils/exportUtils';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CollapsibleReportSummary, FeedbackDialog, JalaliDatePicker } from './ui';
import { apiFetch } from '../utils/apiClient';
import { getTodayJalali, normalizeJalaliDateString } from '../utils/jalaliDate';
import { formatWithCommas, parseNumberFromCommas } from '../utils/numberFormat';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  formatCounterUnitEquivalent,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../utils/currencyUtils';

export interface ExpensesAndIncomesViewProps {
  expenses: OperationalExpenseRecord[];
  incomes: OperationalIncomeRecord[];
  bankAccounts: BankAccountRecord[];
  cashBoxes: CashBoxRecord[];
  parties?: PartyRecord[];
  displayCurrency?: DisplayCurrencyMode;
  onRefresh: () => void | Promise<void>;
  onOpenProfitLoss?: () => void;
  defaultTab?: 'REPORT' | 'EXPENSES' | 'INCOMES';
}

const EXPENSE_CATEGORIES = [
  'اجاره',
  'آب، برق، گاز و تلفن',
  'اینترنت و مخابرات',
  'حقوق و دستمزد',
  'حمل و نقل و پیک',
  'ملزومات مصرفی و اداری',
  'تعمیرات و نگهداری',
  'تبلیغات و بازاریابی',
  'پذیرایی و آبدارخانه',
  'بیمه و مالیات',
  'کارمزد بانکی',
  'سایر هزینه‌ها',
];

const INCOME_CATEGORIES = [
  'درآمدهای عملیاتی',
  'سود سپرده بانکی',
  'کمیسیون و پورسانت',
  'درآمد اجاره',
  'درآمد خدمات جانبی',
  'فروش ضایعات و اقلام مازاد',
  'تخفیفات خرید',
  'سایر درآمدها',
];

const PAYMENT_METHOD_OPTIONS: Array<{
  value: ExpensePaymentMethod;
  label: string;
  shortLabel: string;
  badgeClass: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'CASH',
    label: 'نقدی / صندوق',
    shortLabel: 'نقدی',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    icon: Banknote,
  },
  {
    value: 'BANK_TRANSFER',
    label: 'حواله بانکی',
    shortLabel: 'حواله',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    icon: Building2,
  },
  {
    value: 'POS',
    label: 'کارتخوان / کارت‌به‌کارت',
    shortLabel: 'کارتخوان',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    icon: CreditCard,
  },
  {
    value: 'CHEQUE',
    label: 'چک صیادی',
    shortLabel: 'چک',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    icon: FileCheck2,
  },
  {
    value: 'CREDIT',
    label: 'نسیه (پرداخت/دریافت نشده)',
    shortLabel: 'نسیه',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    icon: Clock,
  },
];

function getMethodMeta(method?: string) {
  return (
    PAYMENT_METHOD_OPTIONS.find((m) => m.value === method) || PAYMENT_METHOD_OPTIONS[0]
  );
}

function normDateForCompare(d?: string | null): string {
  if (!d) return '';
  return normalizeJalaliDateString(d) || d.trim();
}

interface UnifiedRow {
  rowKey: string;
  kind: 'EXPENSE' | 'INCOME';
  id: number;
  code: string;
  titleFa: string;
  categoryFa: string;
  amountIrr: number;
  dateJalali: string;
  method: ExpensePaymentMethod;
  accountLabel: string;
  partyNameFa?: string;
  trackingReference?: string;
  chequeDueDateJalali?: string;
  notesFa?: string;
  rawExpense?: OperationalExpenseRecord;
  rawIncome?: OperationalIncomeRecord;
}

export function ExpensesAndIncomesView({
  expenses,
  incomes,
  bankAccounts,
  cashBoxes,
  parties = [],
  displayCurrency = 'IRT',
  onRefresh,
  onOpenProfitLoss,
  defaultTab = 'REPORT',
}: ExpensesAndIncomesViewProps) {
  const currLabel = getCurrencyLabel(displayCurrency);
  const fmtAmt = (irr: number | null | undefined) =>
    irrToDisplayAmount(irr || 0, displayCurrency).toLocaleString('fa-IR');
  const [activeTab, setActiveTab] = useState<'REPORT' | 'EXPENSES' | 'INCOMES'>(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedMethod, setSelectedMethod] = useState<string>('ALL');
  const [selectedKind, setSelectedKind] = useState<'ALL' | 'EXPENSE' | 'INCOME'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [editingIncomeId, setEditingIncomeId] = useState<number | null>(null);
  const [viewingRow, setViewingRow] = useState<UnifiedRow | null>(null);

  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'EXPENSE' | 'INCOME';
    title: string;
    message: string;
    details: string;
    id: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const defaultCashBox = cashBoxes[0];
  const defaultBank = bankAccounts[0];

  const makeBlankExpenseForm = () => ({
    titleFa: '',
    categoryFa: 'اجاره',
    amountIrr: '',
    dateJalali: getTodayJalali(),
    paymentMethod: 'CASH' as ExpensePaymentMethod,
    sourceCashBoxId: defaultCashBox ? String(defaultCashBox.id) : '',
    sourceBankAccountId: defaultBank ? String(defaultBank.id) : '',
    partyId: '',
    trackingReference: '',
    chequeDueDateJalali: getTodayJalali(),
    notesFa: '',
  });

  const makeBlankIncomeForm = () => ({
    titleFa: '',
    categoryFa: 'درآمدهای عملیاتی',
    amountIrr: '',
    dateJalali: getTodayJalali(),
    receiptMethod: 'BANK_TRANSFER' as ExpensePaymentMethod,
    targetCashBoxId: defaultCashBox ? String(defaultCashBox.id) : '',
    targetBankAccountId: defaultBank ? String(defaultBank.id) : '',
    partyId: '',
    trackingReference: '',
    chequeDueDateJalali: getTodayJalali(),
    notesFa: '',
  });

  const [expenseForm, setExpenseForm] = useState(makeBlankExpenseForm);
  const [incomeForm, setIncomeForm] = useState(makeBlankIncomeForm);

  // Normalize unified rows
  const allUnifiedRows: UnifiedRow[] = useMemo(() => {
    const expRows: UnifiedRow[] = expenses.map((e) => ({
      rowKey: `EXP-${e.id}`,
      kind: 'EXPENSE',
      id: e.id,
      code: e.expenseCode,
      titleFa: e.titleFa,
      categoryFa: e.categoryFa,
      amountIrr: e.amountIrr || 0,
      dateJalali: normDateForCompare(e.dateJalali),
      method: (e.paymentMethod || 'CASH') as ExpensePaymentMethod,
      accountLabel: e.sourceBankOrCash || '—',
      partyNameFa: e.partyNameFa,
      trackingReference: e.trackingReference,
      chequeDueDateJalali: e.chequeDueDateJalali,
      notesFa: e.notesFa,
      rawExpense: e,
    }));

    const incRows: UnifiedRow[] = incomes.map((i) => ({
      rowKey: `INC-${i.id}`,
      kind: 'INCOME',
      id: i.id,
      code: i.incomeCode,
      titleFa: i.titleFa,
      categoryFa: i.categoryFa,
      amountIrr: i.amountIrr || 0,
      dateJalali: normDateForCompare(i.dateJalali),
      method: (i.receiptMethod || 'BANK_TRANSFER') as ExpensePaymentMethod,
      accountLabel: i.targetBankOrCash || '—',
      partyNameFa: i.partyNameFa,
      trackingReference: i.trackingReference,
      chequeDueDateJalali: i.chequeDueDateJalali,
      notesFa: i.notesFa,
      rawIncome: i,
    }));

    return [...expRows, ...incRows].sort((a, b) => {
      const dCmp = (b.dateJalali || '').localeCompare(a.dateJalali || '');
      if (dCmp !== 0) return dCmp;
      return b.id - a.id;
    });
  }, [expenses, incomes]);

  const matchesFilters = (row: UnifiedRow, ignoreKind = false) => {
    if (!ignoreKind && activeTab === 'REPORT' && selectedKind !== 'ALL' && row.kind !== selectedKind) {
      return false;
    }
    if (selectedCategory !== 'ALL' && row.categoryFa !== selectedCategory) return false;
    if (selectedMethod !== 'ALL' && row.method !== selectedMethod) return false;
    const f = normDateForCompare(fromDate);
    const t = normDateForCompare(toDate);
    if (f && row.dateJalali && row.dateJalali < f) return false;
    if (t && row.dateJalali && row.dateJalali > t) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [
        row.titleFa,
        row.code,
        row.categoryFa,
        row.accountLabel,
        row.partyNameFa || '',
        row.trackingReference || '',
        row.notesFa || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredReportRows = useMemo(
    () => allUnifiedRows.filter((r) => matchesFilters(r, false)),
    [allUnifiedRows, activeTab, selectedKind, selectedCategory, selectedMethod, fromDate, toDate, searchQuery]
  );

  const filteredExpenses = useMemo(
    () => allUnifiedRows.filter((r) => r.kind === 'EXPENSE' && matchesFilters(r, true)),
    [allUnifiedRows, selectedCategory, selectedMethod, fromDate, toDate, searchQuery]
  );

  const filteredIncomes = useMemo(
    () => allUnifiedRows.filter((r) => r.kind === 'INCOME' && matchesFilters(r, true)),
    [allUnifiedRows, selectedCategory, selectedMethod, fromDate, toDate, searchQuery]
  );

  // Filtered totals for clear P&L reporting
  const totalExpenseAmt = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amountIrr, 0),
    [filteredExpenses]
  );
  const totalIncomeAmt = useMemo(
    () => filteredIncomes.reduce((sum, i) => sum + i.amountIrr, 0),
    [filteredIncomes]
  );
  const netOperatingBal = totalIncomeAmt - totalExpenseAmt;

  // Category breakdown for Report tab
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    filteredExpenses.forEach((e) => {
      map.set(e.categoryFa, (map.get(e.categoryFa) || 0) + e.amountIrr);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    filteredIncomes.forEach((i) => {
      map.set(i.categoryFa, (map.get(i.categoryFa) || 0) + i.amountIrr);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredIncomes]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    if (activeTab === 'EXPENSES' || (activeTab === 'REPORT' && selectedKind === 'EXPENSE')) {
      EXPENSE_CATEGORIES.forEach((c) => set.add(c));
      expenses.forEach((e) => set.add(e.categoryFa));
    } else if (activeTab === 'INCOMES' || (activeTab === 'REPORT' && selectedKind === 'INCOME')) {
      INCOME_CATEGORIES.forEach((c) => set.add(c));
      incomes.forEach((i) => set.add(i.categoryFa));
    } else {
      [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].forEach((c) => set.add(c));
      expenses.forEach((e) => set.add(e.categoryFa));
      incomes.forEach((i) => set.add(i.categoryFa));
    }
    return Array.from(set);
  }, [activeTab, selectedKind, expenses, incomes]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedMethod('ALL');
    setSelectedKind('ALL');
    setFromDate('');
    setToDate('');
  };

  const openNewExpense = () => {
    setEditingExpenseId(null);
    setExpenseForm(makeBlankExpenseForm());
    setIsExpenseModalOpen(true);
  };

  const openEditExpense = (e: OperationalExpenseRecord) => {
    setEditingExpenseId(e.id);
    const matchedBank =
      e.sourceBankAccountId ||
      bankAccounts.find((b) => e.sourceBankOrCash?.includes(b.bankNameFa))?.id;
    const matchedCash =
      e.sourceCashBoxId ||
      cashBoxes.find((c) => e.sourceBankOrCash?.includes(c.titleFa))?.id;
    setExpenseForm({
      titleFa: e.titleFa,
      categoryFa: e.categoryFa,
      amountIrr: formatWithCommas(irrToDisplayAmount(e.amountIrr, displayCurrency)),
      dateJalali: normDateForCompare(e.dateJalali) || getTodayJalali(),
      paymentMethod: (e.paymentMethod || 'CASH') as ExpensePaymentMethod,
      sourceCashBoxId: matchedCash ? String(matchedCash) : defaultCashBox ? String(defaultCashBox.id) : '',
      sourceBankAccountId: matchedBank ? String(matchedBank) : defaultBank ? String(defaultBank.id) : '',
      partyId: e.partyId ? String(e.partyId) : '',
      trackingReference: e.trackingReference || '',
      chequeDueDateJalali: normDateForCompare(e.chequeDueDateJalali) || getTodayJalali(),
      notesFa: e.notesFa || '',
    });
    setIsExpenseModalOpen(true);
  };

  const openNewIncome = () => {
    setEditingIncomeId(null);
    setIncomeForm(makeBlankIncomeForm());
    setIsIncomeModalOpen(true);
  };

  const openEditIncome = (i: OperationalIncomeRecord) => {
    setEditingIncomeId(i.id);
    const matchedBank =
      i.targetBankAccountId ||
      bankAccounts.find((b) => i.targetBankOrCash?.includes(b.bankNameFa))?.id;
    const matchedCash =
      i.targetCashBoxId ||
      cashBoxes.find((c) => i.targetBankOrCash?.includes(c.titleFa))?.id;
    setIncomeForm({
      titleFa: i.titleFa,
      categoryFa: i.categoryFa,
      amountIrr: formatWithCommas(irrToDisplayAmount(i.amountIrr, displayCurrency)),
      dateJalali: normDateForCompare(i.dateJalali) || getTodayJalali(),
      receiptMethod: (i.receiptMethod || 'BANK_TRANSFER') as ExpensePaymentMethod,
      targetCashBoxId: matchedCash ? String(matchedCash) : defaultCashBox ? String(defaultCashBox.id) : '',
      targetBankAccountId: matchedBank ? String(matchedBank) : defaultBank ? String(defaultBank.id) : '',
      partyId: i.partyId ? String(i.partyId) : '',
      trackingReference: i.trackingReference || '',
      chequeDueDateJalali: normDateForCompare(i.chequeDueDateJalali) || getTodayJalali(),
      notesFa: i.notesFa || '',
    });
    setIsIncomeModalOpen(true);
  };

  const handleSaveExpense = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!expenseForm.titleFa.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً عنوان هزینه را وارد نمایید.' });
      return;
    }
    const entered = parseNumberFromCommas(expenseForm.amountIrr);
    if (!entered || entered <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ هزینه باید بزرگتر از صفر باشد.' });
      return;
    }
    const amt = displayAmountToIrr(entered, displayCurrency);
    if (expenseForm.paymentMethod === 'CHEQUE' && !expenseForm.partyId) {
      setFeedback({
        type: 'error',
        message: 'برای پرداخت هزینه‌ها با چک، انتخاب طرف حساب (گیرنده چک) الزامی است.',
      });
      return;
    }

    const selectedCash = cashBoxes.find((c) => String(c.id) === expenseForm.sourceCashBoxId);
    const selectedBank = bankAccounts.find((b) => String(b.id) === expenseForm.sourceBankAccountId);
    const selectedParty = parties.find((p) => String(p.id) === expenseForm.partyId);

    let sourceBankOrCash = '';
    if (expenseForm.paymentMethod === 'CASH') {
      sourceBankOrCash = selectedCash?.titleFa || 'صندوق مرکزی';
    } else if (expenseForm.paymentMethod === 'BANK_TRANSFER' || expenseForm.paymentMethod === 'POS') {
      sourceBankOrCash = selectedBank
        ? `${selectedBank.bankNameFa} - ${selectedBank.accountNumber}`
        : 'بانک پیش‌فرض';
    } else if (expenseForm.paymentMethod === 'CHEQUE') {
      sourceBankOrCash = selectedBank
        ? `چک از ${selectedBank.bankNameFa}`
        : 'چک صیادی پرداختنی';
    } else {
      sourceBankOrCash = selectedParty ? `نسیه - ${selectedParty.fullName}` : 'پرداخت‌نشده (نسیه)';
    }

    const payload = {
      titleFa: expenseForm.titleFa.trim(),
      categoryFa: expenseForm.categoryFa,
      amountIrr: amt,
      dateJalali: normDateForCompare(expenseForm.dateJalali) || getTodayJalali(),
      paymentMethod: expenseForm.paymentMethod,
      sourceBankOrCash,
      sourceCashBoxId:
        expenseForm.paymentMethod === 'CASH' && selectedCash ? selectedCash.id : undefined,
      sourceBankAccountId:
        (expenseForm.paymentMethod === 'BANK_TRANSFER' ||
          expenseForm.paymentMethod === 'POS' ||
          expenseForm.paymentMethod === 'CHEQUE') &&
        selectedBank
          ? selectedBank.id
          : undefined,
      partyId: selectedParty ? selectedParty.id : undefined,
      trackingReference: expenseForm.trackingReference.trim() || undefined,
      chequeDueDateJalali:
        expenseForm.paymentMethod === 'CHEQUE'
          ? normDateForCompare(expenseForm.chequeDueDateJalali) || getTodayJalali()
          : undefined,
      notesFa: expenseForm.notesFa.trim() || undefined,
    };

    setSubmitting(true);
    setFeedback(null);
    try {
      const url = editingExpenseId
        ? `/api/operational-expenses/${editingExpenseId}`
        : '/api/operational-expenses';
      const method = editingExpenseId ? 'PUT' : 'POST';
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
            (editingExpenseId ? 'هزینه با موفقیت ویرایش شد.' : 'هزینه با موفقیت ثبت شد.'),
        });
        setIsExpenseModalOpen(false);
        setEditingExpenseId(null);
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ذخیره هزینه.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'عدم دسترسی به سرور.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveIncome = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!incomeForm.titleFa.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً عنوان درآمد را وارد نمایید.' });
      return;
    }
    const entered = parseNumberFromCommas(incomeForm.amountIrr);
    if (!entered || entered <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ درآمد باید بزرگتر از صفر باشد.' });
      return;
    }
    const amt = displayAmountToIrr(entered, displayCurrency);
    if (incomeForm.receiptMethod === 'CHEQUE' && !incomeForm.partyId) {
      setFeedback({
        type: 'error',
        message: 'برای دریافت درآمد با چک، انتخاب طرف حساب (صادرکننده چک) الزامی است.',
      });
      return;
    }

    const selectedCash = cashBoxes.find((c) => String(c.id) === incomeForm.targetCashBoxId);
    const selectedBank = bankAccounts.find((b) => String(b.id) === incomeForm.targetBankAccountId);
    const selectedParty = parties.find((p) => String(p.id) === incomeForm.partyId);

    let targetBankOrCash = '';
    if (incomeForm.receiptMethod === 'CASH') {
      targetBankOrCash = selectedCash?.titleFa || 'صندوق مرکزی';
    } else if (incomeForm.receiptMethod === 'BANK_TRANSFER' || incomeForm.receiptMethod === 'POS') {
      targetBankOrCash = selectedBank
        ? `${selectedBank.bankNameFa} - ${selectedBank.accountNumber}`
        : 'بانک پیش‌فرض';
    } else if (incomeForm.receiptMethod === 'CHEQUE') {
      targetBankOrCash = selectedParty ? `چک دریافتی از ${selectedParty.fullName}` : 'چک صیادی دریافتنی';
    } else {
      targetBankOrCash = selectedParty ? `نسیه - ${selectedParty.fullName}` : 'دریافت‌نشده (نسیه)';
    }

    const payload = {
      titleFa: incomeForm.titleFa.trim(),
      categoryFa: incomeForm.categoryFa,
      amountIrr: amt,
      dateJalali: normDateForCompare(incomeForm.dateJalali) || getTodayJalali(),
      receiptMethod: incomeForm.receiptMethod,
      targetBankOrCash,
      targetCashBoxId:
        incomeForm.receiptMethod === 'CASH' && selectedCash ? selectedCash.id : undefined,
      targetBankAccountId:
        (incomeForm.receiptMethod === 'BANK_TRANSFER' ||
          incomeForm.receiptMethod === 'POS' ||
          incomeForm.receiptMethod === 'CHEQUE') &&
        selectedBank
          ? selectedBank.id
          : undefined,
      partyId: selectedParty ? selectedParty.id : undefined,
      trackingReference: incomeForm.trackingReference.trim() || undefined,
      chequeDueDateJalali:
        incomeForm.receiptMethod === 'CHEQUE'
          ? normDateForCompare(incomeForm.chequeDueDateJalali) || getTodayJalali()
          : undefined,
      notesFa: incomeForm.notesFa.trim() || undefined,
    };

    setSubmitting(true);
    setFeedback(null);
    try {
      const url = editingIncomeId
        ? `/api/operational-incomes/${editingIncomeId}`
        : '/api/operational-incomes';
      const method = editingIncomeId ? 'PUT' : 'POST';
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
            (editingIncomeId ? 'درآمد با موفقیت ویرایش شد.' : 'درآمد با موفقیت ثبت شد.'),
        });
        setIsIncomeModalOpen(false);
        setEditingIncomeId(null);
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ذخیره درآمد.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'عدم دسترسی به سرور.' });
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const url =
        deleteTarget.type === 'EXPENSE'
          ? `/api/operational-expenses/${deleteTarget.id}`
          : `/api/operational-incomes/${deleteTarget.id}`;
      const res = await apiFetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message: data.messageFa || 'رکورد با موفقیت حذف شد.',
        });
        setDeleteTarget(null);
        await onRefresh();
      } else {
        setDeleteError(data.messageFa || 'خطا در حذف رکورد.');
      }
    } catch {
      setDeleteError('خطا در برقراری ارتباط با سرور.');
    } finally {
      setIsDeleting(false);
    }
  };

  const activeRows =
    activeTab === 'REPORT'
      ? filteredReportRows
      : activeTab === 'EXPENSES'
      ? filteredExpenses
      : filteredIncomes;

  const handleExportExcel = () => {
    const title =
      activeTab === 'REPORT'
        ? 'گزارش_جامع_هزینه_و_درآمد'
        : activeTab === 'EXPENSES'
        ? 'گزارش_هزینه_های_عملیاتی'
        : 'گزارش_درآمدهای_عملیاتی';
    exportToExcel(
      title,
      activeTab === 'REPORT' ? 'هزینه و درآمد' : activeTab === 'EXPENSES' ? 'هزینه‌ها' : 'درآمدها',
      [
        { header: 'نوع', key: 'kindFa', width: 12 },
        { header: 'کد سند', key: 'code', width: 16 },
        { header: 'تاریخ', key: 'dateJalali', width: 13 },
        { header: 'عنوان', key: 'titleFa', width: 28 },
        { header: 'دسته‌بندی', key: 'categoryFa', width: 20 },
        { header: 'روش پرداخت / دریافت', key: 'methodFa', width: 18 },
        { header: 'حساب / صندوق / طرف حساب', key: 'accountLabel', width: 26 },
        { header: 'شماره پیگیری / چک', key: 'trackingReference', width: 18 },
        { header: `مبلغ (${currLabel})`, key: 'amountIrr', width: 18 },
        { header: 'یادداشت', key: 'notesFa', width: 28 },
      ],
      activeRows.map((r) => ({
        kindFa: r.kind === 'EXPENSE' ? 'هزینه' : 'درآمد',
        code: r.code,
        dateJalali: r.dateJalali,
        titleFa: r.titleFa,
        categoryFa: r.categoryFa,
        methodFa: getMethodMeta(r.method).label,
        accountLabel: r.partyNameFa ? `${r.accountLabel} (${r.partyNameFa})` : r.accountLabel,
        trackingReference: r.trackingReference || '-',
        amountIrr: irrToDisplayAmount(r.amountIrr, displayCurrency),
        notesFa: r.notesFa || '-',
      }))
    );
  };

  const handleExportPdf = async () => {
    const title =
      activeTab === 'REPORT'
        ? 'گزارش جامع هزینه‌ها و درآمدهای عملیاتی'
        : activeTab === 'EXPENSES'
        ? 'گزارش هزینه‌های عملیاتی'
        : 'گزارش درآمدهای عملیاتی و متفرقه';
    await exportToPdf(
      title,
      [
        { header: 'نوع', key: 'kindFa' },
        { header: 'کد سند', key: 'code' },
        { header: 'تاریخ', key: 'dateJalali' },
        { header: 'عنوان', key: 'titleFa' },
        { header: 'دسته', key: 'categoryFa' },
        { header: 'روش تسویه', key: 'methodFa' },
        { header: 'حساب / صندوق', key: 'accountLabel' },
        { header: `مبلغ (${currLabel})`, key: 'amountFa' },
      ],
      activeRows.map((r) => ({
        kindFa: r.kind === 'EXPENSE' ? 'هزینه' : 'درآمد',
        code: r.code,
        dateJalali: r.dateJalali,
        titleFa: r.titleFa,
        categoryFa: r.categoryFa,
        methodFa: getMethodMeta(r.method).shortLabel,
        accountLabel: r.accountLabel,
        amountFa: fmtAmt(r.amountIrr),
      })),
      {
        dateJalali: getTodayJalali(),
        summaryFa: `جمع درآمد: ${fmtAmt(totalIncomeAmt)} ${currLabel} | جمع هزینه: ${fmtAmt(totalExpenseAmt)} ${currLabel} | اثر خالص بر سود و زیان: ${fmtAmt(netOperatingBal)} ${currLabel}`,
      }
    );
  };

  const renderPaymentMethodGrid = (
    selected: ExpensePaymentMethod,
    onSelect: (val: ExpensePaymentMethod) => void
  ) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {PAYMENT_METHOD_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = selected === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onSelect(opt.value)}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
              active
                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{opt.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4 pb-8" dir="rtl">
      {feedback && (
        <FeedbackDialog
          feedback={feedback}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Header Action Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            ثبت و گزارش جامع هزینه‌ها و درآمدها
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            مشخص کردن دقیق نحوه پرداخت/دریافت (نقدی، حواله، کارتخوان، چک یا نسیه) و محاسبه خودکار در گزارش سود و زیان
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenProfitLoss && (
            <button
              type="button"
              onClick={onOpenProfitLoss}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 text-xs font-bold hover:bg-violet-100 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              مشاهده سود و زیان
            </button>
          )}
          <button
            type="button"
            onClick={openNewIncome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ثبت درآمد جدید
          </button>
          <button
            type="button"
            onClick={openNewExpense}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ثبت هزینه جدید
          </button>
        </div>
      </div>

      {/* Collapsible KPI Strip */}
      <CollapsibleReportSummary label="خلاصه مالی هزینه‌ها و درآمدها (بر اساس فیلتر فعال)">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                جمع درآمدهای عملیاتی و متفرقه
              </div>
              <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1 tabular-nums">
                {fmtAmt(totalIncomeAmt)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                {filteredIncomes.length.toLocaleString('fa-IR')} فقره سند درآمد
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 flex items-center justify-center text-emerald-600">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/60 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                جمع هزینه‌های عملیاتی و اداری
              </div>
              <div className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1 tabular-nums">
                {fmtAmt(totalExpenseAmt)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                {filteredExpenses.length.toLocaleString('fa-IR')} فقره سند هزینه
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-600/15 flex items-center justify-center text-rose-600">
              <ArrowDownRight className="w-5 h-5" />
            </div>
          </div>

          <div
            className={`rounded-2xl p-3.5 flex items-center justify-between border ${
              netOperatingBal >= 0
                ? 'bg-sky-50/80 dark:bg-sky-950/30 border-sky-200/80 dark:border-sky-800/60'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/60'
            }`}
          >
            <div>
              <div
                className={`text-[11px] font-bold ${
                  netOperatingBal >= 0
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                اثر خالص بر سود و زیان دوره
              </div>
              <div
                className={`text-lg font-black mt-1 tabular-nums ${
                  netOperatingBal >= 0
                    ? 'text-sky-900 dark:text-sky-100'
                    : 'text-amber-900 dark:text-amber-100'
                }`}
                dir="ltr"
              >
                {netOperatingBal >= 0 ? '+' : ''}
                {fmtAmt(netOperatingBal)}{' '}
                <span className="text-[11px] font-bold">{currLabel}</span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {netOperatingBal >= 0 ? 'مازاد درآمد بر هزینه' : 'مازاد هزینه بر درآمد (کسر از سود)'}
              </div>
            </div>
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                netOperatingBal >= 0
                  ? 'bg-sky-600/15 text-sky-600'
                  : 'bg-amber-600/15 text-amber-600'
              }`}
            >
              {netOperatingBal >= 0 ? (
                <TrendingUp className="w-5 h-5" />
              ) : (
                <TrendingDown className="w-5 h-5" />
              )}
            </div>
          </div>
        </div>
      </CollapsibleReportSummary>

      {/* Tabs + Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setActiveTab('REPORT');
                setSelectedCategory('ALL');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'REPORT'
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              گزارش جامع ({allUnifiedRows.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('EXPENSES');
                setSelectedCategory('ALL');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'EXPENSES'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              هزینه‌ها ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('INCOMES');
                setSelectedCategory('ALL');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'INCOMES'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              درآمدها ({incomes.length})
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              اکسل
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              چاپ / PDF
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="sr-only"
              aria-hidden="true"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Advanced Filter Bar */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold text-slate-500 mb-1">جستجو</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="عنوان، کد سند، حساب، طرف حساب، شماره پیگیری..."
                className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">از تاریخ</label>
            <JalaliDatePicker value={fromDate} onChange={setFromDate} placeholder="1405/01/01" />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">تا تاریخ</label>
            <JalaliDatePicker value={toDate} onChange={setToDate} placeholder="1405/12/29" />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Tag className="w-3 h-3" />
              دسته‌بندی
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">همه دسته‌ها</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-1.5">
            <div className="flex-1 min-w-0">
              <label className="block text-[10px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                روش تسویه
              </label>
              <select
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
                className="w-full px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">همه روش‌ها</option>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            {(searchQuery || selectedCategory !== 'ALL' || selectedMethod !== 'ALL' || selectedKind !== 'ALL' || fromDate || toDate) && (
              <button
                type="button"
                onClick={resetFilters}
                title="پاک کردن فیلترها"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Report tab type chips */}
        {activeTab === 'REPORT' && (
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 flex-wrap bg-white dark:bg-slate-900">
            <span className="text-[10px] font-bold text-slate-400 ml-1">فیلتر نوع سند:</span>
            {([
              { id: 'ALL', label: 'همه اسناد' },
              { id: 'EXPENSE', label: 'فقط هزینه‌ها' },
              { id: 'INCOME', label: 'فقط درآمدها' },
            ] as const).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setSelectedKind(k.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  selectedKind === k.id
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        )}

        {/* Main Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-bold">نوع</th>
                <th className="py-2.5 px-3 font-bold">کد سند</th>
                <th className="py-2.5 px-3 font-bold">تاریخ</th>
                <th className="py-2.5 px-3 font-bold">عنوان و توضیحات</th>
                <th className="py-2.5 px-3 font-bold">دسته‌بندی</th>
                <th className="py-2.5 px-3 font-bold">نحوه پرداخت / دریافت</th>
                <th className="py-2.5 px-3 font-bold">حساب / صندوق / طرف حساب</th>
                <th className="py-2.5 px-3 font-bold text-left">مبلغ ({currLabel})</th>
                <th className="py-2.5 px-3 font-bold text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    هیچ سندی با فیلترهای انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                activeRows.map((row) => {
                  const m = getMethodMeta(row.method);
                  const Icon = m.icon;
                  return (
                    <tr
                      key={row.rowKey}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.kind === 'EXPENSE' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                            <ArrowDownRight className="w-3 h-3" />
                            هزینه
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                            <ArrowUpRight className="w-3 h-3" />
                            درآمد
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.code}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {row.dateJalali}
                      </td>
                      <td className="py-2.5 px-3 min-w-[180px]">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {row.titleFa}
                        </div>
                        {(row.notesFa || row.trackingReference) && (
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[260px]">
                            {row.trackingReference ? `پیگیری/چک: ${row.trackingReference} ` : ''}
                            {row.notesFa || ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                          {row.categoryFa}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${m.badgeClass}`}
                        >
                          <Icon className="w-3 h-3" />
                          {m.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 min-w-[150px] text-slate-700 dark:text-slate-300">
                        <div className="text-[11px] font-medium truncate max-w-[200px]">
                          {row.accountLabel}
                        </div>
                        {row.partyNameFa && (
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Users className="w-3 h-3" />
                            {row.partyNameFa}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-left whitespace-nowrap font-black tabular-nums ${
                          row.kind === 'EXPENSE'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {row.kind === 'EXPENSE' ? '-' : '+'}
                        {fmtAmt(row.amountIrr)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingRow(row)}
                            title="نمایش جزئیات"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              row.kind === 'EXPENSE' && row.rawExpense
                                ? openEditExpense(row.rawExpense)
                                : row.rawIncome
                                ? openEditIncome(row.rawIncome)
                                : undefined
                            }
                            title="ویرایش"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: row.kind,
                                title: row.kind === 'EXPENSE' ? 'حذف سند هزینه' : 'حذف سند درآمد',
                                message: `آیا از حذف «${row.titleFa}» (${row.code}) اطمینان دارید؟`,
                                details: `مبلغ ${fmtAmt(row.amountIrr)} ${currLabel} از حساب/صندوق یا چک مرتبط برگشت داده می‌شود.`,
                                id: row.id,
                              })
                            }
                            title="حذف"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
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

      {/* Category Breakdown Panels (Report Tab) */}
      {activeTab === 'REPORT' && (expenseByCategory.length > 0 || incomeByCategory.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <h3 className="text-xs font-extrabold text-rose-700 dark:text-rose-300 mb-3 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4" />
              تفکیک هزینه‌ها بر اساس دسته‌بندی
            </h3>
            <div className="space-y-2.5">
              {expenseByCategory.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">هزینه‌ای ثبت نشده است.</div>
              ) : (
                expenseByCategory.map(([cat, amt]) => {
                  const pct = totalExpenseAmt > 0 ? Math.round((amt / totalExpenseAmt) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-bold text-slate-700 dark:text-slate-200">{cat}</span>
                        <span className="tabular-nums font-bold text-slate-600 dark:text-slate-300">
                          {fmtAmt(amt)} {currLabel} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-rose-500 transition-all"
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <h3 className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              تفکیک درآمدها بر اساس دسته‌بندی
            </h3>
            <div className="space-y-2.5">
              {incomeByCategory.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">درآمدی ثبت نشده است.</div>
              ) : (
                incomeByCategory.map(([cat, amt]) => {
                  const pct = totalIncomeAmt > 0 ? Math.round((amt / totalIncomeAmt) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-bold text-slate-700 dark:text-slate-200">{cat}</span>
                        <span className="tabular-nums font-bold text-slate-600 dark:text-slate-300">
                          {fmtAmt(amt)} {currLabel} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* EXPENSE CREATE / EDIT MODAL                                        */}
      {/* ================================================================= */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white dark:bg-slate-900 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between z-10">
              <h3 className="text-sm font-extrabold text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <TrendingDown className="w-4 h-4" />
                {editingExpenseId ? 'ویرایش سند هزینه عملیاتی' : 'ثبت هزینه عملیاتی جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveExpense(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    عنوان هزینه <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={expenseForm.titleFa}
                    onChange={(e) => setExpenseForm((p) => ({ ...p, titleFa: e.target.value }))}
                    placeholder="مثلاً: اجاره ماهانه فروشگاه، قبض برق، خرید ملزومات..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    دسته‌بندی هزینه
                  </label>
                  <select
                    value={expenseForm.categoryFa}
                    onChange={(e) => setExpenseForm((p) => ({ ...p, categoryFa: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تاریخ هزینه
                  </label>
                  <JalaliDatePicker
                    value={expenseForm.dateJalali}
                    onChange={(v) => setExpenseForm((p) => ({ ...p, dateJalali: v }))}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    مبلغ هزینه ({currLabel}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={expenseForm.amountIrr}
                    onChange={(e) =>
                      setExpenseForm((p) => ({
                        ...p,
                        amountIrr: formatWithCommas(parseNumberFromCommas(e.target.value) || ''),
                      }))
                    }
                    placeholder={displayCurrency === 'IRT' ? 'مثلاً 1,500,000' : 'مثلاً 15,000,000'}
                    className="w-full px-3 py-2.5 text-sm font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                    dir="ltr"
                  />
                  {parseNumberFromCommas(expenseForm.amountIrr) > 0 && (
                    <div className="text-[10px] text-slate-500 mt-1">
                      {formatCounterUnitEquivalent(
                        displayAmountToIrr(parseNumberFromCommas(expenseForm.amountIrr), displayCurrency),
                        displayCurrency
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  نحوه پرداخت هزینه (مانند پرداخت فاکتور) <span className="text-rose-500">*</span>
                </label>
                {renderPaymentMethodGrid(expenseForm.paymentMethod, (val) =>
                  setExpenseForm((p) => ({ ...p, paymentMethod: val }))
                )}

                {expenseForm.paymentMethod === 'CASH' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5" />
                        انتخاب صندوق پرداخت‌کننده
                      </label>
                      <QuickAddButton
                        title="تعریف صندوق جدید"
                        onClick={() => setQuickMasterType('CASH_BOX')}
                      />
                    </div>
                    <select
                      value={expenseForm.sourceCashBoxId}
                      onChange={(e) =>
                        setExpenseForm((p) => ({ ...p, sourceCashBoxId: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {cashBoxes.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.titleFa} (موجودی: {fmtAmt(c.balanceIrr)} {currLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(expenseForm.paymentMethod === 'BANK_TRANSFER' ||
                  expenseForm.paymentMethod === 'POS') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          انتخاب حساب بانکی
                        </label>
                        <QuickAddButton
                          title="تعریف حساب بانکی جدید"
                          onClick={() => setQuickMasterType('BANK_ACCOUNT')}
                        />
                      </div>
                      <select
                        value={expenseForm.sourceBankAccountId}
                        onChange={(e) =>
                          setExpenseForm((p) => ({ ...p, sourceBankAccountId: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {bankAccounts.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.bankNameFa} - {b.accountNumber} (موجودی:{' '}
                            {fmtAmt(b.balanceIrr)} {currLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        شماره پیگیری / ارجاع (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={expenseForm.trackingReference}
                        onChange={(e) =>
                          setExpenseForm((p) => ({ ...p, trackingReference: e.target.value }))
                        }
                        placeholder="شماره فیش یا تراکنش"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {expenseForm.paymentMethod === 'CHEQUE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        طرف حساب / گیرنده چک <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        value={expenseForm.partyId}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, partyId: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">— انتخاب شخص / شرکت —</option>
                        {parties.map((pt) => (
                          <option key={pt.id} value={String(pt.id)}>
                            {pt.fullName} ({pt.partyCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        از حساب بانکی (دسته چک)
                      </label>
                      <select
                        value={expenseForm.sourceBankAccountId}
                        onChange={(e) =>
                          setExpenseForm((p) => ({ ...p, sourceBankAccountId: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {bankAccounts.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.bankNameFa} - {b.accountNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        تاریخ سررسید چک
                      </label>
                      <JalaliDatePicker
                        value={expenseForm.chequeDueDateJalali}
                        onChange={(v) => setExpenseForm((p) => ({ ...p, chequeDueDateJalali: v }))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        شماره سریال / صیاد چک
                      </label>
                      <input
                        type="text"
                        value={expenseForm.trackingReference}
                        onChange={(e) =>
                          setExpenseForm((p) => ({ ...p, trackingReference: e.target.value }))
                        }
                        placeholder="شماره ۱۶ رقمی صیاد یا سریال چک"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {expenseForm.paymentMethod === 'CREDIT' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      طرف حساب بستانکار (اختیاری — در صورت انتخاب در دفتر شخص ثبت می‌شود)
                    </label>
                    <select
                      value={expenseForm.partyId}
                      onChange={(e) => setExpenseForm((p) => ({ ...p, partyId: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— بدون ثبت در حساب شخص —</option>
                      {parties.map((pt) => (
                        <option key={pt.id} value={String(pt.id)}>
                          {pt.fullName} ({pt.partyCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات تکمیلی
                </label>
                <textarea
                  rows={2}
                  value={expenseForm.notesFa}
                  onChange={(e) => setExpenseForm((p) => ({ ...p, notesFa: e.target.value }))}
                  placeholder="جزئیات بیشتر، شماره فاکتور فروشنده و..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {submitting
                    ? 'در حال ذخیره...'
                    : editingExpenseId
                    ? 'ذخیره تغییرات هزینه'
                    : 'ثبت نهایی هزینه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* INCOME CREATE / EDIT MODAL                                         */}
      {/* ================================================================= */}
      {isIncomeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white dark:bg-slate-900 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between z-10">
              <h3 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                {editingIncomeId ? 'ویرایش سند درآمد' : 'ثبت درآمد عملیاتی / متفرقه جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsIncomeModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveIncome(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    عنوان درآمد <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={incomeForm.titleFa}
                    onChange={(e) => setIncomeForm((p) => ({ ...p, titleFa: e.target.value }))}
                    placeholder="مثلاً: سود بانکی، کمیسیون، درآمد اجاره..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    دسته‌بندی درآمد
                  </label>
                  <select
                    value={incomeForm.categoryFa}
                    onChange={(e) => setIncomeForm((p) => ({ ...p, categoryFa: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تاریخ درآمد
                  </label>
                  <JalaliDatePicker
                    value={incomeForm.dateJalali}
                    onChange={(v) => setIncomeForm((p) => ({ ...p, dateJalali: v }))}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    مبلغ درآمد ({currLabel}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={incomeForm.amountIrr}
                    onChange={(e) =>
                      setIncomeForm((p) => ({
                        ...p,
                        amountIrr: formatWithCommas(parseNumberFromCommas(e.target.value) || ''),
                      }))
                    }
                    placeholder={displayCurrency === 'IRT' ? 'مثلاً 2,500,000' : 'مثلاً 25,000,000'}
                    className="w-full px-3 py-2.5 text-sm font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                    dir="ltr"
                  />
                  {parseNumberFromCommas(incomeForm.amountIrr) > 0 && (
                    <div className="text-[10px] text-slate-500 mt-1">
                      {formatCounterUnitEquivalent(
                        displayAmountToIrr(parseNumberFromCommas(incomeForm.amountIrr), displayCurrency),
                        displayCurrency
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  نحوه دریافت درآمد (مانند دریافت فاکتور) <span className="text-rose-500">*</span>
                </label>
                {renderPaymentMethodGrid(incomeForm.receiptMethod, (val) =>
                  setIncomeForm((p) => ({ ...p, receiptMethod: val }))
                )}

                {incomeForm.receiptMethod === 'CASH' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5" />
                        انتخاب صندوق دریافت‌کننده
                      </label>
                      <QuickAddButton
                        title="تعریف صندوق جدید"
                        onClick={() => setQuickMasterType('CASH_BOX')}
                      />
                    </div>
                    <select
                      value={incomeForm.targetCashBoxId}
                      onChange={(e) =>
                        setIncomeForm((p) => ({ ...p, targetCashBoxId: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {cashBoxes.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.titleFa} (موجودی: {fmtAmt(c.balanceIrr)} {currLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(incomeForm.receiptMethod === 'BANK_TRANSFER' ||
                  incomeForm.receiptMethod === 'POS') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          انتخاب حساب بانکی مقصد
                        </label>
                        <QuickAddButton
                          title="تعریف حساب بانکی جدید"
                          onClick={() => setQuickMasterType('BANK_ACCOUNT')}
                        />
                      </div>
                      <select
                        value={incomeForm.targetBankAccountId}
                        onChange={(e) =>
                          setIncomeForm((p) => ({ ...p, targetBankAccountId: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {bankAccounts.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.bankNameFa} - {b.accountNumber} (موجودی:{' '}
                            {fmtAmt(b.balanceIrr)} {currLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        شماره پیگیری / ارجاع (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={incomeForm.trackingReference}
                        onChange={(e) =>
                          setIncomeForm((p) => ({ ...p, trackingReference: e.target.value }))
                        }
                        placeholder="شماره فیش یا تراکنش"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {incomeForm.receiptMethod === 'CHEQUE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        طرف حساب / صادرکننده چک <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        value={incomeForm.partyId}
                        onChange={(e) => setIncomeForm((p) => ({ ...p, partyId: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">— انتخاب شخص / شرکت —</option>
                        {parties.map((pt) => (
                          <option key={pt.id} value={String(pt.id)}>
                            {pt.fullName} ({pt.partyCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        تاریخ سررسید چک
                      </label>
                      <JalaliDatePicker
                        value={incomeForm.chequeDueDateJalali}
                        onChange={(v) => setIncomeForm((p) => ({ ...p, chequeDueDateJalali: v }))}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        شماره سریال / صیاد چک
                      </label>
                      <input
                        type="text"
                        value={incomeForm.trackingReference}
                        onChange={(e) =>
                          setIncomeForm((p) => ({ ...p, trackingReference: e.target.value }))
                        }
                        placeholder="شماره صیاد یا سریال"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {incomeForm.receiptMethod === 'CREDIT' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      طرف حساب بدهکار (اختیاری — در صورت انتخاب در دفتر شخص ثبت می‌شود)
                    </label>
                    <select
                      value={incomeForm.partyId}
                      onChange={(e) => setIncomeForm((p) => ({ ...p, partyId: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">— بدون ثبت در حساب شخص —</option>
                      {parties.map((pt) => (
                        <option key={pt.id} value={String(pt.id)}>
                          {pt.fullName} ({pt.partyCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات تکمیلی
                </label>
                <textarea
                  rows={2}
                  value={incomeForm.notesFa}
                  onChange={(e) => setIncomeForm((p) => ({ ...p, notesFa: e.target.value }))}
                  placeholder="جزئیات بیشتر..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsIncomeModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {submitting
                    ? 'در حال ذخیره...'
                    : editingIncomeId
                    ? 'ذخیره تغییرات درآمد'
                    : 'ثبت نهایی درآمد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW DETAIL MODAL                                                  */}
      {/* ================================================================= */}
      {viewingRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-sky-600" />
                جزئیات سند {viewingRow.kind === 'EXPENSE' ? 'هزینه' : 'درآمد'}
              </h3>
              <button
                type="button"
                onClick={() => setViewingRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">کد سند:</span>
                <span className="font-mono font-bold">{viewingRow.code}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">عنوان:</span>
                <span className="font-bold text-slate-900 dark:text-white">{viewingRow.titleFa}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">دسته‌بندی:</span>
                <span className="font-bold">{viewingRow.categoryFa}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">تاریخ:</span>
                <span className="tabular-nums font-bold flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {viewingRow.dateJalali}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">نحوه تسویه:</span>
                <span className="font-bold">{getMethodMeta(viewingRow.method).label}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">محل حساب / صندوق:</span>
                <span className="font-bold">{viewingRow.accountLabel}</span>
              </div>
              {viewingRow.partyNameFa && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">طرف حساب:</span>
                  <span className="font-bold">{viewingRow.partyNameFa}</span>
                </div>
              )}
              {viewingRow.trackingReference && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">شماره پیگیری / چک:</span>
                  <span className="font-mono font-bold">{viewingRow.trackingReference}</span>
                </div>
              )}
              {viewingRow.chequeDueDateJalali && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">سررسید چک:</span>
                  <span className="tabular-nums font-bold">{viewingRow.chequeDueDateJalali}</span>
                </div>
              )}
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">مبلغ:</span>
                <span
                  className={`text-sm font-black tabular-nums ${
                    viewingRow.kind === 'EXPENSE' ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {fmtAmt(viewingRow.amountIrr)} {currLabel}
                </span>
              </div>
              {viewingRow.notesFa && (
                <div className="pt-1">
                  <div className="text-slate-500 mb-1">یادداشت:</div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 leading-relaxed">
                    {viewingRow.notesFa}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const row = viewingRow;
                  setViewingRow(null);
                  if (row.kind === 'EXPENSE' && row.rawExpense) openEditExpense(row.rawExpense);
                  else if (row.rawIncome) openEditIncome(row.rawIncome);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                ویرایش
              </button>
              <button
                type="button"
                onClick={() => setViewingRow(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Master Modal for creating Bank Account / Cash Box inline */}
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmDeleteModal
          isOpen={Boolean(deleteTarget)}
          title={deleteTarget.title}
          message={deleteTarget.message}
          details={deleteTarget.details}
          isLoading={isDeleting}
          errorMessage={deleteError}
          onClose={() => {
            setDeleteTarget(null);
            setDeleteError(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}
