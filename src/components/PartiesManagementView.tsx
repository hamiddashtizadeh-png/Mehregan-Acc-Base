import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building2,
  User,
  Phone,
  Smartphone,
  MapPin,
  FileText,
  CreditCard,
  Briefcase,
  Wrench,
  Eye,
  Edit2,
  Trash2,
  RefreshCw,
  Plus,
  ShieldAlert,
  ArrowUpDown,
  FileCheck2,
  History,
  X,
  ExternalLink,
  Wallet,
  Printer,
  Download,
  FileSpreadsheet,
  Scale,
  Coins,
  Mail,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ShoppingBag,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  Check,
  Send,
} from 'lucide-react';
import {
  PartyRecord,
  PartyPrimaryType,
  PersonType,
  PartyStatus,
  PartyTransactionRecord,
  DuplicateCandidate,
  FoundationDataResponse,
  SalesInvoiceRecord,
  PurchaseInvoiceRecord,
  InstallationJobRecord,
  ChequeRecord,
  TreasuryTransactionRecord,
} from '../types/foundation';
import { PriceInput } from './PriceInput';
import {
  printHtmlContent,
  escapePrintHtml,
  buildPrintHeaderHtml,
  buildPrintSignaturesHtml,
  buildPrintFooterHtml,
} from '../utils/printUtils';
import { printBalanceConfirmationSheet } from '../utils/balanceConfirmationPrint';
import {
  dispatchPartyAction,
  OPEN_PARTY_PROFILE_EVENT,
  PARTY_UPDATED_EVENT,
} from '../utils/partyActionBridge';
import { PartyShareModal } from './shared/PartyShareModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { GoldColleagueTradeModal } from './GoldColleagueTradeModal';
import { SmartPartyExcelImportModal } from './parties/SmartPartyExcelImportModal';
import { useColumnResizable } from '../hooks/useColumnResizable';
import { ResizableTh } from './ui/ResizableTh';
import { Button, Input, Badge, Card, StatCard, CollapsibleReportSummary, FeedbackDialog, JalaliDatePicker } from './ui';
import { getTodayJalali, addJalaliMonths, normalizeJalaliDateString } from '../utils/jalaliDate';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
  formatCounterUnitEquivalent,
  normalizeInlineCurrencyText,
} from '../utils/currencyUtils';

interface PartiesManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
  onNavigateTab?: (tab: string) => void;
}

const TYPE_CONFIG: Record<
  PartyPrimaryType,
  { labelFa: string; colorClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  CUSTOMER: {
    labelFa: 'مشتری',
    colorClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: User,
  },
  SUPPLIER: {
    labelFa: 'تأمین‌کننده',
    colorClass: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: Building2,
  },
  INSTALLER: {
    labelFa: 'نصاب / تکنسین',
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Wrench,
  },
  PARTNER_OTHER: {
    labelFa: 'همکار / سایر',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Briefcase,
  },
};

