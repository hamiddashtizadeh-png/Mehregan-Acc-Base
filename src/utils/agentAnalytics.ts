import { FoundationDataResponse, ItemRecord, PartyRecord, PartyTransactionRecord } from '../types/foundation';
import { diffJalaliDays, getTodayJalali } from './jalaliDate';
import { DisplayCurrencyMode, irrToDisplayAmount, getCurrencyLabel } from './currencyUtils';

export type AnalyticsPeriodKey = '1' | '7' | '30' | '90' | '365' | 'ALL';

export interface ProductSalesMetric {
  itemId: number;
  titleFa: string;
  itemCode: string;
  unitNameFa: string;
  quantitySold: number;
  revenueIrr: number;
  cogsIrr: number;
  grossProfitIrr: number;
  grossMarginPct: number;
}

export interface SalespersonPerformanceMetric {
  userId: number;
  fullName: string;
  username: string;
  invoiceCount: number;
  totalSalesIrr: number;
  totalDiscountIrr: number;
  totalCogsIrr: number;
  grossProfitIrr: number;
  grossMarginPct: number;
  collectedIrr: number;
  remainingCreditIrr: number;
  collectionRatePct: number;
  unconvertedProformaCount: number;
  unconvertedProformaValueIrr: number;
}

export interface CustomerSalesMetric {
  customerId: number;
  customerTitleFa: string;
  invoiceCount: number;
  totalSalesIrr: number;
  collectedIrr: number;
  remainingIrr: number;
}

export interface DebtorMetric {
  partyId: number;
  partyCode: string;
  fullName: string;
  mobile?: string | null;
  debtAmountIrr: number;
  lastTransactionDateJalali?: string;
}

export interface LowStockMetric {
  itemId: number;
  itemCode: string;
  titleFa: string;
  unitNameFa: string;
  currentStock: number;
  minStockAlert: number;
  isOutOfStock: boolean;
}

export interface ChequeSummaryMetric {
  totalCount: number;
  inHandCount: number;
  inHandValueIrr: number;
  depositedCount: number;
  depositedValueIrr: number;
  bouncedCount: number;
  bouncedValueIrr: number;
  clearedCount: number;
  upcomingDueCount: number;
  upcomingDueValueIrr: number;
  receivablePendingValueIrr: number;
  payablePendingValueIrr: number;
  upcomingItems: Array<{
    id: number;
    chequeNumber: string;
    partyNameFa: string;
    chequeType: string;
    amountIrr: number;
    dueDateJalali: string;
    daysLeft: number;
    status: string;
  }>;
}

export interface LoanSummaryMetric {
  activeLoansCount: number;
  totalPrincipalIrr: number;
  totalRemainingRepaymentIrr: number;
  totalPenaltyPaidIrr: number;
  pendingInstallmentsCount: number;
  overdueInstallmentsCount: number;
  nextDueDateJalali: string | null;
  nextDueAmountIrr: number;
  loans: Array<{
    id: number;
    titleFa: string;
    lenderNameFa: string;
    loanType: string;
    remainingIrr: number;
    pendingCount: number;
    nextDueDateJalali: string | null;
    nextDueAmountIrr: number;
  }>;
}

export interface ExpenseIncomeSummaryMetric {
  totalExpensesIrr: number;
  expensesCount: number;
  totalOtherIncomesIrr: number;
  otherIncomesCount: number;
  netOperatingProfitIrr: number;
  topCategories: Array<{
    categoryFa: string;
    amountIrr: number;
    count: number;
  }>;
}

export interface ScenarioSimulationSummary {
  missedOpportunitiesCount: number;
  potentialRevenueIrr: number;
  projectedGrossProfitIrr: number;
  projectedCashInflowIrr: number;
  projectedReceivablesIrr: number;
  historicalCollectionRatePct: number;
  historicalGrossMarginPct: number;
  rows: Array<{
    titleFa: string;
    missedCount: number;
    potentialSalesIrr: number;
    actualCollectionRatePct: number;
    grossMarginPct: number;
    projectedProfitIrr: number;
  }>;
  caveatFa: string;
}

export interface BusinessAnalyticsSnapshot {
  periodKey: AnalyticsPeriodKey;
  periodLabelFa: string;
  fromDateJalali: string;
  toDateJalali: string;
  totalInvoicesCount: number;
  averageInvoiceValueIrr: number;
  totalUnitsSold: number;
  totalRevenueIrr: number;
  totalCogsIrr: number;
  totalGrossProfitIrr: number;
  overallGrossMarginPct: number;
  totalDiscountIrr: number;
  totalCollectedIrr: number;
  totalRemainingCreditIrr: number;
  overallCollectionRatePct: number;
  totalProformasCount: number;
  unconvertedProformasCount: number;
  unconvertedProformasValueIrr: number;
  totalCashIrr: number;
  totalBankIrr: number;
  totalLiquidityIrr: number;
  products: ProductSalesMetric[];
  topProducts: ProductSalesMetric[];
  leastProducts: ProductSalesMetric[];
  salespeople: SalespersonPerformanceMetric[];
  topSalesperson: SalespersonPerformanceMetric | null;
  topMissedSalesperson: SalespersonPerformanceMetric | null;
  topCustomers: CustomerSalesMetric[];
  debtors: DebtorMetric[];
  totalReceivablesFromPartiesIrr: number;
  lowStockItems: LowStockMetric[];
  outOfStockCount: number;
  chequeSummary: ChequeSummaryMetric;
  loanSummary: LoanSummaryMetric;
  expenseSummary: ExpenseIncomeSummaryMetric;
  scenario: ScenarioSimulationSummary;
}

export function getPeriodLabelFa(period: AnalyticsPeriodKey): string {
  switch (period) {
    case '1':
      return 'امروز';
    case '7':
      return '۷ روز اخیر';
    case '30':
      return '۳۰ روز اخیر';
    case '90':
      return '۳ ماه اخیر (۹۰ روز)';
    case '365':
      return 'یک سال اخیر';
    case 'ALL':
    default:
      return 'کل دوره ثبت‌شده';
  }
}

export function detectPeriodFromQuery(query: string): AnalyticsPeriodKey {
  const q = query.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  if (/(امروز|دیروز|24\s*ساعت)/.test(q)) return '1';
  if (/(این\s*هفته|هفته\s*گذشته|هفته\s*اخیر|7\s*روز|هفت\s*روز)/.test(q)) return '7';
  if (/(30\s*روز|یک\s*ماه|ماه\s*اخیر|ماه\s*گذشته|این\s*ماه)/.test(q)) return '30';
  if (/(90\s*روز|3\s*ماه|سه\s*ماه|فصل)/.test(q)) return '90';
  if (/(سال|امسال|365\s*روز|12\s*ماه)/.test(q)) return '365';
  if (/(همه|کل\s*دوره|از\s*ابتدا)/.test(q)) return 'ALL';
  return '90';
}

export function hasExplicitPeriodKeyword(query: string): boolean {
  const q = query.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  return /(امروز|دیروز|24\s*ساعت|هفته|7\s*روز|هفت\s*روز|30\s*روز|ماه|90\s*روز|سه\s*ماه|3\s*ماه|فصل|سال|امسال|365\s*روز|12\s*ماه|همه|کل\s*دوره|از\s*ابتدا)/.test(
    q
  );
}

function isWithinPeriod(
  dateJalali: string | undefined | null,
  todayJalali: string,
  period: AnalyticsPeriodKey
): boolean {
  if (period === 'ALL') return true;
  if (!dateJalali) return false;
  const maxDays = Number(period);
  const diff = diffJalaliDays(dateJalali, todayJalali);
  if (diff === null) return true;
  return diff >= -1 && diff <= (maxDays === 1 ? 0 : maxDays);
}

