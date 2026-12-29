import React, { useMemo, useState } from 'react';
import {
  HandCoins,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Landmark,
  Wallet,
  Calendar,
  ArrowUpRight,
  RotateCcw,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  AlertTriangle,
  X,
  ListChecks,
  RefreshCw,
  History,
  BadgeAlert,
} from 'lucide-react';
import {
  FoundationDataResponse,
  LoanInstallmentRecord,
  LoanMozarebehEventRecord,
  LoanPenaltyPaymentRecord,
  LoanRecord,
} from '../types/foundation';
import { apiFetch } from '../utils/apiClient';
import { exportToExcel } from '../utils/exportUtils';
import { printHtmlContent } from '../utils/printUtils';
import { getTodayJalali, addJalaliMonths, normalizeJalaliDateString } from '../utils/jalaliDate';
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

interface LoansManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
}

interface LoanTotals {
  isMozarebeh: boolean;
  principalPaidIrr: number;
  installmentPaidIrr: number;
  profitPaidIrr: number;
  penaltyPaidIrr: number;
  totalActualPaidIrr: number;
  remainingDebtIrr: number;
  paidCount: number;
  totalCount: number;
  renewalCount: number;
  historicalCount: number;
}

const escapeHtml = (val: string | number | null | undefined): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const getLoanTotals = (loan: LoanRecord): LoanTotals => {
  const isMozarebeh = loan.loanType === 'MOZAREBEH';
  const standalonePenaltyIrr = (loan.penaltyPayments || []).reduce(
    (s, p) => s + (Number(p.amountIrr) || 0),
    0
  );

  if (isMozarebeh) {
    const events = loan.mozarebehEvents || [];
    let principalPaidIrr = 0;
    let profitPaidIrr = 0;
    let eventPenaltyIrr = 0;
    let renewalCount = 0;
    let historicalCount = 0;
    for (const ev of events) {
      principalPaidIrr += Number(ev.principalAmountIrr) || 0;
      profitPaidIrr += Number(ev.profitAmountIrr) || 0;
      eventPenaltyIrr += Number(ev.penaltyAmountIrr) || 0;
      if (ev.eventType === 'RENEWAL') renewalCount += 1;
      if (ev.isHistoricalPayment) historicalCount += 1;
    }
    const penaltyPaidIrr = eventPenaltyIrr + standalonePenaltyIrr;
    const totalActualPaidIrr = principalPaidIrr + profitPaidIrr + penaltyPaidIrr;
    const remainingDebtIrr =
      loan.status === 'CLOSED'
        ? 0
        : Math.max(0, (Number(loan.principalAmountIrr) || 0) - principalPaidIrr);
    return {
      isMozarebeh: true,
      principalPaidIrr,
      installmentPaidIrr: 0,
      profitPaidIrr,
      penaltyPaidIrr,
      totalActualPaidIrr,
      remainingDebtIrr,
      paidCount: renewalCount,
      totalCount: renewalCount,
      renewalCount,
      historicalCount,
    };
  }

  const installments = loan.installments || [];
  let installmentPaidIrr = 0;
  let installmentPenaltyIrr = 0;
  let paidCount = 0;
  let historicalCount = 0;
  for (const ins of installments) {
    if (ins.status === 'PAID') {
      paidCount += 1;
      installmentPaidIrr += Number(ins.paidAmountIrr || ins.amountIrr) || 0;
      installmentPenaltyIrr += Number(ins.penaltyAmountIrr) || 0;
      if (ins.isHistoricalPayment) historicalCount += 1;
    }
  }
  const penaltyPaidIrr = installmentPenaltyIrr + standalonePenaltyIrr;
  const totalActualPaidIrr = installmentPaidIrr + penaltyPaidIrr;
  const remainingDebtIrr = Math.max(
    0,
    (Number(loan.totalRepaymentIrr) || 0) - installmentPaidIrr
  );
  const totalCount = installments.length || loan.installmentCount || 0;

  return {
    isMozarebeh: false,
    principalPaidIrr: installmentPaidIrr,
    installmentPaidIrr,
    profitPaidIrr: 0,
    penaltyPaidIrr,
    totalActualPaidIrr,
    remainingDebtIrr,
    paidCount,
    totalCount,
    renewalCount: 0,
    historicalCount,
  };
};