export const PartiesManagementView: React.FC<PartiesManagementViewProps> = ({
  foundationData,
  onRefresh,
  onNavigateTab,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const isGoldIndustry = foundationData.industryProfile?.code === 'GOLD_JEWELRY';
  const [parties, setParties] = useState<PartyRecord[]>(foundationData.parties || []);
  const [partiesPage, setPartiesPage] = useState<number>(1);
  const [partiesPageSize, setPartiesPageSize] = useState<number>(15);
  const [loading, setLoading] = useState(false);
  const [partyToDelete, setPartyToDelete] = useState<PartyRecord | null>(null);
  const [isDeletingParty, setIsDeletingParty] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [selectedTypeTab, setSelectedTypeTab] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [balanceFilter, setBalanceFilter] = useState<'ALL' | 'DEBTOR' | 'DEBTOR_OVER_10M' | 'CREDITOR' | 'SETTLED'>('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'MOST_DEBTOR' | 'MOST_CREDITOR' | 'NAME_ASC'>('NEWEST');
  const [searchQuery, setSearchQuery] = useState('');
  const [splitPartyId, setSplitPartyId] = useState<number | null>(null);

  // Mouse Drag Column Resizing
  const { columnWidths, startResizing } = useColumnResizable({
    code: 110,
    name: 200,
    type: 140,
    contact: 160,
    nationalId: 120,
    records: 140,
    balance: 150,
    status: 90,
    actions: 140,
  });

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [editingParty, setEditingParty] = useState<PartyRecord | null>(null);
  const [viewingPartyDetail, setViewingPartyDetail] = useState<
    (PartyRecord & { transactions: PartyTransactionRecord[] }) | null
  >(null);
  const [isAttachRecordOpen, setIsAttachRecordOpen] = useState(false);
  const [isGoldTradeModalOpen, setIsGoldTradeModalOpen] = useState(false);
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [settlingParty, setSettlingParty] = useState<PartyRecord | null>(null);
  const [settleForm, setSettleForm] = useState<{
    txType: 'RECEIPT' | 'PAYMENT';
    amountIrr: string;
    dateJalali: string;
    paymentMethod: 'POS' | 'CHEQUE' | 'BANK_TRANSFER' | 'CASH' | 'INSTALLMENT';
    bankAccountId: number;
    cashBoxId: number;
    chequeNumber: string;
    chequeDueDateJalali: string;
    bankNameFa: string;
    accountNumber: string;
    referenceNumber: string;
    installmentCount: number;
    descriptionFa: string;
  }>(() => {
    const today = getTodayJalali();
    return {
      txType: 'RECEIPT',
      amountIrr: '',
      dateJalali: today,
      paymentMethod: 'POS',
      bankAccountId: 1,
      cashBoxId: 1,
      chequeNumber: '',
      chequeDueDateJalali: addJalaliMonths(today, 1),
      bankNameFa: '',
      accountNumber: '',
      referenceNumber: '',
      installmentCount: 4,
      descriptionFa: '',
    };
  });

  // Detailed Party Ledger Statement State
  const [partyDetailTab, setPartyDetailTab] = useState<'STATEMENT' | 'INVOICES' | 'CHEQUES' | 'CONTACT'>('STATEMENT');
  const [copiedContactField, setCopiedContactField] = useState<string | null>(null);
  const [ledgerStartDate, setLedgerStartDate] = useState<string>('1404/01/01');
  const [ledgerEndDate, setLedgerEndDate] = useState<string>('1405/12/29');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState<string>('');
  const [viewingLedgerTx, setViewingLedgerTx] = useState<PartyTransactionRecord | null>(null);
  const [editingLedgerTx, setEditingLedgerTx] = useState<PartyTransactionRecord | null>(null);
  const [editLedgerForm, setEditLedgerForm] = useState<{
    titleFa: string;
    amountIrr: number;
    dateJalali: string;
    notesFa: string;
  }>({ titleFa: '', amountIrr: 0, dateJalali: getTodayJalali(), notesFa: '' });
  const [isSavingLedgerTx, setIsSavingLedgerTx] = useState(false);
  const [ledgerTxToDelete, setLedgerTxToDelete] = useState<PartyTransactionRecord | null>(null);
  const [isDeletingLedgerTx, setIsDeletingLedgerTx] = useState(false);
  const [deleteLedgerError, setDeleteLedgerError] = useState<string | null>(null);

  const filteredByBalanceParties = useMemo(() => {
    return parties.filter((p) => {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      if (balanceFilter === 'DEBTOR') return bal < 0;
      if (balanceFilter === 'DEBTOR_OVER_10M') return bal <= -100_000_000;
      if (balanceFilter === 'CREDITOR') return bal > 0;
      if (balanceFilter === 'SETTLED') return bal === 0;
      return true;
    });
  }, [parties, balanceFilter]);

  const sortedParties = useMemo(() => {
    const list = [...filteredByBalanceParties];
    if (sortBy === 'MOST_DEBTOR') {
      list.sort((a, b) => Number(a.transactionsSummary?.netBalanceIrr || 0) - Number(b.transactionsSummary?.netBalanceIrr || 0));
    } else if (sortBy === 'MOST_CREDITOR') {
      list.sort((a, b) => Number(b.transactionsSummary?.netBalanceIrr || 0) - Number(a.transactionsSummary?.netBalanceIrr || 0));
    } else if (sortBy === 'NAME_ASC') {
      list.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '', 'fa'));
    } else {
      list.sort((a, b) => b.id - a.id);
    }
    return list;
  }, [filteredByBalanceParties, sortBy]);

  const activeSplitParty = useMemo(
    () => sortedParties.find((p) => p.id === splitPartyId) || null,
    [sortedParties, splitPartyId]
  );

  const filteredSummaryTotals = useMemo(() => {
    let debtorIrr = 0;
    let creditorIrr = 0;
    let debtorCount = 0;
    let creditorCount = 0;
    let settledCount = 0;
    for (const p of sortedParties) {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      if (bal < 0) {
        debtorIrr += Math.abs(bal);
        debtorCount += 1;
      } else if (bal > 0) {
        creditorIrr += bal;
        creditorCount += 1;
      } else {
        settledCount += 1;
      }
    }
    return {
      debtorIrr,
      creditorIrr,
      netIrr: debtorIrr - creditorIrr,
      debtorCount,
      creditorCount,
      settledCount,
    };
  }, [sortedParties]);

  const totalPartiesPages = Math.max(1, Math.ceil(sortedParties.length / partiesPageSize));
  const paginatedParties = useMemo(() => {
    const safePage = Math.min(partiesPage, totalPartiesPages);
    const start = (safePage - 1) * partiesPageSize;
    return sortedParties.slice(start, start + partiesPageSize);
  }, [sortedParties, partiesPage, partiesPageSize, totalPartiesPages]);

  const balanceFilterLabelFa =
    balanceFilter === 'DEBTOR'
      ? 'بدهکاران (مطالبات ما)'
      : balanceFilter === 'DEBTOR_OVER_10M'
      ? 'بدهکاران بالای ۱۰ میلیون تومان'
      : balanceFilter === 'CREDITOR'
      ? 'بستانکاران (بدهی ما)'
      : balanceFilter === 'SETTLED'
      ? 'بی‌حساب‌ها (تسویه)'
      : 'همه اشخاص';

  const handleExportPartiesExcel = () => {
    if (sortedParties.length === 0) return;
    let csv = `\uFEFFکد شخص,نام و عنوان,نقش اصلی,موبایل,کد/شناسه ملی,مانده بدهکار (${currLabel}),مانده بستانکار (${currLabel}),وضعیت حساب,وضعیت پرونده\n`;
    for (const p of sortedParties) {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      const debtorAmt = bal < 0 ? irrToDisplayAmount(Math.abs(bal), displayCurrency) : 0;
      const creditorAmt = bal > 0 ? irrToDisplayAmount(bal, displayCurrency) : 0;
      const balStatus = bal < 0 ? 'بدهکار' : bal > 0 ? 'بستانکار' : 'بی‌حساب';
      const roleFa =
        p.primaryType === 'CUSTOMER'
          ? 'مشتری'
          : p.primaryType === 'SUPPLIER'
          ? 'تأمین‌کننده'
          : p.primaryType === 'INSTALLER'
          ? 'نصاب/تکنسین'
          : 'همکار/سایر';
      const nameClean = (p.fullName || '').replace(/,/g, ' ');
      csv += `${p.partyCode},${nameClean},${roleFa},${p.mobile || ''},${p.nationalId || ''},${debtorAmt},${creditorAmt},${balStatus},${p.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}\n`;
    }
    csv += `,,,,جمع کل,${irrToDisplayAmount(filteredSummaryTotals.debtorIrr, displayCurrency)},${irrToDisplayAmount(filteredSummaryTotals.creditorIrr, displayCurrency)},,\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `گزارش_اشخاص_${balanceFilterLabelFa.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPartiesReport = async () => {
    const companyName = foundationData.settings?.companyName || 'مهرگان';
    const companyPhone = foundationData.settings?.phone || '';
    const today = new Date().toLocaleDateString('fa-IR');
    const nowTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    const fmt = (irr: number) => irrToDisplayAmount(irr, displayCurrency).toLocaleString('fa-IR');

    const rowsHtml = sortedParties
      .map((p, idx) => {
        const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
        const balStatus = bal < 0 ? 'بدهکار' : bal > 0 ? 'بستانکار' : 'بی‌حساب';
        const tagCls = bal < 0 ? 'debt' : bal > 0 ? 'credit' : 'neutral';
        const roleFa =
          p.primaryType === 'CUSTOMER'
            ? 'مشتری'
            : p.primaryType === 'SUPPLIER'
            ? 'تأمین‌کننده'
            : p.primaryType === 'INSTALLER'
            ? 'نصاب/تکنسین'
            : 'همکار/سایر';
        return `
          <tr>
            <td class="center mrpt-mono">${(idx + 1).toLocaleString('fa-IR')}</td>
            <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(p.partyCode)}</td>
            <td>
              <strong>${escapePrintHtml(p.fullName)}</strong>
              ${p.companyTitle ? `<div class="mrpt-muted">${escapePrintHtml(p.companyTitle)}</div>` : ''}
            </td>
            <td class="center">${roleFa}</td>
            <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(p.mobile || '—')}</td>
            <td class="num mrpt-mono mrpt-out">${bal < 0 ? fmt(Math.abs(bal)) : '۰'}</td>
            <td class="num mrpt-mono mrpt-in">${bal > 0 ? fmt(bal) : '۰'}</td>
            <td class="center"><span class="mrpt-tag ${tagCls}">${balStatus}</span></td>
          </tr>
        `;
      })
      .join('');

    const netAmt = filteredSummaryTotals.netIrr;
    const netLabel = netAmt > 0 ? 'مطالبات خالص (بدهکار کل)' : netAmt < 0 ? 'بدهی خالص (بستانکار کل)' : 'متوازن / تسویه';
    const netTone = netAmt > 0 ? 'tone-rose' : netAmt < 0 ? 'tone-emerald' : 'tone-slate';

    const bodyHtml = `
      <div class="mrpt-doc">
        ${buildPrintHeaderHtml({
          companyName,
          title: 'گزارش تراز حساب اشخاص و طرف‌های تجاری',
          subtitle: `فیلتر نمایش: ${balanceFilterLabelFa}`,
          companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
          accentColor: '#0f172a',
          metaRows: [
            { label: 'تاریخ چاپ', value: today },
            { label: 'ساعت تهیه', value: nowTime },
            { label: 'واحد پول', value: currLabel },
            { label: 'تعداد اشخاص', value: `${sortedParties.length.toLocaleString('fa-IR')} نفر` },
          ],
        })}

        <div class="mrpt-kpis">
          <div class="mrpt-kpi tone-rose">
            <div class="mrpt-kpi-lbl">جمع بدهکاران (مطالبات ما)</div>
            <div class="mrpt-kpi-val">${fmt(filteredSummaryTotals.debtorIrr)} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
          </div>
          <div class="mrpt-kpi tone-emerald">
            <div class="mrpt-kpi-lbl">جمع بستانکاران (بدهی ما)</div>
            <div class="mrpt-kpi-val">${fmt(filteredSummaryTotals.creditorIrr)} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
          </div>
          <div class="mrpt-kpi ${netTone}">
            <div class="mrpt-kpi-lbl">تراز خالص (${netLabel})</div>
            <div class="mrpt-kpi-val">${fmt(Math.abs(netAmt))} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
          </div>
        </div>

        <table class="mrpt-table">
          <thead>
            <tr>
              <th class="center" style="width:34px;">ردیف</th>
              <th class="center" style="width:68px;">کد حساب</th>
              <th>نام شخص / شرکت</th>
              <th class="center" style="width:76px;">نقش</th>
              <th class="center" style="width:94px;">شماره موبایل</th>
              <th class="num" style="width:100px;">بدهکار (${escapePrintHtml(currLabel)})</th>
              <th class="num" style="width:100px;">بستانکار (${escapePrintHtml(currLabel)})</th>
              <th class="center" style="width:68px;">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="8" class="center mrpt-muted" style="padding:16px;">هیچ شخصی با فیلتر انتخاب‌شده یافت نشد.</td></tr>'}
          </tbody>
          ${sortedParties.length > 0 ? `
            <tfoot>
              <tr>
                <td colspan="5" style="text-align:left;">جمع کل تراز اشخاص (${escapePrintHtml(currLabel)}):</td>
                <td class="num mrpt-mono mrpt-out">${fmt(filteredSummaryTotals.debtorIrr)}</td>
                <td class="num mrpt-mono mrpt-in">${fmt(filteredSummaryTotals.creditorIrr)}</td>
                <td class="center">—</td>
              </tr>
            </tfoot>
          ` : ''}
        </table>

        ${buildPrintSignaturesHtml([
          { title: 'تنظیم‌کننده / مسئول حسابداری' },
          { title: 'تأیید و امضاء مدیریت' },
        ])}
        ${buildPrintFooterHtml()}
      </div>
    `;
    await printHtmlContent({
      title: `گزارش اشخاص - ${balanceFilterLabelFa}`,
      bodyHtml,
    });
  };

  const isPartyLedgerDebit = (recordType?: string) =>
    recordType === 'SALE_INVOICE' ||
    recordType === 'PAYMENT' ||
    recordType === 'CCTV_PROJECT' ||
    recordType === 'OPENING_DEBIT';

  const formatLedgerTxTitle = (tx: PartyTransactionRecord): string => {
    const baseTitle = tx.titleFa || '';
    if (tx.recordType !== 'INSTALLATION_CREDIT') return baseTitle;
    const ref = (tx.referenceNumber || '').trim();
    const stripped = ref.toUpperCase().startsWith('WAGE-') ? ref.slice(5).trim() : ref;
    const strippedUpper = stripped.toUpperCase();
    const matchedSale =
      (foundationData.salesInvoices || []).find(
        (i) => i.invoiceNumber.toUpperCase() === strippedUpper
      ) || (foundationData.salesInvoices || []).find((i) => baseTitle.includes(i.invoiceNumber));
    const matchedJob = !matchedSale
      ? (foundationData.installationJobs || []).find(
          (j) => j.jobCode.toUpperCase() === strippedUpper
        ) || (foundationData.installationJobs || []).find((j) => baseTitle.includes(j.jobCode))
      : null;
    const customerName = (
      matchedSale?.customerTitleFa ||
      matchedJob?.customerTitleFa ||
      ''
    ).trim();
    if (customerName && !baseTitle.includes(customerName)) {
      return `${baseTitle} — مشتری: ${customerName}`;
    }
    return baseTitle;
  };

  const ledgerComputation = useMemo(() => {
    const allTxs = [...(viewingPartyDetail?.transactions || [])].sort((a, b) => {
      const da = normalizeJalaliDateString(a.dateJalali);
      const db = normalizeJalaliDateString(b.dateJalali);
      if (da !== db) return da.localeCompare(db);
      const ca = String(a.createdAt || '');
      const cb = String(b.createdAt || '');
      if (ca !== cb) return ca.localeCompare(cb);
      return Number(a.id || 0) - Number(b.id || 0);
    });

    const startNorm = ledgerStartDate ? normalizeJalaliDateString(ledgerStartDate) : '';
    const endNorm = ledgerEndDate ? normalizeJalaliDateString(ledgerEndDate) : '';
    const q = (ledgerSearchQuery || '').trim().toLowerCase();

    let priorDebitIrr = 0;
    let priorCreditIrr = 0;
    let priorTxCount = 0;

    const periodTxs: PartyTransactionRecord[] = [];
    for (const tx of allTxs) {
      const txDate = normalizeJalaliDateString(tx.dateJalali);
      if (startNorm && txDate && txDate < startNorm) {
        priorTxCount += 1;
        if (isPartyLedgerDebit(tx.recordType)) priorDebitIrr += Number(tx.amountIrr || 0);
        else priorCreditIrr += Number(tx.amountIrr || 0);
        continue;
      }
      if (endNorm && txDate && txDate > endNorm) {
        continue;
      }
      if (q) {
        const displayTitle = formatLedgerTxTitle(tx);
        const matchSearch =
          displayTitle.toLowerCase().includes(q) ||
          (tx.referenceNumber || '').toLowerCase().includes(q) ||
          (tx.notesFa || '').toLowerCase().includes(q);
        if (!matchSearch) continue;
      }
      periodTxs.push(tx);
    }

    const priorBalanceIrr = priorDebitIrr - priorCreditIrr;
    let running = priorBalanceIrr;
    let periodDebitIrr = 0;
    let periodCreditIrr = 0;

    const rows = periodTxs.map((tx) => {
      const isDebit = isPartyLedgerDebit(tx.recordType);
      const amt = Number(tx.amountIrr || 0);
      const debitIrr = isDebit ? amt : 0;
      const creditIrr = !isDebit ? amt : 0;
      periodDebitIrr += debitIrr;
      periodCreditIrr += creditIrr;
      running += debitIrr - creditIrr;
      return {
        tx,
        isDebit,
        debitIrr,
        creditIrr,
        runningBalanceIrr: running,
      };
    });

    return {
      priorDebitIrr,
      priorCreditIrr,
      priorBalanceIrr,
      priorTxCount,
      periodDebitIrr,
      periodCreditIrr,
      closingBalanceIrr: running,
      rows,
    };
  }, [
    viewingPartyDetail,
    ledgerStartDate,
    ledgerEndDate,
    ledgerSearchQuery,
    foundationData.salesInvoices,
    foundationData.installationJobs,
  ]);

  const filteredLedgerTxs = useMemo(
    () => ledgerComputation.rows.map((r) => r.tx),
    [ledgerComputation]
  );

  const balanceTagFa = (balIrr: number) =>
    balIrr > 0 ? 'بدهکار' : balIrr < 0 ? 'بستانکار' : 'تسویه';

  const handleExportLedgerExcel = (partyName: string) => {
    let csv = '\uFEFFکد/شماره مرجع,تاریخ جلالی,نوع سند,عنوان و شرح,بدهکار (ریال),بستانکار (ریال),مانده (ریال),تشخیص,وضعیت\n';
    if (ledgerStartDate && (ledgerComputation.priorTxCount > 0 || ledgerComputation.priorBalanceIrr !== 0)) {
      const pb = ledgerComputation.priorBalanceIrr;
      csv += `—,قبل از ${normalizeJalaliDateString(ledgerStartDate)},PRIOR_BALANCE,مانده از دوره قبل (${ledgerComputation.priorTxCount} سند),${pb > 0 ? pb : 0},${pb < 0 ? Math.abs(pb) : 0},${Math.abs(pb)},${balanceTagFa(pb)},OPENING\n`;
    }
    ledgerComputation.rows.forEach(({ tx, debitIrr, creditIrr, runningBalanceIrr }) => {
      const title = normalizeInlineCurrencyText(formatLedgerTxTitle(tx), displayCurrency).replace(/,/g, ' ');
      csv += `${tx.referenceNumber || tx.id},${tx.dateJalali},${tx.recordType},${title},${debitIrr},${creditIrr},${Math.abs(runningBalanceIrr)},${balanceTagFa(runningBalanceIrr)},${tx.status}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `صورت_حساب_تفصیلی_${partyName.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintLedger = async (party: PartyRecord) => {
    const companyName = foundationData.settings?.companyName || 'مهرگان';
    const companyPhone = foundationData.settings?.phone || '';
    const today = new Date().toLocaleDateString('fa-IR');
    const nowTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    const fmt = (irr: number) => irrToDisplayAmount(irr, displayCurrency).toLocaleString('fa-IR');
    const startNorm = ledgerStartDate ? normalizeJalaliDateString(ledgerStartDate) : '';

    const priorRowHtml =
      startNorm && (ledgerComputation.priorTxCount > 0 || ledgerComputation.priorBalanceIrr !== 0)
        ? (() => {
            const pb = ledgerComputation.priorBalanceIrr;
            const pbTag = balanceTagFa(pb);
            const pbCls = pb > 0 ? 'mrpt-out' : pb < 0 ? 'mrpt-in' : '';
            return `
              <tr class="mrpt-row-prior">
                <td class="center">—</td>
                <td class="center mrpt-mono">قبل از ${escapePrintHtml(startNorm)}</td>
                <td class="center mrpt-mono">—</td>
                <td>مانده از دوره قبل (${ledgerComputation.priorTxCount.toLocaleString('fa-IR')} سند)</td>
                <td class="num mrpt-mono">${pb > 0 ? fmt(pb) : '۰'}</td>
                <td class="num mrpt-mono">${pb < 0 ? fmt(Math.abs(pb)) : '۰'}</td>
                <td class="num mrpt-mono ${pbCls}">${fmt(Math.abs(pb))} <span class="mrpt-muted">(${pbTag})</span></td>
              </tr>
            `;
          })()
        : '';

    const rowsHtml = ledgerComputation.rows
      .map(({ tx, debitIrr, creditIrr, runningBalanceIrr }, idx) => {
        const balTag = balanceTagFa(runningBalanceIrr);
        const balCls = runningBalanceIrr > 0 ? 'mrpt-out' : runningBalanceIrr < 0 ? 'mrpt-in' : 'mrpt-bal';
        return `
          <tr>
            <td class="center mrpt-mono">${(idx + 1).toLocaleString('fa-IR')}</td>
            <td class="center mrpt-mono">${escapePrintHtml(tx.dateJalali)}</td>
            <td class="center mrpt-mono mrpt-ltr">${escapePrintHtml(tx.referenceNumber || '—')}</td>
            <td>
              <strong>${escapePrintHtml(normalizeInlineCurrencyText(formatLedgerTxTitle(tx), displayCurrency))}</strong>
              ${tx.notesFa ? `<div class="mrpt-muted">${escapePrintHtml(normalizeInlineCurrencyText(tx.notesFa, displayCurrency))}</div>` : ''}
            </td>
            <td class="num mrpt-mono ${debitIrr ? 'mrpt-out' : 'mrpt-muted'}">${debitIrr ? fmt(debitIrr) : '۰'}</td>
            <td class="num mrpt-mono ${creditIrr ? 'mrpt-in' : 'mrpt-muted'}">${creditIrr ? fmt(creditIrr) : '۰'}</td>
            <td class="num mrpt-mono ${balCls}">${fmt(Math.abs(runningBalanceIrr))} <span class="mrpt-muted">(${balTag})</span></td>
          </tr>
        `;
      })
      .join('');

    const totalDebit = ledgerComputation.periodDebitIrr;
    const totalCredit = ledgerComputation.periodCreditIrr;
    const balance = ledgerComputation.closingBalanceIrr;
    const netTone = balance > 0 ? 'tone-rose' : balance < 0 ? 'tone-emerald' : 'tone-slate';

    const bodyHtml = `
      <div class="mrpt-doc">
        ${buildPrintHeaderHtml({
          companyName,
          title: 'صورت‌حساب تفصیلی طرف تجاری (گردش حساب)',
          subtitle: `بازه گزارش: ${ledgerStartDate || 'ابتدا'} الی ${ledgerEndDate || 'امروز'}`,
          companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
          accentColor: '#0369a1',
          metaRows: [
            { label: 'تاریخ چاپ', value: today },
            { label: 'ساعت تهیه', value: nowTime },
            { label: 'واحد پول', value: currLabel },
            { label: 'تعداد اسناد', value: `${ledgerComputation.rows.length.toLocaleString('fa-IR')} سند` },
          ],
        })}

        <div class="mrpt-info-box cols-3">
          <div><span class="mrpt-info-lbl">نام شخص / شرکت:</span><strong>${escapePrintHtml(party.fullName)}</strong> <span class="mrpt-mono mrpt-muted">(${escapePrintHtml(party.partyCode)})</span></div>
          <div><span class="mrpt-info-lbl">شماره همراه:</span><strong class="mrpt-mono mrpt-ltr">${escapePrintHtml(party.mobile || '—')}</strong></div>
          <div><span class="mrpt-info-lbl">کد ملی / اقتصادی:</span><strong class="mrpt-mono mrpt-ltr">${escapePrintHtml(party.nationalId || party.economicCode || '—')}</strong></div>
        </div>

        <div class="mrpt-kpis">
          <div class="mrpt-kpi tone-amber">
            <div class="mrpt-kpi-lbl">مانده دوره قبل</div>
            <div class="mrpt-kpi-val">${fmt(Math.abs(ledgerComputation.priorBalanceIrr))} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
            <div class="mrpt-kpi-sub">${balanceTagFa(ledgerComputation.priorBalanceIrr)}</div>
          </div>
          <div class="mrpt-kpi tone-rose">
            <div class="mrpt-kpi-lbl">گردش بدهکار دوره</div>
            <div class="mrpt-kpi-val">${fmt(totalDebit)} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
          </div>
          <div class="mrpt-kpi tone-emerald">
            <div class="mrpt-kpi-lbl">گردش بستانکار دوره</div>
            <div class="mrpt-kpi-val">${fmt(totalCredit)} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
          </div>
          <div class="mrpt-kpi ${netTone}">
            <div class="mrpt-kpi-lbl">مانده نهایی حساب</div>
            <div class="mrpt-kpi-val">${fmt(Math.abs(balance))} <span class="mrpt-muted">${escapePrintHtml(currLabel)}</span></div>
            <div class="mrpt-kpi-sub">${balanceTagFa(balance)}</div>
          </div>
        </div>

        <table class="mrpt-table">
          <thead>
            <tr>
              <th class="center" style="width:34px;">ردیف</th>
              <th class="center" style="width:76px;">تاریخ</th>
              <th class="center" style="width:82px;">شماره مرجع</th>
              <th>شرح تراکنش مالی</th>
              <th class="num" style="width:94px;">بدهکار (${escapePrintHtml(currLabel)})</th>
              <th class="num" style="width:94px;">بستانکار (${escapePrintHtml(currLabel)})</th>
              <th class="num" style="width:118px;">مانده (${escapePrintHtml(currLabel)})</th>
            </tr>
          </thead>
          <tbody>
            ${priorRowHtml}
            ${rowsHtml || '<tr><td colspan="7" class="center mrpt-muted" style="padding:16px;">هیچ تراکنشی در این بازه زمانی یافت نشد.</td></tr>'}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" style="text-align:left;">جمع گردش دوره (${escapePrintHtml(currLabel)}):</td>
              <td class="num mrpt-mono mrpt-out">${fmt(totalDebit)}</td>
              <td class="num mrpt-mono mrpt-in">${fmt(totalCredit)}</td>
              <td class="num mrpt-mono ${balance > 0 ? 'mrpt-out' : balance < 0 ? 'mrpt-in' : ''}">${fmt(Math.abs(balance))} (${balanceTagFa(balance)})</td>
            </tr>
          </tfoot>
        </table>

        ${buildPrintSignaturesHtml([
          { title: 'امضاء و تایید مسئول حسابداری' },
          { title: 'امضاء و مهر طرف تجاری' },
        ])}
        ${buildPrintFooterHtml()}
      </div>
    `;

    await printHtmlContent({
      title: `صورت‌حساب تفصیلی - ${party.fullName}`,
      bodyHtml,
      isThermal: false,
    });
  };

  // Feedback notifications
  const [feedback, setFeedback] = useState<{
    type: 'SUCCESS' | 'ERROR';
    textFa: string;
  } | null>(null);

  // Form State for Create/Edit
  const [formData, setFormData] = useState<{
    personType: PersonType;
    primaryType: PartyPrimaryType;
    roles: PartyPrimaryType[];
    fullName: string;
    companyTitle: string;
    nationalId: string;
    economicCode: string;
    registrationNumber: string;
    mobile: string;
    phone: string;
    fax: string;
    email: string;
    province: string;
    city: string;
    postalCode: string;
    addressFa: string;
    status: PartyStatus;
    creditLimitIrr: string;
    installerSkills: string;
    notes: string;
  }>({
    personType: 'NATURAL',
    primaryType: 'CUSTOMER',
    roles: ['CUSTOMER'],
    fullName: '',
    companyTitle: '',
    nationalId: '',
    economicCode: '',
    registrationNumber: '',
    mobile: '',
    phone: '',
    fax: '',
    email: '',
    province: 'تهران',
    city: 'تهران',
    postalCode: '',
    addressFa: '',
    status: 'ACTIVE',
    creditLimitIrr: '0',
    installerSkills: '',
    notes: '',
  });

  // Duplicate Check State
  const [duplicateCheckState, setDuplicateCheckState] = useState<{
    loading: boolean;
    hasDuplicate: boolean;
    isBlocking: boolean;
    messageFa: string;
    duplicates: DuplicateCandidate[];
  }>({
    loading: false,
    hasDuplicate: false,
    isBlocking: false,
    messageFa: '',
    duplicates: [],
  });
  const [allowDuplicateConfirmed, setAllowDuplicateConfirmed] = useState(false);

  // New Transaction Attachment Form
  const [newTxForm, setNewTxForm] = useState<{
    recordType: 'SALE_INVOICE' | 'PURCHASE_INVOICE' | 'PAYMENT' | 'RECEIPT' | 'CCTV_PROJECT';
    referenceNumber: string;
    titleFa: string;
    amountIrr: string;
    dateJalali: string;
    status: 'COMPLETED' | 'PENDING' | 'IN_PROGRESS' | 'SETTLED';
    notesFa: string;
  }>({
    recordType: 'SALE_INVOICE',
    referenceNumber: '',
    titleFa: '',
    amountIrr: '',
    dateJalali: getTodayJalali(),
    status: 'COMPLETED',
    notesFa: '',
  });

  const fetchPartiesList = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (selectedTypeTab !== 'ALL') q.set('type', selectedTypeTab);
      if (selectedStatus !== 'ALL') q.set('status', selectedStatus);
      if (searchQuery.trim()) q.set('search', searchQuery.trim());
      q.set('_t', String(Date.now()));

      const res = await fetch(`/api/parties?${q.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && Array.isArray(data.parties)) {
        setParties(data.parties);
      }
    } catch {
      // transient
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTypeTab === 'ALL' && selectedStatus === 'ALL' && !searchQuery.trim()) {
      setParties(foundationData.parties || []);
    }
  }, [foundationData.parties, selectedTypeTab, selectedStatus, searchQuery]);

  const enableInstallersRole = foundationData.industryProfile
    ? foundationData.industryProfile.features.enableInstallersRole
    : true;

  useEffect(() => {
    if (!enableInstallersRole && selectedTypeTab === 'INSTALLER') {
      setSelectedTypeTab('ALL');
    }
  }, [enableInstallersRole, selectedTypeTab]);

  useEffect(() => {
    setPartiesPage(1);
    fetchPartiesList();
  }, [selectedTypeTab, selectedStatus, searchQuery]);

  useEffect(() => {
    setPartiesPage(1);
  }, [balanceFilter, sortBy]);

  // Voice Assistant bridge for opening a person's ledger or searching/creating
  useEffect(() => {
    const applyPartyVoiceAction = (payload: any) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.action === 'OPEN_LEDGER' && payload.partyId) {
        setSelectedTypeTab('ALL');
        setSelectedStatus('ALL');
        setSearchQuery('');
        handleViewPartyDetail(Number(payload.partyId));
      } else if (payload.action === 'SEARCH') {
        setSelectedTypeTab('ALL');
        setSelectedStatus('ALL');
        setSearchQuery(String(payload.query || ''));
      } else if (payload.action === 'OPEN_CREATE') {
        handleOpenCreateModal();
      } else if (payload.action === 'FILTER_BALANCE' && payload.balanceFilter) {
        setSelectedTypeTab('ALL');
        setSelectedStatus('ALL');
        setSearchQuery('');
        setBalanceFilter(payload.balanceFilter);
      }
    };

    const pending = (window as any).__mehreganPendingVoicePartyAction;
    if (pending) {
      delete (window as any).__mehreganPendingVoicePartyAction;
      applyPartyVoiceAction(pending);
    }

    const listener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if ((window as any).__mehreganPendingVoicePartyAction) {
        delete (window as any).__mehreganPendingVoicePartyAction;
      }
      applyPartyVoiceAction(detail);
    };
    window.addEventListener('mehregan:voice-party-action', listener);
    return () => window.removeEventListener('mehregan:voice-party-action', listener);
  }, []);

  // Real-time duplicate check as user enters national ID, mobile, or name
  useEffect(() => {
    if (!isCreateModalOpen && !editingParty) return;

    if (
      formData.fullName.trim().length >= 3 ||
      formData.mobile.trim().length >= 5 ||
      formData.nationalId.trim().length >= 4
    ) {
      const timer = setTimeout(async () => {
        setDuplicateCheckState((prev) => ({ ...prev, loading: true }));
        try {
          const res = await fetch('/api/parties/check-duplicate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              partyId: editingParty?.id,
              fullName: formData.fullName,
              nationalId: formData.nationalId || null,
              mobile: formData.mobile,
              economicCode: formData.economicCode || null,
            }),
          });
          const json = await res.json();
          if (json.ok) {
            setDuplicateCheckState({
              loading: false,
              hasDuplicate: json.hasDuplicate,
              isBlocking: json.isBlocking,
              messageFa: json.messageFa,
              duplicates: json.duplicates || [],
            });
          }
        } catch {
          setDuplicateCheckState((prev) => ({ ...prev, loading: false }));
        }
      }, 400);

      return () => clearTimeout(timer);
    } else {
      setDuplicateCheckState({
        loading: false,
        hasDuplicate: false,
        isBlocking: false,
        messageFa: '',
        duplicates: [],
      });
    }
  }, [formData.fullName, formData.mobile, formData.nationalId, isCreateModalOpen, editingParty]);

  const stats = useMemo(() => {
    let debtorCount = 0;
    let creditorCount = 0;
    let settledCount = 0;
    let totalDebtorIrr = 0;
    let totalCreditorIrr = 0;

    for (const p of parties) {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      if (bal < 0) {
        debtorCount += 1;
        totalDebtorIrr += Math.abs(bal);
      } else if (bal > 0) {
        creditorCount += 1;
        totalCreditorIrr += bal;
      } else {
        settledCount += 1;
      }
    }

    return {
      total: parties.length,
      debtorCount,
      creditorCount,
      settledCount,
      totalDebtorIrr,
      totalCreditorIrr,
      netBalanceIrr: totalDebtorIrr - totalCreditorIrr,
    };
  }, [parties]);

  const handleOpenCreateModal = () => {
    setEditingParty(null);
    setModalError(null);
    setFormData({
      personType: 'NATURAL',
      primaryType: 'CUSTOMER',
      roles: ['CUSTOMER'],
      fullName: '',
      companyTitle: '',
      nationalId: '',
      economicCode: '',
      registrationNumber: '',
      mobile: '',
      phone: '',
      fax: '',
      email: '',
      province: 'تهران',
      city: 'تهران',
      postalCode: '',
      addressFa: '',
      status: 'ACTIVE',
      creditLimitIrr: '0',
      installerSkills: '',
      notes: '',
    });
    setDuplicateCheckState({
      loading: false,
      hasDuplicate: false,
      isBlocking: false,
      messageFa: '',
      duplicates: [],
    });
    setAllowDuplicateConfirmed(false);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (party: PartyRecord) => {
    setEditingParty(party);
    setModalError(null);
    setFormData({
      personType: party.personType,
      primaryType: party.primaryType,
      roles: party.roles || [party.primaryType],
      fullName: party.fullName,
      companyTitle: party.companyTitle || '',
      nationalId: party.nationalId || '',
      economicCode: party.economicCode || '',
      registrationNumber: party.registrationNumber || '',
      mobile: party.mobile,
      phone: party.phone || '',
      fax: party.fax || '',
      email: party.email || '',
      province: party.province || 'تهران',
      city: party.city || 'تهران',
      postalCode: party.postalCode || '',
      addressFa: party.addressFa || '',
      status: party.status,
      creditLimitIrr: String(party.creditLimitIrr || 0),
      installerSkills: party.installerSkills || '',
      notes: party.notes || '',
    });
    setDuplicateCheckState({
      loading: false,
      hasDuplicate: false,
      isBlocking: false,
      messageFa: '',
      duplicates: [],
    });
    setAllowDuplicateConfirmed(false);
    setIsCreateModalOpen(true);
  };

  const handleViewPartyDetail = async (partyId: number, resetTab = true) => {
    try {
      const res = await fetch(`/api/parties/${partyId}`);
      const json = await res.json();
      if (json.ok && json.party) {
        setViewingPartyDetail(json.party);
        if (resetTab) setPartyDetailTab('STATEMENT');
      }
    } catch {
      // transient
    }
  };

  useEffect(() => {
    const onPartyUpdated = (e: Event) => {
      const updatedId = (e as CustomEvent<{ partyId?: number | null }>).detail?.partyId;
      void fetchPartiesList();
      if (viewingPartyDetail && (!updatedId || Number(updatedId) === viewingPartyDetail.id)) {
        void handleViewPartyDetail(viewingPartyDetail.id, false);
      }
    };
    window.addEventListener(PARTY_UPDATED_EVENT, onPartyUpdated);
    const onOpenProfile = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceTab?: string; partyId?: number }>).detail;
      if (detail?.sourceTab === 'PARTIES' && detail?.partyId) {
        void handleViewPartyDetail(Number(detail.partyId), false);
      }
    };
    window.addEventListener(OPEN_PARTY_PROFILE_EVENT, onOpenProfile);
    return () => {
      window.removeEventListener(PARTY_UPDATED_EVENT, onPartyUpdated);
      window.removeEventListener(OPEN_PARTY_PROFILE_EVENT, onOpenProfile);
    };
  }, [viewingPartyDetail]);

  const handleToggleStatus = async (partyId: number) => {
    try {
      const res = await fetch(`/api/parties/${partyId}/status`, { method: 'PATCH' });
      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'SUCCESS', textFa: json.messageFa });
        await fetchPartiesList();
        if (viewingPartyDetail && viewingPartyDetail.id === partyId) {
          await handleViewPartyDetail(partyId);
        }
      } else {
        setFeedback({ type: 'ERROR', textFa: json.messageFa || 'خطا در تغییر وضعیت.' });
      }
    } catch {
      setFeedback({ type: 'ERROR', textFa: 'خطای شبکه در تغییر وضعیت شخص.' });
    }
  };

  const handleDeleteParty = (partyId: number) => {
    const target = parties.find((p) => p.id === partyId);
    if (target) {
      setDeleteError(null);
      setPartyToDelete(target);
    }
  };

  const handleConfirmDeleteParty = async () => {
    if (!partyToDelete) return;
    setIsDeletingParty(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/parties/${partyToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'SUCCESS', textFa: json.messageFa || `پرونده «${partyToDelete.fullName || partyToDelete.companyTitle}» با موفقیت حذف گردید.` });
        if (viewingPartyDetail && viewingPartyDetail.id === partyToDelete.id) {
          setViewingPartyDetail(null);
        }
        setPartyToDelete(null);
        setDeleteError(null);
        await fetchPartiesList();
        onRefresh();
      } else {
        const msg = json.messageFa || 'امکان حذف طرف تجاری وجود ندارد به دلیل وجود اسناد وابسته‌ی مالی، فاکتور یا چک.';
        setDeleteError(msg);
        setFeedback({
          type: 'ERROR',
          textFa: msg,
        });
      }
    } catch {
      const msg = 'خطای شبکه در ارتباط با سرور در هنگام حذف طرف تجاری.';
      setDeleteError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
    } finally {
      setIsDeletingParty(false);
    }
  };

  type ResolvedLedgerSource =
    | { kind: 'SALES_INVOICE'; invoice: SalesInvoiceRecord; isWageLink?: boolean }
    | { kind: 'PURCHASE_INVOICE'; invoice: PurchaseInvoiceRecord }
    | { kind: 'INSTALLATION_JOB'; job: InstallationJobRecord; isWageLink?: boolean }
    | { kind: 'TREASURY_CHEQUE'; cheque: ChequeRecord }
    | { kind: 'TREASURY_TX'; tx: TreasuryTransactionRecord }
    | null;

  const resolveLedgerSourceDocument = (
    ledgerTx: PartyTransactionRecord,
    partyId?: number
  ): ResolvedLedgerSource => {
    const ref = (ledgerTx.referenceNumber || '').trim();
    const refUpper = ref.toUpperCase();
    const title = ledgerTx.titleFa || '';
    const salesList = foundationData.salesInvoices || [];
    const purchaseList = foundationData.purchaseInvoices || [];
    const jobsList = foundationData.installationJobs || [];
    const chequesList = foundationData.cheques || [];
    const treasuryList = foundationData.treasuryTransactions || [];

    // 1. Direct Sale Invoice
    if (ledgerTx.recordType === 'SALE_INVOICE') {
      const inv = salesList.find((i) => i.invoiceNumber.toUpperCase() === refUpper);
      if (inv) return { kind: 'SALES_INVOICE', invoice: inv };
    }

    // 2. Direct Purchase Invoice
    if (ledgerTx.recordType === 'PURCHASE_INVOICE') {
      const inv = purchaseList.find(
        (i) =>
          i.invoiceNumber.toUpperCase() === refUpper ||
          (i.supplierInvoiceNumber && i.supplierInvoiceNumber.toUpperCase() === refUpper)
      );
      if (inv) return { kind: 'PURCHASE_INVOICE', invoice: inv };
    }

    // 3. Installation Wage / Service Credit (WAGE-POS-... or WAGE-INS-... or embedded invoice/job code)
    if (ledgerTx.recordType === 'INSTALLATION_CREDIT') {
      const stripped = refUpper.startsWith('WAGE-') ? ref.slice(5).trim() : ref;
      const strippedUpper = stripped.toUpperCase();
      const matchedSale =
        salesList.find((i) => i.invoiceNumber.toUpperCase() === strippedUpper) ||
        salesList.find((i) => title.includes(i.invoiceNumber));
      if (matchedSale) return { kind: 'SALES_INVOICE', invoice: matchedSale, isWageLink: true };

      const matchedJob =
        jobsList.find((j) => j.jobCode.toUpperCase() === strippedUpper) ||
        jobsList.find((j) => title.includes(j.jobCode));
      if (matchedJob) return { kind: 'INSTALLATION_JOB', job: matchedJob, isWageLink: true };
    }

    // 4. Installation / CCTV Project
    if (ledgerTx.recordType === 'CCTV_PROJECT') {
      const matchedJob =
        jobsList.find((j) => j.jobCode.toUpperCase() === refUpper) ||
        jobsList.find((j) => title.includes(j.jobCode));
      if (matchedJob) return { kind: 'INSTALLATION_JOB', job: matchedJob };
    }

    // 5. Receipt / Payment -> Cheque or Treasury Transaction
    if (ledgerTx.recordType === 'RECEIPT' || ledgerTx.recordType === 'PAYMENT') {
      const matchedCheque =
        chequesList.find(
          (c) =>
            (c.chequeNumber && ref.includes(c.chequeNumber)) ||
            (c.chequeNumber && title.includes(c.chequeNumber))
        ) ||
        chequesList.find(
          (c) =>
            partyId &&
            c.partyId === partyId &&
            Math.abs(Number(c.amountIrr) - Number(ledgerTx.amountIrr)) < 1 &&
            (c.issueDateJalali === ledgerTx.dateJalali || c.dueDateJalali === ledgerTx.dateJalali)
        );
      if (matchedCheque) return { kind: 'TREASURY_CHEQUE', cheque: matchedCheque };

      const expectedTxType = ledgerTx.recordType === 'RECEIPT' ? 'RECEIPT' : 'PAYMENT';
      const matchedTx =
        treasuryList.find((t) => t.txNumber && t.txNumber.toUpperCase() === refUpper) ||
        treasuryList.find(
          (t) =>
            partyId &&
            t.partyId === partyId &&
            t.txType === expectedTxType &&
            Math.abs(Number(t.amountIrr) - Number(ledgerTx.amountIrr)) < 1 &&
            t.dateJalali === ledgerTx.dateJalali
        );
      if (matchedTx) return { kind: 'TREASURY_TX', tx: matchedTx };
    }

    return null;
  };

  const handleOpenSourceForEdit = (source: NonNullable<ResolvedLedgerSource>) => {
    if (!onNavigateTab) return;
    let tab = 'DASHBOARD';
    let payload: Record<string, unknown> = {};
    if (source.kind === 'SALES_INVOICE') {
      tab = 'SALES';
      payload = { target: 'SALES_INVOICE', id: source.invoice.id, invoiceNumber: source.invoice.invoiceNumber };
    } else if (source.kind === 'PURCHASE_INVOICE') {
      tab = 'PURCHASES';
      payload = { target: 'PURCHASE_INVOICE', id: source.invoice.id, invoiceNumber: source.invoice.invoiceNumber };
    } else if (source.kind === 'INSTALLATION_JOB') {
      tab = 'INSTALLATION';
      payload = { target: 'INSTALLATION_JOB', id: source.job.id, jobCode: source.job.jobCode };
    } else if (source.kind === 'TREASURY_CHEQUE') {
      tab = 'TREASURY';
      payload = { target: 'TREASURY_CHEQUE', id: source.cheque.id, chequeNumber: source.cheque.chequeNumber };
    } else if (source.kind === 'TREASURY_TX') {
      tab = 'TREASURY';
      payload = { target: 'TREASURY_TX', id: source.tx.id, txNumber: source.tx.txNumber };
    }
    (window as any).__mehreganPendingOpenEdit = payload;
    setViewingLedgerTx(null);
    setEditingLedgerTx(null);
    setViewingPartyDetail(null);
    onNavigateTab(tab);
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('mehregan:open-edit-doc', { detail: payload }));
    }, 60);
  };

  const handleOpenEditLedgerTx = (tx: PartyTransactionRecord) => {
    const source = resolveLedgerSourceDocument(tx, viewingPartyDetail?.id);
    if (source && onNavigateTab) {
      handleOpenSourceForEdit(source);
      return;
    }
    setEditingLedgerTx(tx);
    setEditLedgerForm({
      titleFa: tx.titleFa || '',
      amountIrr: Number(tx.amountIrr || 0),
      dateJalali: normalizeJalaliDateString(tx.dateJalali, getTodayJalali()),
      notesFa: tx.notesFa || '',
    });
  };

  const handleSaveEditLedgerTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingPartyDetail || !editingLedgerTx) return;
    setIsSavingLedgerTx(true);
    try {
      const res = await fetch(
        `/api/parties/${viewingPartyDetail.id}/transactions/${editingLedgerTx.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editLedgerForm),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({ type: 'ERROR', textFa: json.messageFa || 'خطا در ویرایش سند طرف حساب.' });
        return;
      }
      setFeedback({ type: 'SUCCESS', textFa: json.messageFa || 'سند با موفقیت ویرایش شد.' });
      setEditingLedgerTx(null);
      await handleViewPartyDetail(viewingPartyDetail.id);
      await fetchPartiesList();
      await onRefresh();
    } catch {
      setFeedback({ type: 'ERROR', textFa: 'خطای شبکه در ویرایش سند.' });
    } finally {
      setIsSavingLedgerTx(false);
    }
  };

  const handleConfirmDeleteLedgerTx = async () => {
    if (!viewingPartyDetail || !ledgerTxToDelete) return;
    setIsDeletingLedgerTx(true);
    setDeleteLedgerError(null);
    try {
      const res = await fetch(
        `/api/parties/${viewingPartyDetail.id}/transactions/${ledgerTxToDelete.id}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const msg = json.messageFa || 'خطا در حذف سند از گردش حساب.';
        setDeleteLedgerError(msg);
        setFeedback({ type: 'ERROR', textFa: msg });
        return;
      }
      setFeedback({ type: 'SUCCESS', textFa: json.messageFa || 'سند با موفقیت حذف شد.' });
      setLedgerTxToDelete(null);
      setDeleteLedgerError(null);
      await handleViewPartyDetail(viewingPartyDetail.id);
      await fetchPartiesList();
      await onRefresh();
    } catch {
      const msg = 'خطای شبکه در حذف سند.';
      setDeleteLedgerError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
    } finally {
      setIsDeletingLedgerTx(false);
    }
  };

  const handleSavePartySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setModalError(null);

    if (duplicateCheckState.isBlocking) {
      const msg = 'کد ملی یا شناسه ملی تکراری است و مانع از ثبت اطلاعات می‌شود.';
      setModalError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
      return;
    }

    if (duplicateCheckState.hasDuplicate && !allowDuplicateConfirmed && !editingParty) {
      const msg = 'شخص مشابه در سیستم یافت شد. تایید صریح ثبت شخص تکراری الزامی است.';
      setModalError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
      return;
    }

    try {
      const url = editingParty ? `/api/parties/${editingParty.id}` : '/api/parties';
      const method = editingParty ? 'PUT' : 'POST';

      const payload = {
        ...formData,
        creditLimitIrr: Number(formData.creditLimitIrr || 0),
        allowDuplicates: allowDuplicateConfirmed,
      };

      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'SUCCESS', textFa: json.messageFa });
        setIsCreateModalOpen(false);
        setModalError(null);
        await fetchPartiesList();
        await onRefresh();
      } else {
        const msg = json.messageFa || 'خطا در ثبت اطلاعات شخص.';
        setModalError(msg);
        setFeedback({ type: 'ERROR', textFa: msg });
      }
    } catch {
      const msg = 'خطای شبکه در ذخیره طرف تجاری.';
      setModalError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
    }
  };

  const handleAttachTransactionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingPartyDetail) return;
    setModalError(null);

    try {
      const res = await fetch(`/api/parties/${viewingPartyDetail.id}/transactions`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          ...newTxForm,
          amountIrr: Number(newTxForm.amountIrr || 0),
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'SUCCESS', textFa: json.messageFa });
        setIsAttachRecordOpen(false);
        setModalError(null);
        setNewTxForm({
          recordType: 'SALE_INVOICE',
          referenceNumber: '',
          titleFa: '',
          amountIrr: '',
          dateJalali: getTodayJalali(),
          status: 'COMPLETED',
          notesFa: '',
        });
        await handleViewPartyDetail(viewingPartyDetail.id);
        await fetchPartiesList();
      } else {
        const msg = json.messageFa || 'خطا در ثبت سند.';
        setModalError(msg);
        setFeedback({ type: 'ERROR', textFa: msg });
      }
    } catch {
      const msg = 'خطای شبکه در اتصال سند.';
      setModalError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
    }
  };

  const handleOpenSettlementModal = (party: PartyRecord) => {
    setModalError(null);
    const today = getTodayJalali();
    const netBal = party.transactionsSummary?.netBalanceIrr || 0;
    // If creditor (netBal > 0), default to PAYMENT; if debtor (netBal < 0), default to RECEIPT
    const defaultTx: 'RECEIPT' | 'PAYMENT' = netBal > 0 ? 'PAYMENT' : 'RECEIPT';
    const absBal = Math.abs(netBal);
    setSettlingParty(party);
    setSettleForm({
      txType: defaultTx,
      amountIrr: absBal > 0 ? String(absBal) : '',
      dateJalali: today,
      paymentMethod: 'POS',
      bankAccountId: foundationData.bankAccounts?.[0]?.id || 1,
      cashBoxId: foundationData.cashBoxes?.[0]?.id || 1,
      chequeNumber: '',
      chequeDueDateJalali: addJalaliMonths(today, 1),
      bankNameFa: '',
      accountNumber: '',
      referenceNumber: '',
      installmentCount: 4,
      descriptionFa: `تسویه حساب ${defaultTx === 'RECEIPT' ? 'دریافت از' : 'پرداخت به'} ${party.fullName || party.companyTitle}`,
    });
  };

  const handleSaveSettlementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingParty) return;
    setModalError(null);
    const amount = Number(settleForm.amountIrr || 0);
    if (amount <= 0) {
      setModalError('مبلغ تسویه باید بزرگتر از صفر باشد.');
      return;
    }

    try {
      const res = await fetch(`/api/parties/${settlingParty.id}/settle`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          ...settleForm,
          amountIrr: amount,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'SUCCESS', textFa: json.messageFa || 'تسویه حساب طرف تجاری با موفقیت در خزانه و اسناد مالی ثبت شد.' });
        setSettlingParty(null);
        setModalError(null);
        await fetchPartiesList();
        await onRefresh();
      } else {
        const msg = json.messageFa || 'خطا در ثبت تسویه حساب.';
        setModalError(msg);
        setFeedback({ type: 'ERROR', textFa: msg });
      }
    } catch {
      const msg = 'خطای شبکه در ارتباط با سرور جهت تسویه حساب.';
      setModalError(msg);
      setFeedback({ type: 'ERROR', textFa: msg });
    }
  };

  const toggleRoleSelection = (role: PartyPrimaryType) => {
    setFormData((prev) => {
      const exists = prev.roles.includes(role);
      let updated: PartyPrimaryType[];
      if (exists) {
        if (prev.roles.length === 1) return prev; // At least one role must remain
        updated = prev.roles.filter((r) => r !== role);
      } else {
        updated = [...prev.roles, role];
      }
      return {
        ...prev,
        roles: updated,
        primaryType: updated[0] || 'CUSTOMER',
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* Alert / Feedback Notification */}
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Header and Summary Cards */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 shrink-0" style={{ color: 'var(--theme-primary)' }} />
            <span>ماژول اشخاص و طرف‌های تجاری</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {enableInstallersRole
              ? 'مدیریت یکپارچه مشتریان، تأمین‌کنندگان، نصابان دوربین مداربسته، کنترل هوشمند تکرار و سوابق اسناد'
              : 'مدیریت یکپارچه مشتریان، تأمین‌کنندگان، حساب‌های دفتری و سوابق اسناد مالی'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => setIsExcelImportModalOpen(true)}
            leftIcon={<FileSpreadsheet className="h-4 w-4 text-emerald-600" />}
            className="shadow-xs font-bold text-xs"
          >
            ورود هوشمند اشخاص از اکسل
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleOpenCreateModal}
            leftIcon={<UserPlus className="h-4 w-4" />}
            className="shadow-xs font-bold text-xs"
          >
            تعریف شخص / طرف تجاری جدید
          </Button>
        </div>
      </div>

      {/* Interactive Balance Summary Cards (Debtors / Creditors / Settled / Net Balance) */}
      <CollapsibleReportSummary
        defaultVisible={true}
        label="خلاصه تراز حساب اشخاص"
        subtitleFa="جمع و تعداد بدهکاران، بستانکاران، بی‌حساب‌ها و تراز خالص (کلیک برای فیلتر)"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Debtors (مطالبات ما) */}
          <button
            type="button"
            onClick={() => setBalanceFilter((prev) => (prev === 'DEBTOR' ? 'ALL' : 'DEBTOR'))}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
              balanceFilter === 'DEBTOR'
                ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/80 dark:bg-rose-950/40'
                : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-300 dark:hover:border-rose-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                بدهکاران (مطالبات ما)
              </span>
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5" dir="ltr">
              <span className="text-lg font-black font-mono tabular-nums text-rose-700 dark:text-rose-300">
                {irrToDisplayAmount(stats.totalDebtorIrr, displayCurrency).toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-500 font-sans">{currLabel}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{stats.debtorCount.toLocaleString('fa-IR')} شخص بدهکار</span>
              {balanceFilter === 'DEBTOR' && (
                <span className="font-extrabold text-rose-600 dark:text-rose-400">فیلتر فعال</span>
              )}
            </div>
          </button>

          {/* Card 2: Creditors (بدهی ما) */}
          <button
            type="button"
            onClick={() => setBalanceFilter((prev) => (prev === 'CREDITOR' ? 'ALL' : 'CREDITOR'))}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
              balanceFilter === 'CREDITOR'
                ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/80 dark:bg-emerald-950/40'
                : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300 dark:hover:border-emerald-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                بستانکاران (بدهی ما)
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5" dir="ltr">
              <span className="text-lg font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                {irrToDisplayAmount(stats.totalCreditorIrr, displayCurrency).toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-500 font-sans">{currLabel}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{stats.creditorCount.toLocaleString('fa-IR')} شخص بستانکار</span>
              {balanceFilter === 'CREDITOR' && (
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">فیلتر فعال</span>
              )}
            </div>
          </button>

          {/* Card 3: Settled (بی‌حساب‌ها) */}
          <button
            type="button"
            onClick={() => setBalanceFilter((prev) => (prev === 'SETTLED' ? 'ALL' : 'SETTLED'))}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
              balanceFilter === 'SETTLED'
                ? 'border-slate-500 ring-2 ring-slate-400/25 bg-slate-100 dark:bg-slate-800'
                : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                بی‌حساب‌ها (تسویه)
              </span>
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-lg font-black font-mono tabular-nums text-slate-800 dark:text-slate-100">
                {stats.settledCount.toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-500">پرونده</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>مانده صفر ریال</span>
              {balanceFilter === 'SETTLED' && (
                <span className="font-extrabold text-slate-700 dark:text-slate-200">فیلتر فعال</span>
              )}
            </div>
          </button>

          {/* Card 4: Net Balance (تراز خالص کل) */}
          <button
            type="button"
            onClick={() => setBalanceFilter('ALL')}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
              balanceFilter === 'ALL'
                ? 'border-[var(--theme-primary)] ring-2 ring-[color-mix(in_srgb,var(--theme-primary)_20%,transparent)] bg-white dark:bg-slate-900'
                : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                تراز خالص حساب‌ها
              </span>
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: 'color-mix(in srgb, var(--theme-primary) 12%, transparent)',
                  color: 'var(--theme-primary)',
                }}
              >
                <Scale className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5" dir="ltr">
              <span
                className={`text-lg font-black font-mono tabular-nums ${
                  stats.netBalanceIrr > 0
                    ? 'text-rose-700 dark:text-rose-300'
                    : stats.netBalanceIrr < 0
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {irrToDisplayAmount(Math.abs(stats.netBalanceIrr), displayCurrency).toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-500 font-sans">{currLabel}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {stats.netBalanceIrr > 0
                  ? 'مطالبات خالص (بدهکار کل)'
                  : stats.netBalanceIrr < 0
                  ? 'بدهی خالص (بستانکار کل)'
                  : 'تراز کاملاً متوازن'}
              </span>
              <span>کل: {stats.total.toLocaleString('fa-IR')}</span>
            </div>
          </button>
        </div>
      </CollapsibleReportSummary>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Role Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs">
            {[
              { id: 'ALL', label: 'همه اشخاص' },
              { id: 'CUSTOMER', label: 'مشتریان' },
              { id: 'SUPPLIER', label: 'تأمین‌کنندگان' },
              ...(enableInstallersRole
                ? [
                    {
                      id: 'INSTALLER',
                      label:
                        foundationData.industryProfile?.uiLabels?.partiesInstallerRoleTitleFa ||
                        'نصابان و تکنسین‌ها',
                    },
                  ]
                : []),
              { id: 'PARTNER_OTHER', label: 'همکاران و سایر' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTypeTab(t.id)}
                className={`h-8 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedTypeTab === t.id
                    ? 'btn-primary-theme shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">وضعیت:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden"
            >
              <option value="ALL">همه وضعیت‌ها</option>
              <option value="ACTIVE">فقط فعال</option>
              <option value="INACTIVE">فقط غیرفعال</option>
            </select>
          </div>
        </div>

          {/* Balance Filter Tabs + Sort + Report Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold whitespace-nowrap pl-1">
              وضعیت حساب:
            </span>
            {[
              { id: 'ALL', label: `همه (${stats.total.toLocaleString('fa-IR')})`, activeClass: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' },
              { id: 'DEBTOR', label: `بدهکاران (${stats.debtorCount.toLocaleString('fa-IR')})`, activeClass: 'bg-rose-600 text-white' },
              { id: 'DEBTOR_OVER_10M', label: `بدهکاران بالای ۱۰ میلیون`, activeClass: 'bg-amber-600 text-white' },
              { id: 'CREDITOR', label: `بستانکاران (${stats.creditorCount.toLocaleString('fa-IR')})`, activeClass: 'bg-emerald-600 text-white' },
              { id: 'SETTLED', label: `بی‌حساب‌ها (${stats.settledCount.toLocaleString('fa-IR')})`, activeClass: 'bg-slate-600 text-white' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBalanceFilter(b.id as 'ALL' | 'DEBTOR' | 'DEBTOR_OVER_10M' | 'CREDITOR' | 'SETTLED')}
                className={`h-8 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  balanceFilter === b.id
                    ? `${b.activeClass} shadow-xs`
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'NEWEST' | 'MOST_DEBTOR' | 'MOST_CREDITOR' | 'NAME_ASC')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] outline-hidden"
              >
                <option value="NEWEST">مرتب‌سازی: جدیدترین</option>
                <option value="MOST_DEBTOR">بیشترین بدهکاری به ما</option>
                <option value="MOST_CREDITOR">بیشترین بستانکاری از ما</option>
                <option value="NAME_ASC">حروف الفبا (نام)</option>
              </select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sortedParties.length === 0}
              onClick={handleExportPartiesExcel}
              leftIcon={<Download className="h-3.5 w-3.5 text-emerald-600" />}
              className="h-8 px-2.5 text-xs font-bold"
              title="خروجی اکسل / CSV از لیست فیلترشده"
            >
              اکسل گزارش
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sortedParties.length === 0}
              onClick={handlePrintPartiesReport}
              leftIcon={<Printer className="h-3.5 w-3.5 text-blue-600" />}
              className="h-8 px-2.5 text-xs font-bold"
              title="چاپ گزارش تراز اشخاص فیلترشده"
            >
              چاپ گزارش
            </Button>
          </div>
        </div>

        {/* Search Input Box */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو بر اساس نام، نام شرکت، شماره موبایل، کد ملی، شهر یا کد پرونده (PRT-...)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 pr-9 pl-4 py-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
          />
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-3" />
        </div>
      </div>

      {/* Main Parties Table + Desktop Live Split View */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
        <div className={`grid gap-0 items-start ${activeSplitParty ? 'lg:grid-cols-[1fr_300px]' : 'grid-cols-1'}`}>
        <div className="overflow-x-auto min-w-0">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-extrabold">
              <tr>
                <ResizableTh colKey="code" width={columnWidths.code} onStartResize={startResizing}>
                  کد شخص
                </ResizableTh>
                <ResizableTh colKey="name" width={columnWidths.name} onStartResize={startResizing}>
                  نام و عنوان طرف تجاری
                </ResizableTh>
                <ResizableTh colKey="type" width={columnWidths.type} onStartResize={startResizing}>
                  نوع و نقش‌ها
                </ResizableTh>
                <ResizableTh colKey="contact" width={columnWidths.contact} onStartResize={startResizing}>
                  اطلاعات تماس
                </ResizableTh>
                <ResizableTh colKey="nationalId" width={columnWidths.nationalId} onStartResize={startResizing}>
                  شناسه / کد ملی
                </ResizableTh>
                <ResizableTh colKey="records" width={columnWidths.records} onStartResize={startResizing}>
                  سوابق متصل
                </ResizableTh>
                <ResizableTh colKey="balance" width={columnWidths.balance} onStartResize={startResizing}>
                  مانده تراز ({currLabel})
                </ResizableTh>
                <ResizableTh colKey="status" width={columnWidths.status} onStartResize={startResizing} className="text-center">
                  وضعیت
                </ResizableTh>
                <ResizableTh colKey="actions" width={columnWidths.actions} onStartResize={startResizing} className="text-center">
                  عملیات
                </ResizableTh>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
                      <span>در حال دریافت اطلاعات اشخاص از دیتابیس...</span>
                    </div>
                  </td>
                </tr>
              ) : sortedParties.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    هیچ طرف تجاری منطبق با فیلتر جاری یافت نشد.
                  </td>
                </tr>
              ) : (
                paginatedParties.map((party) => {
                  const typeConf = TYPE_CONFIG[party.primaryType] || TYPE_CONFIG.CUSTOMER;
                  const TypeIcon = typeConf.icon;
                  const netBal = party.transactionsSummary?.netBalanceIrr || 0;

                  return (
                    <tr
                      key={party.id}
                      onClick={() => setSplitPartyId(party.id)}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${
                        splitPartyId === party.id ? 'bg-sky-50/70 dark:bg-sky-950/35' : ''
                      }`}
                    >
                      {/* Code */}
                      <td style={{ width: `${columnWidths.code}px`, minWidth: `${columnWidths.code}px`, maxWidth: `${columnWidths.code}px` }} className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100 truncate" dir="ltr">
                        {party.partyCode}
                      </td>

                      {/* Name */}
                      <td style={{ width: `${columnWidths.name}px`, minWidth: `${columnWidths.name}px`, maxWidth: `${columnWidths.name}px` }} className="py-3 px-3 truncate">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate">{party.fullName}</div>
                        {party.companyTitle && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{party.companyTitle}</div>
                        )}
                        {party.installerSkills && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 line-clamp-1 mt-0.5 truncate">
                            🛠️ {party.installerSkills}
                          </div>
                        )}
                      </td>

                      {/* Types & Roles */}
                      <td style={{ width: `${columnWidths.type}px`, minWidth: `${columnWidths.type}px`, maxWidth: `${columnWidths.type}px` }} className="py-3 px-3 truncate">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${typeConf.colorClass}`}
                          >
                            <TypeIcon className="h-3 w-3" />
                            <span>{typeConf.labelFa}</span>
                          </span>
                          {party.personType === 'LEGAL' && (
                            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 text-[10px]">
                              حقوقی
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td style={{ width: `${columnWidths.contact}px`, minWidth: `${columnWidths.contact}px`, maxWidth: `${columnWidths.contact}px` }} className="py-3 px-3 space-y-0.5 truncate">
                        <div className="font-mono text-slate-900 dark:text-slate-100 flex items-center gap-1 truncate" dir="ltr">
                          <Smartphone className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">{party.mobile}</span>
                        </div>
                        {party.phone && (
                          <div
                            className="font-mono text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate"
                            dir="ltr"
                          >
                            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className="truncate">{party.phone}</span>
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {party.province} · {party.city}
                          </span>
                        </div>
                      </td>

                      {/* IDs */}
                      <td style={{ width: `${columnWidths.nationalId}px`, minWidth: `${columnWidths.nationalId}px`, maxWidth: `${columnWidths.nationalId}px` }} className="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate" dir="ltr">
                        {party.nationalId || '—'}
                      </td>

                      {/* Linked records summary */}
                      <td style={{ width: `${columnWidths.records}px`, minWidth: `${columnWidths.records}px`, maxWidth: `${columnWidths.records}px` }} className="py-3 px-3 text-[11px] truncate">
                        <div className="space-y-0.5 truncate text-slate-700 dark:text-slate-300">
                          <div className="truncate">
                            فروش: {party.transactionsSummary?.totalSalesCount || 0} | خرید:{' '}
                            {party.transactionsSummary?.totalPurchasesCount || 0}
                          </div>
                          {party.transactionsSummary?.activeProjectsCount ? (
                            <div className="text-blue-600 dark:text-blue-400 font-semibold truncate">
                              پروژه فعال:{' '}
                              {party.transactionsSummary.activeProjectsCount}
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* Balance */}
                      <td style={{ width: `${columnWidths.balance}px`, minWidth: `${columnWidths.balance}px`, maxWidth: `${columnWidths.balance}px` }} className="py-3 px-3 font-mono font-bold truncate" dir="ltr">
                        <span
                          className={
                            netBal > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : netBal < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {irrToDisplayAmount(Math.abs(netBal), displayCurrency).toLocaleString('fa-IR')}
                        </span>
                        <span className="text-[10px] text-slate-400 mr-1 font-sans">
                          {netBal > 0 ? '(بستانکار)' : netBal < 0 ? '(بدهکار)' : '(بی‌حساب)'}
                        </span>
                      </td>

                      {/* Status */}
                      <td style={{ width: `${columnWidths.status}px`, minWidth: `${columnWidths.status}px`, maxWidth: `${columnWidths.status}px` }} className="py-3 px-3 text-center truncate">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(party.id)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                            party.status === 'ACTIVE'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400 hover:bg-slate-300'
                          }`}
                          title="کلیک برای تغییر وضعیت فعال/غیرفعال"
                        >
                          {party.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenSettlementModal(party)}
                            leftIcon={<Wallet className="h-3.5 w-3.5 text-emerald-600" />}
                            className="h-7 px-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 hover:bg-emerald-100"
                            title="تسویه حساب سریع (پوز، چک، حواله بانکی، اقساط، نقد)"
                          >
                            تسویه حساب
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewPartyDetail(party.id)}
                            className="h-7 w-7 min-h-0 p-1 text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            title="مشاهده پرونده و سوابق متصل"
                            aria-label="مشاهده"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEditModal(party)}
                            className="h-7 w-7 min-h-0 p-1 text-slate-600 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                            title="ویرایش اطلاعات"
                            aria-label="ویرایش"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteParty(party.id)}
                            className="h-7 w-7 min-h-0 p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="حذف طرف تجاری"
                            aria-label="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {sortedParties.length > 0 && (
              <tfoot className="bg-slate-50 dark:bg-slate-800/70 border-t-2 border-slate-200 dark:border-slate-700 text-xs font-extrabold">
                <tr>
                  <td colSpan={6} className="py-3 px-4 text-slate-700 dark:text-slate-200">
                    جمع کل لیست جاری ({balanceFilterLabelFa} — {sortedParties.length.toLocaleString('fa-IR')} نفر):
                    <span className="mr-3 text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                      بدهکاران: {irrToDisplayAmount(filteredSummaryTotals.debtorIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-600">|</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                      بستانکاران: {irrToDisplayAmount(filteredSummaryTotals.creditorIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                    </span>
                  </td>
                  <td colSpan={3} className="py-3 px-3 text-left font-mono tabular-nums" dir="ltr">
                    <span
                      className={
                        filteredSummaryTotals.netIrr > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : filteredSummaryTotals.netIrr < 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      {irrToDisplayAmount(Math.abs(filteredSummaryTotals.netIrr), displayCurrency).toLocaleString('fa-IR')}
                    </span>
                    <span className="text-[11px] text-slate-500 mr-1.5 font-sans">
                      {filteredSummaryTotals.netIrr > 0
                        ? `(${currLabel} - مطالبات خالص)`
                        : filteredSummaryTotals.netIrr < 0
                        ? `(${currLabel} - بدهی خالص)`
                        : '(متوازن)'}
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {activeSplitParty && (
          <aside className="hidden lg:flex flex-col gap-3 p-4 border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-sky-600 dark:text-sky-400">نمای سریع پرونده</div>
                <div className="font-black text-sm text-slate-900 dark:text-slate-100 truncate mt-0.5">{activeSplitParty.fullName}</div>
                <div className="font-mono text-[10px] text-slate-500">{activeSplitParty.partyCode}</div>
              </div>
              <button
                type="button"
                onClick={() => setSplitPartyId(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="بستن پنل کنار"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const bal = Number(activeSplitParty.transactionsSummary?.netBalanceIrr || 0);
              const debit =
                Number(activeSplitParty.transactionsSummary?.totalSalesIrr || 0) +
                Number(activeSplitParty.transactionsSummary?.totalPaymentsIrr || 0);
              const credit =
                Number(activeSplitParty.transactionsSummary?.totalPurchasesIrr || 0) +
                Number(activeSplitParty.transactionsSummary?.totalReceiptsIrr || 0);
              return (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">وضعیت حساب:</span>
                      <span className={bal < 0 ? 'font-black text-rose-600 dark:text-rose-400' : bal > 0 ? 'font-black text-emerald-600 dark:text-emerald-400' : 'font-bold text-slate-500'}>
                        {bal < 0 ? 'بدهکار' : bal > 0 ? 'بستانکار' : 'بی‌حساب'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[12px] font-black tabular-nums">
                      <span className="text-slate-500 font-normal">مانده:</span>
                      <span className={bal < 0 ? 'text-rose-600 dark:text-rose-400' : bal > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}>
                        {irrToDisplayAmount(Math.abs(bal), displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 tabular-nums pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>بدهکار: {irrToDisplayAmount(debit, displayCurrency).toLocaleString('fa-IR')}</span>
                      <span>بستانکار: {irrToDisplayAmount(credit, displayCurrency).toLocaleString('fa-IR')}</span>
                    </div>
                  </div>
                  {activeSplitParty.mobile && (
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">موبایل:</span>
                      <span dir="ltr" className="font-mono font-bold tabular-nums">{activeSplitParty.mobile}</span>
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5 pt-1">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="w-full h-8 text-[11px]"
                      onClick={() => handleViewPartyDetail(activeSplitParty.id)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      باز کردن صورت‌حساب کامل
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-8 text-[11px]"
                      onClick={() => {
                        void printBalanceConfirmationSheet({
                          companyName: foundationData.settings?.companyName || 'مجموعه تجاری',
                          companyPhone: foundationData.settings?.phone || '',
                          companyAddress: foundationData.settings?.addressFa || '',
                          party: activeSplitParty,
                          totalDebitIrr: debit,
                          totalCreditIrr: credit,
                          netBalanceIrr: bal,
                          displayCurrency,
                        });
                      }}
                      leftIcon={<FileCheck2 className="w-3.5 h-3.5 text-sky-600" />}
                    >
                      برگه رسمی تأییدیه مانده
                    </Button>
                  </div>
                </div>
              );
            })()}
          </aside>
        )}
        </div>

        {/* Pagination Bar */}
        {sortedParties.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 text-xs">
            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
              <span className="font-bold">
                نمایش {((Math.min(partiesPage, totalPartiesPages) - 1) * partiesPageSize + 1).toLocaleString('fa-IR')} تا{' '}
                {Math.min(Math.min(partiesPage, totalPartiesPages) * partiesPageSize, sortedParties.length).toLocaleString('fa-IR')} از{' '}
                {sortedParties.length.toLocaleString('fa-IR')} شخص
              </span>
              <select
                value={partiesPageSize}
                onChange={(e) => {
                  setPartiesPageSize(Number(e.target.value));
                  setPartiesPage(1);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-bold"
              >
                <option value={10}>۱۰ در صفحه</option>
                <option value={15}>۱۵ در صفحه</option>
                <option value={25}>۲۵ در صفحه</option>
                <option value={50}>۵۰ در صفحه</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={partiesPage <= 1}
                onClick={() => setPartiesPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2.5 text-[11px] font-bold"
              >
                قبلی
              </Button>
              <span className="px-2.5 font-mono font-bold text-slate-700 dark:text-slate-200">
                صفحه {Math.min(partiesPage, totalPartiesPages).toLocaleString('fa-IR')} از {totalPartiesPages.toLocaleString('fa-IR')}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={partiesPage >= totalPartiesPages}
                onClick={() => setPartiesPage((p) => Math.min(totalPartiesPages, p + 1))}
                className="h-7 px-2.5 text-[11px] font-bold"
              >
                بعدی
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 1. CREATE / EDIT PARTY MODAL WITH DUPLICATE CONTROLS                  */}
      {/* ===================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 sm:p-6 space-y-5 my-6 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200/90 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800 flex items-center justify-center shrink-0">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                      {editingParty
                        ? `ویرایش پرونده طرف تجاری`
                        : enableInstallersRole
                        ? 'تعریف طرف تجاری جدید'
                        : 'تعریف مشتری و طرف حساب جدید'}
                    </h2>
                    {editingParty && (
                      <Badge variant="primary" size="sm" className="font-mono">
                        {editingParty.partyCode}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {editingParty
                      ? 'به‌روزرسانی اطلاعات هویتی، مالی، سقف اعتبار و راه‌های ارتباطی'
                      : 'ثبت اطلاعات هویتی، نقش‌های تجاری، شماره‌های تماس و سقف اعتبار'}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
                className="h-8 w-8 min-h-0 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-xl"
                aria-label="بستن"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Modal Error Alert Banner */}
            {modalError && (
              <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-950 dark:text-rose-200 font-bold flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>{modalError}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setModalError(null)}
                  className="text-rose-700 dark:text-rose-300 h-6 px-2 text-xs"
                >
                  بستن
                </Button>
              </div>
            )}

            {/* Real-time Duplicate Detection Alert Banner */}
            {duplicateCheckState.hasDuplicate && (
              <div
                className={`rounded-2xl border p-4 text-xs space-y-2.5 shadow-2xs ${
                  duplicateCheckState.isBlocking
                    ? 'border-rose-300 bg-rose-50/90 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200'
                    : 'border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2 font-black">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    {duplicateCheckState.isBlocking
                      ? 'هشدار قطعی: شخص تکراری مسدودکننده شناسایی شد'
                      : 'هشدار بررسی تشابه: احتمال وجود پرونده تکراری در سیستم'}
                  </span>
                </div>
                <p className="text-[11px] font-medium leading-relaxed">{duplicateCheckState.messageFa}</p>

                <div className="space-y-1.5 pt-1 font-mono text-[11px]" dir="ltr">
                  {duplicateCheckState.duplicates.map((dup) => (
                    <div
                      key={dup.partyId}
                      className="rounded-xl bg-white/80 dark:bg-slate-800 p-2.5 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-between"
                    >
                      <span className="font-bold">
                        [{dup.partyCode}] {dup.fullName}
                      </span>
                      <span>
                        Mobile: {dup.existingRecord.mobile} · Match:{' '}
                        {dup.matchReasons.map((r) => r.fieldTitleFa).join('، ')}
                      </span>
                    </div>
                  ))}
                </div>

                {!duplicateCheckState.isBlocking && (
                  <label className="flex items-center gap-2 pt-1 font-bold text-slate-900 dark:text-slate-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowDuplicateConfirmed}
                      onChange={(e) => setAllowDuplicateConfirmed(e.target.checked)}
                      className="rounded-md border-slate-300 text-blue-600 h-4 w-4 focus:ring-blue-500"
                    />
                    <span>
                      تایید می‌کنم که این شخص علی‌رغم تشابه شماره تماس یا نام، پرونده‌ای مستقل است.
                    </span>
                  </label>
                )}
              </div>
            )}

            <form onSubmit={handleSavePartySubmit} className="space-y-5 text-xs">
              {/* بخش ۱: نوع شخصیت و نقش‌های تجاری */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
                {/* Person Type Radio Cards */}
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2">
                    نوع شخصیت حقوقی / حقیقی:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, personType: 'NATURAL' })}
                      className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        formData.personType === 'NATURAL'
                          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-blue-100 shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-xs">شخص حقیقی</span>
                        <User className="w-4 h-4 text-blue-600 shrink-0" />
                      </div>
                      <span className="text-[10px] text-slate-500">فرد، خریدار عادی، تکنسین</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, personType: 'LEGAL' })}
                      className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        formData.personType === 'LEGAL'
                          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-blue-100 shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-xs">شخص حقوقی</span>
                        <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      </div>
                      <span className="text-[10px] text-slate-500">شرکت، ارگان، سازمان</span>
                    </button>
                  </div>
                </div>

                {/* Multi-Roles Selection Buttons */}
                <div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2">
                    نقش‌های تجاری طرف حساب (امکان انتخاب همزمان):
                  </label>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {((enableInstallersRole
                      ? ['CUSTOMER', 'SUPPLIER', 'INSTALLER', 'PARTNER_OTHER']
                      : ['CUSTOMER', 'SUPPLIER', 'PARTNER_OTHER']) as PartyPrimaryType[]).map(
                      (role) => {
                        const isSelected = formData.roles.includes(role);
                        const conf = TYPE_CONFIG[role];
                        const IconComponent = conf.icon;
                        return (
                          <Button
                            key={role}
                            type="button"
                            variant={isSelected ? 'primary' : 'outline'}
                            size="sm"
                            onClick={() => toggleRoleSelection(role)}
                            leftIcon={<IconComponent className="w-3.5 h-3.5" />}
                            className={`rounded-xl text-xs h-9 px-3 font-extrabold ${
                              isSelected
                                ? 'shadow-xs'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {conf.labelFa}
                          </Button>
                        );
                      }
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2">
                    یک شخص می‌تواند همزمان مشتری فروش و تأمین‌کننده یا نصاب باشد.
                  </p>
                </div>
              </div>

              {/* بخش ۲: مشخصات هویتی و ثبتی */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span>مشخصات شناسنامه‌ای و هویتی</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="نام و نام خانوادگی / عنوان شرکت"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="مثال: شرکت بازرگانی پارس یا علیرضا بهرامی"
                    rightIcon={<User className="w-4 h-4" />}
                  />

                  <Input
                    label="عنوان تجاری یا نام تابلو / شرکت (اختیاری)"
                    value={formData.companyTitle}
                    onChange={(e) => setFormData({ ...formData, companyTitle: e.target.value })}
                    placeholder="مثال: بازرگانی دوربین پارس"
                    rightIcon={<Briefcase className="w-4 h-4" />}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="کد ملی (۱۰ رقم) / شناسه ملی (۱۱ رقم)"
                    dir="ltr"
                    value={formData.nationalId}
                    onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                    placeholder="10103456789"
                    rightIcon={<FileText className="w-4 h-4" />}
                  />

                  <Input
                    label="کد اقتصادی (۱۲ رقم)"
                    dir="ltr"
                    value={formData.economicCode}
                    onChange={(e) => setFormData({ ...formData, economicCode: e.target.value })}
                    placeholder="411-5582-1002"
                  />

                  <Input
                    label="شماره ثبت شرکت"
                    dir="ltr"
                    value={formData.registrationNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, registrationNumber: e.target.value })
                    }
                    placeholder="382109"
                  />
                </div>
              </div>

              {/* بخش ۳: اطلاعات تماس و آدرس */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                  <span>اطلاعات تماس و نشانی</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="شماره تلفن همراه (اختیاری)"
                    dir="ltr"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    placeholder="09121112233"
                    rightIcon={<Smartphone className="w-4 h-4" />}
                  />

                  <Input
                    label="تلفن ثابت دفتر یا منزل"
                    dir="ltr"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="021-88992211"
                    rightIcon={<Phone className="w-4 h-4" />}
                  />

                  <Input
                    label="پست الکترونیک (ایمیل)"
                    type="email"
                    dir="ltr"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="info@example.com"
                    rightIcon={<Mail className="w-4 h-4" />}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="استان"
                    value={formData.province}
                    onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                    placeholder="تهران"
                  />

                  <Input
                    label="شهر"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="تهران"
                  />

                  <Input
                    label="کد پستی (۱۰ رقم)"
                    dir="ltr"
                    value={formData.postalCode}
                    onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                    placeholder="1985713421"
                  />

                  <div className="md:col-span-3">
                    <Input
                      label="نشانی کامل پستی"
                      value={formData.addressFa}
                      onChange={(e) => setFormData({ ...formData, addressFa: e.target.value })}
                      placeholder="خیابان، پلاک، واحد..."
                      rightIcon={<MapPin className="w-4 h-4" />}
                    />
                  </div>
                </div>
              </div>

              {/* بخش ۴: سقف اعتبار، مهارت‌ها و یادداشت پرونده */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                  <span>اعتبار مالی و شرایط تجاری</span>
                </h3>

                <div className={`grid grid-cols-1 ${enableInstallersRole ? 'md:grid-cols-2' : ''} gap-4`}>
                  {enableInstallersRole && (
                    <Input
                      label="مهارت‌های فنی و تخصصی نصاب (دوربین IP، داهوا، هایک‌ویژن، NVR، دزدگیر)"
                      value={formData.installerSkills}
                      onChange={(e) => setFormData({ ...formData, installerSkills: e.target.value })}
                      placeholder="مثال: کانفیگ سوییچ‌های سیسکو، فیوژن فیبر نوری، انتقال تصویر P2P"
                      rightIcon={<Wrench className="w-4 h-4" />}
                    />
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      سقف اعتبار مالی و نسیه ({currLabel})
                    </label>
                    <PriceInput
                      value={irrToDisplayAmount(Number(formData.creditLimitIrr || 0), displayCurrency)}
                      onChange={(val) =>
                        setFormData({
                          ...formData,
                          creditLimitIrr: String(displayAmountToIrr(val, displayCurrency)),
                        })
                      }
                      className="w-full text-xs py-2 px-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl"
                      unit={currLabel}
                    />
                    {Number(formData.creditLimitIrr || 0) > 0 && (
                      <p className="text-[10px] text-slate-500 font-mono">
                        معادل {formatCounterUnitEquivalent(Number(formData.creditLimitIrr || 0), displayCurrency)}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2 space-y-1.5">
                    <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      یادداشت‌ها و شرایط تسویه تجاری پرونده
                    </label>
                    <textarea
                      rows={2}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="شرایط تسویه، توافقات تجاری، ملاحظات گارانتی، شماره حساب‌ها..."
                      className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-ring"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons Footer */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/90 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="font-bold text-xs"
                >
                  انصراف
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={duplicateCheckState.isBlocking}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  className="font-black text-xs px-6 shadow-sm"
                >
                  {editingParty ? 'ذخیره تغییرات پرونده' : 'ثبت قطعی شخص در سیستم'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. PARTY DETAILED STATEMENT — FULL-PAGE WORKSPACE VIEW                */}
      {/* ===================================================================== */}
      {viewingPartyDetail && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50 dark:bg-[#071115] text-slate-900 dark:text-slate-100">
          {/* Sticky Top Bar */}
          <div className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#09161b]/95 backdrop-blur-md shadow-xs">
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setViewingPartyDetail(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
                  title="بازگشت به لیست اشخاص"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span className="hidden sm:inline">بازگشت به اشخاص</span>
                </button>
                <div className="rounded-xl bg-blue-50 dark:bg-blue-950/60 p-2 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 shrink-0 hidden sm:flex">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 truncate">
                      {viewingPartyDetail.fullName}
                    </h2>
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0" dir="ltr">
                      [{viewingPartyDetail.partyCode}]
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold shrink-0 ${
                        viewingPartyDetail.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {viewingPartyDetail.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {viewingPartyDetail.roles?.map((r) => TYPE_CONFIG[r]?.labelFa).join(' · ')} ·{' '}
                    {viewingPartyDetail.personType === 'LEGAL' ? 'شخص حقوقی' : 'شخص حقیقی'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(() => {
                  const netBal = viewingPartyDetail.transactionsSummary?.netBalanceIrr || 0;
                  return (
                    <div
                      className={`hidden md:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold tabular-nums ${
                        netBal > 0
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : netBal < 0
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="font-mono font-black">
                        {irrToDisplayAmount(Math.abs(netBal), displayCurrency).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-[10px]">
                        {currLabel} ({netBal > 0 ? 'بستانکار' : netBal < 0 ? 'بدهکار' : 'تسویه'})
                      </span>
                    </div>
                  );
                })()}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      dispatchPartyAction('SALE', viewingPartyDetail, {
                        onNavigateTab: (t) => onNavigateTab?.(t),
                        sourceTab: 'PARTIES',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-600 hover:bg-teal-700 px-3 py-2 text-xs font-bold text-white cursor-pointer shadow-xs"
                    title="ثبت فاکتور فروش برای این شخص"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>فروش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchPartyAction('PURCHASE', viewingPartyDetail, {
                        onNavigateTab: (t) => onNavigateTab?.(t),
                        sourceTab: 'PARTIES',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-600 hover:bg-amber-700 px-3 py-2 text-xs font-bold text-white cursor-pointer shadow-xs"
                    title="ثبت فاکتور خرید از این شخص"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" />
                    <span>خرید</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchPartyAction('RECEIPT', viewingPartyDetail, {
                        onNavigateTab: (t) => onNavigateTab?.(t),
                        sourceTab: 'PARTIES',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-xs font-bold text-white cursor-pointer shadow-xs"
                    title="باز کردن فرم اصلی دریافت وجه"
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                    <span>دریافت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchPartyAction('PAYMENT', viewingPartyDetail, {
                        onNavigateTab: (t) => onNavigateTab?.(t),
                        sourceTab: 'PARTIES',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 hover:bg-rose-700 px-3 py-2 text-xs font-bold text-white cursor-pointer shadow-xs"
                    title="باز کردن فرم اصلی پرداخت وجه"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    <span>پرداخت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 px-3 py-2 text-xs font-bold cursor-pointer shadow-xs"
                    title="ارسال صورت‌حساب و یادآوری بدهی در واتساپ یا پیامک"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">واتساپ / پیامک</span>
                  </button>
                </div>
                {isGoldIndustry && (
                  <button
                    type="button"
                    onClick={() => setIsGoldTradeModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer shadow-xs"
                    title="ثبت معامله گرمی همکار، فروش بدون ریال یا بده‌بستان طلا"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    <span>معامله گرمی طلا</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsAttachRecordOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 px-3 py-2 text-xs font-bold text-white hover:bg-slate-900 dark:hover:bg-slate-600 cursor-pointer shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>سند دستی</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingPartyDetail(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  title="بستن"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Internal Workspace Tabs Bar */}
            {(() => {
              const pId = viewingPartyDetail.id;
              const pSalesCount = (foundationData.salesInvoices || []).filter((i) => i.customerId === pId && i.status !== 'CANCELLED').length;
              const pPurchCount = (foundationData.purchaseInvoices || []).filter((i) => i.supplierId === pId && i.status !== 'CANCELLED').length;
              const pChequeCount = (foundationData.cheques || []).filter((c) => c.partyId === pId).length;
              const tabs: Array<{ key: 'STATEMENT' | 'INVOICES' | 'CHEQUES' | 'CONTACT'; label: string; count?: number }> = [
                { key: 'STATEMENT', label: 'صورت‌حساب تفصیلی', count: ledgerComputation.rows.length },
                { key: 'INVOICES', label: 'فاکتورها (فروش / خرید)', count: pSalesCount + pPurchCount },
                { key: 'CHEQUES', label: 'چک‌ها', count: pChequeCount },
                { key: 'CONTACT', label: 'اطلاعات تماس و پرونده' },
              ];
              return (
                <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto border-t border-slate-100 dark:border-slate-800/80">
                  {tabs.map((t) => {
                    const active = partyDetailTab === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setPartyDetailTab(t.key)}
                        className={`relative px-4 py-2.5 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 border-b-2 ${
                          active
                            ? 'border-teal-600 dark:border-teal-400 text-teal-700 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/30'
                            : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span>{t.label}</span>
                        {t.count !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-teal-600 text-white'
                                : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {t.count.toLocaleString('fa-IR')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Spacious Main Content */}
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
            {/* Compact Live Balance Strip (Shown on Statement tab) */}
            {partyDetailTab === 'STATEMENT' && (
              <div className={`grid grid-cols-2 ${isGoldIndustry ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-3 text-xs bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs`}>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">شماره همراه:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                    {viewingPartyDetail.mobile || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">کد / شناسه ملی:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                    {viewingPartyDetail.nationalId || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">کد اقتصادی:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                    {viewingPartyDetail.economicCode || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">مانده حساب ({currLabel}):</span>
                  {(() => {
                    const netBal = viewingPartyDetail.transactionsSummary?.netBalanceIrr || 0;
                    return (
                      <span
                        className={`font-bold inline-flex flex-wrap items-baseline gap-1 ${
                          netBal > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : netBal < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <span className="font-mono tabular-nums">
                          {irrToDisplayAmount(Math.abs(netBal), displayCurrency).toLocaleString('fa-IR')}
                        </span>
                        <small className="font-sans text-[10px] font-bold">
                          {currLabel} {netBal > 0 ? '(بستانکار)' : netBal < 0 ? '(بدهکار)' : '(بی‌حساب)'}
                        </small>
                      </span>
                    );
                  })()}
                </div>
                {isGoldIndustry && (
                  <div className="bg-amber-50/80 dark:bg-amber-950/40 p-2 rounded-lg border border-amber-200 dark:border-amber-800/70">
                    <span className="text-amber-800 dark:text-amber-300 font-bold block text-[11px]">🪙 مانده طلا (۷۵۰):</span>
                    <span className="font-mono font-black text-amber-950 dark:text-amber-200 text-xs" dir="ltr">
                      {(viewingPartyDetail.goldBalanceGrams || 0).toFixed(3)} گرم
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: DETAILED LEDGER STATEMENT */}
            {partyDetailTab === 'STATEMENT' && (
            <div className="space-y-4 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    صورت‌حساب تفصیلی (گردش بدهکار / بستانکار و مانده حساب)
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void printBalanceConfirmationSheet({
                        companyName: foundationData.settings?.companyName || 'مجموعه تجاری',
                        companyPhone: foundationData.settings?.phone || '',
                        companyAddress: foundationData.settings?.addressFa || '',
                        party: viewingPartyDetail,
                        totalDebitIrr: ledgerComputation.priorDebitIrr + ledgerComputation.periodDebitIrr,
                        totalCreditIrr: ledgerComputation.priorCreditIrr + ledgerComputation.periodCreditIrr,
                        netBalanceIrr: -ledgerComputation.closingBalanceIrr,
                        dateFrom: ledgerStartDate,
                        dateTo: ledgerEndDate,
                        displayCurrency,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    <span>تأییدیه مانده حساب (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintLedger(viewingPartyDetail)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-700 dark:text-slate-300" />
                    <span>چاپ صورت‌حساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportLedgerExcel(viewingPartyDetail.fullName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>خروجی Excel / CSV</span>
                  </button>
                </div>
              </div>

              {/* Filters Bar: Clean 2-Row Layout (No Overlap) */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs space-y-3">
                {/* Row 1: Party Selector + Quick Create */}
                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="flex-1 min-w-[220px]">
                    <label className="block text-slate-600 dark:text-slate-300 mb-1 font-bold">
                      انتخاب شخص / طرف تجاری:
                    </label>
                    <select
                      value={viewingPartyDetail.id}
                      onChange={(e) => handleViewPartyDetail(Number(e.target.value))}
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-500 outline-hidden"
                    >
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.partyCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(true)}
                    className="h-9 px-3 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    title="افزودن سریع شخص جدید"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>شخص جدید</span>
                  </button>
                </div>

                {/* Row 2: Jalali Date Range Pickers & Search */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 mb-1 font-bold">از تاریخ (شمسی):</label>
                    <JalaliDatePicker
                      value={ledgerStartDate}
                      onChange={setLedgerStartDate}
                      placeholder="1404/01/01"
                      className="h-9 py-1.5 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 mb-1 font-bold">تا تاریخ (شمسی):</label>
                    <JalaliDatePicker
                      value={ledgerEndDate}
                      onChange={setLedgerEndDate}
                      placeholder="1405/12/29"
                      className="h-9 py-1.5 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 mb-1 font-bold">جستجو در شرح اسناد:</label>
                    <input
                      type="text"
                      value={ledgerSearchQuery}
                      onChange={(e) => setLedgerSearchQuery(e.target.value)}
                      placeholder="شماره فاکتور، چک یا عنوان..."
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Turnover Metrics Cards + Prior Balance + Running Balance Table */}
              {(() => {
                const {
                  priorBalanceIrr,
                  priorTxCount,
                  periodDebitIrr,
                  periodCreditIrr,
                  closingBalanceIrr,
                  rows,
                } = ledgerComputation;
                const startNorm = ledgerStartDate ? normalizeJalaliDateString(ledgerStartDate) : '';
                const showPriorRow = Boolean(startNorm) && (priorTxCount > 0 || priorBalanceIrr !== 0);

                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 rounded-xl">
                        <span className="text-amber-800 dark:text-amber-300 font-semibold block mb-1">
                          مانده از دوره قبل {startNorm ? `(قبل از ${startNorm})` : ''}:
                        </span>
                        <div className="flex items-baseline gap-1.5 text-amber-950 dark:text-amber-100">
                          <span className="text-base font-mono font-extrabold tabular-nums">
                            {irrToDisplayAmount(Math.abs(priorBalanceIrr), displayCurrency).toLocaleString('fa-IR')}
                          </span>
                          <small className="text-[11px] font-bold">
                            {currLabel} ({balanceTagFa(priorBalanceIrr)})
                          </small>
                        </div>
                        {priorTxCount > 0 && (
                          <div className="text-[10px] text-amber-700/80 dark:text-amber-300/80 mt-0.5 tabular-nums">
                            حاصل {priorTxCount.toLocaleString('fa-IR')} سند قبل از تاریخ شروع
                          </div>
                        )}
                      </div>
                      <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/70 rounded-xl">
                        <span className="text-blue-700 dark:text-blue-300 font-semibold block mb-1">گردش بدهکار دوره:</span>
                        <div className="flex items-baseline gap-1.5 text-blue-950 dark:text-blue-100">
                          <span className="text-base font-mono font-extrabold tabular-nums">
                            {irrToDisplayAmount(periodDebitIrr, displayCurrency).toLocaleString('fa-IR')}
                          </span>
                          <small className="text-[11px] font-bold">{currLabel}</small>
                        </div>
                      </div>
                      <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/70 rounded-xl">
                        <span className="text-purple-700 dark:text-purple-300 font-semibold block mb-1">گردش بستانکار دوره:</span>
                        <div className="flex items-baseline gap-1.5 text-purple-950 dark:text-purple-100">
                          <span className="text-base font-mono font-extrabold tabular-nums">
                            {irrToDisplayAmount(periodCreditIrr, displayCurrency).toLocaleString('fa-IR')}
                          </span>
                          <small className="text-[11px] font-bold">{currLabel}</small>
                        </div>
                      </div>
                      <div className={`p-3 border rounded-xl ${closingBalanceIrr > 0 ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/70 text-rose-950 dark:text-rose-100' : closingBalanceIrr < 0 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/70 text-emerald-950 dark:text-emerald-100' : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'}`}>
                        <span className="font-semibold block mb-1">مانده نهایی حساب:</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-mono font-extrabold tabular-nums">
                            {irrToDisplayAmount(Math.abs(closingBalanceIrr), displayCurrency).toLocaleString('fa-IR')}
                          </span>
                          <small className="text-[11px] font-bold">
                            {currLabel} ({balanceTagFa(closingBalanceIrr)})
                          </small>
                        </div>
                      </div>
                    </div>

                    {/* Table with Prior Balance Row + Debit / Credit / Running Balance / Actions Columns */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-xs max-h-[64vh] min-h-[200px] overflow-y-auto overflow-x-auto">
                      <table className="w-full min-w-[860px] lg:min-w-0 table-fixed text-right text-xs border-collapse">
                        <colgroup>
                          <col className="w-[12%]" />
                          <col className="w-[10%]" />
                          <col />
                          <col className="w-[10%]" />
                          <col className="w-[10%]" />
                          <col className="w-[12%]" />
                          <col className="w-[8%]" />
                          <col className="w-[9%]" />
                        </colgroup>
                        <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold">
                          <tr>
                            <th className="py-2.5 px-3 whitespace-nowrap">نوع سند</th>
                            <th className="py-2.5 px-2.5 whitespace-nowrap">شماره مرجع</th>
                            <th className="py-2.5 px-3">عنوان و شرح تراکنش</th>
                            <th className="py-2.5 px-2.5 text-left whitespace-nowrap">بدهکار ({currLabel})</th>
                            <th className="py-2.5 px-2.5 text-left whitespace-nowrap">بستانکار ({currLabel})</th>
                            <th className="py-2.5 px-2.5 text-left whitespace-nowrap">مانده ({currLabel})</th>
                            <th className="py-2.5 px-2 text-center whitespace-nowrap">تاریخ</th>
                            <th className="py-2.5 px-2 text-center whitespace-nowrap">عملیات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {showPriorRow && (
                            <tr className="bg-amber-50/80 dark:bg-amber-950/35 font-bold align-top">
                              <td className="py-2.5 px-3 text-amber-800 dark:text-amber-300 leading-snug">
                                مانده دوره قبل
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-slate-500 dark:text-slate-400 text-center">—</td>
                              <td className="py-2.5 px-3 text-amber-900 dark:text-amber-100 leading-relaxed break-words">
                                مانده تجمعی اسناد قبل از تاریخ {startNorm}
                                {priorTxCount > 0 && (
                                  <span className="text-[10px] font-normal text-amber-700 dark:text-amber-300 mr-1.5 tabular-nums">
                                    ({priorTxCount.toLocaleString('fa-IR')} سند)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-blue-900 dark:text-blue-300 text-left whitespace-nowrap tabular-nums" dir="ltr">
                                {priorBalanceIrr > 0 ? irrToDisplayAmount(priorBalanceIrr, displayCurrency).toLocaleString('fa-IR') : '—'}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-purple-900 dark:text-purple-300 text-left whitespace-nowrap tabular-nums" dir="ltr">
                                {priorBalanceIrr < 0 ? irrToDisplayAmount(Math.abs(priorBalanceIrr), displayCurrency).toLocaleString('fa-IR') : '—'}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-left whitespace-nowrap tabular-nums">
                                <span
                                  className={
                                    priorBalanceIrr > 0
                                      ? 'text-rose-700 dark:text-rose-300'
                                      : priorBalanceIrr < 0
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-600 dark:text-slate-300'
                                  }
                                >
                                  {irrToDisplayAmount(Math.abs(priorBalanceIrr), displayCurrency).toLocaleString('fa-IR')}
                                </span>
                                <span className="text-[10px] font-sans mr-1 text-slate-500 dark:text-slate-400">
                                  {balanceTagFa(priorBalanceIrr)}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 font-mono text-amber-800 dark:text-amber-300 text-center whitespace-nowrap tabular-nums" dir="ltr">
                                {`< ${startNorm}`}
                              </td>
                              <td className="py-2.5 px-2 text-center text-slate-400">—</td>
                            </tr>
                          )}

                          {rows.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-6 text-center text-slate-500 dark:text-slate-400">
                                هیچ سند یا تراکنشی بر اساس فیلترهای انتخابی یافت نشد.
                              </td>
                            </tr>
                          ) : (
                            rows.map(({ tx, debitIrr, creditIrr, runningBalanceIrr }) => {
                              const runTag = runningBalanceIrr > 0 ? 'بد' : runningBalanceIrr < 0 ? 'بس' : 'تسویه';
                              return (
                                <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 align-top">
                                  <td className="py-2.5 px-3 font-semibold leading-snug break-words">
                                    {tx.recordType === 'SALE_INVOICE' && <span className="text-blue-700 dark:text-blue-400">📑 فاکتور فروش</span>}
                                    {tx.recordType === 'PURCHASE_INVOICE' && <span className="text-purple-700 dark:text-purple-400">📦 فاکتور خرید</span>}
                                    {tx.recordType === 'RECEIPT' && <span className="text-emerald-700 dark:text-emerald-400">💳 دریافت / تسویه</span>}
                                    {tx.recordType === 'PAYMENT' && <span className="text-red-700 dark:text-red-400">💸 پرداخت / حواله</span>}
                                    {tx.recordType === 'CCTV_PROJECT' && <span className="text-amber-800 dark:text-amber-400">📹 پروژه دوربین</span>}
                                    {tx.recordType === 'OPENING_DEBIT' && <span className="text-blue-800 dark:text-blue-300">📌 افتتاحیه (بد)</span>}
                                    {tx.recordType === 'OPENING_CREDIT' && <span className="text-purple-800 dark:text-purple-300">📌 افتتاحیه (بس)</span>}
                                    {tx.recordType === 'INSTALLATION_CREDIT' && <span className="text-emerald-700 dark:text-emerald-400">🛠️ اجرت نصب</span>}
                                    {tx.recordType === 'INSTALLMENT_PLAN' && <span className="text-indigo-700 dark:text-indigo-400">🗓️ طرح اقساطی</span>}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate" dir="ltr" title={tx.referenceNumber}>
                                    {tx.referenceNumber}
                                  </td>
                                  <td className="py-2.5 px-3 leading-relaxed break-words">
                                    <div className="font-medium text-slate-900 dark:text-slate-100 break-words">{normalizeInlineCurrencyText(formatLedgerTxTitle(tx), displayCurrency)}</div>
                                    {tx.notesFa && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 break-words">{normalizeInlineCurrencyText(tx.notesFa, displayCurrency)}</div>}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-mono font-bold text-blue-900 dark:text-blue-300 text-left whitespace-nowrap tabular-nums" dir="ltr">
                                    {debitIrr > 0 ? irrToDisplayAmount(debitIrr, displayCurrency).toLocaleString('fa-IR') : '—'}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-mono font-bold text-purple-900 dark:text-purple-300 text-left whitespace-nowrap tabular-nums" dir="ltr">
                                    {creditIrr > 0 ? irrToDisplayAmount(creditIrr, displayCurrency).toLocaleString('fa-IR') : '—'}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-mono font-extrabold text-left whitespace-nowrap tabular-nums">
                                    <span
                                      className={
                                        runningBalanceIrr > 0
                                          ? 'text-rose-700 dark:text-rose-300'
                                          : runningBalanceIrr < 0
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : 'text-slate-600 dark:text-slate-300'
                                      }
                                    >
                                      {irrToDisplayAmount(Math.abs(runningBalanceIrr), displayCurrency).toLocaleString('fa-IR')}
                                    </span>
                                    <span className="text-[10px] font-sans font-bold mr-1 text-slate-500 dark:text-slate-400">
                                      {runTag}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-300 text-center whitespace-nowrap tabular-nums" dir="ltr">
                                    {tx.dateJalali}
                                  </td>
                                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                    <div className="inline-flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => setViewingLedgerTx(tx)}
                                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors cursor-pointer"
                                        title="نمایش جزئیات سند"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditLedgerTx(tx)}
                                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                                        title="ویرایش سند"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDeleteLedgerError(null);
                                          setLedgerTxToDelete(tx);
                                        }}
                                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                        title="حذف سند و اصلاح مانده حساب"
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
                  </>
                );
              })()}
            </div>
            )}

            {/* TAB 2: PARTY INVOICES (فروش و خرید) */}
            {partyDetailTab === 'INVOICES' && (() => {
              const pId = viewingPartyDetail.id;
              const salesList = (foundationData.salesInvoices || []).filter(
                (inv) => inv.customerId === pId
              );
              const purchList = (foundationData.purchaseInvoices || []).filter(
                (inv) => inv.supplierId === pId
              );
              const totalSales = salesList.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + Number(i.totalInvoiceAmountIrr || 0), 0);
              const totalPurch = purchList.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + Number(i.totalInvoicePayableToSupplierIrr || 0), 0);
              const unpaidSales = salesList.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + Math.max(0, Number(i.totalInvoiceAmountIrr || 0) - Number(i.paidAmountIrr || 0)), 0);
              const unpaidPurch = purchList.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + Math.max(0, Number(i.totalInvoicePayableToSupplierIrr || 0) - Number(i.paidAmountIrr || 0)), 0);
              const combined = [
                ...salesList.map((inv) => ({
                  id: `s_${inv.id}`,
                  kind: 'SALE' as const,
                  invoiceNumber: inv.invoiceNumber,
                  dateJalali: inv.dateJalali,
                  totalIrr: Number(inv.totalInvoiceAmountIrr || 0),
                  paidIrr: Number(inv.paidAmountIrr || 0),
                  status: inv.status,
                  linesCount: inv.lines?.length || 0,
                })),
                ...purchList.map((inv) => ({
                  id: `p_${inv.id}`,
                  kind: 'PURCHASE' as const,
                  invoiceNumber: inv.invoiceNumber,
                  dateJalali: inv.dateJalali,
                  totalIrr: Number(inv.totalInvoicePayableToSupplierIrr || 0),
                  paidIrr: Number(inv.paidAmountIrr || 0),
                  status: inv.status,
                  linesCount: inv.lines?.length || 0,
                })),
              ].sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || ''));

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-teal-900/60">
                      <span className="text-slate-500 block mb-1">جمع کل فروش</span>
                      <span className="font-mono text-base font-black text-teal-700 dark:text-teal-300">
                        {irrToDisplayAmount(totalSales, displayCurrency).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-[10px] mr-1 text-slate-500">{currLabel}</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60">
                      <span className="text-slate-500 block mb-1">مانده دریافتنی فاکتور فروش</span>
                      <span className="font-mono text-base font-black text-rose-700 dark:text-rose-300">
                        {irrToDisplayAmount(unpaidSales, displayCurrency).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-[10px] mr-1 text-slate-500">{currLabel}</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/60">
                      <span className="text-slate-500 block mb-1">جمع کل خرید</span>
                      <span className="font-mono text-base font-black text-amber-700 dark:text-amber-300">
                        {irrToDisplayAmount(totalPurch, displayCurrency).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-[10px] mr-1 text-slate-500">{currLabel}</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-purple-900/60">
                      <span className="text-slate-500 block mb-1">مانده پرداختنی فاکتور خرید</span>
                      <span className="font-mono text-base font-black text-purple-700 dark:text-purple-300">
                        {irrToDisplayAmount(unpaidPurch, displayCurrency).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-[10px] mr-1 text-slate-500">{currLabel}</span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-x-auto">
                    <table className="w-full min-w-[760px] text-right text-xs tabular-nums">
                      <thead className="bg-slate-100/95 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">نوع فاکتور</th>
                          <th className="py-2.5 px-3">شماره فاکتور</th>
                          <th className="py-2.5 px-3 text-center">تاریخ</th>
                          <th className="py-2.5 px-3 text-center">اقلام</th>
                          <th className="py-2.5 px-3 text-left">مبلغ کل ({currLabel})</th>
                          <th className="py-2.5 px-3 text-left">تسویه‌شده</th>
                          <th className="py-2.5 px-3 text-left">باقی‌مانده</th>
                          <th className="py-2.5 px-3 text-center">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {combined.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-10 text-center text-slate-500">
                              هنوز فاکتور فروش یا خریدی برای این شخص ثبت نشده است.
                            </td>
                          </tr>
                        ) : (
                          combined.map((row) => {
                            const rem = Math.max(0, row.totalIrr - row.paidIrr);
                            return (
                              <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td className="py-2.5 px-3 font-bold">
                                  {row.kind === 'SALE' ? (
                                    <span className="text-teal-700 dark:text-teal-300">📑 فاکتور فروش</span>
                                  ) : (
                                    <span className="text-amber-700 dark:text-amber-300">📦 فاکتور خرید</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{row.invoiceNumber}</td>
                                <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300" dir="ltr">{row.dateJalali}</td>
                                <td className="py-2.5 px-3 text-center">{row.linesCount.toLocaleString('fa-IR')} قلم</td>
                                <td className="py-2.5 px-3 text-left font-mono font-bold">{irrToDisplayAmount(row.totalIrr, displayCurrency).toLocaleString('fa-IR')}</td>
                                <td className="py-2.5 px-3 text-left font-mono text-emerald-700 dark:text-emerald-300">{irrToDisplayAmount(row.paidIrr, displayCurrency).toLocaleString('fa-IR')}</td>
                                <td className={`py-2.5 px-3 text-left font-mono font-black ${rem > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-400'}`}>
                                  {irrToDisplayAmount(rem, displayCurrency).toLocaleString('fa-IR')}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${row.status === 'CANCELLED' ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' : rem === 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'}`}>
                                    {row.status === 'CANCELLED' ? 'لغو شده' : rem === 0 ? 'تسویه کامل' : 'باز / مانده‌دار'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* TAB 3: PARTY CHEQUES (چک‌ها) */}
            {partyDetailTab === 'CHEQUES' && (() => {
              const pCheques = (foundationData.cheques || []).filter((c) => c.partyId === viewingPartyDetail.id);
              const inTotal = pCheques.filter((c) => c.chequeType === 'INBOUND' && (c.status === 'IN_HAND' || c.status === 'DEPOSITED')).reduce((s, c) => s + Number(c.amountIrr || 0), 0);
              const outTotal = pCheques.filter((c) => c.chequeType === 'OUTBOUND' && (c.status === 'IN_HAND' || c.status === 'DEPOSITED')).reduce((s, c) => s + Number(c.amountIrr || 0), 0);
              const statusLabel = (st: string) =>
                st === 'IN_HAND' ? 'نزد صندوق' : st === 'DEPOSITED' ? 'در جریان وصول' : st === 'CLEARED' ? 'پاس شده' : st === 'BOUNCED' ? 'برگشتی' : 'لغو شده';
              const statusCls = (st: string) =>
                st === 'CLEARED'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : st === 'BOUNCED'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : st === 'CANCELLED'
                  ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300';

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-500 block mb-1">تعداد کل چک‌های این شخص</span>
                      <span className="font-mono text-base font-black">{pCheques.length.toLocaleString('fa-IR')} فقره</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60">
                      <span className="text-slate-500 block mb-1">چک دریافتی در جریان</span>
                      <span className="font-mono text-base font-black text-emerald-700 dark:text-emerald-300">
                        {irrToDisplayAmount(inTotal, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60">
                      <span className="text-slate-500 block mb-1">چک پرداختی در جریان</span>
                      <span className="font-mono text-base font-black text-rose-700 dark:text-rose-300">
                        {irrToDisplayAmount(outTotal, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-x-auto">
                    <table className="w-full min-w-[740px] text-right text-xs tabular-nums">
                      <thead className="bg-slate-100/95 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">نوع چک</th>
                          <th className="py-2.5 px-3">شماره صیادی / چک</th>
                          <th className="py-2.5 px-3">بانک</th>
                          <th className="py-2.5 px-3 text-center">تاریخ صدور</th>
                          <th className="py-2.5 px-3 text-center">سررسید</th>
                          <th className="py-2.5 px-3 text-left">مبلغ ({currLabel})</th>
                          <th className="py-2.5 px-3 text-center">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {pCheques.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-500">
                              هیچ چکی برای این شخص ثبت نشده است.
                            </td>
                          </tr>
                        ) : (
                          pCheques.map((ch) => (
                            <tr key={ch.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                              <td className="py-2.5 px-3 font-bold">
                                {ch.chequeType === 'INBOUND' ? (
                                  <span className="text-emerald-700 dark:text-emerald-300">دریافتی</span>
                                ) : (
                                  <span className="text-rose-700 dark:text-rose-300">پرداختی</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold" dir="ltr">{ch.chequeNumber}</td>
                              <td className="py-2.5 px-3">{ch.bankNameFa || '—'}</td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-500" dir="ltr">{ch.issueDateJalali}</td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold" dir="ltr">{ch.dueDateJalali}</td>
                              <td className="py-2.5 px-3 text-left font-mono font-black">{irrToDisplayAmount(Number(ch.amountIrr || 0), displayCurrency).toLocaleString('fa-IR')}</td>
                              <td className="py-2.5 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${statusCls(ch.status)}`}>
                                  {statusLabel(ch.status)}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* TAB 4: CONTACT & PROFILE DETAILS (اطلاعات تماس) */}
            {partyDetailTab === 'CONTACT' && (() => {
              const copyVal = (key: string, val?: string | null) => {
                if (!val) return;
                navigator.clipboard?.writeText(val).catch(() => {});
                setCopiedContactField(key);
                window.setTimeout(() => setCopiedContactField(null), 1600);
              };
              const infoRows = [
                { key: 'mobile', label: 'شماره همراه', value: viewingPartyDetail.mobile, ltr: true },
                { key: 'phone', label: 'تلفن ثابت', value: viewingPartyDetail.phone, ltr: true },
                { key: 'email', label: 'ایمیل', value: viewingPartyDetail.email, ltr: true },
                { key: 'nationalId', label: 'کد / شناسه ملی', value: viewingPartyDetail.nationalId, ltr: true },
                { key: 'economicCode', label: 'کد اقتصادی', value: viewingPartyDetail.economicCode, ltr: true },
                { key: 'postalCode', label: 'کد پستی', value: viewingPartyDetail.postalCode, ltr: true },
                { key: 'companyTitle', label: 'نام شرکت / مجموعه', value: viewingPartyDetail.companyTitle, ltr: false },
                { key: 'registrationNumber', label: 'شماره ثبت', value: viewingPartyDetail.registrationNumber, ltr: true },
              ];
              return (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">مشخصات هویتی و اطلاعات تماس</h3>
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(viewingPartyDetail)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 px-3 py-1.5 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>ویرایش اطلاعات شخص</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {infoRows.map((row) => (
                        <div key={row.key} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                          <div className="min-w-0">
                            <span className="text-[11px] text-slate-500 block">{row.label}</span>
                            <span className={`font-bold text-slate-900 dark:text-slate-100 ${row.ltr ? 'font-mono' : ''}`} dir={row.ltr ? 'ltr' : 'rtl'}>
                              {row.value || 'ثبت نشده'}
                            </span>
                          </div>
                          {row.value && (
                            <button
                              type="button"
                              onClick={() => copyVal(row.key, row.value)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer shrink-0"
                              title="کپی"
                            >
                              {copiedContactField === row.key ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">نشانی و یادداشت</h3>
                    <div className="space-y-1.5">
                      <span className="text-slate-500 block font-semibold">استان و شهر:</span>
                      <p className="font-bold text-slate-900 dark:text-slate-100">{viewingPartyDetail.province || '—'}، {viewingPartyDetail.city || '—'}</p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-slate-500 block font-semibold">نشانی کامل:</span>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">{viewingPartyDetail.addressFa || 'نشانی ثبت نشده است.'}</p>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500 block font-semibold">یادداشت پرونده:</span>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">{viewingPartyDetail.notes || 'بدون یادداشت.'}</p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Bottom Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 pb-4">
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold cursor-pointer shadow-xs"
              >
                <Send className="h-4 w-4" />
                <span>ارسال صورت‌حساب در واتساپ / پیامک</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingPartyDetail(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white px-5 py-2.5 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-600 cursor-pointer shadow-xs"
              >
                <ArrowRight className="h-4 w-4" />
                <span>بازگشت به لیست اشخاص</span>
              </button>
            </div>
          </div>

          <PartyShareModal
            isOpen={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            companyName={foundationData.settings?.companyName || undefined}
            party={viewingPartyDetail}
            netBalanceIrr={viewingPartyDetail.transactionsSummary?.netBalanceIrr || 0}
            displayCurrency={displayCurrency}
            recentLines={ledgerComputation.rows.map((r) => ({
              dateJalali: r.tx.dateJalali,
              titleFa: normalizeInlineCurrencyText(formatLedgerTxTitle(r.tx), displayCurrency),
              debitIrr: r.debitIrr,
              creditIrr: r.creditIrr,
            }))}
            dateJalali={getTodayJalali()}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. ATTACH NEW TRANSACTION MODAL                                       */}
      {/* ===================================================================== */}
      {isAttachRecordOpen && viewingPartyDetail && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Plus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>اتصال سند جدید به پرونده «{viewingPartyDetail.fullName}»</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAttachRecordOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Error Alert Banner */}
            {modalError && (
              <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-950 dark:text-red-200 font-bold flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>{modalError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalError(null)}
                  className="text-red-700 dark:text-red-300 underline text-[11px] font-semibold hover:no-underline cursor-pointer"
                >
                  بستن
                </button>
              </div>
            )}

            <form onSubmit={handleAttachTransactionSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">نوع سند</label>
                <select
                  value={newTxForm.recordType}
                  onChange={(e) =>
                    setNewTxForm({
                      ...newTxForm,
                      recordType: e.target.value as any,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="SALE_INVOICE">فاکتور فروش (Sale Invoice)</option>
                  <option value="PURCHASE_INVOICE">فاکتور خرید (Purchase Invoice)</option>
                  <option value="RECEIPT">دریافت وجه / چک (Receipt)</option>
                  <option value="PAYMENT">پرداخت / حواله (Payment)</option>
                  <option value="CCTV_PROJECT">پروژه نصب دوربین مداربسته (CCTV Project)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">شماره مرجع یا فاکتور</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newTxForm.referenceNumber}
                  onChange={(e) => setNewTxForm({ ...newTxForm, referenceNumber: e.target.value })}
                  placeholder="INV-1405-1025"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">عنوان و شرح سند</label>
                <input
                  type="text"
                  required
                  value={newTxForm.titleFa}
                  onChange={(e) => setNewTxForm({ ...newTxForm, titleFa: e.target.value })}
                  placeholder="مثال: فروش ۸ دستگاه دوربین IP داهوا و هارد بنفش"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">مبلغ سند ({currLabel})</label>
                  <PriceInput
                    required
                    value={irrToDisplayAmount(Number(newTxForm.amountIrr || 0), displayCurrency)}
                    onChange={(val) =>
                      setNewTxForm({
                        ...newTxForm,
                        amountIrr: String(displayAmountToIrr(val, displayCurrency)),
                      })
                    }
                    placeholder="0"
                    className="w-full"
                    unit={currLabel}
                  />
                  {Number(newTxForm.amountIrr || 0) > 0 && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                      معادل {formatCounterUnitEquivalent(Number(newTxForm.amountIrr || 0), displayCurrency)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">تاریخ جلالی</label>
                  <JalaliDatePicker
                    value={newTxForm.dateJalali}
                    onChange={(val) => setNewTxForm({ ...newTxForm, dateJalali: val })}
                    placeholder="1405/01/25"
                    required
                    className="rounded-lg py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">یادداشت سند</label>
                <textarea
                  rows={2}
                  value={newTxForm.notesFa}
                  onChange={(e) => setNewTxForm({ ...newTxForm, notesFa: e.target.value })}
                  placeholder="جزئیات فنی یا شرایط پرداخت..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAttachRecordOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  ثبت و اتصال به پرونده
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GOLD COLLEAGUE TRADE MODAL (GOLD_JEWELRY only) */}
      {isGoldIndustry && viewingPartyDetail && (
        <GoldColleagueTradeModal
          isOpen={isGoldTradeModalOpen}
          onClose={() => setIsGoldTradeModalOpen(false)}
          foundationData={foundationData}
          initialPartyId={viewingPartyDetail.id}
          onSuccess={async () => {
            setIsGoldTradeModalOpen(false);
            if (viewingPartyDetail) {
              await handleViewPartyDetail(viewingPartyDetail.id);
            }
            await onRefresh();
          }}
        />
      )}

      {/* QUICK SETTLEMENT MODAL (تسویه حساب فوری طرف تجاری: پوز، چک، سند بانکی، اقساط، نقد) */}
      {settlingParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 p-4 overflow-y-auto backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 text-slate-900 dark:text-slate-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-linear-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/40 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-xs">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    تسویه حساب طرف تجاری
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {settlingParty.fullName || settlingParty.companyTitle} (کد: {settlingParty.partyCode})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettlingParty(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Error Alert Banner */}
            {modalError && (
              <div className="mx-6 mt-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-950 dark:text-red-200 font-bold flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>{modalError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalError(null)}
                  className="text-red-700 dark:text-red-300 underline text-[11px] font-semibold hover:no-underline cursor-pointer"
                >
                  بستن
                </button>
              </div>
            )}

            {/* Current Balance Notice */}
            <div className="px-6 pt-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">مانده حساب ثبت‌شده در سیستم:</span>
                <div className="font-mono font-extrabold text-sm flex items-center gap-1.5 tabular-nums">
                  <span
                    className={
                      (settlingParty.transactionsSummary?.netBalanceIrr || 0) > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : (settlingParty.transactionsSummary?.netBalanceIrr || 0) < 0
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }
                  >
                    {formatIrrDisplay(Math.abs(settlingParty.transactionsSummary?.netBalanceIrr || 0), displayCurrency)}
                  </span>
                  <span className="text-[11px] font-sans font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                    {(settlingParty.transactionsSummary?.netBalanceIrr || 0) > 0
                      ? 'بستانکار (طلبکار از ما)'
                      : (settlingParty.transactionsSummary?.netBalanceIrr || 0) < 0
                      ? 'بدهکار (بدهکار به ما)'
                      : 'تسویه کامل'}
                  </span>
                </div>
              </div>
            </div>

            {/* Settlement Form */}
            <form onSubmit={handleSaveSettlementSubmit} className="p-6 space-y-4 text-xs">
              {/* Transaction Direction */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نوع عملیات تسویه <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSettleForm({ ...settleForm, txType: 'RECEIPT' })}
                    className={`py-2.5 px-3 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                      settleForm.txType === 'RECEIPT'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-500/20'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    دریافت وجه از شخص (ورودی خزانه)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettleForm({ ...settleForm, txType: 'PAYMENT' })}
                    className={`py-2.5 px-3 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                      settleForm.txType === 'PAYMENT'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm ring-2 ring-rose-500/20'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    پرداخت وجه به شخص (خروجی خزانه)
                  </button>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  روش تسویه و پرداخت <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { id: 'POS', label: 'کارتخوان (POS)' },
                    { id: 'CHEQUE', label: 'چک صیادی' },
                    { id: 'BANK_TRANSFER', label: 'سند بانکی / حواله' },
                    { id: 'INSTALLMENT', label: 'اقساطی' },
                    { id: 'CASH', label: 'نقدی (صندوق)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setSettleForm({
                          ...settleForm,
                          paymentMethod: m.id as 'POS' | 'CHEQUE' | 'BANK_TRANSFER' | 'CASH' | 'INSTALLMENT',
                        })
                      }
                      className={`py-2 px-1 rounded-lg border text-center font-bold text-[11px] transition-all cursor-pointer ${
                        settleForm.paymentMethod === m.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    مبلغ تسویه ({currLabel}) <span className="text-red-500">*</span>
                  </label>
                  <PriceInput
                    required
                    value={irrToDisplayAmount(Number(settleForm.amountIrr || 0), displayCurrency)}
                    onChange={(val) =>
                      setSettleForm({
                        ...settleForm,
                        amountIrr: String(displayAmountToIrr(val, displayCurrency)),
                      })
                    }
                    placeholder={`مبلغ به ${currLabel}`}
                    className="w-full font-bold text-slate-900 dark:text-slate-100"
                    unit={currLabel}
                  />
                  {Number(settleForm.amountIrr) > 0 && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-sans">
                      معادل: {formatCounterUnitEquivalent(Number(settleForm.amountIrr), displayCurrency)}
                    </p>
                  )}
                </div>

                <div>
                  <JalaliDatePicker
                    label={settleForm.paymentMethod === 'CHEQUE' ? 'تاریخ پرداخت / صدور چک' : 'تاریخ جلالی تسویه'}
                    value={settleForm.dateJalali}
                    onChange={(val) => setSettleForm({ ...settleForm, dateJalali: val })}
                    required
                  />
                </div>
              </div>

              {/* Conditional Method Fields */}
              {/* 1. POS */}
              {settleForm.paymentMethod === 'POS' && (
                <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-900/70 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-blue-950 dark:text-blue-200 mb-1">حساب بانکی کارتخوان</label>
                      <select
                        value={settleForm.bankAccountId}
                        onChange={(e) => setSettleForm({ ...settleForm, bankAccountId: Number(e.target.value) })}
                        className="w-full rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {(foundationData.bankAccounts || []).map((ba) => (
                          <option key={ba.id} value={ba.id}>
                            {ba.bankNameFa} - {ba.accountNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-blue-950 dark:text-blue-200 mb-1">شماره ارجاع / پیگیری پوز</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={settleForm.referenceNumber}
                        onChange={(e) => setSettleForm({ ...settleForm, referenceNumber: e.target.value })}
                        placeholder="مثال: 98124018"
                        className="w-full rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. CHEQUE */}
              {settleForm.paymentMethod === 'CHEQUE' && (
                <div className="p-3 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/70 space-y-3">
                  <div className="text-[11px] text-amber-900 dark:text-amber-200 font-semibold flex items-center justify-between gap-2">
                    <span>چک صیادی بدون بررسی موجودی بانک ثبت شده و مستقیماً روی مانده حساب و فاکتورها اعمال می‌شود.</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <JalaliDatePicker
                        label="تاریخ سررسید چک"
                        value={settleForm.chequeDueDateJalali}
                        onChange={(val) => setSettleForm({ ...settleForm, chequeDueDateJalali: val })}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">نام بانک صادرکننده (اختیاری)</label>
                      <input
                        type="text"
                        value={settleForm.bankNameFa}
                        onChange={(e) => setSettleForm({ ...settleForm, bankNameFa: e.target.value })}
                        placeholder="مثلاً: بانک ملت"
                        className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">شماره حساب (اختیاری)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={settleForm.accountNumber}
                        onChange={(e) => setSettleForm({ ...settleForm, accountNumber: e.target.value })}
                        placeholder="مثلاً: 1234567890"
                        className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">شماره صیادی ۱۶ رقمی (اختیاری)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={settleForm.chequeNumber}
                        onChange={(e) => setSettleForm({ ...settleForm, chequeNumber: e.target.value })}
                        placeholder="در صورت خالی بودن خودکار ثبت می‌شود"
                        className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 3. BANK_TRANSFER */}
              {settleForm.paymentMethod === 'BANK_TRANSFER' && (
                <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-900/70 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-purple-950 dark:text-purple-200 mb-1">حساب بانکی مبدأ/مقصد</label>
                      <select
                        value={settleForm.bankAccountId}
                        onChange={(e) => setSettleForm({ ...settleForm, bankAccountId: Number(e.target.value) })}
                        className="w-full rounded-lg border border-purple-300 dark:border-purple-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {(foundationData.bankAccounts || []).map((ba) => (
                          <option key={ba.id} value={ba.id}>
                            {ba.bankNameFa} - {ba.accountNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-purple-950 dark:text-purple-200 mb-1">شماره سند / پیگیری پایا-ساتنا</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={settleForm.referenceNumber}
                        onChange={(e) => setSettleForm({ ...settleForm, referenceNumber: e.target.value })}
                        placeholder="مثال: TRF-889104"
                        className="w-full rounded-lg border border-purple-300 dark:border-purple-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 4. INSTALLMENT */}
              {settleForm.paymentMethod === 'INSTALLMENT' && (
                <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-xl border border-indigo-200 dark:border-indigo-900/70 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-indigo-950 dark:text-indigo-200 mb-1">تعداد اقساط ماهانه</label>
                      <select
                        value={settleForm.installmentCount}
                        onChange={(e) => setSettleForm({ ...settleForm, installmentCount: Number(e.target.value) })}
                        className="w-full rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value={2}>۲ قسط ماهانه</option>
                        <option value={3}>۳ قسط ماهانه</option>
                        <option value={4}>۴ قسط ماهانه</option>
                        <option value={6}>۶ قسط ماهانه</option>
                        <option value={10}>۱۰ قسط ماهانه</option>
                        <option value={12}>۱۲ قسط ماهانه</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-indigo-950 dark:text-indigo-200 mb-1">مبلغ هر قسط تقریبی</label>
                      <div className="p-2 rounded bg-white dark:bg-slate-950 border border-indigo-300 dark:border-indigo-800 font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                        {settleForm.amountIrr && Number(settleForm.amountIrr) > 0
                          ? formatIrrDisplay(
                              Math.round(Number(settleForm.amountIrr) / (settleForm.installmentCount || 1)),
                              displayCurrency
                            )
                          : '-'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. CASH */}
              {settleForm.paymentMethod === 'CASH' && (
                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-900/70">
                  <label className="block font-semibold text-emerald-950 dark:text-emerald-200 mb-1">صندوق دریافت/پرداخت نقدی</label>
                  <select
                    value={settleForm.cashBoxId}
                    onChange={(e) => setSettleForm({ ...settleForm, cashBoxId: Number(e.target.value) })}
                    className="w-full rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {(foundationData.cashBoxes || []).map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {cb.titleFa} (کد: {cb.boxCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">شرح و بابت تسویه</label>
                <input
                  type="text"
                  value={settleForm.descriptionFa}
                  onChange={(e) => setSettleForm({ ...settleForm, descriptionFa: e.target.value })}
                  placeholder="مثال: تسویه فاکتور خرید یا مانده بدهی..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSettlingParty(null)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 font-bold shadow-md transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Wallet className="h-4 w-4" />
                  <span>ثبت و صدور سند تسویه</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={partyToDelete !== null}
        title="تایید حذف طرف تجاری"
        message={`آیا از حذف کامل طرف تجاری «${partyToDelete?.fullName || partyToDelete?.companyTitle}» با کد ${partyToDelete?.partyCode} اطمینان دارید؟`}
        details={`نوع: ${partyToDelete?.primaryType || '-'}\nتلفن همراه: ${partyToDelete?.mobile || '-'}`}
        errorMessage={deleteError}
        confirmText="حذف طرف تجاری"
        cancelText="انصراف"
        isLoading={isDeletingParty}
        isDestructive={true}
        onConfirm={handleConfirmDeleteParty}
        onClose={() => {
          setPartyToDelete(null);
          setDeleteError(null);
        }}
      />

      {/* VIEW LEDGER TRANSACTION & FULL LINKED SOURCE DOCUMENT MODAL */}
      {viewingLedgerTx && (() => {
        const linkedSource = resolveLedgerSourceDocument(viewingLedgerTx, viewingPartyDetail?.id);
        const editButtonLabel =
          linkedSource?.kind === 'SALES_INVOICE'
            ? linkedSource.isWageLink
              ? 'ویرایش فاکتور فروش و اجرت نصاب'
              : 'ویرایش کامل فاکتور فروش'
            : linkedSource?.kind === 'PURCHASE_INVOICE'
            ? 'ویرایش کامل فاکتور خرید'
            : linkedSource?.kind === 'INSTALLATION_JOB'
            ? 'ویرایش کامل سفارش نصب و اجرت'
            : linkedSource?.kind === 'TREASURY_CHEQUE'
            ? 'ویرایش کامل چک صیادی'
            : linkedSource?.kind === 'TREASURY_TX'
            ? 'ویرایش کامل دریافت / پرداخت'
            : 'ویرایش سند';

        return (
          <div className="fixed inset-0 z-70 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto text-slate-900 dark:text-slate-100">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="font-black text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Eye className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>جزئیات کامل سند در گردش حساب</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setViewingLedgerTx(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Base Transaction Info */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">شماره مرجع:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">{viewingLedgerTx.referenceNumber}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">تاریخ ثبت:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">{viewingLedgerTx.dateJalali}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">مبلغ ثبت‌شده:</span>
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {irrToDisplayAmount(Number(viewingLedgerTx.amountIrr || 0), displayCurrency).toLocaleString('fa-IR')}{' '}
                    <small className="font-sans">{currLabel}</small>
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-slate-500 dark:text-slate-400 block">عنوان سند:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{formatLedgerTxTitle(viewingLedgerTx)}</span>
                </div>
                {viewingLedgerTx.notesFa && (
                  <div className="col-span-2 sm:col-span-3">
                    <span className="text-slate-500 dark:text-slate-400 block">یادداشت / توضیحات:</span>
                    <span className="text-slate-800 dark:text-slate-200">{viewingLedgerTx.notesFa}</span>
                  </div>
                )}
              </div>

              {/* Linked Full Source Document Preview */}
              {linkedSource?.kind === 'SALES_INVOICE' && (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/30 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/80 dark:border-blue-900/70 pb-2">
                    <div className="font-black text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>
                        {linkedSource.isWageLink
                          ? `فاکتور فروش مرتبط با اجرت نصاب (${linkedSource.invoice.invoiceNumber})`
                          : `مشخصات کامل فاکتور فروش (${linkedSource.invoice.invoiceNumber})`}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md font-bold text-blue-800 dark:text-blue-300 tabular-nums">
                      {linkedSource.invoice.dateJalali}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">مشتری / کارفرما:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{linkedSource.invoice.customerTitleFa}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">جمع فاکتور:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.totalInvoiceAmountIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">پرداخت‌شده:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.paidAmountIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">مانده فاکتور:</span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.remainingBalanceIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                  </div>
                  {linkedSource.invoice.lines && linkedSource.invoice.lines.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-blue-200/80 dark:border-blue-900/70 bg-white dark:bg-slate-900">
                      <table className="w-full text-right text-[11px]">
                        <thead className="bg-blue-100/60 dark:bg-blue-950/60 text-blue-950 dark:text-blue-200 font-bold">
                          <tr>
                            <th className="py-1.5 px-2.5">شرح کالا / خدمات</th>
                            <th className="py-1.5 px-2 text-center">تعداد</th>
                            <th className="py-1.5 px-2 text-left">قیمت واحد</th>
                            <th className="py-1.5 px-2.5 text-left">جمع ({currLabel})</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {linkedSource.invoice.lines.map((line, idx) => {
                            const isServiceLine = Boolean(line.isService) || line.itemCode === 'SVC-INST' || Boolean(line.installerId);
                            const lineTotal = Math.max(0, (Number(line.unitPriceIrr) - Number(line.discountIrr || 0)) * Number(line.quantity || 0));
                            return (
                              <tr key={idx} className={isServiceLine ? 'bg-emerald-50/80 dark:bg-emerald-950/35' : ''}>
                                <td className="py-1.5 px-2.5 font-medium text-slate-900 dark:text-slate-100">
                                  <div>{line.itemTitleFa}</div>
                                  {isServiceLine && (line.installerTitleFa || line.installerWageIrr) && (
                                    <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">
                                      🛠️ نصاب: {line.installerTitleFa || '—'}
                                      {Number(line.installerWageIrr || 0) > 0 &&
                                        ` · اجرت: ${irrToDisplayAmount(Number(line.installerWageIrr || 0), displayCurrency).toLocaleString('fa-IR')} ${currLabel}`}
                                    </div>
                                  )}
                                </td>
                                <td className="py-1.5 px-2 text-center font-mono tabular-nums">{line.quantity}</td>
                                <td className="py-1.5 px-2 text-left font-mono tabular-nums">
                                  {irrToDisplayAmount(Number(line.unitPriceIrr || 0), displayCurrency).toLocaleString('fa-IR')}
                                </td>
                                <td className="py-1.5 px-2.5 text-left font-mono font-bold tabular-nums">
                                  {irrToDisplayAmount(lineTotal, displayCurrency).toLocaleString('fa-IR')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {linkedSource?.kind === 'PURCHASE_INVOICE' && (
                <div className="rounded-xl border border-purple-200 dark:border-purple-900/70 bg-purple-50/40 dark:bg-purple-950/30 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/80 dark:border-purple-900/70 pb-2">
                    <div className="font-black text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>مشخصات کامل فاکتور خرید ({linkedSource.invoice.invoiceNumber})</span>
                    </div>
                    <span className="font-mono text-[11px] bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 px-2 py-0.5 rounded-md font-bold text-purple-800 dark:text-purple-300 tabular-nums">
                      {linkedSource.invoice.dateJalali}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">جمع قابل پرداخت:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.totalInvoicePayableToSupplierIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">پرداخت‌شده:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.paidAmountIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">مانده بدهی:</span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                        {irrToDisplayAmount(linkedSource.invoice.remainingDebtIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                  </div>
                  {linkedSource.invoice.lines && linkedSource.invoice.lines.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-purple-200/80 dark:border-purple-900/70 bg-white dark:bg-slate-900">
                      <table className="w-full text-right text-[11px]">
                        <thead className="bg-purple-100/60 dark:bg-purple-950/60 text-purple-950 dark:text-purple-200 font-bold">
                          <tr>
                            <th className="py-1.5 px-2.5">کالا</th>
                            <th className="py-1.5 px-2 text-center">تعداد</th>
                            <th className="py-1.5 px-2 text-left">قیمت واحد</th>
                            <th className="py-1.5 px-2.5 text-left">جمع ({currLabel})</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {linkedSource.invoice.lines.map((line, idx) => {
                            const lineItem = foundationData.items?.find((it) => it.id === line.itemId);
                            const lineTotal = Number(line.unitPriceIrr || 0) * Number(line.quantity || 0);
                            return (
                              <tr key={idx}>
                                <td className="py-1.5 px-2.5 font-medium text-slate-900 dark:text-slate-100">
                                  {lineItem?.titleFa || `کالا ${line.itemId}`}
                                </td>
                                <td className="py-1.5 px-2 text-center font-mono tabular-nums">{line.quantity}</td>
                                <td className="py-1.5 px-2 text-left font-mono tabular-nums">
                                  {irrToDisplayAmount(Number(line.unitPriceIrr || 0), displayCurrency).toLocaleString('fa-IR')}
                                </td>
                                <td className="py-1.5 px-2.5 text-left font-mono font-bold tabular-nums">
                                  {irrToDisplayAmount(lineTotal, displayCurrency).toLocaleString('fa-IR')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {linkedSource?.kind === 'INSTALLATION_JOB' && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/30 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 dark:border-emerald-900/70 pb-2">
                    <div className="font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>سفارش نصب و اجرت ({linkedSource.job.jobCode})</span>
                    </div>
                    <span className="font-mono text-[11px] bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                      {linkedSource.job.scheduledDateJalali}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="col-span-2 sm:col-span-3">
                      <span className="text-slate-500 dark:text-slate-400 block">عنوان پروژه / خدمات:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{linkedSource.job.titleFa}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">کارفرما / مشتری:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{linkedSource.job.customerTitleFa}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">نصاب مسئول:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{linkedSource.job.installerTitleFa || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">اجرت نصب:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {irrToDisplayAmount(linkedSource.job.serviceFeeIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">هزینه‌های جانبی:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {irrToDisplayAmount(linkedSource.job.additionalExpensesIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500 dark:text-slate-400 block">نشانی محل اجرا:</span>
                      <span className="text-slate-800 dark:text-slate-200">{linkedSource.job.locationAddressFa || '—'}</span>
                    </div>
                  </div>
                </div>
              )}

              {linkedSource?.kind === 'TREASURY_CHEQUE' && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/30 p-4 space-y-2 text-xs">
                  <div className="font-black text-amber-900 dark:text-amber-200 border-b border-amber-200/80 dark:border-amber-900/70 pb-2 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>مشخصات کامل چک صیادی ({linkedSource.cheque.chequeNumber})</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">نوع چک:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {linkedSource.cheque.chequeType === 'INBOUND' ? 'دریافتی' : 'پرداختی'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">بانک / شعبه:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {linkedSource.cheque.bankNameFa || '—'}
                        {linkedSource.cheque.branchNameFa ? ` (${linkedSource.cheque.branchNameFa})` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">شماره حساب:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                        {linkedSource.cheque.accountNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">تاریخ صدور:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">{linkedSource.cheque.issueDateJalali}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">تاریخ سررسید:</span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400 tabular-nums" dir="ltr">{linkedSource.cheque.dueDateJalali}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">وضعیت چک:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{linkedSource.cheque.status}</span>
                    </div>
                  </div>
                </div>
              )}

              {linkedSource?.kind === 'TREASURY_TX' && (
                <div className="rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/40 dark:bg-teal-950/30 p-4 space-y-2 text-xs">
                  <div className="font-black text-teal-900 dark:text-teal-200 border-b border-teal-200/80 dark:border-teal-900/70 pb-2 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>مشخصات سند دریافت / پرداخت ({linkedSource.tx.txNumber})</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">نوع عملیات:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {linkedSource.tx.txType === 'RECEIPT' ? 'دریافت وجه' : 'پرداخت وجه'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">روش تسویه:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {linkedSource.tx.paymentMethod === 'CASH'
                          ? 'نقدی'
                          : linkedSource.tx.paymentMethod === 'POS'
                          ? 'کارتخوان (POS)'
                          : linkedSource.tx.paymentMethod === 'BANK_TRANSFER'
                          ? 'حواله / کارت‌به‌کارت'
                          : 'چک صیادی'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">مبلغ:</span>
                      <span className="font-mono font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                        {irrToDisplayAmount(linkedSource.tx.amountIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (linkedSource && onNavigateTab) {
                      handleOpenSourceForEdit(linkedSource);
                    } else {
                      const tx = viewingLedgerTx;
                      setViewingLedgerTx(null);
                      handleOpenEditLedgerTx(tx);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {linkedSource ? <ExternalLink className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
                  <span>{editButtonLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingLedgerTx(null)}
                  className="rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  بستن
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT LEDGER TRANSACTION MODAL */}
      {editingLedgerTx && viewingPartyDetail && (
        <div className="fixed inset-0 z-70 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-black text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Edit2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>ویرایش سند [{editingLedgerTx.referenceNumber}]</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingLedgerTx(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditLedgerTx} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">عنوان سند:</label>
                <input
                  type="text"
                  required
                  value={editLedgerForm.titleFa}
                  onChange={(e) => setEditLedgerForm({ ...editLedgerForm, titleFa: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">مبلغ ({currLabel}):</label>
                  <PriceInput
                    value={irrToDisplayAmount(editLedgerForm.amountIrr, displayCurrency)}
                    onChange={(val) =>
                      setEditLedgerForm({
                        ...editLedgerForm,
                        amountIrr: displayAmountToIrr(val, displayCurrency),
                      })
                    }
                    unit={currLabel}
                    className="w-full p-2 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">تاریخ سند:</label>
                  <JalaliDatePicker
                    value={editLedgerForm.dateJalali}
                    onChange={(val) => setEditLedgerForm({ ...editLedgerForm, dateJalali: val })}
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">توضیحات / یادداشت:</label>
                <textarea
                  rows={2}
                  value={editLedgerForm.notesFa}
                  onChange={(e) => setEditLedgerForm({ ...editLedgerForm, notesFa: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingLedgerTx(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSavingLedgerTx}
                  className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingLedgerTx ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE LEDGER TRANSACTION MODAL */}
      <ConfirmDeleteModal
        isOpen={ledgerTxToDelete !== null}
        title="تایید حذف سند از گردش حساب"
        message={`آیا از حذف سند «${ledgerTxToDelete?.titleFa || ledgerTxToDelete?.referenceNumber}» به مبلغ ${formatIrrDisplay(Number(ledgerTxToDelete?.amountIrr || 0), displayCurrency)} اطمینان دارید؟`}
        details={`شماره مرجع: ${ledgerTxToDelete?.referenceNumber || '-'}\nتاریخ: ${ledgerTxToDelete?.dateJalali || '-'}\nدر صورت اتصال به چک، دریافت/پرداخت خزانه یا فاکتور، سند مرتبط نیز برگشت و مانده طرف حساب اصلاح می‌شود.`}
        errorMessage={deleteLedgerError}
        confirmText="حذف سند و اصلاح مانده"
        cancelText="انصراف"
        isLoading={isDeletingLedgerTx}
        isDestructive={true}
        onConfirm={handleConfirmDeleteLedgerTx}
        onClose={() => {
          setLedgerTxToDelete(null);
          setDeleteLedgerError(null);
        }}
      />

      {/* SMART PARTY EXCEL IMPORT MODAL */}
      <SmartPartyExcelImportModal
        isOpen={isExcelImportModalOpen}
        onClose={() => setIsExcelImportModalOpen(false)}
        existingParties={foundationData.parties || []}
        displayCurrency={displayCurrency}
        onSuccess={async (messageFa) => {
          setFeedback({ type: 'SUCCESS', textFa: messageFa });
          await onRefresh();
          await fetchPartiesList();
        }}
      />
    </div>
  );
};