export function computeBusinessAnalytics(
  foundationData: FoundationDataResponse | null,
  periodKey: AnalyticsPeriodKey = '90',
  attributionMode: 'SALESPERSON' | 'ACTOR' = 'SALESPERSON'
): BusinessAnalyticsSnapshot {
  const todayJalali = getTodayJalali();
  const invoices = (foundationData?.salesInvoices || []).filter(
    (inv) => inv.status !== 'CANCELLED' && isWithinPeriod(inv.dateJalali, todayJalali, periodKey)
  );
  const proformas = (foundationData?.salesProformas || []).filter((pf) =>
    isWithinPeriod(pf.dateJalali, todayJalali, periodKey)
  );
  const users = foundationData?.users || [];
  const allItems = foundationData?.items || [];
  const itemsById = new Map(allItems.map((it) => [it.id, it]));
  const usersById = new Map(users.map((u) => [u.id, u]));

  let minDate = todayJalali;
  invoices.forEach((inv) => {
    if (inv.dateJalali && inv.dateJalali < minDate) minDate = inv.dateJalali;
  });

  // Totals
  let totalUnitsSold = 0;
  let totalRevenueIrr = 0;
  let totalCogsIrr = 0;
  let totalDiscountIrr = 0;
  let totalCollectedIrr = 0;
  let totalRemainingCreditIrr = 0;

  // Aggregations
  const productMap = new Map<number, ProductSalesMetric>();
  const customerMap = new Map<number, CustomerSalesMetric>();
  const personMap = new Map<number, SalespersonPerformanceMetric>();

  const ensurePerson = (userId: number, fallbackName?: string | null) => {
    let rec = personMap.get(userId);
    if (!rec) {
      const u = usersById.get(userId);
      rec = {
        userId,
        fullName: u?.fullName || fallbackName || `کاربر #${userId}`,
        username: u?.username || `user_${userId}`,
        invoiceCount: 0,
        totalSalesIrr: 0,
        totalDiscountIrr: 0,
        totalCogsIrr: 0,
        grossProfitIrr: 0,
        grossMarginPct: 0,
        collectedIrr: 0,
        remainingCreditIrr: 0,
        collectionRatePct: 0,
        unconvertedProformaCount: 0,
        unconvertedProformaValueIrr: 0,
      };
      personMap.set(userId, rec);
    }
    return rec;
  };

  for (const inv of invoices) {
    const invTotal = Number(inv.totalInvoiceAmountIrr) || 0;
    const invCogs = Number(inv.totalCogsIrr) || 0;
    const invDisc = Number(inv.totalDiscountIrr) || 0;
    const invPaid = Math.min(invTotal, Math.max(0, Number(inv.paidAmountIrr) || 0));
    const invRem = Math.max(0, Number(inv.remainingBalanceIrr ?? invTotal - invPaid) || 0);

    totalRevenueIrr += invTotal;
    totalCogsIrr += invCogs;
    totalDiscountIrr += invDisc;
    totalCollectedIrr += invPaid;
    totalRemainingCreditIrr += invRem;

    const ownerId =
      attributionMode === 'SALESPERSON' && inv.salespersonId ? inv.salespersonId : inv.actorUserId || 1;
    const ownerRec = ensurePerson(ownerId, inv.salespersonNameFa);
    ownerRec.invoiceCount += 1;
    ownerRec.totalSalesIrr += invTotal;
    ownerRec.totalDiscountIrr += invDisc;
    ownerRec.totalCogsIrr += invCogs;
    ownerRec.collectedIrr += invPaid;
    ownerRec.remainingCreditIrr += invRem;

    // Customer aggregation
    const custId = Number(inv.customerId) || 0;
    let custRec = customerMap.get(custId);
    if (!custRec) {
      custRec = {
        customerId: custId,
        customerTitleFa: inv.customerTitleFa || `مشتری #${custId}`,
        invoiceCount: 0,
        totalSalesIrr: 0,
        collectedIrr: 0,
        remainingIrr: 0,
      };
      customerMap.set(custId, custRec);
    }
    custRec.invoiceCount += 1;
    custRec.totalSalesIrr += invTotal;
    custRec.collectedIrr += invPaid;
    custRec.remainingIrr += invRem;

    for (const line of inv.lines || []) {
      const qty = Number(line.quantity) || 0;
      const rev = Number(line.netPriceIrr) || 0;
      const cogs = Number(line.totalCogsIrr) || 0;
      totalUnitsSold += qty;

      const keyId = Number(line.itemId) || 0;
      const itemMeta = itemsById.get(keyId);
      let prod = productMap.get(keyId);
      if (!prod) {
        prod = {
          itemId: keyId,
          titleFa: line.itemTitleFa || itemMeta?.titleFa || 'کالا / خدمات متفرقه',
          itemCode: line.itemCode || itemMeta?.itemCode || '-',
          unitNameFa: line.unitNameFa || itemMeta?.unitNameFa || 'عدد',
          quantitySold: 0,
          revenueIrr: 0,
          cogsIrr: 0,
          grossProfitIrr: 0,
          grossMarginPct: 0,
        };
        productMap.set(keyId, prod);
      }
      prod.quantitySold += qty;
      prod.revenueIrr += rev;
      prod.cogsIrr += cogs;
    }
  }

  // Finalize products
  const products = Array.from(productMap.values()).map((p) => {
    const grossProfitIrr = p.revenueIrr - p.cogsIrr;
    const grossMarginPct = p.revenueIrr > 0 ? (grossProfitIrr / p.revenueIrr) * 100 : 0;
    return { ...p, grossProfitIrr, grossMarginPct };
  });
  products.sort((a, b) => b.quantitySold - a.quantitySold || b.revenueIrr - a.revenueIrr);

  const topProducts = products.slice(0, 6);
  const leastProducts =
    products.length > 1
      ? [...products]
          .sort((a, b) => a.quantitySold - b.quantitySold || a.revenueIrr - b.revenueIrr)
          .slice(0, 3)
      : [];

  // Top customers
  const topCustomers = Array.from(customerMap.values())
    .sort((a, b) => b.totalSalesIrr - a.totalSalesIrr)
    .slice(0, 8);

  // Unconverted proformas = Missed / Lost sales opportunities
  const unconvertedProformas = proformas.filter(
    (pf) => pf.status !== 'CONVERTED' && !pf.convertedInvoiceId
  );
  let unconvertedProformasValueIrr = 0;
  const missedItemMap = new Map<string, { titleFa: string; count: number; valueIrr: number }>();

  for (const pf of unconvertedProformas) {
    const val = Number(pf.totalPayableIrr) || 0;
    unconvertedProformasValueIrr += val;
    const ownerRec = ensurePerson(pf.actorUserId || 1);
    ownerRec.unconvertedProformaCount += 1;
    ownerRec.unconvertedProformaValueIrr += val;

    for (const line of pf.lines || []) {
      const title = line.itemTitleFa || itemsById.get(line.itemId)?.titleFa || 'کالای پیش‌فاکتور';
      const lineTotal =
        (Number(line.unitPriceIrr) - Number(line.discountIrr || 0)) * (Number(line.quantity) || 1) +
        Number(line.vatAmountIrr || 0);
      const existing = missedItemMap.get(title) || { titleFa: title, count: 0, valueIrr: 0 };
      existing.count += 1;
      existing.valueIrr += Math.max(0, lineTotal);
      missedItemMap.set(title, existing);
    }
  }

  // Finalize salespeople
  const salespeople = Array.from(personMap.values()).map((sp) => {
    const grossProfitIrr = sp.totalSalesIrr - sp.totalCogsIrr;
    const grossMarginPct = sp.totalSalesIrr > 0 ? (grossProfitIrr / sp.totalSalesIrr) * 100 : 0;
    const collectionRatePct = sp.totalSalesIrr > 0 ? (sp.collectedIrr / sp.totalSalesIrr) * 100 : 0;
    return { ...sp, grossProfitIrr, grossMarginPct, collectionRatePct };
  });
  salespeople.sort((a, b) => b.totalSalesIrr - a.totalSalesIrr);

  const topSalesperson = salespeople.find((s) => s.totalSalesIrr > 0) || null;
  const topMissedSalesperson =
    [...salespeople]
      .filter((s) => s.unconvertedProformaValueIrr > 0)
      .sort((a, b) => b.unconvertedProformaValueIrr - a.unconvertedProformaValueIrr)[0] || null;

  const totalGrossProfitIrr = totalRevenueIrr - totalCogsIrr;
  const overallGrossMarginPct = totalRevenueIrr > 0 ? (totalGrossProfitIrr / totalRevenueIrr) * 100 : 0;
  const overallCollectionRatePct = totalRevenueIrr > 0 ? (totalCollectedIrr / totalRevenueIrr) * 100 : 0;

  // Debtors (negative netBalanceIrr on party summary means party owes us)
  const debtors: DebtorMetric[] = (foundationData?.parties || [])
    .map((p) => {
      const net = Number(p.transactionsSummary?.netBalanceIrr || 0);
      return {
        partyId: p.id,
        partyCode: p.partyCode,
        fullName: p.fullName,
        mobile: p.mobile,
        debtAmountIrr: net < 0 ? Math.abs(net) : 0,
        lastTransactionDateJalali: p.transactionsSummary?.lastTransactionDateJalali,
      };
    })
    .filter((d) => d.debtAmountIrr > 0)
    .sort((a, b) => b.debtAmountIrr - a.debtAmountIrr);
  const totalReceivablesFromPartiesIrr = debtors.reduce((s, d) => s + d.debtAmountIrr, 0);

  // Low stock items
  const lowStockItems: LowStockMetric[] = allItems
    .filter((it) => it.status === 'ACTIVE')
    .map((it) => {
      const stock = Number(it.totalStock ?? it.inventoryOnHand ?? 0);
      const minAlert = Number(it.minStockAlert ?? 0);
      return {
        itemId: it.id,
        itemCode: it.itemCode,
        titleFa: it.titleFa,
        unitNameFa: it.unitNameFa || 'عدد',
        currentStock: stock,
        minStockAlert: minAlert,
        isOutOfStock: stock <= 0,
        flagged: stock <= 0 || Boolean(it.isLowStock) || (minAlert > 0 && stock <= minAlert),
      };
    })
    .filter((x) => x.flagged)
    .sort((a, b) => a.currentStock - b.currentStock)
    .map(({ flagged: _f, ...rest }) => rest);
  const outOfStockCount = lowStockItems.filter((x) => x.isOutOfStock).length;

  // Cheques summary
  const allCheques = (foundationData?.cheques || []).filter((c) => c.status !== 'CANCELLED');
  let inHandCount = 0;
  let inHandValueIrr = 0;
  let depositedCount = 0;
  let depositedValueIrr = 0;
  let bouncedCount = 0;
  let bouncedValueIrr = 0;
  let clearedCount = 0;
  let receivablePendingValueIrr = 0;
  let payablePendingValueIrr = 0;
  const upcomingItems: ChequeSummaryMetric['upcomingItems'] = [];

  for (const c of allCheques) {
    const amt = Number(c.amountIrr) || 0;
    if (c.status === 'IN_HAND') {
      inHandCount += 1;
      inHandValueIrr += amt;
    } else if (c.status === 'DEPOSITED') {
      depositedCount += 1;
      depositedValueIrr += amt;
    } else if (c.status === 'BOUNCED') {
      bouncedCount += 1;
      bouncedValueIrr += amt;
    } else if (c.status === 'CLEARED') {
      clearedCount += 1;
    }

    if (c.status === 'IN_HAND' || c.status === 'DEPOSITED') {
      if (String(c.chequeType) === 'RECEIVABLE') receivablePendingValueIrr += amt;
      else payablePendingValueIrr += amt;

      const diff = diffJalaliDays(todayJalali, c.dueDateJalali);
      if (diff !== null && diff <= 30) {
        upcomingItems.push({
          id: c.id,
          chequeNumber: c.chequeNumber,
          partyNameFa: c.partyNameFa,
          chequeType: String(c.chequeType),
          amountIrr: amt,
          dueDateJalali: c.dueDateJalali,
          daysLeft: diff,
          status: c.status,
        });
      }
    }
  }
  upcomingItems.sort((a, b) => a.daysLeft - b.daysLeft);

  const chequeSummary: ChequeSummaryMetric = {
    totalCount: allCheques.length,
    inHandCount,
    inHandValueIrr,
    depositedCount,
    depositedValueIrr,
    bouncedCount,
    bouncedValueIrr,
    clearedCount,
    upcomingDueCount: upcomingItems.length,
    upcomingDueValueIrr: upcomingItems.reduce((s, x) => s + x.amountIrr, 0),
    receivablePendingValueIrr,
    payablePendingValueIrr,
    upcomingItems: upcomingItems.slice(0, 8),
  };

  // Loans summary
  const activeLoans = (foundationData?.loans || []).filter((l) => l.status === 'ACTIVE');
  let totalPrincipalIrr = 0;
  let totalRemainingRepaymentIrr = 0;
  let totalPenaltyPaidIrr = 0;
  let pendingInstallmentsCount = 0;
  let overdueInstallmentsCount = 0;
  let nextDueDateJalali: string | null = null;
  let nextDueAmountIrr = 0;
  const loanRows: LoanSummaryMetric['loans'] = [];

  for (const loan of activeLoans) {
    totalPrincipalIrr += Number(loan.principalAmountIrr) || 0;
    const penFromList = (loan.penaltyPayments || []).reduce((s, p) => s + (Number(p.amountIrr) || 0), 0);
    const penFromInst = (loan.installments || []).reduce((s, i) => s + (Number(i.penaltyAmountIrr) || 0), 0);
    totalPenaltyPaidIrr += penFromList + penFromInst;

    const pending = (loan.installments || []).filter((i) => i.status === 'PENDING');
    pending.sort((a, b) => a.dueDateJalali.localeCompare(b.dueDateJalali));
    pendingInstallmentsCount += pending.length;

    let remLoanIrr = 0;
    if (loan.loanType === 'MOZAREBEH' && pending.length === 0) {
      remLoanIrr = Number(loan.principalAmountIrr) || 0;
    } else {
      remLoanIrr = pending.reduce((s, i) => s + (Number(i.amountIrr) || 0), 0);
    }
    totalRemainingRepaymentIrr += remLoanIrr;

    for (const inst of pending) {
      const diff = diffJalaliDays(todayJalali, inst.dueDateJalali);
      if (diff !== null && diff < 0) overdueInstallmentsCount += 1;
    }

    const firstPending = pending[0];
    const loanNextDate = firstPending?.dueDateJalali || loan.nextRenewalDateJalali || null;
    const loanNextAmt = firstPending?.amountIrr || loan.cycleProfitAmountIrr || 0;

    if (loanNextDate && (!nextDueDateJalali || loanNextDate < nextDueDateJalali)) {
      nextDueDateJalali = loanNextDate;
      nextDueAmountIrr = loanNextAmt;
    }

    loanRows.push({
      id: loan.id,
      titleFa: loan.titleFa,
      lenderNameFa: loan.lenderNameFa,
      loanType: loan.loanType || 'INSTALLMENT',
      remainingIrr: remLoanIrr,
      pendingCount: pending.length,
      nextDueDateJalali: loanNextDate,
      nextDueAmountIrr: loanNextAmt,
    });
  }

  const loanSummary: LoanSummaryMetric = {
    activeLoansCount: activeLoans.length,
    totalPrincipalIrr,
    totalRemainingRepaymentIrr,
    totalPenaltyPaidIrr,
    pendingInstallmentsCount,
    overdueInstallmentsCount,
    nextDueDateJalali,
    nextDueAmountIrr,
    loans: loanRows,
  };

  // Expenses & Incomes summary
  const periodExpenses = (foundationData?.operationalExpenses || []).filter((e) =>
    isWithinPeriod(e.dateJalali, todayJalali, periodKey)
  );
  const periodIncomes = (foundationData?.operationalIncomes || []).filter((inc) =>
    isWithinPeriod(inc.dateJalali, todayJalali, periodKey)
  );
  const totalExpensesIrr = periodExpenses.reduce((s, e) => s + (Number(e.amountIrr) || 0), 0);
  const totalOtherIncomesIrr = periodIncomes.reduce((s, i) => s + (Number(i.amountIrr) || 0), 0);
  const catMap = new Map<string, { categoryFa: string; amountIrr: number; count: number }>();
  for (const e of periodExpenses) {
    const key = e.categoryFa || 'سایر هزینه‌ها';
    const cur = catMap.get(key) || { categoryFa: key, amountIrr: 0, count: 0 };
    cur.amountIrr += Number(e.amountIrr) || 0;
    cur.count += 1;
    catMap.set(key, cur);
  }
  const expenseSummary: ExpenseIncomeSummaryMetric = {
    totalExpensesIrr,
    expensesCount: periodExpenses.length,
    totalOtherIncomesIrr,
    otherIncomesCount: periodIncomes.length,
    netOperatingProfitIrr: totalGrossProfitIrr + totalOtherIncomesIrr - totalExpensesIrr,
    topCategories: Array.from(catMap.values()).sort((a, b) => b.amountIrr - a.amountIrr).slice(0, 6),
  };

  // Scenario simulation
  const projectedGrossProfitIrr = Math.round(
    unconvertedProformasValueIrr * (overallGrossMarginPct > 0 ? overallGrossMarginPct / 100 : 0)
  );
  const projectedCashInflowIrr = Math.round(
    unconvertedProformasValueIrr * (overallCollectionRatePct / 100)
  );
  const projectedReceivablesIrr = Math.max(0, unconvertedProformasValueIrr - projectedCashInflowIrr);

  const scenarioRows = Array.from(missedItemMap.values())
    .sort((a, b) => b.valueIrr - a.valueIrr)
    .slice(0, 6)
    .map((row) => {
      const prodMatch = products.find((p) => p.titleFa === row.titleFa);
      const marginPct = prodMatch ? prodMatch.grossMarginPct : overallGrossMarginPct;
      return {
        titleFa: row.titleFa,
        missedCount: row.count,
        potentialSalesIrr: row.valueIrr,
        actualCollectionRatePct: overallCollectionRatePct,
        grossMarginPct: marginPct,
        projectedProfitIrr: Math.round(row.valueIrr * (marginPct / 100)),
      };
    });

  // Liquidity
  const totalCashIrr = (foundationData?.cashBoxes || []).reduce(
    (sum, c) => sum + (Number(c.balanceIrr) || 0),
    0
  );
  const totalBankIrr = (foundationData?.bankAccounts || []).reduce(
    (sum, b) => sum + (Number(b.balanceIrr) || 0),
    0
  );

  return {
    periodKey,
    periodLabelFa: getPeriodLabelFa(periodKey),
    fromDateJalali: minDate,
    toDateJalali: todayJalali,
    totalInvoicesCount: invoices.length,
    averageInvoiceValueIrr: invoices.length > 0 ? Math.round(totalRevenueIrr / invoices.length) : 0,
    totalUnitsSold,
    totalRevenueIrr,
    totalCogsIrr,
    totalGrossProfitIrr,
    overallGrossMarginPct,
    totalDiscountIrr,
    totalCollectedIrr,
    totalRemainingCreditIrr,
    overallCollectionRatePct,
    totalProformasCount: proformas.length,
    unconvertedProformasCount: unconvertedProformas.length,
    unconvertedProformasValueIrr,
    totalCashIrr,
    totalBankIrr,
    totalLiquidityIrr: totalCashIrr + totalBankIrr,
    products,
    topProducts,
    leastProducts,
    salespeople,
    topSalesperson,
    topMissedSalesperson,
    topCustomers,
    debtors,
    totalReceivablesFromPartiesIrr,
    lowStockItems,
    outOfStockCount,
    chequeSummary,
    loanSummary,
    expenseSummary,
    scenario: {
      missedOpportunitiesCount: unconvertedProformas.length,
      potentialRevenueIrr: unconvertedProformasValueIrr,
      projectedGrossProfitIrr,
      projectedCashInflowIrr,
      projectedReceivablesIrr,
      historicalCollectionRatePct: overallCollectionRatePct,
      historicalGrossMarginPct: overallGrossMarginPct,
      rows: scenarioRows,
      caveatFa:
        'این ارقام برآوردی هستند و بر پایه حاشیه سود و نرخ وصول واقعی دوره محاسبه شده‌اند. در عمل، عواملی مثل تخفیف، موجودی انبار و شرایط پرداخت مشتری می‌توانند نتیجه را تغییر دهند.',
    },
  };
}

export interface PartyLedgerLineItem {
  titleFa: string;
  itemCode?: string;
  quantity: number;
  unitNameFa: string;
  unitPriceIrr: number;
  discountIrr: number;
  netPriceIrr: number;
}

export type PartyLedgerCategory =
  | 'SALE'
  | 'PURCHASE'
  | 'RECEIPT'
  | 'PAYMENT'
  | 'RETURN'
  | 'OPENING'
  | 'OTHER';

export interface PartyPendingCheque {
  id: number;
  chequeNumber: string;
  chequeType: string;
  bankNameFa: string;
  dueDateJalali: string;
  daysLeft: number;
  amountIrr: number;
  status: string;
}

export interface PartySmartInsight {
  tone: 'info' | 'warning' | 'danger' | 'success';
  titleFa: string;
  detailFa: string;
}

export interface PartyLedgerRow {
  key: string;
  dateJalali: string;
  docTypeFa: string;
  category: PartyLedgerCategory;
  referenceNumber: string;
  titleFa: string;
  debitIrr: number; // افزایش بدهی شخص به ما (مثلاً فاکتور فروش، پرداخت وجه)
  creditIrr: number; // کاهش بدهی / افزایش طلب شخص (مثلاً دریافت وجه، فاکتور خرید، مرجوعی فروش)
  runningBalanceIrr: number; // منفی = بدهکار، مثبت = بستانکار (مطابق قرارداد برنامه)
  statusFa?: string;
  paidIrr?: number;
  remainingIrr?: number;
  notesFa?: string;
  lineItems?: PartyLedgerLineItem[];
}

export interface PartyStatementSnapshot {
  party: PartyRecord;
  rows: PartyLedgerRow[];
  totalDebitIrr: number;
  totalCreditIrr: number;
  netBalanceIrr: number; // منفی = بدهکار، مثبت = بستانکار
  totalSalesIrr: number;
  totalPurchasesIrr: number;
  totalReceiptsIrr: number;
  totalPaymentsIrr: number;
  settlementPct: number;
  openInvoicesCount: number;
  averageInvoiceIrr: number;
  lastActivityDateJalali: string | null;
  pendingChequesCount: number;
  pendingChequesIrr: number;
  pendingChequesList: PartyPendingCheque[];
  insights: PartySmartInsight[];
}

/**
 * Builds a complete chronological detailed account statement (حساب تفصیلی و گردش حساب)
 * for a single party — works 100% offline from cached foundationData and optionally merges
 * manual party transactions from /api/parties/:id/transactions.
 */