export const LoansManagementView: React.FC<LoansManagementViewProps> = ({
  foundationData,
  onRefresh,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const fmtAmt = (irr: number | null | undefined) => formatIrrDisplay(irr ?? 0, displayCurrency);

  const loans = foundationData.loans || [];
  const bankAccounts = foundationData.bankAccounts || [];
  const cashBoxes = foundationData.cashBoxes || [];

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'ACTIVE' | 'CLOSED' | 'MOZAREBEH' | 'CAPITAL'
  >('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [isBusy, setIsBusy] = useState(false);

  // Create / Edit loan modal
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [loanForm, setLoanForm] = useState({
    loanType: 'INSTALLMENT' as 'INSTALLMENT' | 'MOZAREBEH',
    titleFa: '',
    lenderNameFa: '',
    principalDisplay: '',
    interestRatePct: '0',
    installmentCount: '12',
    paidInstallmentsCount: '0',
    totalRepaymentDisplay: '',
    installmentAmountDisplay: '',
    renewalMonths: '6',
    cycleProfitDisplay: '',
    nextRenewalDateJalali: addJalaliMonths(getTodayJalali(), 6),
    startDateJalali: getTodayJalali(),
    firstDueDateJalali: addJalaliMonths(getTodayJalali(), 1),
    notesFa: '',
  });

  // Details / schedule modal
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
  const selectedLoan = useMemo(
    () => loans.find((l) => l.id === selectedLoanId) || null,
    [loans, selectedLoanId]
  );

  // Pay installment modal
  const [payingTarget, setPayingTarget] = useState<{
    loan: LoanRecord;
    installment: LoanInstallmentRecord;
  } | null>(null);
  const [payForm, setPayForm] = useState({
    isHistoricalPayment: false,
    sourceType: 'BANK' as 'BANK' | 'CASH',
    bankAccountId: '',
    cashBoxId: '',
    paidDateJalali: getTodayJalali(),
    paidAmountDisplay: '',
    penaltyDisplay: '',
    notesFa: '',
  });

  // Mozarebeh renew / settle modal
  const [mozarebehTarget, setMozarebehTarget] = useState<{
    loan: LoanRecord;
    mode: 'RENEW' | 'SETTLE';
  } | null>(null);
  const [mozarebehForm, setMozarebehForm] = useState({
    isHistoricalPayment: false,
    sourceType: 'BANK' as 'BANK' | 'CASH',
    bankAccountId: '',
    cashBoxId: '',
    dateJalali: getTodayJalali(),
    principalDisplay: '',
    profitDisplay: '',
    penaltyDisplay: '',
    nextRenewalMonths: '6',
    newDueDateJalali: addJalaliMonths(getTodayJalali(), 6),
    notesFa: '',
  });

  // Standalone late penalty modal
  const [penaltyTarget, setPenaltyTarget] = useState<LoanRecord | null>(null);
  const [penaltyForm, setPenaltyForm] = useState({
    isHistoricalPayment: false,
    sourceType: 'BANK' as 'BANK' | 'CASH',
    bankAccountId: '',
    cashBoxId: '',
    dateJalali: getTodayJalali(),
    amountDisplay: '',
    notesFa: '',
  });

  // Import as capital modal
  const [capitalTarget, setCapitalTarget] = useState<LoanRecord | null>(null);
  const [capitalForm, setCapitalForm] = useState({
    bankAccountId: '',
    dateJalali: getTodayJalali(),
    notesFa: '',
  });

  // Delete / revert confirmations
  const [deleteTarget, setDeleteTarget] = useState<LoanRecord | null>(null);
  const [revertTarget, setRevertTarget] = useState<{
    loan: LoanRecord;
    installment: LoanInstallmentRecord;
  } | null>(null);
  const [revertEventTarget, setRevertEventTarget] = useState<{
    loan: LoanRecord;
    event: LoanMozarebehEventRecord;
  } | null>(null);
  const [deletePenaltyTarget, setDeletePenaltyTarget] = useState<{
    loan: LoanRecord;
    penalty: LoanPenaltyPaymentRecord;
  } | null>(null);

  const filteredLoans = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return loans.filter((l) => {
      if (statusFilter === 'ACTIVE' && l.status !== 'ACTIVE') return false;
      if (statusFilter === 'CLOSED' && l.status !== 'CLOSED') return false;
      if (statusFilter === 'MOZAREBEH' && l.loanType !== 'MOZAREBEH') return false;
      if (statusFilter === 'CAPITAL' && !l.importedAsCapital) return false;
      if (!q) return true;
      return (
        l.titleFa.toLowerCase().includes(q) ||
        l.lenderNameFa.toLowerCase().includes(q) ||
        l.loanCode.toLowerCase().includes(q)
      );
    });
  }, [loans, searchTerm, statusFilter]);

  const metrics = useMemo(() => {
    let activeCount = 0;
    let mozarebehCount = 0;
    let totalPrincipalIrr = 0;
    let totalPaidIrr = 0;
    let totalPenaltyIrr = 0;
    let totalRemainingIrr = 0;
    let importedCapitalCount = 0;

    for (const loan of loans) {
      if (loan.status === 'ACTIVE') activeCount++;
      if (loan.loanType === 'MOZAREBEH') mozarebehCount++;
      if (loan.importedAsCapital) importedCapitalCount++;
      totalPrincipalIrr += Number(loan.principalAmountIrr) || 0;
      const totals = getLoanTotals(loan);
      totalPaidIrr += totals.totalActualPaidIrr;
      totalPenaltyIrr += totals.penaltyPaidIrr;
      totalRemainingIrr += totals.remainingDebtIrr;
    }

    return {
      activeCount,
      mozarebehCount,
      totalPrincipalIrr,
      totalPaidIrr,
      totalPenaltyIrr,
      remainingDebtIrr: totalRemainingIrr,
      importedCapitalCount,
    };
  }, [loans]);

  const recalcLoanPreview = (principalStr: string, rateStr: string, countStr: string) => {
    const principalDisp = parseNumberFromCommas(principalStr) || 0;
    const rate = Math.max(0, Number(rateStr) || 0);
    const count = Math.max(1, Math.round(Number(countStr) || 1));
    const totalDisp = Math.round(principalDisp * (1 + rate / 100));
    const instDisp = count > 0 ? Math.round(totalDisp / count) : 0;
    const cycleProfitDisp = Math.round(principalDisp * (rate / 100));
    return {
      totalRepaymentDisplay: totalDisp > 0 ? formatWithCommas(totalDisp) : '',
      installmentAmountDisplay: instDisp > 0 ? formatWithCommas(instDisp) : '',
      cycleProfitDisplay: cycleProfitDisp > 0 ? formatWithCommas(cycleProfitDisp) : '',
    };
  };

  const openCreateLoan = () => {
    const today = getTodayJalali();
    setEditingLoan(null);
    setLoanForm({
      loanType: 'INSTALLMENT',
      titleFa: '',
      lenderNameFa: '',
      principalDisplay: '',
      interestRatePct: '0',
      installmentCount: '12',
      paidInstallmentsCount: '0',
      totalRepaymentDisplay: '',
      installmentAmountDisplay: '',
      renewalMonths: '6',
      cycleProfitDisplay: '',
      nextRenewalDateJalali: addJalaliMonths(today, 6),
      startDateJalali: today,
      firstDueDateJalali: addJalaliMonths(today, 1),
      notesFa: '',
    });
    setIsLoanModalOpen(true);
  };

  const openEditLoan = (loan: LoanRecord) => {
    const today = getTodayJalali();
    setEditingLoan(loan);
    setLoanForm({
      loanType: loan.loanType === 'MOZAREBEH' ? 'MOZAREBEH' : 'INSTALLMENT',
      titleFa: loan.titleFa,
      lenderNameFa: loan.lenderNameFa,
      principalDisplay: formatWithCommas(
        irrToDisplayAmount(loan.principalAmountIrr, displayCurrency)
      ),
      interestRatePct: String(loan.interestRatePct ?? 0),
      installmentCount: String(loan.installmentCount ?? 12),
      paidInstallmentsCount: String(loan.paidInstallmentsCount ?? 0),
      totalRepaymentDisplay: formatWithCommas(
        irrToDisplayAmount(loan.totalRepaymentIrr, displayCurrency)
      ),
      installmentAmountDisplay: formatWithCommas(
        irrToDisplayAmount(loan.installmentAmountIrr, displayCurrency)
      ),
      renewalMonths: String(loan.renewalMonths ?? 6),
      cycleProfitDisplay: loan.cycleProfitAmountIrr
        ? formatWithCommas(irrToDisplayAmount(loan.cycleProfitAmountIrr, displayCurrency))
        : '',
      nextRenewalDateJalali:
        normalizeJalaliDateString(loan.nextRenewalDateJalali || loan.firstDueDateJalali) ||
        addJalaliMonths(today, 6),
      startDateJalali: normalizeJalaliDateString(loan.startDateJalali) || today,
      firstDueDateJalali:
        normalizeJalaliDateString(loan.firstDueDateJalali) || addJalaliMonths(today, 1),
      notesFa: loan.notesFa || '',
    });
    setIsLoanModalOpen(true);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const principalIrr = displayAmountToIrr(
      parseNumberFromCommas(loanForm.principalDisplay),
      displayCurrency
    );
    const totalRepaymentIrr = displayAmountToIrr(
      parseNumberFromCommas(loanForm.totalRepaymentDisplay),
      displayCurrency
    );
    const installmentAmountIrr = displayAmountToIrr(
      parseNumberFromCommas(loanForm.installmentAmountDisplay),
      displayCurrency
    );
    const cycleProfitIrr = displayAmountToIrr(
      parseNumberFromCommas(loanForm.cycleProfitDisplay),
      displayCurrency
    );

    if (!loanForm.titleFa.trim() || !loanForm.lenderNameFa.trim()) {
      setFeedback({ type: 'error', message: 'عنوان وام و نام بانک یا وام‌دهنده الزامی است.' });
      return;
    }
    if (principalIrr <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ اصل وام باید بزرگ‌تر از صفر باشد.' });
      return;
    }

    const startDate = normalizeJalaliDateString(loanForm.startDateJalali) || getTodayJalali();
    const instCount = Math.max(1, Math.round(Number(loanForm.installmentCount) || 12));
    const prePaidCount = Math.max(
      0,
      Math.min(instCount, Math.round(Number(loanForm.paidInstallmentsCount) || 0))
    );
    const renewalMonths = Math.max(1, Math.min(60, Math.round(Number(loanForm.renewalMonths) || 6)));

    setIsBusy(true);
    try {
      const payload =
        loanForm.loanType === 'MOZAREBEH'
          ? {
              loanType: 'MOZAREBEH',
              titleFa: loanForm.titleFa.trim(),
              lenderNameFa: loanForm.lenderNameFa.trim(),
              principalAmountIrr: principalIrr,
              interestRatePct: Number(loanForm.interestRatePct) || 0,
              renewalMonths,
              cycleProfitAmountIrr: cycleProfitIrr >= 0 ? cycleProfitIrr : 0,
              nextRenewalDateJalali:
                normalizeJalaliDateString(loanForm.nextRenewalDateJalali) ||
                addJalaliMonths(startDate, renewalMonths),
              startDateJalali: startDate,
              notesFa: loanForm.notesFa.trim() || null,
            }
          : {
              loanType: 'INSTALLMENT',
              titleFa: loanForm.titleFa.trim(),
              lenderNameFa: loanForm.lenderNameFa.trim(),
              principalAmountIrr: principalIrr,
              interestRatePct: Number(loanForm.interestRatePct) || 0,
              installmentCount: instCount,
              paidInstallmentsCount: editingLoan ? undefined : prePaidCount,
              totalRepaymentIrr: totalRepaymentIrr > 0 ? totalRepaymentIrr : undefined,
              installmentAmountIrr: installmentAmountIrr > 0 ? installmentAmountIrr : undefined,
              startDateJalali: startDate,
              firstDueDateJalali:
                normalizeJalaliDateString(loanForm.firstDueDateJalali) ||
                addJalaliMonths(startDate, 1),
              notesFa: loanForm.notesFa.trim() || null,
            };

      const url = editingLoan ? `/api/loans/${editingLoan.id}` : '/api/loans';
      const method = editingLoan ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ذخیره‌سازی اطلاعات وام.');
      }
      setIsLoanModalOpen(false);
      await onRefresh();
      setFeedback({
        type: 'success',
        message: json.messageFa || (editingLoan ? 'اطلاعات وام به‌روزرسانی شد.' : 'وام جدید ثبت شد.'),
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

  const openPayInstallment = (
    loan: LoanRecord,
    installment: LoanInstallmentRecord,
    isHistorical: boolean = false
  ) => {
    const defaultSourceType: 'BANK' | 'CASH' = bankAccounts.length > 0 ? 'BANK' : 'CASH';
    setPayingTarget({ loan, installment });
    setPayForm({
      isHistoricalPayment: isHistorical,
      sourceType: defaultSourceType,
      bankAccountId: bankAccounts[0] ? String(bankAccounts[0].id) : '',
      cashBoxId: cashBoxes[0] ? String(cashBoxes[0].id) : '',
      paidDateJalali: isHistorical ? installment.dueDateJalali : getTodayJalali(),
      paidAmountDisplay: formatWithCommas(
        irrToDisplayAmount(installment.amountIrr, displayCurrency)
      ),
      penaltyDisplay: '',
      notesFa: isHistorical ? 'ثبت قسط پرداخت‌شده قبلی' : '',
    });
  };

  const handleConfirmPayInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTarget) return;
    const paidAmountIrr = displayAmountToIrr(
      parseNumberFromCommas(payForm.paidAmountDisplay),
      displayCurrency
    );
    const penaltyAmountIrr = Math.max(
      0,
      displayAmountToIrr(parseNumberFromCommas(payForm.penaltyDisplay), displayCurrency)
    );
    if (paidAmountIrr <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ پرداخت قسط باید بزرگ‌تر از صفر باشد.' });
      return;
    }

    const body: Record<string, unknown> = {
      paidAmountIrr,
      penaltyAmountIrr,
      isHistoricalPayment: payForm.isHistoricalPayment,
      paidDateJalali: normalizeJalaliDateString(payForm.paidDateJalali) || getTodayJalali(),
      notesFa: payForm.notesFa.trim() || null,
    };

    if (!payForm.isHistoricalPayment) {
      if (payForm.sourceType === 'BANK') {
        if (!payForm.bankAccountId) {
          setFeedback({ type: 'error', message: 'لطفاً یک حساب بانکی انتخاب کنید.' });
          return;
        }
        body.bankAccountId = Number(payForm.bankAccountId);
      } else {
        if (!payForm.cashBoxId) {
          setFeedback({ type: 'error', message: 'لطفاً یک صندوق انتخاب کنید.' });
          return;
        }
        body.cashBoxId = Number(payForm.cashBoxId);
      }
    }

    setIsBusy(true);
    try {
      const res = await apiFetch(
        `/api/loans/${payingTarget.loan.id}/installments/${payingTarget.installment.id}/pay`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در پرداخت قسط.');
      }
      setPayingTarget(null);
      await onRefresh();
      setFeedback({ type: 'success', message: json.messageFa || 'قسط با موفقیت ثبت شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const openMozarebehModal = (loan: LoanRecord, mode: 'RENEW' | 'SETTLE') => {
    const today = getTodayJalali();
    const months = loan.renewalMonths || 6;
    const baseDue =
      normalizeJalaliDateString(loan.nextRenewalDateJalali || loan.firstDueDateJalali) || today;
    const defaultSourceType: 'BANK' | 'CASH' = bankAccounts.length > 0 ? 'BANK' : 'CASH';
    setMozarebehTarget({ loan, mode });
    setMozarebehForm({
      isHistoricalPayment: false,
      sourceType: defaultSourceType,
      bankAccountId: bankAccounts[0] ? String(bankAccounts[0].id) : '',
      cashBoxId: cashBoxes[0] ? String(cashBoxes[0].id) : '',
      dateJalali: today,
      principalDisplay:
        mode === 'SETTLE'
          ? formatWithCommas(irrToDisplayAmount(loan.principalAmountIrr, displayCurrency))
          : '',
      profitDisplay: loan.cycleProfitAmountIrr
        ? formatWithCommas(irrToDisplayAmount(loan.cycleProfitAmountIrr, displayCurrency))
        : '',
      penaltyDisplay: '',
      nextRenewalMonths: String(months),
      newDueDateJalali: addJalaliMonths(baseDue, months),
      notesFa: '',
    });
  };

  const handleConfirmMozarebeh = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mozarebehTarget) return;
    const { loan, mode } = mozarebehTarget;
    const profitAmountIrr = Math.max(
      0,
      displayAmountToIrr(parseNumberFromCommas(mozarebehForm.profitDisplay), displayCurrency)
    );
    const penaltyAmountIrr = Math.max(
      0,
      displayAmountToIrr(parseNumberFromCommas(mozarebehForm.penaltyDisplay), displayCurrency)
    );
    const principalAmountIrr =
      mode === 'SETTLE'
        ? Math.max(
            0,
            displayAmountToIrr(
              parseNumberFromCommas(mozarebehForm.principalDisplay),
              displayCurrency
            )
          )
        : 0;
    const totalIrr = principalAmountIrr + profitAmountIrr + penaltyAmountIrr;

    if (mode === 'SETTLE' && totalIrr <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ کل تسویه نهایی باید بزرگ‌تر از صفر باشد.' });
      return;
    }

    const body: Record<string, unknown> = {
      dateJalali: normalizeJalaliDateString(mozarebehForm.dateJalali) || getTodayJalali(),
      profitAmountIrr,
      penaltyAmountIrr,
      isHistoricalPayment: mozarebehForm.isHistoricalPayment,
      notesFa: mozarebehForm.notesFa.trim() || null,
    };

    if (mode === 'RENEW') {
      body.nextRenewalMonths = Math.max(
        1,
        Math.min(60, Math.round(Number(mozarebehForm.nextRenewalMonths) || loan.renewalMonths || 6))
      );
      body.newDueDateJalali = normalizeJalaliDateString(mozarebehForm.newDueDateJalali) || undefined;
    } else {
      body.principalAmountIrr = principalAmountIrr;
    }

    if (!mozarebehForm.isHistoricalPayment && totalIrr > 0) {
      if (mozarebehForm.sourceType === 'BANK') {
        if (!mozarebehForm.bankAccountId) {
          setFeedback({ type: 'error', message: 'لطفاً یک حساب بانکی انتخاب کنید.' });
          return;
        }
        body.bankAccountId = Number(mozarebehForm.bankAccountId);
      } else {
        if (!mozarebehForm.cashBoxId) {
          setFeedback({ type: 'error', message: 'لطفاً یک صندوق انتخاب کنید.' });
          return;
        }
        body.cashBoxId = Number(mozarebehForm.cashBoxId);
      }
    }

    setIsBusy(true);
    try {
      const endpoint =
        mode === 'RENEW'
          ? `/api/loans/${loan.id}/mozarebeh/renew`
          : `/api/loans/${loan.id}/mozarebeh/settle`;
      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت عملیات مضاربه.');
      }
      setMozarebehTarget(null);
      await onRefresh();
      setFeedback({
        type: 'success',
        message:
          json.messageFa ||
          (mode === 'RENEW' ? 'دوره وام مضاربه تمدید شد.' : 'وام مضاربه تسویه نهایی شد.'),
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

  const openPenaltyModal = (loan: LoanRecord) => {
    const defaultSourceType: 'BANK' | 'CASH' = bankAccounts.length > 0 ? 'BANK' : 'CASH';
    setPenaltyTarget(loan);
    setPenaltyForm({
      isHistoricalPayment: false,
      sourceType: defaultSourceType,
      bankAccountId: bankAccounts[0] ? String(bankAccounts[0].id) : '',
      cashBoxId: cashBoxes[0] ? String(cashBoxes[0].id) : '',
      dateJalali: getTodayJalali(),
      amountDisplay: '',
      notesFa: '',
    });
  };

  const handleConfirmPenalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!penaltyTarget) return;
    const amountIrr = displayAmountToIrr(
      parseNumberFromCommas(penaltyForm.amountDisplay),
      displayCurrency
    );
    if (amountIrr <= 0) {
      setFeedback({ type: 'error', message: 'مبلغ دیرکرد / جریمه باید بزرگ‌تر از صفر باشد.' });
      return;
    }

    const body: Record<string, unknown> = {
      dateJalali: normalizeJalaliDateString(penaltyForm.dateJalali) || getTodayJalali(),
      amountIrr,
      isHistoricalPayment: penaltyForm.isHistoricalPayment,
      notesFa: penaltyForm.notesFa.trim() || null,
    };

    if (!penaltyForm.isHistoricalPayment) {
      if (penaltyForm.sourceType === 'BANK') {
        if (!penaltyForm.bankAccountId) {
          setFeedback({ type: 'error', message: 'لطفاً یک حساب بانکی انتخاب کنید.' });
          return;
        }
        body.bankAccountId = Number(penaltyForm.bankAccountId);
      } else {
        if (!penaltyForm.cashBoxId) {
          setFeedback({ type: 'error', message: 'لطفاً یک صندوق انتخاب کنید.' });
          return;
        }
        body.cashBoxId = Number(penaltyForm.cashBoxId);
      }
    }

    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/loans/${penaltyTarget.id}/penalties`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت پرداخت دیرکرد.');
      }
      setPenaltyTarget(null);
      await onRefresh();
      setFeedback({
        type: 'success',
        message: json.messageFa || 'پرداخت دیرکرد با موفقیت ثبت شد.',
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

  const handleConfirmRevertInstallment = async () => {
    if (!revertTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(
        `/api/loans/${revertTarget.loan.id}/installments/${revertTarget.installment.id}/revert`,
        { method: 'POST' }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در لغو پرداخت قسط.');
      }
      setRevertTarget(null);
      await onRefresh();
      setFeedback({ type: 'success', message: json.messageFa || 'پرداخت قسط لغو شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRevertMozarebehEvent = async () => {
    if (!revertEventTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(
        `/api/loans/${revertEventTarget.loan.id}/mozarebeh/events/${revertEventTarget.event.id}/revert`,
        { method: 'POST' }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در لغو رویداد مضاربه.');
      }
      setRevertEventTarget(null);
      await onRefresh();
      setFeedback({ type: 'success', message: json.messageFa || 'رویداد مضاربه لغو شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDeletePenalty = async () => {
    if (!deletePenaltyTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(
        `/api/loans/${deletePenaltyTarget.loan.id}/penalties/${deletePenaltyTarget.penalty.id}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در حذف پرداخت دیرکرد.');
      }
      setDeletePenaltyTarget(null);
      await onRefresh();
      setFeedback({ type: 'success', message: json.messageFa || 'پرداخت دیرکرد حذف شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در ارتباط با سرور.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const openImportCapital = (loan: LoanRecord) => {
    setCapitalTarget(loan);
    setCapitalForm({
      bankAccountId: bankAccounts[0] ? String(bankAccounts[0].id) : '',
      dateJalali: getTodayJalali(),
      notesFa: '',
    });
  };

  const handleConfirmImportCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capitalTarget) return;
    if (!capitalForm.bankAccountId) {
      setFeedback({ type: 'error', message: 'لطفاً حساب بانکی مقصد واریز را انتخاب کنید.' });
      return;
    }

    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/loans/${capitalTarget.id}/import-capital`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankAccountId: Number(capitalForm.bankAccountId),
          dateJalali: normalizeJalaliDateString(capitalForm.dateJalali) || getTodayJalali(),
          notesFa: capitalForm.notesFa.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ورود وام به‌عنوان سرمایه.');
      }
      setCapitalTarget(null);
      await onRefresh();
      setFeedback({
        type: 'success',
        message:
          json.messageFa || 'اصل وام به‌عنوان سرمایه به موجودی بانک و حسابداری اضافه شد.',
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

  const handleConfirmDeleteLoan = async () => {
    if (!deleteTarget) return;
    setIsBusy(true);
    try {
      const res = await apiFetch(`/api/loans/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در حذف وام.');
      }
      if (selectedLoanId === deleteTarget.id) setSelectedLoanId(null);
      setDeleteTarget(null);
      await onRefresh();
      setFeedback({ type: 'success', message: json.messageFa || 'وام با موفقیت حذف شد.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'خطا در حذف وام.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportExcel = () => {
    exportToExcel(
      `loans-report-${getTodayJalali().replace(/\//g, '-')}`,
      'وام‌ها و مضاربه',
      [
        { header: 'کد وام', key: 'loanCode', width: 14 },
        { header: 'نوع وام', key: 'loanTypeFa', width: 14 },
        { header: 'عنوان وام', key: 'titleFa', width: 24 },
        { header: 'بانک / وام‌دهنده', key: 'lenderNameFa', width: 20 },
        { header: `اصل وام (${currLabel})`, key: 'principal', width: 18 },
        { header: 'نرخ سود (%)', key: 'rate', width: 12 },
        { header: `سود مضاربه (${currLabel})`, key: 'profitPaid', width: 16 },
        { header: `جمع دیرکرد / جریمه (${currLabel})`, key: 'penaltyPaid', width: 18 },
        { header: `کل پرداختی واقعی (${currLabel})`, key: 'totalPaid', width: 20 },
        { header: `مانده بدهی (${currLabel})`, key: 'remaining', width: 18 },
        { header: 'سررسید / پیشرفت', key: 'progressFa', width: 18 },
        { header: 'ورود به سرمایه', key: 'capitalStatus', width: 16 },
        { header: 'وضعیت', key: 'statusFa', width: 12 },
      ],
      filteredLoans.map((l) => {
        const totals = getLoanTotals(l);
        return {
          loanCode: l.loanCode,
          loanTypeFa: totals.isMozarebeh ? 'مضاربه' : 'اقساطی',
          titleFa: l.titleFa,
          lenderNameFa: l.lenderNameFa,
          principal: irrToDisplayAmount(l.principalAmountIrr, displayCurrency),
          rate: l.interestRatePct,
          profitPaid: irrToDisplayAmount(totals.profitPaidIrr, displayCurrency),
          penaltyPaid: irrToDisplayAmount(totals.penaltyPaidIrr, displayCurrency),
          totalPaid: irrToDisplayAmount(totals.totalActualPaidIrr, displayCurrency),
          remaining: irrToDisplayAmount(totals.remainingDebtIrr, displayCurrency),
          progressFa: totals.isMozarebeh
            ? l.status === 'CLOSED'
              ? `تسویه‌شده (${totals.renewalCount} تمدید)`
              : `تمدید بعدی: ${l.nextRenewalDateJalali || l.firstDueDateJalali}`
            : `${totals.paidCount} از ${totals.totalCount} قسط`,
          capitalStatus: l.importedAsCapital ? 'واردشده به حسابداری' : 'خارج از حسابداری',
          statusFa: l.status === 'CLOSED' ? 'تسویه‌شده' : 'فعال',
        };
      })
    );
  };

  const handlePrintLoans = () => {
    const companyName = foundationData.settings?.companyName || 'سامانه حسابداری مهرگان';
    const today = getTodayJalali();
    const rowsHtml = filteredLoans
      .map((l, idx) => {
        const totals = getLoanTotals(l);
        const progressText = totals.isMozarebeh
          ? l.status === 'CLOSED'
            ? `تسویه (${totals.renewalCount.toLocaleString('fa-IR')} تمدید)`
            : `تمدید: ${escapeHtml(l.nextRenewalDateJalali || l.firstDueDateJalali)}`
          : `${totals.paidCount.toLocaleString('fa-IR')} از ${totals.totalCount.toLocaleString('fa-IR')}`;
        return `<tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
          <td style="text-align:center;">${(idx + 1).toLocaleString('fa-IR')}</td>
          <td style="text-align:center;font-family:monospace;">${escapeHtml(l.loanCode)}</td>
          <td style="text-align:center;">${totals.isMozarebeh ? 'مضاربه' : 'اقساطی'}</td>
          <td style="font-weight:700;">${escapeHtml(l.titleFa)}</td>
          <td>${escapeHtml(l.lenderNameFa)}</td>
          <td style="text-align:left;direction:ltr;font-family:monospace;">${escapeHtml(fmtAmt(l.principalAmountIrr))}</td>
          <td style="text-align:center;">${progressText}</td>
          <td style="text-align:left;direction:ltr;font-family:monospace;color:#b45309;">${escapeHtml(fmtAmt(totals.penaltyPaidIrr))}</td>
          <td style="text-align:left;direction:ltr;font-family:monospace;color:#047857;">${escapeHtml(fmtAmt(totals.totalActualPaidIrr))}</td>
          <td style="text-align:left;direction:ltr;font-family:monospace;font-weight:800;color:#b91c1c;">${escapeHtml(fmtAmt(totals.remainingDebtIrr))}</td>
        </tr>`;
      })
      .join('');

    const bodyHtml = `
      <div style="direction:rtl;font-family:'Vazirmatn',Tahoma,sans-serif;font-size:11px;color:#0f172a;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:17px;font-weight:900;">${escapeHtml(companyName)} — گزارش جامع وام‌ها، مضاربه و دیرکردها</h1>
            <div style="font-size:10px;color:#475569;margin-top:4px;">واحد پول گزارش: ${escapeHtml(currLabel)} | پرداخت اقساط، سود مضاربه و دیرکرد خارج از سود و زیان</div>
          </div>
          <div style="text-align:left;font-size:10px;color:#475569;">
            <div>تاریخ چاپ: ${escapeHtml(today)}</div>
            <div>تعداد وام‌ها: ${filteredLoans.length.toLocaleString('fa-IR')}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;">
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
            <div style="font-size:10px;color:#475569;">وام‌های فعال</div>
            <div style="font-size:13px;font-weight:900;margin-top:3px;">${metrics.activeCount.toLocaleString('fa-IR')}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
            <div style="font-size:10px;color:#475569;">مجموع اصل وام‌ها</div>
            <div style="font-size:12px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;">${escapeHtml(fmtAmt(metrics.totalPrincipalIrr))}</div>
          </div>
          <div style="border:1px solid #fcd34d;border-radius:8px;padding:8px 10px;background:#fffbeb;">
            <div style="font-size:10px;color:#92400e;">جمع دیرکرد / جریمه</div>
            <div style="font-size:12px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#b45309;">${escapeHtml(fmtAmt(metrics.totalPenaltyIrr))}</div>
          </div>
          <div style="border:1px solid #a7f3d0;border-radius:8px;padding:8px 10px;background:#ecfdf5;">
            <div style="font-size:10px;color:#065f46;">کل پرداختی واقعی</div>
            <div style="font-size:12px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#047857;">${escapeHtml(fmtAmt(metrics.totalPaidIrr))}</div>
          </div>
          <div style="border:1px solid #fecaca;border-radius:8px;padding:8px 10px;background:#fef2f2;">
            <div style="font-size:10px;color:#991b1b;">مانده بدهی</div>
            <div style="font-size:12px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#b91c1c;">${escapeHtml(fmtAmt(metrics.remainingDebtIrr))}</div>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead>
            <tr>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">ردیف</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">کد</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">نوع</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">عنوان وام</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">وام‌دهنده</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">اصل وام</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">پیشرفت / تمدید</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">جمع دیرکرد</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">کل پرداختی</th>
              <th style="border:1px solid #cbd5e1;padding:6px 4px;color:#fff;background:#0f172a;">مانده</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="10" style="text-align:center;padding:14px;">موردی ثبت نشده است.</td></tr>'}</tbody>
        </table>
        <div style="margin-top:26px;display:flex;justify-content:space-between;font-size:10px;color:#475569;">
          <div>تهیه‌کننده: ..........................</div>
          <div>تایید مدیریت: ..........................</div>
        </div>
      </div>
    `;

    void printHtmlContent({
      title: `گزارش جامع وام‌ها و مضاربه — ${companyName}`,
      bodyHtml,
    });
  };

  const handlePrintSingleLoan = (loan: LoanRecord) => {
    const companyName = foundationData.settings?.companyName || 'سامانه حسابداری مهرگان';
    const today = getTodayJalali();
    const totals = getLoanTotals(loan);

    const scheduleSectionHtml = totals.isMozarebeh
      ? `
        <h3 style="font-size:12px;font-weight:900;margin:14px 0 6px;">تاریخچه تمدیدها و تسویه مضاربه</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead>
            <tr>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">ردیف</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">نوع رویداد</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">تاریخ</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">تمدید تا</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">اصل</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">سود دوره</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">دیرکرد / جریمه</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">جمع پرداختی</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">محل پرداخت</th>
            </tr>
          </thead>
          <tbody>
            ${
              (loan.mozarebehEvents || []).length === 0
                ? '<tr><td colspan="9" style="text-align:center;padding:10px;">هنوز تمدید یا تسویه‌ای ثبت نشده است.</td></tr>'
                : (loan.mozarebehEvents || [])
                    .map(
                      (ev, idx) => `<tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                        <td style="text-align:center;">${(idx + 1).toLocaleString('fa-IR')}</td>
                        <td style="text-align:center;font-weight:700;">${ev.eventType === 'SETTLEMENT' ? 'تسویه نهایی' : 'تمدید دوره'}${ev.isHistoricalPayment ? ' (قبلی)' : ''}</td>
                        <td style="text-align:center;font-family:monospace;">${escapeHtml(ev.dateJalali)}</td>
                        <td style="text-align:center;font-family:monospace;">${escapeHtml(ev.newDueDateJalali || '—')}</td>
                        <td style="text-align:left;direction:ltr;font-family:monospace;">${escapeHtml(fmtAmt(ev.principalAmountIrr))}</td>
                        <td style="text-align:left;direction:ltr;font-family:monospace;">${escapeHtml(fmtAmt(ev.profitAmountIrr))}</td>
                        <td style="text-align:left;direction:ltr;font-family:monospace;color:#b45309;">${escapeHtml(fmtAmt(ev.penaltyAmountIrr))}</td>
                        <td style="text-align:left;direction:ltr;font-family:monospace;font-weight:700;color:#047857;">${escapeHtml(fmtAmt(ev.totalPaidIrr))}</td>
                        <td>${escapeHtml(ev.sourceLabel)}</td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      `
      : `
        <h3 style="font-size:12px;font-weight:900;margin:14px 0 6px;">جدول اقساط وام</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead>
            <tr>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">قسط</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">سررسید</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">مبلغ قسط</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">دیرکرد / جریمه</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">وضعیت</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">تاریخ پرداخت</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#0f172a;color:#fff;">محل پرداخت</th>
            </tr>
          </thead>
          <tbody>
            ${(loan.installments || [])
              .map((ins, idx) => {
                const amt =
                  ins.status === 'PAID' ? ins.paidAmountIrr || ins.amountIrr : ins.amountIrr;
                const statusLabel =
                  ins.status === 'PAID'
                    ? ins.isHistoricalPayment
                      ? 'پرداخت قبلی'
                      : 'پرداخت‌شده'
                    : 'در انتظار';
                return `<tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                  <td style="text-align:center;font-weight:700;">${ins.installmentNumber.toLocaleString('fa-IR')}</td>
                  <td style="text-align:center;font-family:monospace;">${escapeHtml(ins.dueDateJalali)}</td>
                  <td style="text-align:left;direction:ltr;font-family:monospace;font-weight:700;">${escapeHtml(fmtAmt(amt))}</td>
                  <td style="text-align:left;direction:ltr;font-family:monospace;color:#b45309;">${escapeHtml(ins.penaltyAmountIrr ? fmtAmt(ins.penaltyAmountIrr) : '—')}</td>
                  <td style="text-align:center;font-weight:700;color:${ins.status === 'PAID' ? (ins.isHistoricalPayment ? '#4338ca' : '#047857') : '#b45309'};">${statusLabel}</td>
                  <td style="text-align:center;font-family:monospace;">${escapeHtml(ins.paidDateJalali || '—')}</td>
                  <td>${escapeHtml(ins.paidSourceLabel || '—')}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `;

    const standalonePenaltySectionHtml =
      (loan.penaltyPayments || []).length > 0
        ? `
        <h3 style="font-size:12px;font-weight:900;margin:14px 0 6px;">پرداخت‌های دیرکرد / جریمه جداگانه</h3>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead>
            <tr>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#78350f;color:#fff;">ردیف</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#78350f;color:#fff;">تاریخ</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#78350f;color:#fff;">مبلغ (${escapeHtml(currLabel)})</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#78350f;color:#fff;">محل پرداخت</th>
              <th style="border:1px solid #cbd5e1;padding:6px;background:#78350f;color:#fff;">توضیحات</th>
            </tr>
          </thead>
          <tbody>
            ${(loan.penaltyPayments || [])
              .map(
                (pen, idx) => `<tr style="${idx % 2 === 1 ? 'background:#fffbeb;' : ''}">
                  <td style="text-align:center;">${(idx + 1).toLocaleString('fa-IR')}</td>
                  <td style="text-align:center;font-family:monospace;">${escapeHtml(pen.dateJalali)}</td>
                  <td style="text-align:left;direction:ltr;font-family:monospace;font-weight:700;color:#b45309;">${escapeHtml(fmtAmt(pen.amountIrr))}</td>
                  <td>${escapeHtml(pen.sourceLabel)}</td>
                  <td>${escapeHtml(pen.notesFa || '—')}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `
        : '';

    const bodyHtml = `
      <div style="direction:rtl;font-family:'Vazirmatn',Tahoma,sans-serif;font-size:11px;color:#0f172a;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:16px;font-weight:900;">${escapeHtml(companyName)} — صورت‌وضعیت ${totals.isMozarebeh ? 'وام مضاربه' : 'وام اقساطی'}</h1>
            <div style="font-size:11px;font-weight:700;color:#4c1d95;margin-top:4px;">${escapeHtml(loan.titleFa)} (${escapeHtml(loan.loanCode)})</div>
          </div>
          <div style="text-align:left;font-size:10px;color:#475569;">
            <div>تاریخ چاپ: ${escapeHtml(today)}</div>
            <div>واحد پول: ${escapeHtml(currLabel)}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
            <div style="font-size:10px;color:#475569;">بانک / وام‌دهنده</div>
            <div style="font-size:12px;font-weight:800;margin-top:3px;">${escapeHtml(loan.lenderNameFa)}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
            <div style="font-size:10px;color:#475569;">${totals.isMozarebeh ? 'شروع / تمدید بعدی' : 'دریافت / سررسید اول'}</div>
            <div style="font-size:11px;font-weight:700;margin-top:3px;font-family:monospace;">${escapeHtml(loan.startDateJalali)} / ${escapeHtml(totals.isMozarebeh ? loan.nextRenewalDateJalali || loan.firstDueDateJalali : loan.firstDueDateJalali)}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
            <div style="font-size:10px;color:#475569;">وضعیت حسابداری</div>
            <div style="font-size:11px;font-weight:800;margin-top:3px;color:${loan.importedAsCapital ? '#047857' : '#475569'};">${loan.importedAsCapital ? `سرمایه (${escapeHtml(loan.capitalBankAccountLabel || '')})` : 'خارج از حسابداری اصلی'}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;">
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;">
            <div style="font-size:10px;color:#475569;">اصل وام</div>
            <div style="font-size:11px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;">${escapeHtml(fmtAmt(loan.principalAmountIrr))}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;">
            <div style="font-size:10px;color:#475569;">${totals.isMozarebeh ? 'سود پرداخت‌شده' : 'کل بازپرداخت'}</div>
            <div style="font-size:11px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;">${escapeHtml(fmtAmt(totals.isMozarebeh ? totals.profitPaidIrr : loan.totalRepaymentIrr))}</div>
          </div>
          <div style="border:1px solid #fcd34d;border-radius:8px;padding:8px 10px;background:#fffbeb;">
            <div style="font-size:10px;color:#92400e;">جمع دیرکرد / جریمه</div>
            <div style="font-size:11px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#b45309;">${escapeHtml(fmtAmt(totals.penaltyPaidIrr))}</div>
          </div>
          <div style="border:1px solid #a7f3d0;border-radius:8px;padding:8px 10px;background:#ecfdf5;">
            <div style="font-size:10px;color:#065f46;">کل پرداختی واقعی</div>
            <div style="font-size:11px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#047857;">${escapeHtml(fmtAmt(totals.totalActualPaidIrr))}</div>
          </div>
          <div style="border:1px solid #fecaca;border-radius:8px;padding:8px 10px;background:#fef2f2;">
            <div style="font-size:10px;color:#991b1b;">مانده بدهی</div>
            <div style="font-size:11px;font-weight:900;margin-top:3px;direction:ltr;text-align:left;color:#b91c1c;">${escapeHtml(fmtAmt(totals.remainingDebtIrr))}</div>
          </div>
        </div>
        ${loan.notesFa ? `<div style="margin-bottom:10px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:10px;"><strong>توضیحات:</strong> ${escapeHtml(loan.notesFa)}</div>` : ''}
        ${scheduleSectionHtml}
        ${standalonePenaltySectionHtml}
        <div style="margin-top:26px;display:flex;justify-content:space-between;font-size:10px;color:#475569;">
          <div>تهیه‌کننده: ..........................</div>
          <div>تایید مدیریت: ..........................</div>
        </div>
      </div>
    `;

    void printHtmlContent({
      title: `گزارش وام ${loan.loanCode} — ${loan.titleFa}`,
      bodyHtml,
    });
  };

  const hasPaidInEditing = editingLoan
    ? editingLoan.loanType === 'MOZAREBEH'
      ? (editingLoan.mozarebehEvents || []).length > 0
      : editingLoan.installments.some((i) => i.status === 'PAID')
    : false;

  const payTotalDisplayIrr =
    displayAmountToIrr(parseNumberFromCommas(payForm.paidAmountDisplay), displayCurrency) +
    Math.max(0, displayAmountToIrr(parseNumberFromCommas(payForm.penaltyDisplay), displayCurrency));

  const mozarebehTotalDisplayIrr =
    (mozarebehTarget?.mode === 'SETTLE'
      ? Math.max(
          0,
          displayAmountToIrr(parseNumberFromCommas(mozarebehForm.principalDisplay), displayCurrency)
        )
      : 0) +
    Math.max(
      0,
      displayAmountToIrr(parseNumberFromCommas(mozarebehForm.profitDisplay), displayCurrency)
    ) +
    Math.max(
      0,
      displayAmountToIrr(parseNumberFromCommas(mozarebehForm.penaltyDisplay), displayCurrency)
    );

  const selectedLoanTotals = selectedLoan ? getLoanTotals(selectedLoan) : null;

  return (
    <div dir="rtl" className="space-y-4">
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 flex items-center justify-center">
            <HandCoins className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              مدیریت وام‌ها، مضاربه و اقساط
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              پشتیبانی از اقساط پرداخت‌شده قبلی، وام مضاربه با تمدید دوره‌ای و ثبت جداگانه دیرکرد ({currLabel})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintLoans}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            چاپ گزارش
          </button>
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            اکسل
          </button>
          <button
            type="button"
            onClick={openCreateLoan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-violet-600 hover:bg-violet-700 text-white shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ثبت وام جدید
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            وام‌های فعال
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
            {metrics.activeCount.toLocaleString('fa-IR')} مورد
          </div>
          <div className="text-[11px] text-violet-600 dark:text-violet-400 mt-1">
            {metrics.mozarebehCount.toLocaleString('fa-IR')} مضاربه |{' '}
            {metrics.importedCapitalCount.toLocaleString('fa-IR')} سرمایه
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            مجموع اصل وام‌ها
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white mt-1" dir="ltr">
            {fmtAmt(metrics.totalPrincipalIrr)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{currLabel}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-900/60 p-4">
          <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
            مجموع دیرکرد / جریمه
          </div>
          <div className="text-lg font-black text-amber-700 dark:text-amber-300 mt-1" dir="ltr">
            {fmtAmt(metrics.totalPenaltyIrr)}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-1">
            تفکیک‌شده از اصل قسط و سود
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            کل پرداختی واقعی
          </div>
          <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1" dir="ltr">
            {fmtAmt(metrics.totalPaidIrr)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">قسط + سود مضاربه + دیرکرد</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
            مانده بدهی
          </div>
          <div className="text-lg font-black text-rose-700 dark:text-rose-300 mt-1" dir="ltr">
            {fmtAmt(metrics.remainingDebtIrr)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{currLabel}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جستجو بر اساس عنوان، کد یا نام بانک/وام‌دهنده..."
            className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
          />
        </div>
        {(
          [
            { key: 'ALL', label: 'همه' },
            { key: 'ACTIVE', label: 'فعال' },
            { key: 'MOZAREBEH', label: 'مضاربه' },
            { key: 'CLOSED', label: 'تسویه‌شده' },
            { key: 'CAPITAL', label: 'واردشده به سرمایه' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatusFilter(item.key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              statusFilter === item.key
                ? 'bg-violet-600 text-white border-violet-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Loans Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
              <tr className="text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 text-right font-black">کد / عنوان وام</th>
                <th className="py-3 px-3 text-right font-black">وام‌دهنده</th>
                <th className="py-3 px-3 text-right font-black">اصل وام ({currLabel})</th>
                <th className="py-3 px-3 text-right font-black">بازپرداخت / پرداختی</th>
                <th className="py-3 px-3 text-center font-black">پیشرفت / تمدید</th>
                <th className="py-3 px-3 text-right font-black">مانده</th>
                <th className="py-3 px-3 text-center font-black">وضعیت حسابداری</th>
                <th className="py-3 px-3 text-center font-black">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    هنوز وامی ثبت نشده است. برای شروع روی «ثبت وام جدید» کلیک کنید.
                  </td>
                </tr>
              ) : (
                filteredLoans.map((loan) => {
                  const totals = getLoanTotals(loan);
                  const pct =
                    !totals.isMozarebeh && totals.totalCount > 0
                      ? Math.round((totals.paidCount / totals.totalCount) * 100)
                      : loan.status === 'CLOSED'
                        ? 100
                        : 0;

                  return (
                    <tr
                      key={loan.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-slate-900 dark:text-white">
                            {loan.titleFa}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              totals.isMozarebeh
                                ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {totals.isMozarebeh ? 'مضاربه' : 'اقساطی'}
                          </span>
                          {loan.status === 'CLOSED' && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                              تسویه‌شده
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>{loan.loanCode}</span>
                          <span>شروع: {loan.startDateJalali}</span>
                          {totals.historicalCount > 0 && (
                            <span className="text-indigo-600 dark:text-indigo-400">
                              ({totals.historicalCount} قبلی)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-bold">
                        {loan.lenderNameFa}
                      </td>
                      <td
                        className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200"
                        dir="ltr"
                      >
                        {fmtAmt(loan.principalAmountIrr)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300" dir="ltr">
                        <div>
                          {fmtAmt(
                            totals.isMozarebeh
                              ? totals.totalActualPaidIrr
                              : loan.totalRepaymentIrr
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {totals.isMozarebeh
                            ? `سود پرداختی: ${fmtAmt(totals.profitPaidIrr)}`
                            : `سود: ${loan.interestRatePct}٪`}
                        </div>
                        {totals.penaltyPaidIrr > 0 && (
                          <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            دیرکرد: {fmtAmt(totals.penaltyPaidIrr)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {totals.isMozarebeh ? (
                          <div className="space-y-0.5">
                            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                              {loan.status === 'CLOSED'
                                ? `تسویه (${totals.renewalCount} تمدید)`
                                : `دوره ${loan.renewalMonths || 6} ماهه`}
                            </div>
                            {loan.status === 'ACTIVE' && (
                              <div className="text-[10px] text-slate-500">
                                تمدید بعدی: {loan.nextRenewalDateJalali || loan.firstDueDateJalali}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              {totals.paidCount} از {totals.totalCount} قسط
                            </div>
                            <div className="w-24 mx-auto h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-1">
                              <div
                                className="h-full bg-emerald-500 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </>
                        )}
                      </td>
                      <td
                        className="py-3 px-3 font-black text-rose-600 dark:text-rose-400"
                        dir="ltr"
                      >
                        {fmtAmt(totals.remainingDebtIrr)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {loan.importedAsCapital ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            واردشده به‌عنوان سرمایه
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openImportCapital(loan)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 text-[10px] font-bold cursor-pointer"
                            title="ورود اصل وام به‌عنوان سرمایه به موجودی بانک و حسابداری"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            ورود به‌عنوان سرمایه
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLoanId(loan.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 hover:bg-violet-100 text-[11px] font-bold cursor-pointer"
                          >
                            {totals.isMozarebeh ? (
                              <RefreshCw className="w-3.5 h-3.5" />
                            ) : (
                              <ListChecks className="w-3.5 h-3.5" />
                            )}
                            {totals.isMozarebeh ? 'دوره‌ها / تمدید' : 'اقساط'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintSingleLoan(loan)}
                            className="p-1.5 rounded-lg border border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                            title="چاپ گزارش این وام"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditLoan(loan)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="ویرایش"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!loan.importedAsCapital && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(loan)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="حذف وام"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* Create / Edit Loan Modal */}
      {isLoanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {editingLoan ? `ویرایش وام ${editingLoan.loanCode}` : 'ثبت وام جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsLoanModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveLoan} className="p-5 overflow-y-auto space-y-4">
              {/* Loan Type Switch */}
              {!editingLoan && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    نوع وام
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLoanForm({ ...loanForm, loanType: 'INSTALLMENT' })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        loanForm.loanType === 'INSTALLMENT'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <ListChecks className="w-4 h-4" />
                      وام اقساطی (ماهانه)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoanForm({ ...loanForm, loanType: 'MOZAREBEH' })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        loanForm.loanType === 'MOZAREBEH'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <RefreshCw className="w-4 h-4" />
                      وام مضاربه (تمدید دوره‌ای)
                    </button>
                  </div>
                </div>
              )}

              {hasPaidInEditing && loanForm.loanType === 'INSTALLMENT' && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  چون حداقل یک قسط این وام پرداخت شده است، فقط عنوان، نام وام‌دهنده و توضیحات قابل ویرایش است.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    عنوان وام *
                  </label>
                  <input
                    required
                    type="text"
                    value={loanForm.titleFa}
                    onChange={(e) => setLoanForm({ ...loanForm, titleFa: e.target.value })}
                    placeholder={
                      loanForm.loanType === 'MOZAREBEH'
                        ? 'مثال: مضاربه ۶ ماهه بانک ملی'
                        : 'مثال: وام سرمایه در گردش بانک ملت'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    بانک / وام‌دهنده *
                  </label>
                  <input
                    required
                    type="text"
                    value={loanForm.lenderNameFa}
                    onChange={(e) => setLoanForm({ ...loanForm, lenderNameFa: e.target.value })}
                    placeholder="مثال: بانک ملت شعبه مرکزی"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    مبلغ اصل وام ({currLabel}) *
                  </label>
                  <input
                    required
                    disabled={hasPaidInEditing || Boolean(editingLoan?.importedAsCapital)}
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={loanForm.principalDisplay}
                    onChange={(e) => {
                      const val = e.target.value;
                      const formatted = val ? formatWithCommas(parseNumberFromCommas(val)) : '';
                      const calc = recalcLoanPreview(
                        formatted,
                        loanForm.interestRatePct,
                        loanForm.installmentCount
                      );
                      setLoanForm({
                        ...loanForm,
                        principalDisplay: formatted,
                        ...calc,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {loanForm.loanType === 'MOZAREBEH'
                      ? 'درصد سود هر دوره (%)'
                      : 'درصد سود کل (%)'}
                  </label>
                  <input
                    disabled={hasPaidInEditing && loanForm.loanType === 'INSTALLMENT'}
                    type="number"
                    min="0"
                    max="200"
                    step="0.1"
                    dir="ltr"
                    value={loanForm.interestRatePct}
                    onChange={(e) => {
                      const rate = e.target.value;
                      const calc = recalcLoanPreview(
                        loanForm.principalDisplay,
                        rate,
                        loanForm.installmentCount
                      );
                      setLoanForm({
                        ...loanForm,
                        interestRatePct: rate,
                        ...calc,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-60"
                  />
                </div>

                {loanForm.loanType === 'MOZAREBEH' ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مدت هر دوره تمدید (ماه) *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          required
                          type="number"
                          min="1"
                          max="60"
                          dir="ltr"
                          value={loanForm.renewalMonths}
                          onChange={(e) => {
                            const m = e.target.value;
                            const numM = Math.max(1, Math.round(Number(m) || 6));
                            const start =
                              normalizeJalaliDateString(loanForm.startDateJalali) ||
                              getTodayJalali();
                            setLoanForm({
                              ...loanForm,
                              renewalMonths: m,
                              nextRenewalDateJalali: addJalaliMonths(start, numM),
                            });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        />
                        {[6, 12].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              const start =
                                normalizeJalaliDateString(loanForm.startDateJalali) ||
                                getTodayJalali();
                              setLoanForm({
                                ...loanForm,
                                renewalMonths: String(preset),
                                nextRenewalDateJalali: addJalaliMonths(start, preset),
                              });
                            }}
                            className="px-2.5 py-2 rounded-xl text-[11px] font-bold border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 whitespace-nowrap cursor-pointer"
                          >
                            {preset} ماه
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مبلغ سود برآوردی هر دوره ({currLabel})
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={loanForm.cycleProfitDisplay}
                        onChange={(e) =>
                          setLoanForm({
                            ...loanForm,
                            cycleProfitDisplay: e.target.value
                              ? formatWithCommas(parseNumberFromCommas(e.target.value))
                              : '',
                          })
                        }
                        placeholder="مثلاً سود ۶ ماهه"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                    <div>
                      <JalaliDatePicker
                        label="تاریخ دریافت / شروع مضاربه"
                        value={loanForm.startDateJalali}
                        onChange={(val) => setLoanForm({ ...loanForm, startDateJalali: val })}
                      />
                    </div>
                    <div>
                      <JalaliDatePicker
                        label="سررسید تمدید / تسویه بعدی"
                        value={loanForm.nextRenewalDateJalali}
                        onChange={(val) => setLoanForm({ ...loanForm, nextRenewalDateJalali: val })}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تعداد اقساط (ماه) *
                      </label>
                      <input
                        required
                        disabled={hasPaidInEditing}
                        type="number"
                        min="1"
                        max="360"
                        dir="ltr"
                        value={loanForm.installmentCount}
                        onChange={(e) => {
                          const count = e.target.value;
                          const calc = recalcLoanPreview(
                            loanForm.principalDisplay,
                            loanForm.interestRatePct,
                            count
                          );
                          setLoanForm({
                            ...loanForm,
                            installmentCount: count,
                            ...calc,
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        کل مبلغ بازپرداخت ({currLabel})
                      </label>
                      <input
                        disabled={hasPaidInEditing}
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={loanForm.totalRepaymentDisplay}
                        onChange={(e) => {
                          const formatted = e.target.value
                            ? formatWithCommas(parseNumberFromCommas(e.target.value))
                            : '';
                          const totalNum = parseNumberFromCommas(formatted) || 0;
                          const count = Math.max(
                            1,
                            Math.round(Number(loanForm.installmentCount) || 1)
                          );
                          setLoanForm({
                            ...loanForm,
                            totalRepaymentDisplay: formatted,
                            installmentAmountDisplay:
                              totalNum > 0 ? formatWithCommas(Math.round(totalNum / count)) : '',
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مبلغ هر قسط ({currLabel})
                      </label>
                      <input
                        disabled={hasPaidInEditing}
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={loanForm.installmentAmountDisplay}
                        onChange={(e) =>
                          setLoanForm({
                            ...loanForm,
                            installmentAmountDisplay: e.target.value
                              ? formatWithCommas(parseNumberFromCommas(e.target.value))
                              : '',
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-60"
                      />
                    </div>
                    {!editingLoan && (
                      <div>
                        <label className="block text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                          تعداد اقساط پرداخت‌شده قبل از شروع کار با برنامه
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={Math.max(1, Math.round(Number(loanForm.installmentCount) || 12))}
                          dir="ltr"
                          value={loanForm.paidInstallmentsCount}
                          onChange={(e) =>
                            setLoanForm({ ...loanForm, paidInstallmentsCount: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/30 text-xs font-bold"
                        />
                        <p className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-1">
                          اقساط ۱ تا این عدد بدون کسر از موجودی فعلی بانک یا صندوق، «پرداخت قبلی» می‌شوند.
                        </p>
                      </div>
                    )}
                    <div>
                      <JalaliDatePicker
                        label="تاریخ دریافت وام"
                        value={loanForm.startDateJalali}
                        onChange={(val) => setLoanForm({ ...loanForm, startDateJalali: val })}
                      />
                    </div>
                    <div>
                      <JalaliDatePicker
                        label="سررسید اولین قسط"
                        value={loanForm.firstDueDateJalali}
                        disabled={hasPaidInEditing}
                        onChange={(val) => setLoanForm({ ...loanForm, firstDueDateJalali: val })}
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    توضیحات
                  </label>
                  <textarea
                    rows={2}
                    value={loanForm.notesFa}
                    onChange={(e) => setLoanForm({ ...loanForm, notesFa: e.target.value })}
                    placeholder="شماره پرونده، ضامن یا یادداشت..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLoanModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'در حال ذخیره...' : editingLoan ? 'ذخیره تغییرات' : 'ثبت وام'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loan Details Modal (Installments OR Mozarebeh + Standalone Penalties) */}
      {selectedLoan && selectedLoanTotals && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {selectedLoanTotals.isMozarebeh ? 'مدیریت وام مضاربه' : 'جدول اقساط'} —{' '}
                    {selectedLoan.titleFa} ({selectedLoan.loanCode})
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      selectedLoan.status === 'CLOSED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                    }`}
                  >
                    {selectedLoan.status === 'CLOSED' ? 'تسویه‌شده' : 'فعال'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  وام‌دهنده: {selectedLoan.lenderNameFa} | اصل وام:{' '}
                  {fmtAmt(selectedLoan.principalAmountIrr)} {currLabel}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => openPenaltyModal(selectedLoan)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
                >
                  <BadgeAlert className="w-3.5 h-3.5" />
                  ثبت دیرکرد جداگانه
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSingleLoan(selectedLoan)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  چاپ این وام
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLoanId(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">اصل وام</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5" dir="ltr">
                    {fmtAmt(selectedLoan.principalAmountIrr)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">
                    {selectedLoanTotals.isMozarebeh ? 'سود پرداخت‌شده' : 'کل بازپرداخت'}
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5" dir="ltr">
                    {fmtAmt(
                      selectedLoanTotals.isMozarebeh
                        ? selectedLoanTotals.profitPaidIrr
                        : selectedLoan.totalRepaymentIrr
                    )}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    جمع دیرکرد / جریمه
                  </div>
                  <div className="text-sm font-black text-amber-700 dark:text-amber-300 mt-0.5" dir="ltr">
                    {fmtAmt(selectedLoanTotals.penaltyPaidIrr)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    کل پرداختی واقعی
                  </div>
                  <div
                    className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-0.5"
                    dir="ltr"
                  >
                    {fmtAmt(selectedLoanTotals.totalActualPaidIrr)}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-900 dark:text-sky-200 flex items-center justify-between flex-wrap gap-2">
                <span>
                  پرداخت اقساط، سود مضاربه و دیرکرد مستقیماً از موجودی بانک/صندوق کسر می‌شود و{' '}
                  <strong>وارد هزینه‌ها و سود و زیان نمی‌شود</strong>.
                </span>
                {selectedLoan.importedAsCapital ? (
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    سرمایه به {selectedLoan.capitalBankAccountLabel} در تاریخ{' '}
                    {selectedLoan.capitalDateJalali} وارد شده است
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openImportCapital(selectedLoan)}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
                  >
                    ورود وام به‌عنوان سرمایه به حسابداری
                  </button>
                )}
              </div>

              {/* Mozarebeh Body OR Installments Table */}
              {selectedLoanTotals.isMozarebeh ? (
                <div className="space-y-3">
                  {selectedLoan.status === 'ACTIVE' && (
                    <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-black text-indigo-900 dark:text-indigo-200">
                          سررسید تمدید بعدی:{' '}
                          <span className="font-mono">
                            {selectedLoan.nextRenewalDateJalali || selectedLoan.firstDueDateJalali}
                          </span>
                        </div>
                        <div className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5">
                          مدت دوره: {selectedLoan.renewalMonths || 6} ماه | سود برآوردی هر دوره:{' '}
                          {fmtAmt(selectedLoan.cycleProfitAmountIrr || 0)} {currLabel}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openMozarebehModal(selectedLoan, 'RENEW')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                          پرداخت سود و تمدید دوره
                        </button>
                        <button
                          type="button"
                          onClick={() => openMozarebehModal(selectedLoan, 'SETTLE')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          تسویه نهایی وام
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800">
                        <tr className="text-slate-600 dark:text-slate-300">
                          <th className="py-2.5 px-3 text-center">نوع</th>
                          <th className="py-2.5 px-3 text-center">تاریخ ثبت</th>
                          <th className="py-2.5 px-3 text-center">تمدید تا</th>
                          <th className="py-2.5 px-3 text-right">اصل</th>
                          <th className="py-2.5 px-3 text-right">سود دوره</th>
                          <th className="py-2.5 px-3 text-right">دیرکرد</th>
                          <th className="py-2.5 px-3 text-right">جمع پرداختی</th>
                          <th className="py-2.5 px-3 text-right">محل پرداخت</th>
                          <th className="py-2.5 px-3 text-center">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(selectedLoan.mozarebehEvents || []).length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-8 text-center text-slate-400">
                              هنوز رویداد تمدید یا تسویه‌ای برای این وام مضاربه ثبت نشده است.
                            </td>
                          </tr>
                        ) : (
                          (selectedLoan.mozarebehEvents || []).map((ev) => (
                            <tr
                              key={ev.id}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                            >
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    ev.eventType === 'SETTLEMENT'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                                  }`}
                                >
                                  {ev.eventType === 'SETTLEMENT' ? 'تسویه نهایی' : 'تمدید دوره'}
                                </span>
                                {ev.isHistoricalPayment && (
                                  <div className="text-[9px] text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">
                                    پرداخت قبلی
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">
                                {ev.dateJalali}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">
                                {ev.newDueDateJalali || '—'}
                              </td>
                              <td className="py-2.5 px-3" dir="ltr">
                                {ev.principalAmountIrr > 0 ? fmtAmt(ev.principalAmountIrr) : '—'}
                              </td>
                              <td className="py-2.5 px-3" dir="ltr">
                                {ev.profitAmountIrr > 0 ? fmtAmt(ev.profitAmountIrr) : '—'}
                              </td>
                              <td
                                className="py-2.5 px-3 text-amber-700 dark:text-amber-300 font-bold"
                                dir="ltr"
                              >
                                {ev.penaltyAmountIrr > 0 ? fmtAmt(ev.penaltyAmountIrr) : '—'}
                              </td>
                              <td
                                className="py-2.5 px-3 text-emerald-700 dark:text-emerald-300 font-black"
                                dir="ltr"
                              >
                                {fmtAmt(ev.totalPaidIrr)}
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                                {ev.sourceLabel}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevertEventTarget({ loan: selectedLoan, event: ev })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-[10px] font-bold cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  برگشت
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800">
                      <tr className="text-slate-600 dark:text-slate-300">
                        <th className="py-2.5 px-3 text-center">قسط</th>
                        <th className="py-2.5 px-3 text-center">سررسید</th>
                        <th className="py-2.5 px-3 text-right">مبلغ قسط ({currLabel})</th>
                        <th className="py-2.5 px-3 text-right">دیرکرد</th>
                        <th className="py-2.5 px-3 text-center">وضعیت</th>
                        <th className="py-2.5 px-3 text-right">محل و تاریخ پرداخت</th>
                        <th className="py-2.5 px-3 text-center">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedLoan.installments.map((ins) => (
                        <tr
                          key={ins.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2.5 px-3 text-center font-bold">
                            #{ins.installmentNumber}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {ins.dueDateJalali}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold" dir="ltr">
                            {fmtAmt(ins.status === 'PAID' ? ins.paidAmountIrr : ins.amountIrr)}
                          </td>
                          <td
                            className="py-2.5 px-3 font-bold text-amber-700 dark:text-amber-300"
                            dir="ltr"
                          >
                            {ins.penaltyAmountIrr && ins.penaltyAmountIrr > 0
                              ? fmtAmt(ins.penaltyAmountIrr)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {ins.status === 'PAID' ? (
                              ins.isHistoricalPayment ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                  <History className="w-3 h-3" />
                                  پرداخت قبلی
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  پرداخت‌شده
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                <Clock className="w-3 h-3" />
                                در انتظار
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                            {ins.status === 'PAID'
                              ? `${ins.paidSourceLabel || '-'} | ${ins.paidDateJalali || '-'}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {ins.status === 'PAID' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevertTarget({ loan: selectedLoan, installment: ins })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-[10px] font-bold cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                برگشت
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openPayInstallment(selectedLoan, ins, false)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  پرداخت قسط
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPayInstallment(selectedLoan, ins, true)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-[10px] font-bold cursor-pointer"
                                  title="ثبت به‌عنوان قسط پرداخت‌شده قبلی بدون کسر از موجودی"
                                >
                                  پرداخت قبلی
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Standalone Late Penalties Section */}
              {(selectedLoan.penaltyPayments || []).length > 0 && (
                <div className="border border-amber-200 dark:border-amber-800/70 rounded-2xl overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800/70 flex items-center justify-between">
                    <span className="text-xs font-black text-amber-900 dark:text-amber-200">
                      پرداخت‌های دیرکرد / جریمه جداگانه
                    </span>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      {(selectedLoan.penaltyPayments || []).length.toLocaleString('fa-IR')} مورد
                    </span>
                  </div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-amber-100 dark:divide-amber-900/40">
                      {(selectedLoan.penaltyPayments || []).map((pen) => (
                        <tr key={pen.id}>
                          <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                            {pen.dateJalali}
                          </td>
                          <td
                            className="py-2 px-3 font-black text-amber-700 dark:text-amber-300"
                            dir="ltr"
                          >
                            {fmtAmt(pen.amountIrr)} {currLabel}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                            {pen.sourceLabel}
                            {pen.notesFa ? ` — ${pen.notesFa}` : ''}
                          </td>
                          <td className="py-2 px-3 text-left">
                            <button
                              type="button"
                              onClick={() =>
                                setDeletePenaltyTarget({ loan: selectedLoan, penalty: pen })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-[10px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              حذف
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pay Installment Modal */}
      {payingTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/30">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {payForm.isHistoricalPayment ? 'ثبت پرداخت قبلی قسط' : 'پرداخت قسط'} #
                {payingTarget.installment.installmentNumber} — {payingTarget.loan.titleFa}
              </h3>
              <button
                type="button"
                onClick={() => setPayingTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPayInstallment} className="p-5 overflow-y-auto space-y-3.5">
              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payForm.isHistoricalPayment}
                  onChange={(e) =>
                    setPayForm({ ...payForm, isHistoricalPayment: e.target.checked })
                  }
                  className="mt-0.5 rounded border-indigo-400"
                />
                <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                  پرداخت قبلی بوده (از موجودی فعلی بانک یا صندوق کسر نشود)
                </span>
              </label>

              {!payForm.isHistoricalPayment && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayForm({ ...payForm, sourceType: 'BANK' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        payForm.sourceType === 'BANK'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Landmark className="w-4 h-4" />
                      از حساب بانکی
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayForm({ ...payForm, sourceType: 'CASH' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        payForm.sourceType === 'CASH'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      از صندوق
                    </button>
                  </div>
                  {payForm.sourceType === 'BANK' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        حساب بانکی مبدأ *
                      </label>
                      <select
                        required
                        value={payForm.bankAccountId}
                        onChange={(e) => setPayForm({ ...payForm, bankAccountId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="">انتخاب کنید...</option>
                        {bankAccounts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.bankNameFa} {b.accountNumber ? `(${b.accountNumber})` : ''} — موجودی:{' '}
                            {fmtAmt(b.balanceIrr)} {currLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        صندوق مبدأ *
                      </label>
                      <select
                        required
                        value={payForm.cashBoxId}
                        onChange={(e) => setPayForm({ ...payForm, cashBoxId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="">انتخاب کنید...</option>
                        {cashBoxes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.titleFa} — موجودی: {fmtAmt(c.balanceIrr)} {currLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  مبلغ قسط اصلی ({currLabel}) *
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={payForm.paidAmountDisplay}
                  onChange={(e) =>
                    setPayForm({
                      ...payForm,
                      paidAmountDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-700 dark:text-amber-300 mb-1">
                  مبلغ دیرکرد / جریمه جداگانه ({currLabel}) — اختیاری
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={payForm.penaltyDisplay}
                  onChange={(e) =>
                    setPayForm({
                      ...payForm,
                      penaltyDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  placeholder="۰"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-xs font-bold"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">
                  {payForm.isHistoricalPayment ? 'جمع کل ثبت‌شده:' : 'جمع کل کسرشده از حساب:'}
                </span>
                <span className="font-black text-emerald-700 dark:text-emerald-300" dir="ltr">
                  {fmtAmt(payTotalDisplayIrr)} {currLabel}
                </span>
              </div>

              <JalaliDatePicker
                label="تاریخ پرداخت *"
                value={payForm.paidDateJalali}
                onChange={(val) => setPayForm({ ...payForm, paidDateJalali: val })}
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  یادداشت / کد پیگیری
                </label>
                <input
                  type="text"
                  value={payForm.notesFa}
                  onChange={(e) => setPayForm({ ...payForm, notesFa: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy
                    ? 'در حال ثبت...'
                    : payForm.isHistoricalPayment
                      ? 'ثبت پرداخت قبلی'
                      : 'تایید و پرداخت قسط'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mozarebeh Renew / Settle Modal */}
      {mozarebehTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div
              className={`p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between ${
                mozarebehTarget.mode === 'SETTLE'
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'bg-indigo-50/70 dark:bg-indigo-950/30'
              }`}
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {mozarebehTarget.mode === 'SETTLE'
                  ? 'تسویه نهایی وام مضاربه'
                  : 'پرداخت سود و تمدید دوره مضاربه'}{' '}
                — {mozarebehTarget.loan.titleFa}
              </h3>
              <button
                type="button"
                onClick={() => setMozarebehTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmMozarebeh} className="p-5 overflow-y-auto space-y-3.5">
              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mozarebehForm.isHistoricalPayment}
                  onChange={(e) =>
                    setMozarebehForm({ ...mozarebehForm, isHistoricalPayment: e.target.checked })
                  }
                  className="mt-0.5 rounded border-indigo-400"
                />
                <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                  پرداخت قبلی بوده (از موجودی فعلی بانک یا صندوق کسر نشود)
                </span>
              </label>

              {!mozarebehForm.isHistoricalPayment && mozarebehTotalDisplayIrr > 0 && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMozarebehForm({ ...mozarebehForm, sourceType: 'BANK' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        mozarebehForm.sourceType === 'BANK'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Landmark className="w-4 h-4" />
                      از حساب بانکی
                    </button>
                    <button
                      type="button"
                      onClick={() => setMozarebehForm({ ...mozarebehForm, sourceType: 'CASH' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        mozarebehForm.sourceType === 'CASH'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      از صندوق
                    </button>
                  </div>
                  {mozarebehForm.sourceType === 'BANK' ? (
                    <select
                      required
                      value={mozarebehForm.bankAccountId}
                      onChange={(e) =>
                        setMozarebehForm({ ...mozarebehForm, bankAccountId: e.target.value })
                      }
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
                      value={mozarebehForm.cashBoxId}
                      onChange={(e) =>
                        setMozarebehForm({ ...mozarebehForm, cashBoxId: e.target.value })
                      }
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
                </>
              )}

              {mozarebehTarget.mode === 'SETTLE' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    مبلغ اصل وام تسویه‌شده ({currLabel}) *
                  </label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={mozarebehForm.principalDisplay}
                    onChange={(e) =>
                      setMozarebehForm({
                        ...mozarebehForm,
                        principalDisplay: e.target.value
                          ? formatWithCommas(parseNumberFromCommas(e.target.value))
                          : '',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  مبلغ سود مضاربه ({currLabel})
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={mozarebehForm.profitDisplay}
                  onChange={(e) =>
                    setMozarebehForm({
                      ...mozarebehForm,
                      profitDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  placeholder="۰"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-700 dark:text-amber-300 mb-1">
                  مبلغ دیرکرد / جریمه جداگانه ({currLabel}) — اختیاری
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={mozarebehForm.penaltyDisplay}
                  onChange={(e) =>
                    setMozarebehForm({
                      ...mozarebehForm,
                      penaltyDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  placeholder="۰"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-xs font-bold"
                />
              </div>

              {mozarebehTarget.mode === 'RENEW' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      مدت تمدید جدید (ماه)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      dir="ltr"
                      value={mozarebehForm.nextRenewalMonths}
                      onChange={(e) => {
                        const m = e.target.value;
                        const numM = Math.max(1, Math.round(Number(m) || 6));
                        const base =
                          normalizeJalaliDateString(
                            mozarebehTarget.loan.nextRenewalDateJalali ||
                              mozarebehTarget.loan.firstDueDateJalali
                          ) || getTodayJalali();
                        setMozarebehForm({
                          ...mozarebehForm,
                          nextRenewalMonths: m,
                          newDueDateJalali: addJalaliMonths(base, numM),
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <JalaliDatePicker
                      label="سررسید بعدی"
                      value={mozarebehForm.newDueDateJalali}
                      onChange={(val) =>
                        setMozarebehForm({ ...mozarebehForm, newDueDateJalali: val })
                      }
                    />
                  </div>
                </div>
              )}

              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">
                  {mozarebehForm.isHistoricalPayment ? 'جمع کل ثبت‌شده:' : 'جمع کل کسرشده از حساب:'}
                </span>
                <span className="font-black text-emerald-700 dark:text-emerald-300" dir="ltr">
                  {fmtAmt(mozarebehTotalDisplayIrr)} {currLabel}
                </span>
              </div>

              <JalaliDatePicker
                label="تاریخ ثبت *"
                value={mozarebehForm.dateJalali}
                onChange={(val) => setMozarebehForm({ ...mozarebehForm, dateJalali: val })}
              />
              <input
                type="text"
                value={mozarebehForm.notesFa}
                onChange={(e) => setMozarebehForm({ ...mozarebehForm, notesFa: e.target.value })}
                placeholder="یادداشت / شماره فیش یا قرارداد تمدید..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMozarebehTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className={`px-5 py-2 rounded-xl text-xs font-black text-white disabled:opacity-50 cursor-pointer ${
                    mozarebehTarget.mode === 'SETTLE'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {isBusy
                    ? 'در حال ثبت...'
                    : mozarebehTarget.mode === 'SETTLE'
                      ? 'تایید و تسویه نهایی'
                      : 'تایید و تمدید دوره'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Late Penalty Modal */}
      {penaltyTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-amber-50 dark:bg-amber-950/30">
              <h3 className="text-sm font-black text-amber-900 dark:text-amber-200">
                ثبت پرداخت دیرکرد جداگانه — {penaltyTarget.titleFa}
              </h3>
              <button
                type="button"
                onClick={() => setPenaltyTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPenalty} className="p-5 space-y-3.5">
              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={penaltyForm.isHistoricalPayment}
                  onChange={(e) =>
                    setPenaltyForm({ ...penaltyForm, isHistoricalPayment: e.target.checked })
                  }
                  className="mt-0.5 rounded border-indigo-400"
                />
                <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                  پرداخت قبلی بوده (از موجودی فعلی بانک یا صندوق کسر نشود)
                </span>
              </label>

              {!penaltyForm.isHistoricalPayment && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPenaltyForm({ ...penaltyForm, sourceType: 'BANK' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        penaltyForm.sourceType === 'BANK'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Landmark className="w-4 h-4" />
                      از حساب بانکی
                    </button>
                    <button
                      type="button"
                      onClick={() => setPenaltyForm({ ...penaltyForm, sourceType: 'CASH' })}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                        penaltyForm.sourceType === 'CASH'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      از صندوق
                    </button>
                  </div>
                  {penaltyForm.sourceType === 'BANK' ? (
                    <select
                      required
                      value={penaltyForm.bankAccountId}
                      onChange={(e) =>
                        setPenaltyForm({ ...penaltyForm, bankAccountId: e.target.value })
                      }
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
                      value={penaltyForm.cashBoxId}
                      onChange={(e) =>
                        setPenaltyForm({ ...penaltyForm, cashBoxId: e.target.value })
                      }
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
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                  مبلغ دیرکرد / جریمه ({currLabel}) *
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={penaltyForm.amountDisplay}
                  onChange={(e) =>
                    setPenaltyForm({
                      ...penaltyForm,
                      amountDisplay: e.target.value
                        ? formatWithCommas(parseNumberFromCommas(e.target.value))
                        : '',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-xs font-bold"
                />
              </div>

              <JalaliDatePicker
                label="تاریخ پرداخت *"
                value={penaltyForm.dateJalali}
                onChange={(val) => setPenaltyForm({ ...penaltyForm, dateJalali: val })}
              />
              <input
                type="text"
                value={penaltyForm.notesFa}
                onChange={(e) => setPenaltyForm({ ...penaltyForm, notesFa: e.target.value })}
                placeholder="توضیحات / شماره پیگیری..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPenaltyTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'در حال ثبت...' : 'ثبت پرداخت دیرکرد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Loan As Capital Modal */}
      {capitalTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-amber-50 dark:bg-amber-950/30">
              <h3 className="text-sm font-black text-amber-900 dark:text-amber-200">
                تایید ورود وام به‌عنوان سرمایه به حسابداری
              </h3>
              <button
                type="button"
                onClick={() => setCapitalTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmImportCapital} className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                با تایید این عملیات، مبلغ اصل وام{' '}
                <strong>
                  {fmtAmt(capitalTarget.principalAmountIrr)} {currLabel}
                </strong>{' '}
                به موجودی حساب بانکی انتخاب‌شده اضافه می‌شود و سند حسابداری سرمایه صادر خواهد شد.
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  حساب بانکی مقصد *
                </label>
                <select
                  required
                  value={capitalForm.bankAccountId}
                  onChange={(e) =>
                    setCapitalForm({ ...capitalForm, bankAccountId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="">انتخاب کنید...</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankNameFa} {b.accountNumber ? `(${b.accountNumber})` : ''} — موجودی فعلی:{' '}
                      {fmtAmt(b.balanceIrr)} {currLabel}
                    </option>
                  ))}
                </select>
              </div>
              <JalaliDatePicker
                label="تاریخ سند و واریز *"
                value={capitalForm.dateJalali}
                onChange={(val) => setCapitalForm({ ...capitalForm, dateJalali: val })}
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات سند
                </label>
                <input
                  type="text"
                  value={capitalForm.notesFa}
                  onChange={(e) => setCapitalForm({ ...capitalForm, notesFa: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCapitalTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'در حال ثبت...' : 'تایید و ورود به حسابداری'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف وام"
        message={
          deleteTarget
            ? `آیا از حذف وام «${deleteTarget.titleFa}» مطمئن هستید؟ در صورت وجود پرداخت‌های متصل به بانک یا صندوق، مبلغ آن‌ها بازگردانده می‌شود.`
            : ''
        }
        isLoading={isBusy}
        onConfirm={() => void handleConfirmDeleteLoan()}
        onClose={() => setDeleteTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(revertTarget)}
        title="لغو پرداخت قسط"
        message={
          revertTarget
            ? revertTarget.installment.isHistoricalPayment
              ? `آیا وضعیت «پرداخت قبلی» قسط #${revertTarget.installment.installmentNumber} لغو شود؟ (موجودی بانک/صندوق تغییری نمی‌کند)`
              : `آیا پرداخت قسط #${revertTarget.installment.installmentNumber} لغو شود و مبلغ به ${revertTarget.installment.paidSourceLabel || 'حساب مبدأ'} بازگردد؟`
            : ''
        }
        confirmText="لغو پرداخت"
        isLoading={isBusy}
        onConfirm={() => void handleConfirmRevertInstallment()}
        onClose={() => setRevertTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(revertEventTarget)}
        title="لغو رویداد مضاربه"
        message={
          revertEventTarget
            ? revertEventTarget.event.isHistoricalPayment
              ? `آیا این رویداد ${revertEventTarget.event.eventType === 'SETTLEMENT' ? 'تسویه نهایی' : 'تمدید دوره'} حذف شود؟ (موجودی حساب تغییری نمی‌کند)`
              : `آیا این رویداد ${revertEventTarget.event.eventType === 'SETTLEMENT' ? 'تسویه نهایی' : 'تمدید دوره'} لغو شود و مبلغ به ${revertEventTarget.event.sourceLabel} بازگردد؟`
            : ''
        }
        confirmText="لغو رویداد"
        isLoading={isBusy}
        onConfirm={() => void handleConfirmRevertMozarebehEvent()}
        onClose={() => setRevertEventTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deletePenaltyTarget)}
        title="حذف پرداخت دیرکرد"
        message={
          deletePenaltyTarget
            ? deletePenaltyTarget.penalty.isHistoricalPayment
              ? 'آیا این رکورد دیرکرد قبلی حذف شود؟ (موجودی حساب تغییری نمی‌کند)'
              : `آیا این پرداخت دیرکرد حذف شود و مبلغ به ${deletePenaltyTarget.penalty.sourceLabel} بازگردد؟`
            : ''
        }
        confirmText="حذف دیرکرد"
        isLoading={isBusy}
        onConfirm={() => void handleConfirmDeletePenalty()}
        onClose={() => setDeletePenaltyTarget(null)}
      />
    </div>
  );
};