export function buildPartyDetailedStatement(
  party: PartyRecord,
  foundationData: FoundationDataResponse | null,
  extraManualTransactions?: PartyTransactionRecord[]
): PartyStatementSnapshot {
  const pid = party.id;
  const rawRows: Array<Omit<PartyLedgerRow, 'runningBalanceIrr'> & { sortOrder: number }> = [];
  const usedTreasuryTxIds = new Set<number>();

  const todayJalali = getTodayJalali();
  let totalSalesIrr = 0;
  let totalPurchasesIrr = 0;
  let totalReceiptsIrr = 0;
  let totalPaymentsIrr = 0;
  let openInvoicesCount = 0;
  let salesInvoicesCount = 0;

  // Authoritative mode: when backend partyTransactions are loaded, build ledger rows directly
  // from them (matching foundationStore.calculatePartyTransactionsSummary 100%) and enrich
  // invoice rows with line items from foundationData by referenceNumber.
  const salesInvByNum = new Map<string, typeof foundationData extends null ? never : any>();
  const purchaseInvByNum = new Map<string, any>();
  for (const inv of foundationData?.salesInvoices || []) {
    if (inv.customerId === pid && inv.invoiceNumber) salesInvByNum.set(inv.invoiceNumber, inv);
  }
  for (const pinv of foundationData?.purchaseInvoices || []) {
    if (pinv.supplierId === pid && pinv.invoiceNumber) purchaseInvByNum.set(pinv.invoiceNumber, pinv);
  }

  const authoritativeTxs = (extraManualTransactions || []).filter((m) => m.status !== 'CANCELLED');

  if (authoritativeTxs.length > 0) {
    for (const mtx of authoritativeTxs) {
      const amt = Number(mtx.amountIrr) || 0;
      const isOpening =
        mtx.recordType === 'OPENING_DEBIT' || mtx.recordType === 'OPENING_CREDIT';
      const affectsBalance =
        mtx.recordType === 'SALE_INVOICE' ||
        mtx.recordType === 'PURCHASE_INVOICE' ||
        mtx.recordType === 'RECEIPT' ||
        mtx.recordType === 'PAYMENT' ||
        mtx.recordType === 'OPENING_DEBIT' ||
        mtx.recordType === 'OPENING_CREDIT' ||
        mtx.recordType === 'INSTALLATION_CREDIT';
      const isDebit =
        mtx.recordType === 'SALE_INVOICE' ||
        mtx.recordType === 'PAYMENT' ||
        mtx.recordType === 'OPENING_DEBIT';

      if (mtx.recordType === 'SALE_INVOICE') {
        totalSalesIrr += amt;
        salesInvoicesCount += 1;
      } else if (mtx.recordType === 'PURCHASE_INVOICE') {
        totalPurchasesIrr += amt;
      } else if (mtx.recordType === 'RECEIPT') {
        totalReceiptsIrr += amt;
      } else if (mtx.recordType === 'PAYMENT') {
        totalPaymentsIrr += amt;
      }

      const matchedSale =
        mtx.recordType === 'SALE_INVOICE' && mtx.referenceNumber
          ? salesInvByNum.get(mtx.referenceNumber)
          : undefined;
      const matchedPurchase =
        mtx.recordType === 'PURCHASE_INVOICE' && mtx.referenceNumber
          ? purchaseInvByNum.get(mtx.referenceNumber)
          : undefined;

      let lineItems: PartyLedgerLineItem[] | undefined;
      let statusFa: string | undefined;
      let paidIrr: number | undefined;
      let remainingIrr: number | undefined;
      if (matchedSale) {
        paidIrr = Math.min(amt, Math.max(0, Number(matchedSale.paidAmountIrr) || 0));
        remainingIrr = Math.max(0, Number(matchedSale.remainingBalanceIrr ?? amt - paidIrr) || 0);
        if (remainingIrr > 0) openInvoicesCount += 1;
        statusFa =
          matchedSale.status === 'PAID'
            ? 'تسویه'
            : matchedSale.status === 'PARTIALLY_PAID'
            ? 'بخشی پرداخت'
            : 'باز / نسیه';
        lineItems = (matchedSale.lines || []).map((l: any) => ({
          titleFa: l.itemTitleFa || 'کالا / خدمات',
          itemCode: l.itemCode,
          quantity: Number(l.quantity) || 0,
          unitNameFa: l.unitNameFa || 'عدد',
          unitPriceIrr: Number(l.unitPriceIrr) || 0,
          discountIrr: Number(l.discountIrr) || 0,
          netPriceIrr: Number(l.netPriceIrr) || 0,
        }));
      } else if (matchedPurchase) {
        paidIrr = Math.min(amt, Math.max(0, Number(matchedPurchase.paidAmountIrr) || 0));
        remainingIrr = Math.max(0, Number(matchedPurchase.remainingDebtIrr ?? amt - paidIrr) || 0);
        statusFa =
          matchedPurchase.status === 'PAID'
            ? 'تسویه'
            : matchedPurchase.status === 'PARTIALLY_PAID'
            ? 'بخشی پرداخت'
            : 'باز';
        lineItems = (matchedPurchase.lines || []).map((l: any) => ({
          titleFa: l.itemTitleFa || 'کالا',
          itemCode: l.itemCode,
          quantity: Number(l.quantity) || 0,
          unitNameFa: l.unitNameFa || 'عدد',
          unitPriceIrr: Number(l.unitPriceIrr) || 0,
          discountIrr: Number(l.discountIrr) || 0,
          netPriceIrr: Number(l.netPriceIrr) || 0,
        }));
      }

      const docTypeFa =
        mtx.recordType === 'OPENING_DEBIT'
          ? 'افتتاحیه (بد)'
          : mtx.recordType === 'OPENING_CREDIT'
          ? 'افتتاحیه (بس)'
          : mtx.recordType === 'RECEIPT'
          ? 'دریافت'
          : mtx.recordType === 'PAYMENT'
          ? 'پرداخت'
          : mtx.recordType === 'SALE_INVOICE'
          ? 'فاکتور فروش'
          : mtx.recordType === 'PURCHASE_INVOICE'
          ? 'فاکتور خرید'
          : mtx.recordType === 'INSTALLATION_CREDIT'
          ? 'اجرت نصب'
          : mtx.recordType === 'CCTV_PROJECT'
          ? 'پروژه (اطلاعاتی)'
          : mtx.recordType === 'INSTALLMENT_PLAN'
          ? 'طرح اقساطی'
          : 'تراکنش معین';

      const category: PartyLedgerCategory = isOpening
        ? 'OPENING'
        : mtx.recordType === 'SALE_INVOICE'
        ? 'SALE'
        : mtx.recordType === 'PURCHASE_INVOICE'
        ? 'PURCHASE'
        : mtx.recordType === 'RECEIPT'
        ? 'RECEIPT'
        : mtx.recordType === 'PAYMENT'
        ? 'PAYMENT'
        : 'OTHER';

      rawRows.push({
        key: `mtx_${mtx.id}`,
        dateJalali: mtx.dateJalali || '',
        docTypeFa,
        category,
        referenceNumber: mtx.referenceNumber || `TX-${mtx.id}`,
        titleFa: mtx.titleFa || mtx.notesFa || 'سند دفتر معین',
        debitIrr: affectsBalance && isDebit ? Math.max(0, amt) : 0,
        creditIrr: affectsBalance && !isDebit ? Math.max(0, amt) : 0,
        statusFa,
        paidIrr,
        remainingIrr,
        notesFa: mtx.notesFa || undefined,
        lineItems: lineItems && lineItems.length > 0 ? lineItems : undefined,
        sortOrder: isOpening ? 0 : mtx.recordType === 'SALE_INVOICE' || mtx.recordType === 'PURCHASE_INVOICE' ? 1 : 3,
      });
    }
  } else {
    // Offline fallback mode: build rows from cached foundationData documents
    // 1. Sales Invoices (مشتری بدهکار می‌شود)
    for (const inv of foundationData?.salesInvoices || []) {
      if (inv.customerId !== pid || inv.status === 'CANCELLED') continue;
      const amt = Number(inv.totalInvoiceAmountIrr) || 0;
      const paid = Math.min(amt, Math.max(0, Number(inv.paidAmountIrr) || 0));
      const rem = Math.max(0, Number(inv.remainingBalanceIrr ?? amt - paid) || 0);
      totalSalesIrr += amt;
      salesInvoicesCount += 1;
      if (rem > 0) openInvoicesCount += 1;
      const lineItems: PartyLedgerLineItem[] = (inv.lines || []).map((l) => ({
        titleFa: l.itemTitleFa || 'کالا / خدمات',
        itemCode: l.itemCode,
        quantity: Number(l.quantity) || 0,
        unitNameFa: l.unitNameFa || 'عدد',
        unitPriceIrr: Number(l.unitPriceIrr) || 0,
        discountIrr: Number(l.discountIrr) || 0,
        netPriceIrr: Number(l.netPriceIrr) || 0,
      }));
      rawRows.push({
        key: `sinv_${inv.id}`,
        dateJalali: inv.dateJalali || '',
        docTypeFa: 'فاکتور فروش',
        category: 'SALE',
        referenceNumber: inv.invoiceNumber,
        titleFa:
          lineItems.length > 0
            ? `فروش: ${lineItems.slice(0, 2).map((l) => l.titleFa).join('، ')}${lineItems.length > 2 ? ` و ${(lineItems.length - 2).toLocaleString('fa-IR')} قلم دیگر` : ''}`
            : inv.notesFa || 'صدور فاکتور فروش',
        debitIrr: amt,
        creditIrr: 0,
        statusFa: inv.status === 'PAID' ? 'تسویه' : inv.status === 'PARTIALLY_PAID' ? 'بخشی پرداخت' : 'باز / نسیه',
        paidIrr: paid,
        remainingIrr: rem,
        notesFa: inv.notesFa || undefined,
        lineItems: lineItems.length > 0 ? lineItems : undefined,
        sortOrder: 1,
      });
    }

    // 2. Sales Returns (مشتری بستانکار می‌شود)
    for (const sr of foundationData?.salesReturns || []) {
      if (sr.customerId !== pid || sr.status === 'DRAFT') continue;
      const amt = Number(sr.totalRefundAmountIrr) || 0;
      rawRows.push({
        key: `sret_${sr.id}`,
        dateJalali: sr.dateJalali || '',
        docTypeFa: 'مرجوعی فروش',
        category: 'RETURN',
        referenceNumber: sr.returnNumber,
        titleFa: `برگشت از فروش فاکتور ${sr.invoiceNumber}`,
        debitIrr: 0,
        creditIrr: amt,
        sortOrder: 2,
      });
    }

    // 3. Sales Receipts (دریافت از مشتری -> مشتری بستانکار می‌شود)
    for (const rec of foundationData?.salesReceipts || []) {
      if (rec.customerId !== pid) continue;
      const amt = Number(rec.amountIrr) || 0;
      totalReceiptsIrr += amt;
      rawRows.push({
        key: `srec_${rec.id}`,
        dateJalali: rec.paymentDateJalali || '',
        docTypeFa: 'دریافت از مشتری',
        category: 'RECEIPT',
        referenceNumber: rec.receiptNumber,
        titleFa:
          rec.notesFa ||
          `دریافت به ${rec.destinationBankOrCash || 'حساب'}${rec.invoiceNumber ? ` (بابت فاکتور ${rec.invoiceNumber})` : ''}`,
        debitIrr: 0,
        creditIrr: amt,
        notesFa: rec.notesFa || undefined,
        sortOrder: 3,
      });
    }

    // 4. Purchase Invoices (تأمین‌کننده بستانکار می‌شود)
    for (const pinv of foundationData?.purchaseInvoices || []) {
      if (pinv.supplierId !== pid || pinv.status === 'CANCELLED') continue;
      const amt = Number(pinv.totalInvoicePayableToSupplierIrr) || 0;
      const paid = Math.min(amt, Math.max(0, Number(pinv.paidAmountIrr) || 0));
      const rem = Math.max(0, Number(pinv.remainingDebtIrr ?? amt - paid) || 0);
      totalPurchasesIrr += amt;
      const lineItems: PartyLedgerLineItem[] = (pinv.lines || []).map((l) => ({
        titleFa: l.itemTitleFa || 'کالا',
        itemCode: l.itemCode,
        quantity: Number(l.quantity) || 0,
        unitNameFa: l.unitNameFa || 'عدد',
        unitPriceIrr: Number(l.unitPriceIrr) || 0,
        discountIrr: Number(l.discountIrr) || 0,
        netPriceIrr: Number(l.netPriceIrr) || 0,
      }));
      rawRows.push({
        key: `pinv_${pinv.id}`,
        dateJalali: pinv.dateJalali || '',
        docTypeFa: 'فاکتور خرید',
        category: 'PURCHASE',
        referenceNumber: pinv.invoiceNumber,
        titleFa:
          lineItems.length > 0
            ? `خرید: ${lineItems.slice(0, 2).map((l) => l.titleFa).join('، ')}${lineItems.length > 2 ? ` و ${(lineItems.length - 2).toLocaleString('fa-IR')} قلم دیگر` : ''}`
            : pinv.notesFa || 'ثبت فاکتور خرید',
        debitIrr: 0,
        creditIrr: amt,
        statusFa: pinv.status === 'PAID' ? 'تسویه' : pinv.status === 'PARTIALLY_PAID' ? 'بخشی پرداخت' : 'باز',
        paidIrr: paid,
        remainingIrr: rem,
        notesFa: pinv.notesFa || undefined,
        lineItems: lineItems.length > 0 ? lineItems : undefined,
        sortOrder: 1,
      });
    }

    // 5. Purchase Returns (تأمین‌کننده بدهکار می‌شود)
    for (const pr of foundationData?.purchaseReturns || []) {
      if (pr.supplierId !== pid || pr.status === 'DRAFT') continue;
      const amt = Number(pr.totalReturnCreditIrr) || 0;
      rawRows.push({
        key: `pret_${pr.id}`,
        dateJalali: pr.dateJalali || '',
        docTypeFa: 'مرجوعی خرید',
        category: 'RETURN',
        referenceNumber: pr.returnNumber,
        titleFa: `برگشت از خرید فاکتور ${pr.invoiceNumber}`,
        debitIrr: amt,
        creditIrr: 0,
        sortOrder: 2,
      });
    }

    // 6. Purchase Payments (پرداخت به تأمین‌کننده -> بدهکار می‌شود)
    for (const pp of foundationData?.purchasePayments || []) {
      if (pp.supplierId !== pid) continue;
      const amt = Number(pp.amountIrr) || 0;
      totalPaymentsIrr += amt;
      if (pp.treasuryTxId) usedTreasuryTxIds.add(pp.treasuryTxId);
      rawRows.push({
        key: `ppay_${pp.id}`,
        dateJalali: pp.paymentDateJalali || '',
        docTypeFa: 'پرداخت به تأمین‌کننده',
        category: 'PAYMENT',
        referenceNumber: pp.paymentNumber,
        titleFa:
          pp.notesFa ||
          `پرداخت از ${pp.sourceAccountOrBank || 'حساب'}${pp.invoiceNumber ? ` (بابت فاکتور ${pp.invoiceNumber})` : ''}`,
        debitIrr: amt,
        creditIrr: 0,
        notesFa: pp.notesFa || undefined,
        sortOrder: 3,
      });
    }

    // 7. Standalone Treasury Transactions for this party (avoiding duplicates)
    for (const tx of foundationData?.treasuryTransactions || []) {
      if (tx.partyId !== pid || usedTreasuryTxIds.has(tx.id) || tx.isInternalNonOperating) continue;
      if (tx.txType !== 'RECEIPT' && tx.txType !== 'PAYMENT') continue;
      const amt = Number(tx.amountIrr) || 0;
      if (tx.txType === 'RECEIPT') {
        const dupReceipt = (foundationData?.salesReceipts || []).some(
          (r) =>
            r.customerId === pid &&
            r.paymentDateJalali === tx.dateJalali &&
            Math.abs((Number(r.amountIrr) || 0) - amt) < 10
        );
        if (dupReceipt) continue;
        totalReceiptsIrr += amt;
        rawRows.push({
          key: `ttx_${tx.id}`,
          dateJalali: tx.dateJalali || '',
          docTypeFa: 'دریافت خزانه',
          category: 'RECEIPT',
          referenceNumber: tx.txNumber,
          titleFa: tx.notesFa || 'ثبت قبض دریافت',
          debitIrr: 0,
          creditIrr: amt,
          notesFa: tx.notesFa || undefined,
          sortOrder: 4,
        });
      } else {
        totalPaymentsIrr += amt;
        rawRows.push({
          key: `ttx_${tx.id}`,
          dateJalali: tx.dateJalali || '',
          docTypeFa: 'پرداخت خزانه',
          category: 'PAYMENT',
          referenceNumber: tx.txNumber,
          titleFa: tx.notesFa || 'ثبت قبض پرداخت',
          debitIrr: amt,
          creditIrr: 0,
          notesFa: tx.notesFa || undefined,
          sortOrder: 4,
        });
      }
    }
  }

  // Sort chronologically
  rawRows.sort((a, b) => {
    const dc = (a.dateJalali || '').localeCompare(b.dateJalali || '');
    if (dc !== 0) return dc;
    return a.sortOrder - b.sortOrder;
  });

  // Authoritative balance guard: always reconcile with party.transactionsSummary.netBalanceIrr
  // (e.g. when offline and opening balance / manual ledger entries aren't in cached salesInvoices)
  const officialSummaryBal = party.transactionsSummary?.netBalanceIrr;
  const rawRunning = rawRows.reduce((s, r) => s + (r.creditIrr - r.debitIrr), 0);
  if (
    typeof officialSummaryBal === 'number' &&
    Number.isFinite(officialSummaryBal) &&
    Math.abs(officialSummaryBal - rawRunning) >= 10
  ) {
    const diff = officialSummaryBal - rawRunning; // >0 means extra credit, <0 means extra debit
    rawRows.unshift({
      key: `reconcile_opening_${pid}`,
      dateJalali: rawRows[0]?.dateJalali || '',
      docTypeFa: diff > 0 ? 'افتتاحیه / مانده (بس)' : 'افتتاحیه / مانده (بد)',
      category: 'OPENING',
      referenceNumber: 'OPN-BAL',
      titleFa:
        authoritativeTxs.length > 0
          ? 'تعدیل و تطبیق با مانده رسمی دفتر معین'
          : 'مانده افتتاحیه و اسناد تکمیلی ثبت‌شده در پرونده شخص (برای ریز کامل آنلاین شوید)',
      debitIrr: diff < 0 ? Math.abs(diff) : 0,
      creditIrr: diff > 0 ? diff : 0,
      sortOrder: -1,
    });
  }

  let running = 0;
  let totalDebitIrr = 0;
  let totalCreditIrr = 0;
  const rows: PartyLedgerRow[] = rawRows.map(({ sortOrder: _s, ...r }) => {
    totalDebitIrr += r.debitIrr;
    totalCreditIrr += r.creditIrr;
    running += r.creditIrr - r.debitIrr;
    return { ...r, runningBalanceIrr: running };
  });

  // Pending / bounced cheques with exact countdown
  const pendingChequesList: PartyPendingCheque[] = (foundationData?.cheques || [])
    .filter(
      (c) =>
        c.partyId === pid &&
        (c.status === 'IN_HAND' || c.status === 'DEPOSITED' || c.status === 'BOUNCED')
    )
    .map((c) => {
      const diff = diffJalaliDays(todayJalali, c.dueDateJalali);
      return {
        id: c.id,
        chequeNumber: c.chequeNumber,
        chequeType: String(c.chequeType),
        bankNameFa: c.bankNameFa || 'بانک',
        dueDateJalali: c.dueDateJalali,
        daysLeft: diff ?? 0,
        amountIrr: Number(c.amountIrr) || 0,
        status: c.status,
      };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const pendingChequesIrr = pendingChequesList.reduce((s, c) => s + c.amountIrr, 0);
  const netBalanceIrr =
    typeof officialSummaryBal === 'number' && Number.isFinite(officialSummaryBal)
      ? officialSummaryBal
      : running;

  const finalSales = totalSalesIrr || party.transactionsSummary?.totalSalesIrr || 0;
  const finalPurchases = totalPurchasesIrr || party.transactionsSummary?.totalPurchasesIrr || 0;
  const finalReceipts = totalReceiptsIrr || party.transactionsSummary?.totalReceiptsIrr || 0;
  const finalPayments = totalPaymentsIrr || party.transactionsSummary?.totalPaymentsIrr || 0;
  const settlementPct =
    totalDebitIrr > 0 ? Math.min(100, Math.round((totalCreditIrr / totalDebitIrr) * 100)) : 100;
  const averageInvoiceIrr = salesInvoicesCount > 0 ? Math.round(finalSales / salesInvoicesCount) : 0;
  const lastActivityDateJalali = rows.length > 0 ? rows[rows.length - 1].dateJalali || null : null;

  // Smart accountant insights for this party
  const insights: PartySmartInsight[] = [];
  const bouncedCount = pendingChequesList.filter((c) => c.status === 'BOUNCED').length;
  const overdueCheques = pendingChequesList.filter((c) => c.daysLeft < 0 && c.status !== 'BOUNCED');
  const dueSoonCheques = pendingChequesList.filter((c) => c.daysLeft >= 0 && c.daysLeft <= 10);

  if (bouncedCount > 0) {
    insights.push({
      tone: 'danger',
      titleFa: `${bouncedCount.toLocaleString('fa-IR')} چک برگشتی فعال`,
      detailFa: 'قبل از صدور فاکتور نسیه جدید، تعیین تکلیف چک برگشتی توصیه می‌شود.',
    });
  }
  if (netBalanceIrr < 0) {
    const gapDays = lastActivityDateJalali ? diffJalaliDays(lastActivityDateJalali, todayJalali) : null;
    if (gapDays !== null && gapDays > 30) {
      insights.push({
        tone: 'warning',
        titleFa: `عدم گردش به مدت ${gapDays.toLocaleString('fa-IR')} روز`,
        detailFa: 'با وجود مانده بدهی باز، بیش از یک ماه است پرداختی ثبت نشده؛ پیگیری وصول پیشنهاد می‌شود.',
      });
    }
    if (openInvoicesCount > 0) {
      insights.push({
        tone: 'info',
        titleFa: `${openInvoicesCount.toLocaleString('fa-IR')} فاکتور فروش باز`,
        detailFa: `نرخ تسویه کلی این حساب ${settlementPct.toLocaleString('fa-IR')}٪ است.`,
      });
    }
  } else if (netBalanceIrr === 0 && rows.length > 0) {
    insights.push({
      tone: 'success',
      titleFa: 'خوش‌حساب و تسویه کامل',
      detailFa: 'تمامی گردش‌های ثبت‌شده این طرف حساب بدون مانده باز تسویه شده‌اند.',
    });
  } else if (netBalanceIrr > 0) {
    insights.push({
      tone: 'info',
      titleFa: 'مانده بستانکار (طلب طرف حساب)',
      detailFa: 'این شخص از مجموعه طلبکار است و می‌توانید مبلغ آن را از خریدهای بعدی یا پرداخت نقدی تهاتر کنید.',
    });
  }

  if (dueSoonCheques.length > 0) {
    insights.push({
      tone: 'warning',
      titleFa: `${dueSoonCheques.length.toLocaleString('fa-IR')} چک نزدیک به سررسید`,
      detailFa: `نزدیک‌ترین سررسید در تاریخ ${dueSoonCheques[0].dueDateJalali} (${dueSoonCheques[0].daysLeft === 0 ? 'امروز' : `${dueSoonCheques[0].daysLeft.toLocaleString('fa-IR')} روز دیگر`}) است.`,
    });
  } else if (overdueCheques.length > 0) {
    insights.push({
      tone: 'danger',
      titleFa: `${overdueCheques.length.toLocaleString('fa-IR')} چک سررسیدگذشته`,
      detailFa: 'وضعیت وصول یا تمدید این چک‌ها را در بخش خزانه‌داری بررسی کنید.',
    });
  }

  return {
    party,
    rows,
    totalDebitIrr,
    totalCreditIrr,
    netBalanceIrr,
    totalSalesIrr: finalSales,
    totalPurchasesIrr: finalPurchases,
    totalReceiptsIrr: finalReceipts,
    totalPaymentsIrr: finalPayments,
    settlementPct,
    openInvoicesCount,
    averageInvoiceIrr,
    lastActivityDateJalali,
    pendingChequesCount: pendingChequesList.length,
    pendingChequesIrr,
    pendingChequesList,
    insights,
  };
}

export type AgentHubResultKind =
  | 'FINANCIAL_HEALTH'
  | 'PERIOD_COMPARISON'
  | 'CASHFLOW_FORECAST'
  | 'PROFIT_LOSS'
  | 'INVENTORY_ALL'
  | 'INVENTORY_ITEM'
  | 'DEBTORS_CREDITORS'
  | 'ITEM_PARTY_PRICES'
  | 'ITEM_PURCHASE_PRICES'
  | 'ITEM_PROFIT'
  | 'MONTHLY_TREND'
  | 'PENDING_CHEQUES'
  | 'ITEM_KARDEX'
  | 'TOP_PRODUCTS'
  | 'PROFIT_MARGIN'
  | 'TOP_SALESPERSON'
  | 'LOST_SALES'
  | 'SCENARIO_SIMULATION'
  | 'LIQUIDITY'
  | 'SALES_SUMMARY'
  | 'DEBTORS'
  | 'LOW_STOCK'
  | 'CHEQUES_SUMMARY'
  | 'LOANS_SUMMARY'
  | 'EXPENSES_SUMMARY'
  | 'TOP_CUSTOMERS'
  | 'PARTY_STATEMENT'
  | 'AGENT_MESSAGE';

export function detectAnalyticsIntentFromQuery(
  query: string
): Exclude<AgentHubResultKind, 'AGENT_MESSAGE'> | null {
  const q = query.toLowerCase();

  // Avoid stealing explicit operational write commands (e.g., ثبت هزینه ۵۰۰ هزار، صدور فاکتور)
  if (/(ثبت\s*کن|ثبت\s+هزینه|ثبت\s+سند|فاکتور\s+بزن|صادر\s*کن|پرداخت\s*کن|دریافت\s*کن|ثبت\s+قبض)/.test(q)) {
    return null;
  }

  // 1. Profit & Loss MUST run first so it never falls into Inventory or generic Profit Margin
  if (/(سود\s*و\s*زیان|سود\s*زیان|صورت\s*سود|تراز\s*سود|سود\s*و\s*ضرر|گزارش\s*سود\s*و\s*زیان|سود\s*سال\s*مالی|زیان\s*سال)/.test(q)) {
    return 'PROFIT_LOSS';
  }

  // 2. Item Purchase Prices (قیمت خرید یک کالا)
  if (/(قیمت[\s‌]*(?:های)?\s*خرید|نرخ\s*خرید|فی\s*خرید|از\s*کی\s*خرید|تاریخچه\s*خرید\s*کالا|چند\s*خریدیم)/.test(q)) {
    return 'ITEM_PURCHASE_PRICES';
  }

  // 3. Item Sale Prices to a Party (قیمت‌های فروخته‌شده یک کالا به یک شخص)
  if (/(قیمت[\s‌]*(?:های)?\s*فروخته|قیمت[\s‌]*(?:های)?\s*فروش|چند\s*فروختیم|فی\s*فروش|آخرین\s*قیمت\s*فروش|نرخ\s*فروش\s*به|تاریخچه\s*قیمت\s*فروش)/.test(q)) {
    return 'ITEM_PARTY_PRICES';
  }

  // 4. Single Item Profit (سود یک کالا)
  if (/(سود\s+(?:یک\s+)?کالا|سود\s+محصول|سود\s+فروش\s+کالا|چقدر\s+روی\s+.+سود|حاشیه\s*سود\s*کالا|سودآوری\s*کالا)/.test(q)) {
    return 'ITEM_PROFIT';
  }

  // 5. Monthly Trend (روند ماهانه)
  if (/(روند\s*ماهانه|نمودار\s*ماهانه|فروش\s*ماه\s*به\s*ماه|مقایسه\s*ماه[\s‌]*های\s*سال|گزارش\s*۱۲\s*ماه|گزارش\s*12\s*ماه)/.test(q)) {
    return 'MONTHLY_TREND';
  }

  // 5b. Item Kardex (کاردکس کالا)
  if (/(کاردکس|گردش\s*کالا|گردش\s*انبار|ورودی\s*و\s*خروجی\s*کالا|دفتر\s*انبار)/.test(q)) {
    return 'ITEM_KARDEX';
  }

  // 5c. Pending / Active Cheques Report (چک‌های در جریان)
  if (/(چک[\s‌]*(?:های)?\s*(?:در\s*جریان|سررسید|برگشتی|دریافتی|پرداختی|نزد\s*صندوق)|لیست\s*چک|گزارش\s*چک|وضعیت\s*چک)/.test(q)) {
    return 'PENDING_CHEQUES';
  }

  // 6. Full Debtors & Creditors list (لیست بدهکاران و بستانکاران)
  const isPluralDebtorsCreditors =
    /(بدهکاران\s*و\s*بستانکاران|بستانکاران\s*و\s*بدهکاران|لیست\s*بدهکاران|لیست\s*بستانکاران|بستانکاران|طلبکاران|همه\s*بدهکاران|همه\s*بستانکاران|وضعیت\s*بدهکاران|وضعیت\s*بستانکاران|گزارش\s*اشخاص|مانده\s*اشخاص)/.test(
      q
    );
  const isPluralDebtors =
    /(بدهکاران|بدهی\s*مشتریان|مشتریان\s*بدهکار|همه\s*بدهکار|چه\s*کسانی\s*بدهکار|کی‌ها\s*بدهکار|کی\s*ها\s*بدهکار|لیست\s*بدهکار)/.test(
      q
    );
  if (isPluralDebtorsCreditors || isPluralDebtors || /(طلب\s*از\s*مشتری|مطالبات|وصول\s*نشده|کی.*بدهکار|کدام\s*مشتری.*بدهکار|کدوم\s*مشتری.*بدهکار)/.test(q)) {
    return 'DEBTORS_CREDITORS';
  }

  // 7. Specific party account statement / detailed ledger
  const asksSpecificPartyStatement =
    /(وضعیت\s*حساب|حساب\s*تفصیلی|حساب\s*تفصيلي|تفصیلی\s*حساب|لیست\s*تفصیلی|لیست\s*حساب|گردش\s*حساب|گردش\s*مالی|صورت\s*حساب|صورتحساب|مانده\s*حساب|دفتر\s*معین|دفتر\s*حساب|کارت\s*حساب|ریز\s*حساب|ریز\s*تراکنش|تراکنش[\s‌]*های|تراکنش[\s‌]*ها|اسناد\s*حساب)/.test(
      q
    );
  if (asksSpecificPartyStatement) {
    return 'PARTY_STATEMENT';
  }

  // 8. Low stock (specific warning) before general inventory
  if (/(موجودی\s*کم|کسری\s*انبار|رو\s*به\s*اتمام|ناموجود|تمام\s*شده|کالاهای\s*کم|سفارش\s*مجدد)/.test(q)) {
    return 'LOW_STOCK';
  }

  // 9. Full Inventory vs Specific Item Inventory
  if (/(موجودی\s*کلی|موجودی\s*همه|لیست\s*موجودی|موجودی\s*انبار|موجودی\s*کالاها|همه\s*کالاها|کل\s*کالاها|ارزش\s*انبار|گزارش\s*انبار|گزارش\s*موجودی)/.test(q)) {
    return 'INVENTORY_ALL';
  }
  if (/(موجودی\s+(?!بانک|صندوق|نقد|حساب|پول|کیف|کم).+|تعداد\s+موجود\s+.+|چند\s*تا\s+.+داریم)/.test(q)) {
    return 'INVENTORY_ITEM';
  }

  // Executive advisor intents
  if (/(چکاب|سلامت\s*مالی|تحلیل\s*جامع|تحلیل\s*کلی|وضعیت\s*کلی\s*کسب|بررسی\s*هوشمند|گزارش\s*مدیریتی|مشاوره\s*مالی|ریسک\s*مالی|نبض\s*مالی)/.test(q)) {
    return 'FINANCIAL_HEALTH';
  }
  if (/(مقایسه|نسبت\s*به\s*دوره|دوره\s*قبل|رشد\s*فروش|افت\s*فروش|تغییر\s*فروش|ماه\s*قبل|پارسال|روند\s*فروش)/.test(q)) {
    return 'PERIOD_COMPARISON';
  }
  if (/(جریان\s*نقد|پیش\s*بینی\s*نقد|پیش‌بینی\s*نقد|تامین\s*نقد|تأمین\s*نقد|کمبود\s*نقد|تا\s*۳۰\s*روز|تا\s*30\s*روز|آینده\s*نقد|کفاف\s*نقد|کش\s*فلو)/.test(q)) {
    return 'CASHFLOW_FORECAST';
  }

  if (/(اگر.*اتفاق|سناریو|شبیه‌سازی|شبیه سازی|چه تاثیری|چه تأثیری|پیش‌بینی|اگر این فروش)/.test(q)) {
    return 'SCENARIO_SIMULATION';
  }
  if (/(از دست رفته|ازدست رفته|فرصت.*از دست|پیش‌فاکتور.*تبدیل|پیش فاکتور.*تبدیل|پیش‌فاکتور.*باز|پیش فاکتور.*باز)/.test(q)) {
    return 'LOST_SALES';
  }
  if (/(کارشناس|فروشنده|بیشترین فروش.*کاربر|کدام کاربر|کدوم کاربر|عملکرد کاربران|عملکرد کارشناس|کدوم کارشناس|فروشندگان)/.test(q)) {
    return 'TOP_SALESPERSON';
  }
  if (/(بدهکار|بستانکار|طلبکار|بدهی|طلب)\s/.test(q) || /(بدهکاره|بستانکاره|طلبکاره)/.test(q)) {
    return 'PARTY_STATEMENT';
  }
  if (/(چک|چک‌ها|چک ها|سررسید\s*چک|چک\s*برگشتی|چک\s*نزدیک)/.test(q)) {
    return 'CHEQUES_SUMMARY';
  }
  if (/(وام|اقساط|قسط|مضاربه|دیرکرد|بدهی\s*بانک)/.test(q)) {
    return 'LOANS_SUMMARY';
  }
  if (/(هزینه‌|هزینه ها|هزینه‌ها|مخارج|خرج|درآمد\s*متفرقه|سود\s*خالص)/.test(q)) {
    return 'EXPENSES_SUMMARY';
  }
  if (/(بهترین\s*مشتری|مشتریان\s*برتر|بیشترین\s*خریدار|مشتری.*بیشتر)/.test(q)) {
    return 'TOP_CUSTOMERS';
  }
  if (/(حاشیه\s*سود|بهای\s*تمام|چقدر\s*سود|سود\s*فروش|سودآوری|سود\s*ناخالص|سودمون)/.test(q)) {
    return 'PROFIT_MARGIN';
  }
  if (/(بیشترین\s*جنس|پرفروش|کم‌فروش|کم\s*فروش|چی\s*فروختیم|بیشترین\s*کالا|چه\s*کالایی)/.test(q)) {
    return 'TOP_PRODUCTS';
  }
  if (/(نقدینگی|موجودی\s*بانک|موجودی\s*صندوق|چقدر\s*پول|وضعیت\s*مالی|خزانه|دارایی\s*نقد)/.test(q)) {
    return 'LIQUIDITY';
  }
  if (/(چقدر\s*فروختیم|مجموع\s*فروش|جمع\s*فروش|فروش\s*امروز|فروش\s*این\s*ماه|فروش\s*این\s*هفته|گزارش\s*فروش|وضعیت\s*فروش|میانگین\s*فاکتور)/.test(q)) {
    return 'SALES_SUMMARY';
  }
  return null;
}

export function formatAnalyticsSpokenSummary(
  kind: Exclude<AgentHubResultKind, 'AGENT_MESSAGE'>,
  snap: BusinessAnalyticsSnapshot,
  currencyMode: DisplayCurrencyMode
): string {
  const unit = getCurrencyLabel(currencyMode);
  const fmt = (irr: number) => Math.round(irrToDisplayAmount(irr, currencyMode)).toLocaleString('fa-IR');

  switch (kind) {
    case 'TOP_PRODUCTS': {
      const top = snap.topProducts[0];
      const least = snap.leastProducts[0];
      if (!top) return `در بازه ${snap.periodLabelFa} هنوز فاکتور فروشی ثبت نشده است.`;
      return `در ${snap.periodLabelFa} مجموعاً ${snap.totalUnitsSold.toLocaleString('fa-IR')} واحد کالا در ${snap.totalInvoicesCount.toLocaleString('fa-IR')} فاکتور فروخته شده است. پرفروش‌ترین کالا ${top.titleFa} با ${top.quantitySold.toLocaleString('fa-IR')} ${top.unitNameFa}${least ? ` و کم‌فروش‌ترین ${least.titleFa} بوده است.` : ' بوده است.'}`;
    }
    case 'PROFIT_MARGIN': {
      const top = snap.topProducts[0];
      if (snap.totalRevenueIrr <= 0) return `در بازه ${snap.periodLabelFa} فروشی برای محاسبه سود ثبت نشده است.`;
      return `کل فروش ${snap.periodLabelFa} برابر ${fmt(snap.totalRevenueIrr)} ${unit} با سود ناخالص ${fmt(snap.totalGrossProfitIrr)} ${unit} و حاشیه سود ${snap.overallGrossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} درصد است.${top ? ` بیشترین سهم فروش مربوط به ${top.titleFa} است.` : ''}`;
    }
    case 'SALES_SUMMARY': {
      if (snap.totalInvoicesCount === 0) return `در ${snap.periodLabelFa} هنوز فاکتور فروشی ثبت نشده است.`;
      return `در ${snap.periodLabelFa} تعداد ${snap.totalInvoicesCount.toLocaleString('fa-IR')} فاکتور به مبلغ کل ${fmt(snap.totalRevenueIrr)} ${unit} ثبت شده است. مبلغ وصول‌شده ${fmt(snap.totalCollectedIrr)} ${unit} و مانده نسیه ${fmt(snap.totalRemainingCreditIrr)} ${unit} است.`;
    }
    case 'TOP_SALESPERSON': {
      if (!snap.topSalesperson) return `در بازه ${snap.periodLabelFa} فروشی به نام کارشناس یا کاربر ثبت نشده است.`;
      return `برترین فروشنده در ${snap.periodLabelFa}، ${snap.topSalesperson.fullName} با فروش ${fmt(snap.topSalesperson.totalSalesIrr)} ${unit} در ${snap.topSalesperson.invoiceCount.toLocaleString('fa-IR')} فاکتور بوده است.`;
    }
    case 'TOP_CUSTOMERS': {
      const top = snap.topCustomers[0];
      if (!top) return `در ${snap.periodLabelFa} خریدی از مشتریان ثبت نشده است.`;
      return `مشتری برتر در ${snap.periodLabelFa}، ${top.customerTitleFa} با مجموع خرید ${fmt(top.totalSalesIrr)} ${unit} در ${top.invoiceCount.toLocaleString('fa-IR')} فاکتور بوده است.`;
    }
    case 'DEBTORS': {
      if (snap.debtors.length === 0) return 'در حال حاضر هیچ طرف حساب بدهکاری ثبت نشده است و حساب‌ها تسویه هستند.';
      const top = snap.debtors[0];
      return `مجموعاً ${snap.debtors.length.toLocaleString('fa-IR')} طرف حساب بدهکار با جمع بدهی ${fmt(snap.totalReceivablesFromPartiesIrr)} ${unit} وجود دارد. بیشترین بدهی مربوط به ${top.fullName} به مبلغ ${fmt(top.debtAmountIrr)} ${unit} است.`;
    }
    case 'LOW_STOCK': {
      if (snap.lowStockItems.length === 0) return 'خبر خوب! هیچ کالایی در نقطه هشدار کسری یا اتمام موجودی نیست.';
      return `تعداد ${snap.lowStockItems.length.toLocaleString('fa-IR')} کالا در وضعیت هشدار موجودی قرار دارد که ${snap.outOfStockCount.toLocaleString('fa-IR')} مورد آن کاملاً ناموجود است.`;
    }
    case 'CHEQUES_SUMMARY': {
      const cs = snap.chequeSummary;
      if (cs.totalCount === 0) return 'هنوز چکی در سیستم ثبت نشده است.';
      return `در مجموع ${cs.inHandCount.toLocaleString('fa-IR')} چک در صندوق به ارزش ${fmt(cs.inHandValueIrr)} ${unit} و ${cs.upcomingDueCount.toLocaleString('fa-IR')} چک دارای سررسید در ۳۰ روز آینده وجود دارد.${cs.bouncedCount > 0 ? ` همچنین ${cs.bouncedCount.toLocaleString('fa-IR')} چک برگشتی ثبت شده است.` : ''}`;
    }
    case 'LOANS_SUMMARY': {
      const ls = snap.loanSummary;
      if (ls.activeLoansCount === 0) return 'در حال حاضر هیچ وام فعالی ثبت نشده است.';
      return `تعداد ${ls.activeLoansCount.toLocaleString('fa-IR')} وام فعال با مانده بازپرداخت ${fmt(ls.totalRemainingRepaymentIrr)} ${unit} ثبت شده است.${ls.overdueInstallmentsCount > 0 ? ` ${ls.overdueInstallmentsCount.toLocaleString('fa-IR')} قسط سررسیدگذشته دارید.` : ls.nextDueDateJalali ? ` سررسید قسط بعدی ${ls.nextDueDateJalali} است.` : ''}`;
    }
    case 'EXPENSES_SUMMARY': {
      const es = snap.expenseSummary;
      return `در ${snap.periodLabelFa} جمع هزینه‌ها ${fmt(es.totalExpensesIrr)} ${unit} و سایر درآمدها ${fmt(es.totalOtherIncomesIrr)} ${unit} بوده است. سود خالص عملیاتی دوره حدود ${fmt(es.netOperatingProfitIrr)} ${unit} است.`;
    }
    case 'LOST_SALES': {
      if (!snap.topMissedSalesperson || snap.unconvertedProformasCount === 0) {
        return `در بازه ${snap.periodLabelFa} پیش‌فاکتور تبدیل‌نشده‌ای به‌عنوان فروش از دست‌رفته ثبت نشده است.`;
      }
      return `در ${snap.periodLabelFa}، ${snap.topMissedSalesperson.fullName} با ${snap.topMissedSalesperson.unconvertedProformaCount.toLocaleString('fa-IR')} پیش‌فاکتور تبدیل‌نشده به ارزش ${fmt(snap.topMissedSalesperson.unconvertedProformaValueIrr)} ${unit} بیشترین فروش از دست‌رفته را داشته است.`;
    }
    case 'SCENARIO_SIMULATION': {
      if (snap.scenario.missedOpportunitiesCount === 0) {
        return `در بازه ${snap.periodLabelFa} پیش‌فاکتور تبدیل‌نشده‌ای برای شبیه‌سازی سناریو وجود ندارد.`;
      }
      return `اگر ${snap.scenario.missedOpportunitiesCount.toLocaleString('fa-IR')} پیش‌فاکتور تبدیل‌نشده به ارزش ${fmt(snap.scenario.potentialRevenueIrr)} ${unit} نهایی می‌شد، بر اساس نرخ واقعی دوره حدود ${fmt(snap.scenario.projectedGrossProfitIrr)} ${unit} سود ناخالص و ${fmt(snap.scenario.projectedCashInflowIrr)} ${unit} نقدینگی وارد می‌شد و حدود ${fmt(snap.scenario.projectedReceivablesIrr)} ${unit} مطالبات باقی می‌ماند.`;
    }
    case 'LIQUIDITY': {
      return `مجموع نقدینگی فعلی شامل بانک‌ها و صندوق‌ها ${fmt(snap.totalLiquidityIrr)} ${unit} است که ${fmt(snap.totalBankIrr)} ${unit} در حساب‌های بانکی و ${fmt(snap.totalCashIrr)} ${unit} در صندوق‌ها قرار دارد.`;
    }
    case 'PARTY_STATEMENT': {
      return 'حساب تفصیلی طرف حساب آماده نمایش است.';
    }
    case 'FINANCIAL_HEALTH': {
      const h = computeFinancialHealth(snap);
      return `امتیاز سلامت مالی کسب‌وکار شما در ${snap.periodLabelFa}، ${h.totalScore.toLocaleString('fa-IR')} از ۱۰۰ است (${h.gradeLabelFa}). ${h.alerts.length > 0 ? `${h.alerts.length.toLocaleString('fa-IR')} هشدار مهم برای رسیدگی فوری شناسایی شد؛ مهم‌ترین مورد: ${h.alerts[0].titleFa}.` : 'وضعیت شاخص‌های کلیدی شما پایدار و مطلوب است.'}`;
    }
    case 'PERIOD_COMPARISON': {
      return `تحلیل مقایسه‌ای ${snap.periodLabelFa} در مقایسه با دوره قبل آماده شد. فروش کل برابر ${fmt(snap.totalRevenueIrr)} ${unit} و سود ناخالص ${fmt(snap.totalGrossProfitIrr)} ${unit} ثبت شده است.`;
    }
    case 'CASHFLOW_FORECAST': {
      const net =
        snap.totalLiquidityIrr +
        snap.chequeSummary.upcomingItems
          .filter((c) => c.chequeType === 'RECEIVABLE')
          .reduce((s, c) => s + c.amountIrr, 0) -
        snap.chequeSummary.upcomingItems
          .filter((c) => c.chequeType !== 'RECEIVABLE')
          .reduce((s, c) => s + c.amountIrr, 0) -
        snap.loanSummary.nextDueAmountIrr;
      return `بر اساس نقدینگی فعلی (${fmt(snap.totalLiquidityIrr)} ${unit})، چک‌های ۳۰ روز آینده و سررسید وام‌ها، پیش‌بینی مانده نقدینگی خالص حدود ${fmt(net)} ${unit} است.`;
    }
    case 'PROFIT_LOSS':
      return 'صورت سود و زیان کامل آماده نمایش است.';
    case 'INVENTORY_ALL':
      return 'گزارش کامل موجودی و ارزش انبار آماده نمایش است.';
    case 'INVENTORY_ITEM':
      return 'گزارش موجودی کالای مورد نظر آماده نمایش است.';
    case 'DEBTORS_CREDITORS':
      return 'لیست کامل بدهکاران و بستانکاران با دکمه‌های عملیات آماده است.';
    case 'ITEM_PARTY_PRICES':
      return 'گزارش تاریخچه قیمت‌های فروخته‌شده کالا به اشخاص آماده است.';
    case 'ITEM_PURCHASE_PRICES':
      return 'گزارش تاریخچه قیمت‌های خرید کالا از تأمین‌کنندگان آماده است.';
    case 'ITEM_PROFIT':
      return 'تحلیل کامل سود و حاشیه سود کالا آماده نمایش است.';
    case 'MONTHLY_TREND':
      return 'گزارش روند ماهانه فروش، خرید و سود آماده نمایش است.';
  }
}

export interface FinancialHealthPillar {
  key: string;
  labelFa: string;
  score: number; // 0..100
  noteFa: string;
}

export interface FinancialHealthAlert {
  severity: 'danger' | 'warning' | 'info' | 'success';
  titleFa: string;
  detailFa: string;
  actionLabelFa?: string;
  actionQuery?: string;
  navigateTab?: string;
}

export interface FinancialHealthSnapshot {
  totalScore: number;
  gradeLabelFa: string;
  gradeTone: 'emerald' | 'teal' | 'amber' | 'rose';
  pillars: FinancialHealthPillar[];
  alerts: FinancialHealthAlert[];
  executiveSummaryFa: string;
}

export function computeFinancialHealth(snap: BusinessAnalyticsSnapshot): FinancialHealthSnapshot {
  // 1. Liquidity score
  const shortTermObligations =
    snap.chequeSummary.payablePendingValueIrr * 0.5 + snap.loanSummary.nextDueAmountIrr;
  const liquidityRatio =
    shortTermObligations > 0 ? snap.totalLiquidityIrr / shortTermObligations : snap.totalLiquidityIrr > 0 ? 2.5 : 0.6;
  const liquidityScore = Math.max(15, Math.min(100, Math.round(liquidityRatio * 48)));

  // 2. Collection score
  const collectionScore =
    snap.totalRevenueIrr > 0
      ? Math.max(15, Math.min(100, Math.round(snap.overallCollectionRatePct)))
      : 70;

  // 3. Profitability score
  const profitScore =
    snap.totalRevenueIrr > 0
      ? Math.max(10, Math.min(100, Math.round(snap.overallGrossMarginPct * 3.1)))
      : 60;

  // 4. Risk Control (cheques & loans)
  let riskScore = 100;
  riskScore -= snap.chequeSummary.bouncedCount * 18;
  riskScore -= snap.loanSummary.overdueInstallmentsCount * 14;
  if (snap.totalReceivablesFromPartiesIrr > snap.totalLiquidityIrr * 2 && snap.totalLiquidityIrr > 0) {
    riskScore -= 12;
  }
  riskScore = Math.max(10, Math.min(100, riskScore));

  // 5. Inventory Health
  const invScore = Math.max(
    20,
    Math.min(100, 100 - snap.outOfStockCount * 10 - (snap.lowStockItems.length - snap.outOfStockCount) * 4)
  );

  const pillars: FinancialHealthPillar[] = [
    {
      key: 'liquidity',
      labelFa: 'نقدینگی و توان پرداخت',
      score: liquidityScore,
      noteFa: shortTermObligations > 0 ? `نسبت پوشش ${liquidityRatio.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} برابر تعهدات نزدیک` : 'بدون فشار تعهد کوتاه‌مدت',
    },
    {
      key: 'collection',
      labelFa: 'سرعت وصول مطالبات',
      score: collectionScore,
      noteFa: `نرخ وصول ${snap.overallCollectionRatePct.toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪ از فروش دوره`,
    },
    {
      key: 'profit',
      labelFa: 'سودآوری و حاشیه سود',
      score: profitScore,
      noteFa: `حاشیه سود ناخالص ${snap.overallGrossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`,
    },
    {
      key: 'risk',
      labelFa: 'کنترل چک و اقساط',
      score: riskScore,
      noteFa:
        snap.chequeSummary.bouncedCount > 0 || snap.loanSummary.overdueInstallmentsCount > 0
          ? `${snap.chequeSummary.bouncedCount.toLocaleString('fa-IR')} چک برگشتی · ${snap.loanSummary.overdueInstallmentsCount.toLocaleString('fa-IR')} قسط معوق`
          : 'بدون چک برگشتی یا قسط معوق',
    },
    {
      key: 'inventory',
      labelFa: 'سلامت موجودی انبار',
      score: invScore,
      noteFa:
        snap.lowStockItems.length > 0
          ? `${snap.lowStockItems.length.toLocaleString('fa-IR')} کالا نیازمند شارژ مجدد`
          : 'موجودی تمام کالاها متعادل است',
    },
  ];

  const totalScore = Math.round(pillars.reduce((s, p) => s + p.score, 0) / pillars.length);
  const gradeLabelFa =
    totalScore >= 82
      ? 'بسیار عالی و پایدار'
      : totalScore >= 66
      ? 'خوب و قابل کنترل'
      : totalScore >= 48
      ? 'نیازمند توجه مدیریتی'
      : 'وضعیت پرریسک (اقدام فوری)';
  const gradeTone: FinancialHealthSnapshot['gradeTone'] =
    totalScore >= 82 ? 'emerald' : totalScore >= 66 ? 'teal' : totalScore >= 48 ? 'amber' : 'rose';

  const alerts: FinancialHealthAlert[] = [];
  if (snap.chequeSummary.bouncedCount > 0) {
    alerts.push({
      severity: 'danger',
      titleFa: `${snap.chequeSummary.bouncedCount.toLocaleString('fa-IR')} چک برگشتی ثبت شده`,
      detailFa: 'برای جلوگیری از آسیب به جریان نقدینگی، وضعیت وصول چک‌های برگشتی را فوری پیگیری کنید.',
      actionLabelFa: 'بررسی چک‌ها',
      actionQuery: 'وضعیت چک‌های نزدیک و برگشتی چطوره؟',
    });
  }
  if (snap.loanSummary.overdueInstallmentsCount > 0) {
    alerts.push({
      severity: 'danger',
      titleFa: `${snap.loanSummary.overdueInstallmentsCount.toLocaleString('fa-IR')} قسط وام معوق`,
      detailFa: 'پرداخت دیرهنگام اقساط موجب افزایش جریمه دیرکرد می‌شود.',
      actionLabelFa: 'مشاهده وام‌ها',
      actionQuery: 'وضعیت وام‌ها و اقساط چطور است؟',
    });
  }
  if (snap.debtors.length > 0) {
    alerts.push({
      severity: 'warning',
      titleFa: `بیشترین بدهی مربوط به «${snap.debtors[0].fullName}»`,
      detailFa: `از ${snap.debtors.length.toLocaleString('fa-IR')} طرف حساب بدهکار، پیگیری ۳ بدهکار اول سریع‌ترین اثر را روی نقدینگی دارد.`,
      actionLabelFa: `حساب تفصیلی ${snap.debtors[0].fullName}`,
      actionQuery: `حساب تفصیلی ${snap.debtors[0].fullName}`,
    });
  }
  if (snap.unconvertedProformasCount > 0) {
    alerts.push({
      severity: 'info',
      titleFa: `${snap.unconvertedProformasCount.toLocaleString('fa-IR')} پیش‌فاکتور تبدیل‌نشده`,
      detailFa: 'پیگیری این پیش‌فاکتورها می‌تواند فروش دوره را بدون هزینه تبلیغات افزایش دهد.',
      actionLabelFa: 'شبیه‌سازی اثر سود',
      actionQuery: 'اگر این فروش اتفاق می‌افتاد چه تاثیری روی سودآوری و نقدینگی ما داشت؟',
    });
  }
  if (snap.outOfStockCount > 0) {
    alerts.push({
      severity: 'warning',
      titleFa: `${snap.outOfStockCount.toLocaleString('fa-IR')} کالای ناموجود در انبار`,
      detailFa: 'اتمام موجودی کالاهای فعال باعث از دست رفتن مشتری در لحظه خرید می‌شود.',
      actionLabelFa: 'مشاهده کسری انبار',
      actionQuery: 'کدام کالاها موجودی کم یا ناموجود دارند؟',
    });
  }
  if (alerts.length === 0) {
    alerts.push({
      severity: 'success',
      titleFa: 'همه شاخص‌های کلیدی در محدوده امن هستند',
      detailFa: 'ریسک بحرانی در چک، اقساط، وصول یا انبار شناسایی نشد.',
    });
  }

  return {
    totalScore,
    gradeLabelFa,
    gradeTone,
    pillars,
    alerts,
    executiveSummaryFa:
      totalScore >= 75
        ? 'عملکرد مالی مجموعه متوازن است. تمرکز روی تبدیل پیش‌فاکتورهای باز می‌تواند سودآوری را باز هم بالاتر ببرد.'
        : 'برای پایداری بیشتر جریان نقدینگی، پیشنهاد می‌شود ابتدا چک‌ها و مطالبات باز و سپس اقلام کم‌موجود انبار را مدیریت کنید.',
  };
}

export interface PeriodComparisonRow {
  labelFa: string;
  currentVal: number;
  previousVal: number;
  deltaPct: number | null;
  isCurrency: boolean;
  isPercent?: boolean;
  positiveIsGood?: boolean;
}

export function computePeriodComparison(
  foundationData: FoundationDataResponse | null,
  periodKey: AnalyticsPeriodKey
): { currentLabelFa: string; previousLabelFa: string; rows: PeriodComparisonRow[] } {
  const days = periodKey === 'ALL' ? 30 : Math.max(1, Number(periodKey));
  const todayJalali = getTodayJalali();

  const bucket = (startDaysAgo: number, endDaysAgo: number) => {
    const invs = (foundationData?.salesInvoices || []).filter((inv) => {
      if (inv.status === 'CANCELLED' || !inv.dateJalali) return false;
      const d = diffJalaliDays(inv.dateJalali, todayJalali);
      if (d === null) return false;
      return d >= startDaysAgo && d <= endDaysAgo;
    });
    const exps = (foundationData?.operationalExpenses || []).filter((e) => {
      if (!e.dateJalali) return false;
      const d = diffJalaliDays(e.dateJalali, todayJalali);
      if (d === null) return false;
      return d >= startDaysAgo && d <= endDaysAgo;
    });
    const rev = invs.reduce((s, i) => s + (Number(i.totalInvoiceAmountIrr) || 0), 0);
    const cogs = invs.reduce((s, i) => s + (Number(i.totalCogsIrr) || 0), 0);
    const paid = invs.reduce((s, i) => s + Math.min(Number(i.totalInvoiceAmountIrr) || 0, Math.max(0, Number(i.paidAmountIrr) || 0)), 0);
    const exp = exps.reduce((s, e) => s + (Number(e.amountIrr) || 0), 0);
    return {
      count: invs.length,
      rev,
      profit: rev - cogs,
      collectionPct: rev > 0 ? (paid / rev) * 100 : 0,
      exp,
    };
  };

  const cur = bucket(-1, days === 1 ? 0 : days);
  const prev = bucket((days === 1 ? 0 : days) + 1, (days === 1 ? 1 : days * 2));
  const pct = (c: number, p: number): number | null => (p > 0 ? ((c - p) / p) * 100 : null);

  return {
    currentLabelFa: days === 1 ? 'امروز' : `${days.toLocaleString('fa-IR')} روز اخیر`,
    previousLabelFa: days === 1 ? 'دیروز' : `${days.toLocaleString('fa-IR')} روز قبل‌تر`,
    rows: [
      { labelFa: 'فروش کل', currentVal: cur.rev, previousVal: prev.rev, deltaPct: pct(cur.rev, prev.rev), isCurrency: true, positiveIsGood: true },
      { labelFa: 'سود ناخالص', currentVal: cur.profit, previousVal: prev.profit, deltaPct: pct(cur.profit, prev.profit), isCurrency: true, positiveIsGood: true },
      { labelFa: 'تعداد فاکتور', currentVal: cur.count, previousVal: prev.count, deltaPct: pct(cur.count, prev.count), isCurrency: false, positiveIsGood: true },
      { labelFa: 'نرخ وصول نقدی', currentVal: cur.collectionPct, previousVal: prev.collectionPct, deltaPct: cur.collectionPct - prev.collectionPct, isCurrency: false, isPercent: true, positiveIsGood: true },
      { labelFa: 'هزینه‌های عملیاتی', currentVal: cur.exp, previousVal: prev.exp, deltaPct: pct(cur.exp, prev.exp), isCurrency: true, positiveIsGood: false },
    ],
  };
}

export interface CashflowProjectionSnapshot {
  currentLiquidityIrr: number;
  incomingChequesIrr: number;
  outgoingChequesIrr: number;
  upcomingLoansIrr: number;
  projectedNetIrr: number;
  inflowCount: number;
  outflowCount: number;
  events: Array<{
    dateJalali: string;
    daysLeft: number;
    titleFa: string;
    direction: 'IN' | 'OUT';
    amountIrr: number;
  }>;
}

export function computeCashflowForecast(
  foundationData: FoundationDataResponse | null
): CashflowProjectionSnapshot {
  const todayJalali = getTodayJalali();
  const currentLiquidityIrr =
    (foundationData?.cashBoxes || []).reduce((s, c) => s + (Number(c.balanceIrr) || 0), 0) +
    (foundationData?.bankAccounts || []).reduce((s, b) => s + (Number(b.balanceIrr) || 0), 0);

  const events: CashflowProjectionSnapshot['events'] = [];
  let incomingChequesIrr = 0;
  let outgoingChequesIrr = 0;
  let upcomingLoansIrr = 0;
  let inflowCount = 0;
  let outflowCount = 0;

  for (const c of foundationData?.cheques || []) {
    if (c.status !== 'IN_HAND' && c.status !== 'DEPOSITED') continue;
    const diff = diffJalaliDays(todayJalali, c.dueDateJalali);
    if (diff === null || diff > 30 || diff < -15) continue;
    const amt = Number(c.amountIrr) || 0;
    const isRecv = String(c.chequeType) === 'RECEIVABLE';
    if (isRecv) {
      incomingChequesIrr += amt;
      inflowCount += 1;
    } else {
      outgoingChequesIrr += amt;
      outflowCount += 1;
    }
    events.push({
      dateJalali: c.dueDateJalali,
      daysLeft: diff,
      titleFa: `${isRecv ? 'وصول چک' : 'پرداخت چک'} ${c.partyNameFa} (${c.chequeNumber})`,
      direction: isRecv ? 'IN' : 'OUT',
      amountIrr: amt,
    });
  }

  for (const loan of foundationData?.loans || []) {
    if (loan.status !== 'ACTIVE') continue;
    for (const inst of loan.installments || []) {
      if (inst.status !== 'PENDING') continue;
      const diff = diffJalaliDays(todayJalali, inst.dueDateJalali);
      if (diff === null || diff > 30 || diff < -30) continue;
      const amt = Number(inst.amountIrr) || 0;
      upcomingLoansIrr += amt;
      outflowCount += 1;
      events.push({
        dateJalali: inst.dueDateJalali,
        daysLeft: diff,
        titleFa: `قسط وام ${loan.titleFa}`,
        direction: 'OUT',
        amountIrr: amt,
      });
    }
  }

  events.sort((a, b) => a.daysLeft - b.daysLeft);

  return {
    currentLiquidityIrr,
    incomingChequesIrr,
    outgoingChequesIrr,
    upcomingLoansIrr,
    projectedNetIrr: currentLiquidityIrr + incomingChequesIrr - outgoingChequesIrr - upcomingLoansIrr,
    inflowCount,
    outflowCount,
    events: events.slice(0, 14),
  };
}

export interface SmartAdviceTip {
  textFa: string;
  actionLabelFa?: string;
  actionQuery?: string;
  navigateTab?: string;
}

export function buildSmartAdviceForResult(
  kind: Exclude<AgentHubResultKind, 'AGENT_MESSAGE'>,
  snap: BusinessAnalyticsSnapshot
): SmartAdviceTip | null {
  switch (kind) {
    case 'DEBTORS':
      return snap.debtors[0]
        ? {
            textFa: `پیشنهاد حسابدار: ابتدا روی «${snap.debtors[0].fullName}» بزنید تا حساب تفصیلی کامل و متن پیام یادآوری تسویه آماده شود.`,
            actionLabelFa: `حساب تفصیلی ${snap.debtors[0].fullName}`,
            actionQuery: `حساب تفصیلی ${snap.debtors[0].fullName}`,
          }
        : null;
    case 'SALES_SUMMARY':
      return snap.unconvertedProformasCount > 0
        ? {
            textFa: `علاوه بر فروش ثبت‌شده، ${snap.unconvertedProformasCount.toLocaleString('fa-IR')} پیش‌فاکتور باز دارید که با پیگیری می‌تواند نقدینگی را رشد دهد.`,
            actionLabelFa: 'مقایسه با دوره قبل',
            actionQuery: 'فروش این دوره را با دوره قبل مقایسه کن',
          }
        : {
            textFa: 'برای ارزیابی روند واقعی رشد، فروش این دوره را با دوره قبلی مقایسه کنید.',
            actionLabelFa: 'مقایسه با دوره قبل',
            actionQuery: 'فروش این دوره را با دوره قبل مقایسه کن',
          };
    case 'PROFIT_MARGIN':
      return {
        textFa: `حاشیه سود فعلی ${snap.overallGrossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪ است. بررسی هزینه‌های عملیاتی و سود خالص تصویر واقعی‌تری می‌دهد.`,
        actionLabelFa: 'گزارش هزینه‌ها و سود خالص',
        actionQuery: 'هزینه‌ها و سود خالص دوره چقدر بوده؟',
      };
    case 'LIQUIDITY':
      return {
        textFa: 'آیا این نقدینگی کفاف چک‌ها و اقساط ۳۰ روز آینده را می‌دهد؟ پیش‌بینی جریان نقدینگی را ببینید.',
        actionLabelFa: 'پیش‌بینی جریان نقد ۳۰ روزه',
        actionQuery: 'پیش‌بینی جریان نقدینگی تا ۳۰ روز آینده چطوره؟',
      };
    case 'LOW_STOCK':
      return snap.lowStockItems.length > 0
        ? {
            textFa: 'کالاهای ناموجود را در اولویت فاکتور خرید قرار دهید تا فروش شما متوقف نشود.',
            actionLabelFa: 'ثبت فاکتور خرید',
            navigateTab: 'PURCHASES',
          }
        : null;
    case 'CHEQUES_SUMMARY':
      return {
        textFa: 'برای اطمینان از موجودی کافی هنگام پاس شدن چک‌ها، پیش‌بینی جریان نقد ۳۰ روزه را اجرا کنید.',
        actionLabelFa: 'پیش‌بینی جریان نقد',
        actionQuery: 'پیش‌بینی جریان نقدینگی تا ۳۰ روز آینده چطوره؟',
      };
    default:
      return null;
  }
}

// ============================================================================
// EXECUTIVE REPORTS SUITE (Matches PartyStatementPanel quality & accuracy)
// Profit & Loss, Full/Single Inventory, Debtors/Creditors, Item Sale Prices,
// Item Purchase Prices, Item Profit, Monthly Trend
// ============================================================================

const JALALI_MONTH_NAMES_FA = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

function toLatinDigitsSimple(input: string): string {
  return String(input || '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalizeJalaliStr(raw: string): string {
  const s = toLatinDigitsSimple(raw).trim().replace(/-/g, '/');
  const m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return s;
  return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
}

export interface ExtractedDateRange {
  fromJalali: string | null;
  toJalali: string | null;
  labelFa: string;
}

export function extractJalaliDateRange(
  query: string,
  foundationData?: FoundationDataResponse | null
): ExtractedDateRange {
  const lat = toLatinDigitsSimple(query);
  const today = normalizeJalaliStr(getTodayJalali());
  const todayYear = Number(today.slice(0, 4)) || 1405;
  const todayMonth = Number(today.slice(5, 7)) || 1;
  const activeFy = (foundationData?.fiscalYears || []).find((f) => f.isDefault || f.status === 'OPEN');
  const fiscalYearStart = activeFy?.startDateJalali || `${todayYear}/01/01`;
  const fiscalYearEnd = activeFy?.endDateJalali || `${todayYear}/12/29`;

  // 1. Explicit date range: 1404/01/01 تا 1404/06/31
  const dates = lat.match(/\b(1[34]\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/g);
  if (dates && dates.length >= 2) {
    const a = normalizeJalaliStr(dates[0]);
    const b = normalizeJalaliStr(dates[1]);
    const fromJalali = a <= b ? a : b;
    const toJalali = a <= b ? b : a;
    return { fromJalali, toJalali, labelFa: `از ${fromJalali} تا ${toJalali}` };
  }

  // 2. Single explicit date
  if (dates && dates.length === 1) {
    const d = normalizeJalaliStr(dates[0]);
    if (/(از\s+تاریخ|از\s+1[34]|بعد\s+از)/.test(lat)) {
      return { fromJalali: d, toJalali: null, labelFa: `از ${d} به بعد` };
    }
    if (/(تا\s+تاریخ|تا\s+1[34]|قبل\s+از)/.test(lat)) {
      return { fromJalali: null, toJalali: d, labelFa: `تا تاریخ ${d}` };
    }
    return { fromJalali: d, toJalali: d, labelFa: `تاریخ ${d}` };
  }

  // 3. Relative Persian month name (e.g. مهر ماه، آبان 1404)
  for (let i = 0; i < JALALI_MONTH_NAMES_FA.length; i++) {
    const name = JALALI_MONTH_NAMES_FA[i];
    if (query.includes(name)) {
      const yearMatch = lat.match(/\b(1[34]\d{2})\b/);
      const yr = yearMatch ? Number(yearMatch[1]) : todayYear;
      const mm = String(i + 1).padStart(2, '0');
      const lastDay = i < 6 ? '31' : i < 11 ? '30' : '29';
      return {
        fromJalali: `${yr}/${mm}/01`,
        toJalali: `${yr}/${mm}/${lastDay}`,
        labelFa: `${name} ${yr.toLocaleString('fa-IR', { useGrouping: false })}`,
      };
    }
  }

  // 4. Relative keywords
  if (/امروز/.test(query)) {
    return { fromJalali: today, toJalali: today, labelFa: `امروز (${today})` };
  }
  if (/این\s*ماه|ماه\s*جاری/.test(query)) {
    const mm = String(todayMonth).padStart(2, '0');
    const lastDay = todayMonth <= 6 ? '31' : todayMonth <= 11 ? '30' : '29';
    return {
      fromJalali: `${todayYear}/${mm}/01`,
      toJalali: `${todayYear}/${mm}/${lastDay}`,
      labelFa: `ماه جاری (${JALALI_MONTH_NAMES_FA[todayMonth - 1]})`,
    };
  }
  if (/ماه\s*(?:قبل|گذشته)/.test(query)) {
    const prevM = todayMonth === 1 ? 12 : todayMonth - 1;
    const prevY = todayMonth === 1 ? todayYear - 1 : todayYear;
    const mm = String(prevM).padStart(2, '0');
    const lastDay = prevM <= 6 ? '31' : prevM <= 11 ? '30' : '29';
    return {
      fromJalali: `${prevY}/${mm}/01`,
      toJalali: `${prevY}/${mm}/${lastDay}`,
      labelFa: `ماه قبل (${JALALI_MONTH_NAMES_FA[prevM - 1]})`,
    };
  }

  // 5. Explicit year only (e.g. سود و زیان سال 1404)
  const onlyYear = lat.match(/\b(1[34]\d{2})\b/);
  if (onlyYear) {
    const y = onlyYear[1];
    return {
      fromJalali: `${y}/01/01`,
      toJalali: `${y}/12/29`,
      labelFa: `سال ${Number(y).toLocaleString('fa-IR', { useGrouping: false })}`,
    };
  }

  // 6. Default: full fiscal year (never filter away records if fiscal dates are missing)
  return {
    fromJalali: null,
    toJalali: null,
    labelFa:
      activeFy?.titleFa ||
      `کل سال مالی (${fiscalYearStart} تا ${fiscalYearEnd})`,
  };
}

function inDateRange(
  dateStr: string | undefined | null,
  fromJalali: string | null,
  toJalali: string | null
): boolean {
  if (!fromJalali && !toJalali) return true;
  if (!dateStr) return false;
  const d = normalizeJalaliStr(dateStr);
  if (fromJalali && d < fromJalali) return false;
  if (toJalali && d > toJalali) return false;
  return true;
}

export interface ProfitLossBreakdownLine {
  key: string;
  labelFa: string;
  amountIrr: number;
  sign: 'ADD' | 'SUB' | 'TOTAL' | 'SUBTOTAL';
  count?: number;
  noteFa?: string;
}

export interface ProfitLossReportSnapshot {
  fromJalali: string | null;
  toJalali: string | null;
  periodLabelFa: string;
  totalSalesIrr: number;
  salesInvoicesCount: number;
  totalSalesReturnsIrr: number;
  salesReturnsCount: number;
  netSalesIrr: number;
  totalCogsIrr: number;
  grossProfitIrr: number;
  grossMarginPct: number;
  otherIncomesIrr: number;
  otherIncomesCount: number;
  operatingExpensesIrr: number;
  operatingExpensesCount: number;
  netProfitIrr: number;
  netMarginPct: number;
  totalPurchasesIrr: number;
  purchaseInvoicesCount: number;
  lines: ProfitLossBreakdownLine[];
  expenseByCategory: Array<{ categoryFa: string; amountIrr: number; count: number }>;
  incomeByCategory: Array<{ categoryFa: string; amountIrr: number; count: number }>;
  topProfitInvoices: Array<{
    invoiceNumber: string;
    dateJalali: string;
    customerTitleFa: string;
    salesIrr: number;
    cogsIrr: number;
    profitIrr: number;
    marginPct: number;
  }>;
  monthlyRows: Array<{
    monthKey: string;
    labelFa: string;
    salesIrr: number;
    cogsIrr: number;
    grossProfitIrr: number;
    expensesIrr: number;
    netProfitIrr: number;
  }>;
}

export function computeProfitLossReport(
  foundationData: FoundationDataResponse | null,
  fromJalali: string | null = null,
  toJalali: string | null = null,
  periodLabelFa = 'کل سال مالی'
): ProfitLossReportSnapshot {
  const validSales = (foundationData?.salesInvoices || []).filter(
    (inv) => inv.status !== 'CANCELLED' && inDateRange(inv.dateJalali, fromJalali, toJalali)
  );
  const validReturns = (foundationData?.salesReturns || []).filter(
    (r) => r.status !== 'DRAFT' && inDateRange(r.dateJalali, fromJalali, toJalali)
  );
  const validPurchases = (foundationData?.purchaseInvoices || []).filter(
    (p) => p.status !== 'CANCELLED' && inDateRange(p.dateJalali, fromJalali, toJalali)
  );
  const validExpenses = (foundationData?.operationalExpenses || []).filter((e) =>
    inDateRange(e.dateJalali, fromJalali, toJalali)
  );
  const validIncomes = (foundationData?.operationalIncomes || []).filter((i) =>
    inDateRange(i.dateJalali, fromJalali, toJalali)
  );

  const totalSalesIrr = validSales.reduce((s, i) => s + Number(i.totalInvoiceAmountIrr || 0), 0);
  const totalSalesReturnsIrr = validReturns.reduce(
    (s, r) => s + Number(r.totalRefundAmountIrr || 0),
    0
  );
  const netSalesIrr = totalSalesIrr - totalSalesReturnsIrr;
  const totalCogsIrr = validSales.reduce((s, i) => s + Number(i.totalCogsIrr || 0), 0);
  const grossProfitIrr = netSalesIrr - totalCogsIrr;
  const otherIncomesIrr = validIncomes.reduce((s, i) => s + Number(i.amountIrr || 0), 0);
  const operatingExpensesIrr = validExpenses.reduce((s, e) => s + Number(e.amountIrr || 0), 0);
  const netProfitIrr = grossProfitIrr + otherIncomesIrr - operatingExpensesIrr;
  const totalPurchasesIrr = validPurchases.reduce(
    (s, p) => s + Number(p.totalInvoicePayableToSupplierIrr || 0),
    0
  );

  const grossMarginPct = netSalesIrr > 0 ? (grossProfitIrr / netSalesIrr) * 100 : 0;
  const netMarginPct = netSalesIrr > 0 ? (netProfitIrr / netSalesIrr) * 100 : 0;

  const lines: ProfitLossBreakdownLine[] = [
    {
      key: 'sales',
      labelFa: 'فروش ناخالص دوره',
      amountIrr: totalSalesIrr,
      sign: 'ADD',
      count: validSales.length,
    },
    {
      key: 'returns',
      labelFa: 'کسر می‌شود: برگشت از فروش',
      amountIrr: totalSalesReturnsIrr,
      sign: 'SUB',
      count: validReturns.length,
    },
    {
      key: 'net_sales',
      labelFa: 'فروش خالص',
      amountIrr: netSalesIrr,
      sign: 'SUBTOTAL',
      noteFa: 'مبنای محاسبه سود ناخالص',
    },
    {
      key: 'cogs',
      labelFa: 'کسر می‌شود: بهای تمام‌شده کالای فروش‌رفته (COGS)',
      amountIrr: totalCogsIrr,
      sign: 'SUB',
    },
    {
      key: 'gross_profit',
      labelFa: 'سود (زیان) ناخالص',
      amountIrr: grossProfitIrr,
      sign: 'SUBTOTAL',
      noteFa: `حاشیه سود ناخالص: ${grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`,
    },
    {
      key: 'other_incomes',
      labelFa: 'به علاوه: درآمدهای متفرقه و عملیاتی',
      amountIrr: otherIncomesIrr,
      sign: 'ADD',
      count: validIncomes.length,
    },
    {
      key: 'expenses',
      labelFa: 'کسر می‌شود: هزینه‌های جاری و عملیاتی',
      amountIrr: operatingExpensesIrr,
      sign: 'SUB',
      count: validExpenses.length,
    },
    {
      key: 'net_profit',
      labelFa: netProfitIrr >= 0 ? 'سود خالص دوره' : 'زیان خالص دوره',
      amountIrr: netProfitIrr,
      sign: 'TOTAL',
      noteFa: `حاشیه سود خالص: ${netMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`,
    },
  ];

  const expMap = new Map<string, { amountIrr: number; count: number }>();
  for (const e of validExpenses) {
    const k = e.categoryFa || 'هزینه متفرقه';
    const cur = expMap.get(k) || { amountIrr: 0, count: 0 };
    cur.amountIrr += Number(e.amountIrr || 0);
    cur.count += 1;
    expMap.set(k, cur);
  }
  const expenseByCategory = Array.from(expMap.entries())
    .map(([categoryFa, v]) => ({ categoryFa, ...v }))
    .sort((a, b) => b.amountIrr - a.amountIrr);

  const incMap = new Map<string, { amountIrr: number; count: number }>();
  for (const inc of validIncomes) {
    const k = inc.categoryFa || 'درآمد متفرقه';
    const cur = incMap.get(k) || { amountIrr: 0, count: 0 };
    cur.amountIrr += Number(inc.amountIrr || 0);
    cur.count += 1;
    incMap.set(k, cur);
  }
  const incomeByCategory = Array.from(incMap.entries())
    .map(([categoryFa, v]) => ({ categoryFa, ...v }))
    .sort((a, b) => b.amountIrr - a.amountIrr);

  const topProfitInvoices = validSales
    .map((inv) => {
      const salesIrr = Number(inv.totalInvoiceAmountIrr || 0);
      const cogsIrr = Number(inv.totalCogsIrr || 0);
      const profitIrr = salesIrr - cogsIrr;
      return {
        invoiceNumber: inv.invoiceNumber,
        dateJalali: inv.dateJalali || '',
        customerTitleFa: inv.customerTitleFa || 'مشتری',
        salesIrr,
        cogsIrr,
        profitIrr,
        marginPct: salesIrr > 0 ? (profitIrr / salesIrr) * 100 : 0,
      };
    })
    .sort((a, b) => b.profitIrr - a.profitIrr)
    .slice(0, 20);

  // Monthly breakdown across filtered records
  const mMap = new Map<
    string,
    { salesIrr: number; cogsIrr: number; returnsIrr: number; incomesIrr: number; expensesIrr: number }
  >();
  const ensureMonth = (dateJalali?: string | null) => {
    const d = normalizeJalaliStr(dateJalali || '');
    const key = /^\d{4}\/\d{2}/.test(d) ? d.slice(0, 7) : '0000/00';
    if (!mMap.has(key)) {
      mMap.set(key, { salesIrr: 0, cogsIrr: 0, returnsIrr: 0, incomesIrr: 0, expensesIrr: 0 });
    }
    return mMap.get(key)!;
  };
  for (const inv of validSales) {
    const m = ensureMonth(inv.dateJalali);
    m.salesIrr += Number(inv.totalInvoiceAmountIrr || 0);
    m.cogsIrr += Number(inv.totalCogsIrr || 0);
  }
  for (const ret of validReturns) {
    ensureMonth(ret.dateJalali).returnsIrr += Number(ret.totalRefundAmountIrr || 0);
  }
  for (const inc of validIncomes) {
    ensureMonth(inc.dateJalali).incomesIrr += Number(inc.amountIrr || 0);
  }
  for (const exp of validExpenses) {
    ensureMonth(exp.dateJalali).expensesIrr += Number(exp.amountIrr || 0);
  }
  const monthlyRows = Array.from(mMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, v]) => {
      const mIdx = Number(monthKey.slice(5, 7)) - 1;
      const labelFa =
        mIdx >= 0 && mIdx < 12
          ? `${JALALI_MONTH_NAMES_FA[mIdx]} ${monthKey.slice(0, 4)}`
          : 'نامشخص';
      const grossProfit = v.salesIrr - v.returnsIrr - v.cogsIrr;
      return {
        monthKey,
        labelFa,
        salesIrr: v.salesIrr,
        cogsIrr: v.cogsIrr,
        grossProfitIrr: grossProfit,
        expensesIrr: v.expensesIrr,
        netProfitIrr: grossProfit + v.incomesIrr - v.expensesIrr,
      };
    });

  return {
    fromJalali,
    toJalali,
    periodLabelFa,
    totalSalesIrr,
    salesInvoicesCount: validSales.length,
    totalSalesReturnsIrr,
    salesReturnsCount: validReturns.length,
    netSalesIrr,
    totalCogsIrr,
    grossProfitIrr,
    grossMarginPct,
    otherIncomesIrr,
    otherIncomesCount: validIncomes.length,
    operatingExpensesIrr,
    operatingExpensesCount: validExpenses.length,
    netProfitIrr,
    netMarginPct,
    totalPurchasesIrr,
    purchaseInvoicesCount: validPurchases.length,
    lines,
    expenseByCategory,
    incomeByCategory,
    topProfitInvoices,
    monthlyRows,
  };
}

// ---------- Inventory Report (Full or Specific Item) ----------

export interface InventoryReportRow {
  item: ItemRecord;
  stock: number;
  purchasePriceIrr: number;
  salePriceIrr: number;
  valuationIrr: number;
  potentialSaleIrr: number;
  potentialProfitIrr: number;
  isLow: boolean;
  isOut: boolean;
  warehousesBreakdown: Array<{ warehouseTitleFa: string; qty: number }>;
}

export interface InventoryReportSnapshot {
  totalItemsCount: number;
  totalUnitsOnHand: number;
  totalValuationIrr: number;
  totalPotentialRevenueIrr: number;
  lowStockCount: number;
  outOfStockCount: number;
  rows: InventoryReportRow[];
  matchedQuery?: string;
}

export function matchItemsFuzzy(query: string, items: ItemRecord[]): ItemRecord[] {
  const clean = query
    .toLowerCase()
    .replace(
      /(موجودی|کالاهای|کالا|قیمت[\s‌]*های|قیمت|نرخ|فی|فروخته[\s‌]*شده|فروش|خرید|سود|حاشیه|تاریخچه|لیست|گزارش|آخرین|چند|چقدر|به|از|برای|یک|این|آن|را|در|و|رو|بیار|بده|نشون|نمایش)/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return [];
  const tokens = clean.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = items
    .map((item) => {
      const hay = `${item.titleFa || ''} ${item.itemCode || ''} ${item.model || ''} ${item.brandName || ''} ${item.categoryNameFa || ''}`.toLowerCase();
      let score = 0;
      if (hay.includes(clean)) score += 60;
      if ((item.itemCode || '').toLowerCase() === clean) score += 100;
      if ((item.model || '').toLowerCase() === clean) score += 80;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 18;
      }
      return { item, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.item);
}

export function computeInventoryReport(
  foundationData: FoundationDataResponse | null,
  searchItemQuery?: string
): InventoryReportSnapshot {
  const allItems = foundationData?.items || [];
  const whMap = new Map<number, string>();
  for (const w of foundationData?.warehouses || []) {
    whMap.set(w.id, w.titleFa);
  }

  let targetItems = allItems;
  if (searchItemQuery && searchItemQuery.trim()) {
    const matched = matchItemsFuzzy(searchItemQuery, allItems);
    if (matched.length > 0) targetItems = matched;
  }

  let totalUnitsOnHand = 0;
  let totalValuationIrr = 0;
  let totalPotentialRevenueIrr = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const rows: InventoryReportRow[] = targetItems.map((item) => {
    const stock = Number(item.totalStock ?? item.inventoryOnHand ?? 0);
    const purchasePriceIrr = Number(item.purchasePriceIrr || 0);
    const salePriceIrr = Number(item.salePriceIrr || 0);
    const valuationIrr = Math.max(0, stock) * purchasePriceIrr;
    const potentialSaleIrr = Math.max(0, stock) * salePriceIrr;
    const isOut = stock <= 0;
    const isLow = !isOut && item.minStockAlert > 0 && stock <= item.minStockAlert;

    totalUnitsOnHand += stock;
    totalValuationIrr += valuationIrr;
    totalPotentialRevenueIrr += potentialSaleIrr;
    if (isOut) outOfStockCount += 1;
    else if (isLow) lowStockCount += 1;

    const warehousesBreakdown = Object.entries(item.warehouseStocks || {})
      .filter(([, q]) => Number(q) !== 0)
      .map(([whId, q]) => ({
        warehouseTitleFa: whMap.get(Number(whId)) || `انبار ${whId}`,
        qty: Number(q),
      }));

    return {
      item,
      stock,
      purchasePriceIrr,
      salePriceIrr,
      valuationIrr,
      potentialSaleIrr,
      potentialProfitIrr: potentialSaleIrr - valuationIrr,
      isLow,
      isOut,
      warehousesBreakdown,
    };
  });

  rows.sort((a, b) => b.valuationIrr - a.valuationIrr);

  return {
    totalItemsCount: rows.length,
    totalUnitsOnHand,
    totalValuationIrr,
    totalPotentialRevenueIrr,
    lowStockCount,
    outOfStockCount,
    rows,
    matchedQuery: searchItemQuery,
  };
}

// ---------- Debtors & Creditors Report (Uses Authoritative Balance!) ----------

export interface DebtorCreditorRow {
  party: PartyRecord;
  netBalanceIrr: number; // <0 debtor, >0 creditor, 0 settled
  totalSalesIrr: number;
  totalPurchasesIrr: number;
  totalReceiptsIrr: number;
  totalPaymentsIrr: number;
  lastDateJalali: string | null;
  isSupplier: boolean;
  isCustomer: boolean;
}

export interface DebtorsCreditorsReportSnapshot {
  rows: DebtorCreditorRow[];
  debtorsCount: number;
  creditorsCount: number;
  settledCount: number;
  totalReceivablesIrr: number; // sum |neg|
  totalPayablesIrr: number; // sum pos
  netPositionIrr: number; // receivables - payables
}

export function computeDebtorsCreditorsReport(
  foundationData: FoundationDataResponse | null
): DebtorsCreditorsReportSnapshot {
  const parties = foundationData?.parties || [];
  let debtorsCount = 0;
  let creditorsCount = 0;
  let settledCount = 0;
  let totalReceivablesIrr = 0;
  let totalPayablesIrr = 0;

  const rows: DebtorCreditorRow[] = parties.map((p) => {
    const net = Number(p.transactionsSummary?.netBalanceIrr || 0);
    if (net < 0) {
      debtorsCount += 1;
      totalReceivablesIrr += Math.abs(net);
    } else if (net > 0) {
      creditorsCount += 1;
      totalPayablesIrr += net;
    } else {
      settledCount += 1;
    }

    const isSupplier = p.primaryType === 'SUPPLIER' || Boolean(p.roles?.includes('SUPPLIER'));
    const isCustomer =
      p.primaryType === 'CUSTOMER' ||
      Boolean(p.roles?.includes('CUSTOMER')) ||
      !isSupplier;

    return {
      party: p,
      netBalanceIrr: net,
      totalSalesIrr: Number(p.transactionsSummary?.totalSalesIrr || 0),
      totalPurchasesIrr: Number(p.transactionsSummary?.totalPurchasesIrr || 0),
      totalReceiptsIrr: Number(p.transactionsSummary?.totalReceiptsIrr || 0),
      totalPaymentsIrr: Number(p.transactionsSummary?.totalPaymentsIrr || 0),
      lastDateJalali: null,
      isSupplier,
      isCustomer,
    };
  });

  rows.sort((a, b) => Math.abs(b.netBalanceIrr) - Math.abs(a.netBalanceIrr));

  return {
    rows,
    debtorsCount,
    creditorsCount,
    settledCount,
    totalReceivablesIrr,
    totalPayablesIrr,
    netPositionIrr: totalReceivablesIrr - totalPayablesIrr,
  };
}

// ---------- Item Sale Prices to a Party (قیمت‌های فروخته‌شده یک کالا به یک شخص) ----------

export interface ItemSalePriceRow {
  invoiceId: number;
  invoiceNumber: string;
  dateJalali: string;
  customerId: number;
  customerTitleFa: string;
  itemId: number;
  itemCode: string;
  itemTitleFa: string;
  quantity: number;
  unitNameFa: string;
  unitPriceIrr: number;
  discountIrr: number;
  effectiveUnitPriceIrr: number;
  lineTotalIrr: number;
}

export interface ItemPartyPricesSnapshot {
  selectedItemId: number | null;
  selectedPartyId: number | null;
  rows: ItemSalePriceRow[];
  minPriceIrr: number;
  maxPriceIrr: number;
  avgPriceIrr: number;
  lastPriceIrr: number;
  totalQty: number;
  totalRevenueIrr: number;
}

export function computeItemPartySalePrices(
  foundationData: FoundationDataResponse | null,
  itemId: number | null,
  partyId: number | null
): ItemPartyPricesSnapshot {
  const rows: ItemSalePriceRow[] = [];
  for (const inv of foundationData?.salesInvoices || []) {
    if (inv.status === 'CANCELLED') continue;
    if (partyId && inv.customerId !== partyId) continue;
    for (const line of inv.lines || []) {
      if (itemId && line.itemId !== itemId) continue;
      const qty = Math.max(0, Number(line.quantity || 0));
      const unitPrice = Number(line.unitPriceIrr || 0);
      const disc = Number(line.discountIrr || 0);
      const effectiveUnit = Math.max(0, unitPrice - disc);
      rows.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        dateJalali: inv.dateJalali || '',
        customerId: inv.customerId,
        customerTitleFa: inv.customerTitleFa || 'مشتری',
        itemId: line.itemId,
        itemCode: line.itemCode || '',
        itemTitleFa: line.itemTitleFa || 'کالا',
        quantity: qty,
        unitNameFa: line.unitNameFa || 'عدد',
        unitPriceIrr: unitPrice,
        discountIrr: disc,
        effectiveUnitPriceIrr: effectiveUnit,
        lineTotalIrr: Number(line.netPriceIrr || qty * effectiveUnit),
      });
    }
  }

  rows.sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || ''));
  const prices = rows.map((r) => r.effectiveUnitPriceIrr).filter((p) => p > 0);
  const totalQty = rows.reduce((s, r) => s + r.quantity, 0);
  const totalRevenueIrr = rows.reduce((s, r) => s + r.lineTotalIrr, 0);

  return {
    selectedItemId: itemId,
    selectedPartyId: partyId,
    rows,
    minPriceIrr: prices.length > 0 ? Math.min(...prices) : 0,
    maxPriceIrr: prices.length > 0 ? Math.max(...prices) : 0,
    avgPriceIrr:
      prices.length > 0 ? Math.round(prices.reduce((s, p) => s + p, 0) / prices.length) : 0,
    lastPriceIrr: rows[0]?.effectiveUnitPriceIrr || 0,
    totalQty,
    totalRevenueIrr,
  };
}

// ---------- Item Purchase Prices (قیمت‌های خرید یک کالا) ----------

export interface ItemPurchasePriceRow {
  invoiceId: number;
  invoiceNumber: string;
  dateJalali: string;
  supplierId: number;
  supplierTitleFa: string;
  itemId: number;
  itemCode: string;
  itemTitleFa: string;
  quantity: number;
  unitNameFa: string;
  unitPriceIrr: number;
  discountIrr: number;
  landedUnitCostIrr: number;
  lineTotalIrr: number;
}

export interface ItemPurchasePricesSnapshot {
  selectedItemId: number | null;
  rows: ItemPurchasePriceRow[];
  minCostIrr: number;
  maxCostIrr: number;
  avgCostIrr: number;
  lastCostIrr: number;
  bestSupplierTitleFa: string | null;
  totalQty: number;
  totalSpentIrr: number;
}

export function computeItemPurchasePrices(
  foundationData: FoundationDataResponse | null,
  itemId: number | null
): ItemPurchasePricesSnapshot {
  const rows: ItemPurchasePriceRow[] = [];
  for (const pinv of foundationData?.purchaseInvoices || []) {
    if (pinv.status === 'CANCELLED') continue;
    for (const line of pinv.lines || []) {
      if (itemId && line.itemId !== itemId) continue;
      const qty = Math.max(0, Number(line.quantity || 0));
      const unitPrice = Number(line.unitPriceIrr || 0);
      const disc = Number(line.discountIrr || 0);
      const landed = Number(
        (line as any).effectiveUnitLandedCostIrr || (line as any).netUnitCostIrr || unitPrice - disc
      );
      rows.push({
        invoiceId: pinv.id,
        invoiceNumber: pinv.invoiceNumber,
        dateJalali: pinv.dateJalali || '',
        supplierId: pinv.supplierId,
        supplierTitleFa: pinv.supplierTitleFa || 'تأمین‌کننده',
        itemId: line.itemId,
        itemCode: line.itemCode || '',
        itemTitleFa: line.itemTitleFa || 'کالا',
        quantity: qty,
        unitNameFa: line.unitNameFa || 'عدد',
        unitPriceIrr: unitPrice,
        discountIrr: disc,
        landedUnitCostIrr: Math.max(0, landed),
        lineTotalIrr: Number(line.netPriceIrr || qty * Math.max(0, landed)),
      });
    }
  }

  rows.sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || ''));
  const costs = rows.map((r) => r.landedUnitCostIrr).filter((p) => p > 0);
  const minCostIrr = costs.length > 0 ? Math.min(...costs) : 0;
  const bestRow =
    minCostIrr > 0 ? rows.find((r) => r.landedUnitCostIrr === minCostIrr) : undefined;

  return {
    selectedItemId: itemId,
    rows,
    minCostIrr,
    maxCostIrr: costs.length > 0 ? Math.max(...costs) : 0,
    avgCostIrr: costs.length > 0 ? Math.round(costs.reduce((s, p) => s + p, 0) / costs.length) : 0,
    lastCostIrr: rows[0]?.landedUnitCostIrr || 0,
    bestSupplierTitleFa: bestRow?.supplierTitleFa || null,
    totalQty: rows.reduce((s, r) => s + r.quantity, 0),
    totalSpentIrr: rows.reduce((s, r) => s + r.lineTotalIrr, 0),
  };
}

// ---------- Item Profit Report (سود یک کالا) ----------

export interface ItemProfitInvoiceRow {
  invoiceId: number;
  invoiceNumber: string;
  dateJalali: string;
  customerId: number;
  customerTitleFa: string;
  quantity: number;
  unitNameFa: string;
  unitSalePriceIrr: number;
  unitCostIrr: number;
  unitProfitIrr: number;
  totalRevenueIrr: number;
  totalCostIrr: number;
  totalProfitIrr: number;
  marginPct: number;
}

export interface ItemProfitSnapshot {
  item: ItemRecord | null;
  totalSoldQty: number;
  avgSalePriceIrr: number;
  avgUnitCostIrr: number;
  avgUnitProfitIrr: number;
  totalRevenueIrr: number;
  totalCostIrr: number;
  totalProfitIrr: number;
  overallMarginPct: number;
  rows: ItemProfitInvoiceRow[];
  allItemsRanked: Array<{
    item: ItemRecord;
    soldQty: number;
    revenueIrr: number;
    profitIrr: number;
    marginPct: number;
  }>;
}

export function computeItemProfitReport(
  foundationData: FoundationDataResponse | null,
  itemId: number | null
): ItemProfitSnapshot {
  const items = foundationData?.items || [];
  const itemMap = new Map<number, ItemRecord>();
  for (const it of items) itemMap.set(it.id, it);

  const selectedItem = itemId ? itemMap.get(itemId) || null : null;
  const rankMap = new Map<
    number,
    { soldQty: number; revenueIrr: number; costIrr: number; profitIrr: number }
  >();
  const rows: ItemProfitInvoiceRow[] = [];

  for (const inv of foundationData?.salesInvoices || []) {
    if (inv.status === 'CANCELLED') continue;
    for (const line of inv.lines || []) {
      const qty = Math.max(0, Number(line.quantity || 0));
      const rev = Number(line.netPriceIrr || 0);
      const fallbackCost = Number(itemMap.get(line.itemId)?.purchasePriceIrr || 0);
      const unitCost = Number(line.unitCogsIrr || 0) || fallbackCost;
      const totalCost = unitCost * qty;
      const profit = rev - totalCost;

      const rk = rankMap.get(line.itemId) || { soldQty: 0, revenueIrr: 0, costIrr: 0, profitIrr: 0 };
      rk.soldQty += qty;
      rk.revenueIrr += rev;
      rk.costIrr += totalCost;
      rk.profitIrr += profit;
      rankMap.set(line.itemId, rk);

      if (!itemId || line.itemId === itemId) {
        const unitSale = qty > 0 ? rev / qty : Number(line.unitPriceIrr || 0);
        rows.push({
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          dateJalali: inv.dateJalali || '',
          customerId: inv.customerId,
          customerTitleFa: inv.customerTitleFa || 'مشتری',
          quantity: qty,
          unitNameFa: line.unitNameFa || 'عدد',
          unitSalePriceIrr: Math.round(unitSale),
          unitCostIrr: Math.round(unitCost),
          unitProfitIrr: Math.round(unitSale - unitCost),
          totalRevenueIrr: rev,
          totalCostIrr: totalCost,
          totalProfitIrr: profit,
          marginPct: rev > 0 ? (profit / rev) * 100 : 0,
        });
      }
    }
  }

  rows.sort((a, b) => (b.dateJalali || '').localeCompare(a.dateJalali || ''));
  const totalSoldQty = rows.reduce((s, r) => s + r.quantity, 0);
  const totalRevenueIrr = rows.reduce((s, r) => s + r.totalRevenueIrr, 0);
  const totalCostIrr = rows.reduce((s, r) => s + r.totalCostIrr, 0);
  const totalProfitIrr = totalRevenueIrr - totalCostIrr;

  const allItemsRanked = Array.from(rankMap.entries())
    .map(([id, v]) => {
      const it = itemMap.get(id);
      if (!it) return null;
      return {
        item: it,
        soldQty: v.soldQty,
        revenueIrr: v.revenueIrr,
        profitIrr: v.profitIrr,
        marginPct: v.revenueIrr > 0 ? (v.profitIrr / v.revenueIrr) * 100 : 0,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.profitIrr - a.profitIrr);

  return {
    item: selectedItem,
    totalSoldQty,
    avgSalePriceIrr: totalSoldQty > 0 ? Math.round(totalRevenueIrr / totalSoldQty) : 0,
    avgUnitCostIrr: totalSoldQty > 0 ? Math.round(totalCostIrr / totalSoldQty) : 0,
    avgUnitProfitIrr: totalSoldQty > 0 ? Math.round(totalProfitIrr / totalSoldQty) : 0,
    totalRevenueIrr,
    totalCostIrr,
    totalProfitIrr,
    overallMarginPct: totalRevenueIrr > 0 ? (totalProfitIrr / totalRevenueIrr) * 100 : 0,
    rows,
    allItemsRanked,
  };
}

// ---------- Monthly Trend Report (روند ماهانه سال مالی) ----------

export interface MonthlyTrendRow {
  monthKey: string;
  labelFa: string;
  salesIrr: number;
  purchasesIrr: number;
  expensesIrr: number;
  grossProfitIrr: number;
  netProfitIrr: number;
  salesCount: number;
}

export interface MonthlyTrendSnapshot {
  rows: MonthlyTrendRow[];
  totalSalesIrr: number;
  totalPurchasesIrr: number;
  totalExpensesIrr: number;
  totalNetProfitIrr: number;
  bestMonthLabelFa: string | null;
}

export function computeMonthlyTrendReport(
  foundationData: FoundationDataResponse | null
): MonthlyTrendSnapshot {
  const map = new Map<
    string,
    {
      salesIrr: number;
      cogsIrr: number;
      purchasesIrr: number;
      returnsIrr: number;
      incomesIrr: number;
      expensesIrr: number;
      salesCount: number;
    }
  >();
  const ensure = (dateJalali?: string | null) => {
    const d = normalizeJalaliStr(dateJalali || '');
    const k = /^\d{4}\/\d{2}/.test(d) ? d.slice(0, 7) : '0000/00';
    if (!map.has(k)) {
      map.set(k, {
        salesIrr: 0,
        cogsIrr: 0,
        purchasesIrr: 0,
        returnsIrr: 0,
        incomesIrr: 0,
        expensesIrr: 0,
        salesCount: 0,
      });
    }
    return map.get(k)!;
  };
  for (const inv of foundationData?.salesInvoices || []) {
    if (inv.status === 'CANCELLED') continue;
    const m = ensure(inv.dateJalali);
    m.salesIrr += Number(inv.totalInvoiceAmountIrr || 0);
    m.cogsIrr += Number(inv.totalCogsIrr || 0);
    m.salesCount += 1;
  }
  for (const pinv of foundationData?.purchaseInvoices || []) {
    if (pinv.status === 'CANCELLED') continue;
    ensure(pinv.dateJalali).purchasesIrr += Number(pinv.totalInvoicePayableToSupplierIrr || 0);
  }
  for (const sr of foundationData?.salesReturns || []) {
    if (sr.status === 'DRAFT') continue;
    ensure(sr.dateJalali).returnsIrr += Number(sr.totalRefundAmountIrr || 0);
  }
  for (const inc of foundationData?.operationalIncomes || []) {
    ensure(inc.dateJalali).incomesIrr += Number(inc.amountIrr || 0);
  }
  for (const exp of foundationData?.operationalExpenses || []) {
    ensure(exp.dateJalali).expensesIrr += Number(exp.amountIrr || 0);
  }

  const rows: MonthlyTrendRow[] = Array.from(map.entries())
    .filter(([k]) => k !== '0000/00')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, v]) => {
      const mIdx = Number(monthKey.slice(5, 7)) - 1;
      const labelFa =
        mIdx >= 0 && mIdx < 12
          ? `${JALALI_MONTH_NAMES_FA[mIdx]} ${monthKey.slice(0, 4)}`
          : monthKey;
      const grossProfitIrr = v.salesIrr - v.returnsIrr - v.cogsIrr;
      return {
        monthKey,
        labelFa,
        salesIrr: v.salesIrr,
        purchasesIrr: v.purchasesIrr,
        expensesIrr: v.expensesIrr,
        grossProfitIrr,
        netProfitIrr: grossProfitIrr + v.incomesIrr - v.expensesIrr,
        salesCount: v.salesCount,
      };
    });

  const best = [...rows].sort((a, b) => b.netProfitIrr - a.netProfitIrr)[0];
  return {
    rows,
    totalSalesIrr: rows.reduce((s, r) => s + r.salesIrr, 0),
    totalPurchasesIrr: rows.reduce((s, r) => s + r.purchasesIrr, 0),
    totalExpensesIrr: rows.reduce((s, r) => s + r.expensesIrr, 0),
    totalNetProfitIrr: rows.reduce((s, r) => s + r.netProfitIrr, 0),
    bestMonthLabelFa: best?.labelFa || null,
  };
}

// ============================================================================
// 8. PENDING & ACTIVE CHEQUES REPORT (گزارش چک‌های در جریان)
// ============================================================================
export interface PendingChequeItem {
  id: number;
  chequeNumber: string;
  chequeType: 'INBOUND' | 'OUTBOUND';
  partyId: number;
  partyNameFa: string;
  bankNameFa: string;
  issueDateJalali: string;
  dueDateJalali: string;
  amountIrr: number;
  status: 'IN_HAND' | 'DEPOSITED' | 'CLEARED' | 'BOUNCED' | 'CANCELLED';
  daysUntilDue: number;
  isOverdue: boolean;
  isDueSoon: boolean;
  notesFa?: string | null;
}

export interface PendingChequesReportSnapshot {
  rows: PendingChequeItem[];
  inboundPendingCount: number;
  inboundPendingIrr: number;
  outboundPendingCount: number;
  outboundPendingIrr: number;
  netPendingIrr: number;
  bouncedCount: number;
  bouncedIrr: number;
  dueSoonCount: number;
  dueSoonIrr: number;
  overdueCount: number;
  overdueIrr: number;
}

export function computePendingChequesReport(
  foundationData: FoundationDataResponse | null
): PendingChequesReportSnapshot {
  const today = getTodayJalali();
  const cheques = foundationData?.cheques || [];

  const rows: PendingChequeItem[] = cheques
    .map((c) => {
      const daysUntilDue = c.dueDateJalali ? diffJalaliDays(today, c.dueDateJalali) : 0;
      const isActive = c.status === 'IN_HAND' || c.status === 'DEPOSITED';
      const isOverdue = isActive && daysUntilDue < 0;
      const isDueSoon = isActive && daysUntilDue >= 0 && daysUntilDue <= 14;
      return {
        id: c.id,
        chequeNumber: c.chequeNumber,
        chequeType: c.chequeType,
        partyId: c.partyId,
        partyNameFa: c.partyNameFa || '—',
        bankNameFa: c.bankNameFa || '—',
        issueDateJalali: c.issueDateJalali || '—',
        dueDateJalali: c.dueDateJalali || '—',
        amountIrr: Number(c.amountIrr || 0),
        status: c.status,
        daysUntilDue,
        isOverdue,
        isDueSoon,
        notesFa: c.notesFa,
      };
    })
    .sort((a, b) => (a.dueDateJalali || '').localeCompare(b.dueDateJalali || ''));

  const inboundPending = rows.filter(
    (r) => r.chequeType === 'INBOUND' && (r.status === 'IN_HAND' || r.status === 'DEPOSITED')
  );
  const outboundPending = rows.filter(
    (r) => r.chequeType === 'OUTBOUND' && (r.status === 'IN_HAND' || r.status === 'DEPOSITED')
  );
  const bounced = rows.filter((r) => r.status === 'BOUNCED');
  const dueSoon = rows.filter((r) => r.isDueSoon);
  const overdue = rows.filter((r) => r.isOverdue);

  const sum = (arr: PendingChequeItem[]) => arr.reduce((s, x) => s + x.amountIrr, 0);
  const inboundPendingIrr = sum(inboundPending);
  const outboundPendingIrr = sum(outboundPending);

  return {
    rows,
    inboundPendingCount: inboundPending.length,
    inboundPendingIrr,
    outboundPendingCount: outboundPending.length,
    outboundPendingIrr,
    netPendingIrr: inboundPendingIrr - outboundPendingIrr,
    bouncedCount: bounced.length,
    bouncedIrr: sum(bounced),
    dueSoonCount: dueSoon.length,
    dueSoonIrr: sum(dueSoon),
    overdueCount: overdue.length,
    overdueIrr: sum(overdue),
  };
}


