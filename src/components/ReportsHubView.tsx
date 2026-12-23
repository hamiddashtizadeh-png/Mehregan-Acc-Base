import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  ShoppingCart,
  ShoppingBag,
  Package,
  Users,
  Landmark,
  Receipt,
  BookOpen,
  FileSpreadsheet,
  Printer,
  Search,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import { FoundationDataResponse } from '../types/foundation';
import { WorkspaceTab } from './layout/types';
import { Button, Card, StatCard, CollapsibleReportSummary } from './ui';
import {
  formatIrrDisplay,
  getCurrencyLabel,
  getDisplayCurrencyMode,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { exportToExcel, exportToPdf, ExportColumn } from '../utils/exportUtils';
import { DeadStockProfitabilityReport } from './reports/DeadStockProfitabilityReport';
import { diffJalaliDays, getTodayJalali } from '../utils/jalaliDate';

export type ReportCategoryKey =
  | 'PROFIT_LOSS'
  | 'SALES'
  | 'PURCHASES'
  | 'INVENTORY'
  | 'PARTIES'
  | 'TREASURY'
  | 'EXPENSES_INCOMES'
  | 'PROJECTS_ACCOUNTING'
  | 'DEAD_STOCK_PROFIT';

export interface ReportCategoryMeta {
  key: ReportCategoryKey;
  titleFa: string;
  shortTitleFa: string;
  descriptionFa: string;
  icon: React.ElementType;
  sourceTab: WorkspaceTab;
  sourceTabLabelFa: string;
}

export const REPORT_CATEGORIES: ReportCategoryMeta[] = [
  {
    key: 'PROFIT_LOSS',
    titleFa: 'خلاصه سود و زیان و تراز مالی',
    shortTitleFa: 'سود و زیان دوره',
    descriptionFa: 'تحلیل درآمد فروش، بهای تمام‌شده، سود ناخالص، هزینه‌ها و خالص دارایی‌ها',
    icon: TrendingUp,
    sourceTab: 'DASHBOARD',
    sourceTabLabelFa: 'بازگشت به داشبورد',
  },
  {
    key: 'SALES',
    titleFa: 'گزارش فروش، پیش‌فاکتور و مرجوعی',
    shortTitleFa: 'گزارش فروش',
    descriptionFa: 'فهرست فاکتورهای فروش، دریافتی، مانده مطالبات و سود ناخالص هر فاکتور',
    icon: ShoppingCart,
    sourceTab: 'SALES',
    sourceTabLabelFa: 'رفتن به بخش فروش',
  },
  {
    key: 'PURCHASES',
    titleFa: 'گزارش خرید، سربار و بدهی تأمین',
    shortTitleFa: 'گزارش خرید',
    descriptionFa: 'فاکتورهای خرید، ارزش پایه، سربار، پرداختی و مانده بدهی به تأمین‌کنندگان',
    icon: ShoppingBag,
    sourceTab: 'PURCHASES',
    sourceTabLabelFa: 'رفتن به بخش خرید',
  },
  {
    key: 'INVENTORY',
    titleFa: 'گزارش موجودی انبار و نقطه سفارش',
    shortTitleFa: 'موجودی و کاردکس',
    descriptionFa: 'موجودی کالاها، ارزش ریالی انبار، اقلام زیر نقطه سفارش و وضعیت سریال‌ها',
    icon: Package,
    sourceTab: 'INVENTORY',
    sourceTabLabelFa: 'رفتن به بخش انبار',
  },
  {
    key: 'PARTIES',
    titleFa: 'گزارش بدهکاران و بستانکاران (اشخاص)',
    shortTitleFa: 'بدهکاران و بستانکاران',
    descriptionFa: 'مانده تفصیلی مشتریان، تأمین‌کنندگان، نصابان و وضعیت تسویه اشخاص',
    icon: Users,
    sourceTab: 'PARTIES',
    sourceTabLabelFa: 'رفتن به بخش اشخاص',
  },
  {
    key: 'TREASURY',
    titleFa: 'گزارش نقدینگی خزانه، چک‌ها و اقساط',
    shortTitleFa: 'خزانه و چک‌ها',
    descriptionFa: 'موجودی بانک‌ها و صندوق‌ها، وضعیت چک‌های صیادی و اقساط سررسید',
    icon: Landmark,
    sourceTab: 'TREASURY',
    sourceTabLabelFa: 'رفتن به بخش خزانه',
  },
  {
    key: 'EXPENSES_INCOMES',
    titleFa: 'گزارش هزینه‌های جاری و درآمدهای متفرقه',
    shortTitleFa: 'هزینه‌ها و درآمدها',
    descriptionFa: 'ریز هزینه‌های عملیاتی و درآمدهای غیرفروش به همراه تراز خالص',
    icon: Receipt,
    sourceTab: 'TREASURY',
    sourceTabLabelFa: 'مدیریت هزینه و درآمد',
  },
  {
    key: 'PROJECTS_ACCOUNTING',
    titleFa: 'گزارش پروژه‌های نصب، دارایی‌ها و اسناد',
    shortTitleFa: 'پروژه‌ها و اسناد مالی',
    descriptionFa: 'خلاصه پروژه‌های نصب دوربین، دارایی‌های ثابت و اسناد حسابداری ثبت‌شده',
    icon: BookOpen,
    sourceTab: 'ACCOUNTING',
    sourceTabLabelFa: 'رفتن به حسابداری',
  },
  {
    key: 'DEAD_STOCK_PROFIT',
    titleFa: 'تحلیل کالاهای راکد و سودآوری واقعی (برند / دسته‌بندی)',
    shortTitleFa: 'کالاهای راکد و سودآوری',
    descriptionFa: 'شناسایی اقلام بدون فروش و سرمایه بلوکه‌شده در کنار سود واقعی هر کالا، برند و دسته‌بندی',
    icon: BarChart3,
    sourceTab: 'INVENTORY',
    sourceTabLabelFa: 'رفتن به انبار و کالاها',
  },
];

interface ReportsHubViewProps {
  foundationData: FoundationDataResponse;
  activeCategory: ReportCategoryKey;
  onSelectCategory: (cat: ReportCategoryKey) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const ReportsHubView: React.FC<ReportsHubViewProps> = ({
  foundationData,
  activeCategory,
  onSelectCategory,
  onNavigateTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [partyFilter, setPartyFilter] = useState<'ALL' | 'DEBTOR' | 'CREDITOR'>('ALL');
  const [inventoryFilter, setInventoryFilter] = useState<'ALL' | 'LOW_STOCK' | 'IN_STOCK'>('ALL');

  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);

  const salesInvoices = foundationData.salesInvoices || [];
  const salesReturns = foundationData.salesReturns || [];
  const purchaseInvoices = foundationData.purchaseInvoices || [];
  const purchaseReturns = foundationData.purchaseReturns || [];
  const items = foundationData.items || [];
  const parties = foundationData.parties || [];
  const bankAccounts = foundationData.bankAccounts || [];
  const cashBoxes = foundationData.cashBoxes || [];
  const cheques = foundationData.cheques || [];
  const installments = foundationData.installments || [];
  const operationalExpenses = foundationData.operationalExpenses || [];
  const operationalIncomes = foundationData.operationalIncomes || [];
  const projects = foundationData.projects || [];
  const accountingDocuments = foundationData.accountingDocuments || [];
  const fixedAssets = foundationData.fixedAssets || [];
  const enableInstallationServices =
    foundationData.industryProfile?.features?.enableInstallationServices ?? true;

  const matchesDateRange = (dateJalali?: string | null) => {
    if (!startDate.trim() && !endDate.trim()) return true;
    const val = (dateJalali || '').trim();
    if (!val) return true;
    if (startDate.trim() && val < startDate.trim()) return false;
    if (endDate.trim() && val > endDate.trim()) return false;
    return true;
  };

  const matchesText = (...fields: Array<string | number | null | undefined>) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return fields.some((f) => String(f ?? '').toLowerCase().includes(q));
  };

  // Filtered datasets
  const filteredSales = useMemo(
    () =>
      salesInvoices.filter(
        (inv) =>
          inv.status !== 'CANCELLED' &&
          matchesDateRange(inv.dateJalali) &&
          matchesText(inv.invoiceNumber, inv.customerTitleFa, inv.dateJalali)
      ),
    [salesInvoices, startDate, endDate, searchQuery]
  );

  const filteredPurchases = useMemo(
    () =>
      purchaseInvoices.filter(
        (inv) =>
          inv.status !== 'CANCELLED' &&
          matchesDateRange(inv.dateJalali) &&
          matchesText(inv.invoiceNumber, inv.supplierInvoiceNumber, inv.supplierTitleFa, inv.dateJalali)
      ),
    [purchaseInvoices, startDate, endDate, searchQuery]
  );

  const filteredItems = useMemo(
    () =>
      items.filter((itm) => {
        const stock = Number(itm.totalStock ?? itm.inventoryOnHand ?? 0);
        const minAlert = Number(itm.minStockAlert || 0);
        if (inventoryFilter === 'LOW_STOCK' && !(stock <= minAlert)) return false;
        if (inventoryFilter === 'IN_STOCK' && !(stock > 0)) return false;
        return matchesText(itm.itemCode, itm.titleFa, itm.model, itm.categoryNameFa, itm.brandName);
      }),
    [items, inventoryFilter, searchQuery]
  );

  const filteredParties = useMemo(
    () =>
      parties.filter((p) => {
        const bal = Number(p.transactionsSummary?.netBalanceIrr ?? 0);
        if (partyFilter === 'DEBTOR' && !(bal < 0)) return false;
        if (partyFilter === 'CREDITOR' && !(bal > 0)) return false;
        return matchesText(p.partyCode, p.fullName, p.companyTitle, p.mobile);
      }),
    [parties, partyFilter, searchQuery]
  );

  // Profit & Loss and Balance Sheet Totals
  const financialTotals = useMemo(() => {
    const validSales = salesInvoices.filter((i) => i.status !== 'CANCELLED' && matchesDateRange(i.dateJalali));
    const totalSalesIrr = validSales.reduce((s, i) => s + Number(i.totalInvoiceAmountIrr || 0), 0);
    const totalSalesReturnsIrr = salesReturns
      .filter((r) => matchesDateRange(r.dateJalali))
      .reduce((s, r) => s + Number(r.totalRefundAmountIrr || 0), 0);
    const netSalesIrr = totalSalesIrr - totalSalesReturnsIrr;
    const totalCogsIrr = validSales.reduce((s, i) => s + Number(i.totalCogsIrr || 0), 0);
    const grossProfitIrr = netSalesIrr - totalCogsIrr;

    const totalPurchasesIrr = purchaseInvoices
      .filter((i) => i.status !== 'CANCELLED' && matchesDateRange(i.dateJalali))
      .reduce((s, i) => s + Number(i.totalInvoicePayableToSupplierIrr || 0), 0);
    const totalPurchaseReturnsIrr = purchaseReturns
      .filter((r) => matchesDateRange(r.dateJalali))
      .reduce((s, r) => s + Number(r.totalReturnCreditIrr || 0), 0);

    const otherIncomeIrr = operationalIncomes
      .filter((inc) => matchesDateRange(inc.dateJalali))
      .reduce((s, inc) => s + Number(inc.amountIrr || 0), 0);
    const operatingExpenseIrr = operationalExpenses
      .filter((exp) => matchesDateRange(exp.dateJalali))
      .reduce((s, exp) => s + Number(exp.amountIrr || 0), 0);

    const netProfitIrr = grossProfitIrr + otherIncomeIrr - operatingExpenseIrr;

    const totalBankIrr = bankAccounts.reduce((s, b) => s + Number(b.balanceIrr || 0), 0);
    const totalCashIrr = cashBoxes.reduce((s, c) => s + Number(c.balanceIrr || 0), 0);
    const totalLiquidityIrr = totalBankIrr + totalCashIrr;
    const inventoryValuationIrr = items.reduce(
      (s, i) => s + Number(i.totalStock ?? i.inventoryOnHand ?? 0) * Number(i.purchasePriceIrr || 0),
      0
    );
    const receivablesIrr = parties.reduce((s, p) => {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      return bal < 0 ? s + Math.abs(bal) : s;
    }, 0);
    const payablesIrr = parties.reduce((s, p) => {
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      return bal > 0 ? s + bal : s;
    }, 0);
    const supplierPayablesIrr = parties.reduce((s, p) => {
      const isSupplier = p.primaryType === 'SUPPLIER' || Boolean(p.roles?.includes('SUPPLIER'));
      if (!isSupplier) return s;
      const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
      return bal > 0 ? s + bal : s;
    }, 0);

    return {
      totalSalesIrr,
      totalSalesReturnsIrr,
      netSalesIrr,
      totalCogsIrr,
      grossProfitIrr,
      totalPurchasesIrr,
      totalPurchaseReturnsIrr,
      otherIncomeIrr,
      operatingExpenseIrr,
      netProfitIrr,
      totalBankIrr,
      totalCashIrr,
      totalLiquidityIrr,
      inventoryValuationIrr,
      receivablesIrr,
      payablesIrr,
      supplierPayablesIrr,
    };
  }, [
    salesInvoices,
    salesReturns,
    purchaseInvoices,
    purchaseReturns,
    operationalIncomes,
    operationalExpenses,
    bankAccounts,
    cashBoxes,
    items,
    parties,
    startDate,
    endDate,
  ]);

  const currentMeta =
    REPORT_CATEGORIES.find((c) => c.key === activeCategory) || REPORT_CATEGORIES[0];

  const categoryCounts: Record<ReportCategoryKey, number> = {
    PROFIT_LOSS: 8,
    SALES: salesInvoices.length,
    PURCHASES: purchaseInvoices.length,
    INVENTORY: items.length,
    PARTIES: parties.length,
    TREASURY: bankAccounts.length + cashBoxes.length + cheques.length,
    EXPENSES_INCOMES: operationalExpenses.length + operationalIncomes.length,
    PROJECTS_ACCOUNTING: projects.length + accountingDocuments.length + fixedAssets.length,
    DEAD_STOCK_PROFIT: items.filter((it) => Number(it.totalStock ?? it.inventoryOnHand ?? 0) > 0).length,
  };

  // Build structured export dataset for current report
  const buildExportDataset = (): {
    title: string;
    columns: ExportColumn[];
    rows: Record<string, unknown>[];
    summaryFa: string;
  } => {
    const fmt = (irr: number) => irrToDisplayAmount(irr, displayCurrency).toLocaleString('fa-IR');

    switch (activeCategory) {
      case 'PROFIT_LOSS': {
        const rows = [
          { item: 'فروش ناخالص دوره', value: fmt(financialTotals.totalSalesIrr), note: `${salesInvoices.length} فاکتور` },
          { item: 'کسر می‌شود: برگشت از فروش', value: fmt(financialTotals.totalSalesReturnsIrr), note: `${salesReturns.length} برگشتی` },
          { item: 'فروش خالص', value: fmt(financialTotals.netSalesIrr), note: 'مبنای محاسبه سود' },
          { item: 'بهای تمام‌شده کالای فروش‌رفته (COGS)', value: fmt(financialTotals.totalCogsIrr), note: 'بهای خروج انبار' },
          { item: 'سود ناخالص فروش', value: fmt(financialTotals.grossProfitIrr), note: 'فروش خالص منهای بهای تمام‌شده' },
          { item: 'به علاوه: درآمدهای متفرقه و عملیاتی', value: fmt(financialTotals.otherIncomeIrr), note: `${operationalIncomes.length} فقره` },
          { item: 'کسر می‌شود: هزینه‌های جاری و عملیاتی', value: fmt(financialTotals.operatingExpenseIrr), note: `${operationalExpenses.length} فقره` },
          { item: 'سود (زیان) خالص دوره', value: fmt(financialTotals.netProfitIrr), note: financialTotals.netProfitIrr >= 0 ? 'سود خالص' : 'زیان عملیاتی' },
        ];
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'سرفصل مالی', key: 'item', width: 32 },
            { header: `مبلغ (${currLabel})`, key: 'value', width: 22 },
            { header: 'توضیحات', key: 'note', width: 30 },
          ],
          rows,
          summaryFa: `سود خالص دوره: ${formatIrrDisplay(financialTotals.netProfitIrr, displayCurrency)}`,
        };
      }
      case 'SALES': {
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'شماره فاکتور', key: 'invoiceNumber', width: 16 },
            { header: 'مشتری', key: 'customer', width: 26 },
            { header: 'تاریخ', key: 'date', width: 14 },
            { header: `مبلغ کل (${currLabel})`, key: 'total', width: 20 },
            { header: `دریافتی (${currLabel})`, key: 'paid', width: 20 },
            { header: `مانده (${currLabel})`, key: 'remaining', width: 20 },
            { header: `سود ناخالص (${currLabel})`, key: 'profit', width: 20 },
          ],
          rows: filteredSales.map((inv) => ({
            invoiceNumber: inv.invoiceNumber,
            customer: inv.customerTitleFa,
            date: inv.dateJalali,
            total: fmt(inv.totalInvoiceAmountIrr),
            paid: fmt(inv.paidAmountIrr),
            remaining: fmt(inv.remainingBalanceIrr),
            profit: fmt(inv.totalInvoiceAmountIrr - inv.totalCogsIrr),
          })),
          summaryFa: `جمع فروش فیلترشده: ${formatIrrDisplay(filteredSales.reduce((s, i) => s + i.totalInvoiceAmountIrr, 0), displayCurrency)}`,
        };
      }
      case 'PURCHASES': {
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'شماره فاکتور', key: 'invoiceNumber', width: 16 },
            { header: 'تأمین‌کننده', key: 'supplier', width: 26 },
            { header: 'تاریخ', key: 'date', width: 14 },
            { header: `بهای پایه و مالیات (${currLabel})`, key: 'payable', width: 22 },
            { header: `بهای تمام‌شده انبار (${currLabel})`, key: 'valuation', width: 22 },
            { header: `پرداخت‌شده (${currLabel})`, key: 'paid', width: 20 },
            { header: `مانده بدهی (${currLabel})`, key: 'debt', width: 20 },
          ],
          rows: filteredPurchases.map((inv) => ({
            invoiceNumber: inv.invoiceNumber,
            supplier: inv.supplierTitleFa,
            date: inv.dateJalali,
            payable: fmt(inv.totalInvoicePayableToSupplierIrr),
            valuation: fmt(inv.totalInventoryValuationIrr),
            paid: fmt(inv.paidAmountIrr),
            debt: fmt(inv.remainingDebtIrr),
          })),
          summaryFa: `جمع بدهی مانده به تأمین‌کنندگان: ${formatIrrDisplay(filteredPurchases.reduce((s, i) => s + i.remainingDebtIrr, 0), displayCurrency)}`,
        };
      }
      case 'INVENTORY': {
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'کد کالا', key: 'code', width: 14 },
            { header: 'نام کالا', key: 'title', width: 28 },
            { header: 'مدل / دسته', key: 'category', width: 20 },
            { header: 'موجودی', key: 'stock', width: 12 },
            { header: 'نقطه سفارش', key: 'minStock', width: 12 },
            { header: `قیمت خرید (${currLabel})`, key: 'buy', width: 18 },
            { header: `ارزش کل انبار (${currLabel})`, key: 'valuation', width: 22 },
          ],
          rows: filteredItems.map((itm) => {
            const stock = Number(itm.totalStock ?? itm.inventoryOnHand ?? 0);
            return {
              code: itm.itemCode,
              title: itm.titleFa,
              category: itm.categoryNameFa || itm.model || '-',
              stock,
              minStock: itm.minStockAlert,
              buy: fmt(itm.purchasePriceIrr),
              valuation: fmt(stock * Number(itm.purchasePriceIrr || 0)),
            };
          }),
          summaryFa: `ارزش کل موجودی: ${formatIrrDisplay(financialTotals.inventoryValuationIrr, displayCurrency)}`,
        };
      }
      case 'PARTIES': {
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'کد', key: 'code', width: 12 },
            { header: 'نام شخص / شرکت', key: 'name', width: 26 },
            { header: 'نوع', key: 'type', width: 14 },
            { header: 'تلفن', key: 'mobile', width: 16 },
            { header: `مانده (${currLabel})`, key: 'balance', width: 20 },
            { header: 'وضعیت حساب', key: 'status', width: 20 },
          ],
          rows: filteredParties.map((p) => {
            const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
            return {
              code: p.partyCode,
              name: p.fullName,
              type:
                p.primaryType === 'CUSTOMER'
                  ? 'مشتری'
                  : p.primaryType === 'SUPPLIER'
                  ? 'تأمین‌کننده'
                  : p.primaryType === 'INSTALLER'
                  ? 'نصاب'
                  : 'سایر',
              mobile: p.mobile || '-',
              balance: fmt(Math.abs(bal)),
              status: bal > 0 ? 'بستانکار (طلبکار از ما)' : bal < 0 ? 'بدهکار (بدهکار به ما)' : 'بی‌حساب',
            };
          }),
          summaryFa: `مطالبات از بدهکاران: ${formatIrrDisplay(financialTotals.receivablesIrr, displayCurrency)} | بدهی به بستانکاران: ${formatIrrDisplay(financialTotals.payablesIrr, displayCurrency)}`,
        };
      }
      case 'TREASURY': {
        const rows = [
          ...bankAccounts.map((b) => ({
            kind: 'حساب بانکی',
            title: b.bankNameFa,
            ref: b.accountNumber,
            due: '-',
            amount: fmt(b.balanceIrr),
            status: b.status === 'ACTIVE' ? 'فعال' : 'غیرفعال',
          })),
          ...cashBoxes.map((c) => ({
            kind: 'صندوق نقدی',
            title: c.titleFa,
            ref: c.boxCode,
            due: '-',
            amount: fmt(c.balanceIrr),
            status: c.status === 'ACTIVE' ? 'فعال' : 'غیرفعال',
          })),
          ...cheques.map((ch) => ({
            kind: ch.chequeType === 'INBOUND' ? 'چک دریافتی' : 'چک پرداختی',
            title: `${ch.partyNameFa} (${ch.bankNameFa})`,
            ref: ch.chequeNumber,
            due: ch.dueDateJalali,
            amount: fmt(ch.amountIrr),
            status: ch.status,
          })),
        ];
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'نوع', key: 'kind', width: 16 },
            { header: 'شرح / طرف حساب', key: 'title', width: 28 },
            { header: 'شماره حساب / چک', key: 'ref', width: 18 },
            { header: 'سررسید', key: 'due', width: 14 },
            { header: `مبلغ (${currLabel})`, key: 'amount', width: 20 },
            { header: 'وضعیت', key: 'status', width: 14 },
          ],
          rows,
          summaryFa: `مجموع نقد و بانک: ${formatIrrDisplay(financialTotals.totalLiquidityIrr, displayCurrency)}`,
        };
      }
      case 'EXPENSES_INCOMES': {
        const rows = [
          ...operationalExpenses.map((e) => ({
            kind: 'هزینه',
            code: e.expenseCode,
            category: e.categoryFa,
            title: e.titleFa,
            date: e.dateJalali,
            amount: fmt(e.amountIrr),
          })),
          ...operationalIncomes.map((i) => ({
            kind: 'درآمد',
            code: i.incomeCode,
            category: i.categoryFa,
            title: i.titleFa,
            date: i.dateJalali,
            amount: fmt(i.amountIrr),
          })),
        ];
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'نوع', key: 'kind', width: 10 },
            { header: 'کد', key: 'code', width: 14 },
            { header: 'دسته‌بندی', key: 'category', width: 18 },
            { header: 'شرح', key: 'title', width: 28 },
            { header: 'تاریخ', key: 'date', width: 14 },
            { header: `مبلغ (${currLabel})`, key: 'amount', width: 20 },
          ],
          rows,
          summaryFa: `جمع هزینه‌ها: ${formatIrrDisplay(financialTotals.operatingExpenseIrr, displayCurrency)} | جمع درآمدها: ${formatIrrDisplay(financialTotals.otherIncomeIrr, displayCurrency)}`,
        };
      }
      case 'PROJECTS_ACCOUNTING': {
        const rows = [
          ...accountingDocuments.map((d) => ({
            kind: 'سند حسابداری',
            code: d.docNumber,
            title: d.descriptionFa,
            date: d.dateJalali,
            amount: fmt(d.totalDebitIrr),
            status: d.status,
          })),
          ...projects.map((p) => ({
            kind: 'پروژه نصب',
            code: p.projectCode,
            title: p.titleFa,
            date: p.startDateJalali || '-',
            amount: fmt(p.contractAmountIrr),
            status: p.status,
          })),
        ];
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'نوع', key: 'kind', width: 16 },
            { header: 'شماره / کد', key: 'code', width: 16 },
            { header: 'شرح', key: 'title', width: 32 },
            { header: 'تاریخ', key: 'date', width: 14 },
            { header: `مبلغ (${currLabel})`, key: 'amount', width: 20 },
            { header: 'وضعیت', key: 'status', width: 14 },
          ],
          rows,
          summaryFa: `تعداد اسناد حسابداری: ${accountingDocuments.length} | پروژه‌ها: ${projects.length}`,
        };
      }
      case 'DEAD_STOCK_PROFIT': {
        const today = getTodayJalali();
        const lastSale = new Map<number, string>();
        for (const inv of salesInvoices) {
          if (inv.status === 'CANCELLED') continue;
          for (const l of inv.lines || []) {
            if (!l.itemId || l.itemId <= 0 || l.isService) continue;
            const prev = lastSale.get(l.itemId);
            if (!prev || (inv.dateJalali && inv.dateJalali > prev)) {
              lastSale.set(l.itemId, inv.dateJalali || '');
            }
          }
        }
        const rows = items
          .filter((it) => Number(it.totalStock ?? it.inventoryOnHand ?? 0) > 0)
          .map((it) => {
            const stock = Number(it.totalStock ?? it.inventoryOnHand ?? 0);
            const lastDate = lastSale.get(it.id) || null;
            const idleDays = lastDate ? diffJalaliDays(lastDate, today) : null;
            return {
              code: it.itemCode,
              title: it.titleFa,
              brand: it.brandName || '—',
              category: it.categoryNameFa || '—',
              stock,
              lastSale: lastDate || 'فروش نداشته',
              idleDays: idleDays !== null ? `${idleDays} روز` : 'بدون گردش',
              capital: fmt(stock * Number(it.purchasePriceIrr || 0)),
            };
          });
        return {
          title: currentMeta.titleFa,
          columns: [
            { header: 'کد کالا', key: 'code', width: 14 },
            { header: 'نام کالا', key: 'title', width: 28 },
            { header: 'برند', key: 'brand', width: 16 },
            { header: 'دسته‌بندی', key: 'category', width: 18 },
            { header: 'موجودی', key: 'stock', width: 10 },
            { header: 'آخرین فروش', key: 'lastSale', width: 14 },
            { header: 'مدت رکود', key: 'idleDays', width: 14 },
            { header: `سرمایه بلوکه (${currLabel})`, key: 'capital', width: 20 },
          ],
          rows,
          summaryFa: `تعداد اقلام دارای موجودی بررسی‌شده: ${rows.length}`,
        };
      }
    }
  };

  const ActiveIcon = currentMeta.icon;

  return (
    <div className="space-y-5 dir-rtl text-right">
      {/* Header Toolbar */}
      <Card
        variant="default"
        padding="md"
        className="border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              مرکز گزارش‌های جامع مهرگان
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              مشاهده تفکیکی گزارش‌های فروش، خرید، انبار، اشخاص، خزانه و سود و زیان · واحد نمایش: {currLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigateTab(currentMeta.sourceTab)}
            leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
            className="whitespace-nowrap shrink-0"
          >
            {currentMeta.sourceTabLabelFa}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const exp = buildExportDataset();
              exportToPdf(exp.title, exp.columns, exp.rows, {
                docNumber: `REP-${Date.now().toString().slice(-6)}`,
                summaryFa: exp.summaryFa,
              });
            }}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="whitespace-nowrap shrink-0"
          >
            چاپ / PDF
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              const exp = buildExportDataset();
              exportToExcel(`گزارش_${activeCategory}`, exp.title, exp.columns, exp.rows);
            }}
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            className="whitespace-nowrap shrink-0"
          >
            خروجی Excel
          </Button>
        </div>
      </Card>

      {/* Main Layout: Right-hand Categorized Report List + Main Report Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Menu of Important Reports (Desktop & Mobile Quick Switcher) */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-3 space-y-1.5">
          <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-black text-slate-900 dark:text-white">
              فهرست گزارش‌های مهم
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {REPORT_CATEGORIES.length} بخش
            </span>
          </div>

          <div className="space-y-1 pt-1">
            {REPORT_CATEGORIES.map((cat) => {
              const CatIcon = cat.icon;
              const isSelected = activeCategory === cat.key;
              if (
                cat.key === 'PROJECTS_ACCOUNTING' &&
                !enableInstallationServices &&
                accountingDocuments.length === 0 &&
                fixedAssets.length === 0
              ) {
                return null;
              }

              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => onSelectCategory(cat.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer text-right ${
                    isSelected
                      ? 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 font-extrabold border border-cyan-200 dark:border-cyan-800/70'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CatIcon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{cat.shortTitleFa}</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {categoryCounts[cat.key].toLocaleString('fa-IR')}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Report Content */}
        <div className="lg:col-span-9 space-y-4 min-w-0">
          {/* Search & Date Filter Strip */}
          <Card
            variant="default"
            padding="md"
            className="border-slate-200/90 dark:border-slate-800 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ActiveIcon className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    {currentMeta.titleFa}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {currentMeta.descriptionFa}
                  </p>
                </div>
              </div>
            </div>

            {activeCategory !== 'DEAD_STOCK_PROFIT' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در نام، کد، شماره فاکتور..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  dir="ltr"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  placeholder="از تاریخ (مثلاً 1405/01/01)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="تا تاریخ (مثلاً 1405/12/29)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
                {(searchQuery || startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    پاک کردن
                  </button>
                )}
              </div>
            </div>
            )}
          </Card>

          {/* Optional Collapsible KPI Summary Cards (Hidden by default) */}
          <CollapsibleReportSummary
            label="خلاصه گزارش"
            subtitleFa="نمایش کارت‌های شاخص آماری این گزارش"
          >
            {activeCategory === 'PROFIT_LOSS' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <StatCard
                  title="فروش خالص دوره"
                  value={irrToDisplayAmount(financialTotals.netSalesIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  icon={<ShoppingCart className="w-5 h-5" />}
                  color="blue"
                />
                <StatCard
                  title="سود ناخالص فروش"
                  value={irrToDisplayAmount(financialTotals.grossProfitIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  icon={<TrendingUp className="w-5 h-5" />}
                  color="emerald"
                />
                <StatCard
                  title="هزینه‌های جاری دوره"
                  value={irrToDisplayAmount(financialTotals.operatingExpenseIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  icon={<Receipt className="w-5 h-5" />}
                  color="amber"
                />
                <StatCard
                  title="سود (زیان) خالص"
                  value={irrToDisplayAmount(financialTotals.netProfitIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  icon={<BarChart3 className="w-5 h-5" />}
                  color={financialTotals.netProfitIrr >= 0 ? 'emerald' : 'rose'}
                />
              </div>
            )}

            {activeCategory === 'SALES' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="جمع فروش فیلترشده"
                  value={irrToDisplayAmount(filteredSales.reduce((s, i) => s + i.totalInvoiceAmountIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="blue"
                  subtitle={`${filteredSales.length.toLocaleString('fa-IR')} فاکتور`}
                />
                <StatCard
                  title="دریافتی از مشتریان"
                  value={irrToDisplayAmount(filteredSales.reduce((s, i) => s + i.paidAmountIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
                <StatCard
                  title="مانده مطالبات فروش"
                  value={irrToDisplayAmount(filteredSales.reduce((s, i) => s + i.remainingBalanceIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="rose"
                />
              </div>
            )}

            {activeCategory === 'PURCHASES' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="جمع خریدهای دوره"
                  value={irrToDisplayAmount(filteredPurchases.reduce((s, i) => s + i.totalInvoicePayableToSupplierIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="purple"
                  subtitle={`${filteredPurchases.length.toLocaleString('fa-IR')} فاکتور`}
                />
                <StatCard
                  title="پرداخت‌شده به تأمین"
                  value={irrToDisplayAmount(filteredPurchases.reduce((s, i) => s + i.paidAmountIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
                <StatCard
                  title="مانده بدهی خرید"
                  value={irrToDisplayAmount(filteredPurchases.reduce((s, i) => s + i.remainingDebtIrr, 0), displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="amber"
                />
              </div>
            )}

            {activeCategory === 'INVENTORY' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="تعداد کل اقلام"
                  value={filteredItems.length.toLocaleString('fa-IR')}
                  unit="کالا"
                  color="blue"
                />
                <StatCard
                  title="ارزش موجودی کل"
                  value={irrToDisplayAmount(financialTotals.inventoryValuationIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
                <StatCard
                  title="اقلام زیر نقطه سفارش"
                  value={items.filter((i) => Number(i.totalStock ?? i.inventoryOnHand ?? 0) <= Number(i.minStockAlert || 0)).length.toLocaleString('fa-IR')}
                  unit="قلم"
                  color="amber"
                />
              </div>
            )}

            {activeCategory === 'PARTIES' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="کل طرف‌های تجاری"
                  value={filteredParties.length.toLocaleString('fa-IR')}
                  unit="شخص"
                  color="blue"
                />
                <StatCard
                  title="جمع مطالبات (بدهکار به ما)"
                  value={irrToDisplayAmount(financialTotals.receivablesIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="rose"
                />
                <StatCard
                  title="جمع بدهی ما (بستانکار از ما)"
                  value={irrToDisplayAmount(financialTotals.payablesIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
              </div>
            )}

            {activeCategory === 'TREASURY' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="کل نقدینگی بانک و صندوق"
                  value={irrToDisplayAmount(financialTotals.totalLiquidityIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
                <StatCard
                  title="موجودی بانک‌ها"
                  value={irrToDisplayAmount(financialTotals.totalBankIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="blue"
                />
                <StatCard
                  title="موجودی صندوق‌ها"
                  value={irrToDisplayAmount(financialTotals.totalCashIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="cyan"
                />
              </div>
            )}

            {activeCategory === 'EXPENSES_INCOMES' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="جمع هزینه‌ها"
                  value={irrToDisplayAmount(financialTotals.operatingExpenseIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="rose"
                />
                <StatCard
                  title="جمع درآمدهای متفرقه"
                  value={irrToDisplayAmount(financialTotals.otherIncomeIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="emerald"
                />
                <StatCard
                  title="تراز خالص"
                  value={irrToDisplayAmount(financialTotals.otherIncomeIrr - financialTotals.operatingExpenseIrr, displayCurrency).toLocaleString('fa-IR')}
                  unit={currLabel}
                  color="blue"
                />
              </div>
            )}

            {activeCategory === 'PROJECTS_ACCOUNTING' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <StatCard
                  title="اسناد حسابداری"
                  value={accountingDocuments.length.toLocaleString('fa-IR')}
                  unit="سند"
                  color="purple"
                />
                <StatCard
                  title="پروژه‌های نصب و فنی"
                  value={projects.length.toLocaleString('fa-IR')}
                  unit="پروژه"
                  color="cyan"
                />
                <StatCard
                  title="دارایی‌های ثابت"
                  value={fixedAssets.length.toLocaleString('fa-IR')}
                  unit="دارایی"
                  color="blue"
                />
              </div>
            )}
          </CollapsibleReportSummary>

          {/* Report Table Area */}
          <Card variant="default" padding="none" className="border-slate-200/90 dark:border-slate-800 overflow-hidden">
            {/* Sub-filter bar where relevant */}
            {activeCategory === 'PARTIES' && (
              <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">تفکیک وضعیت حساب:</span>
                {(['ALL', 'DEBTOR', 'CREDITOR'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPartyFilter(mode)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                      partyFilter === mode
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mode === 'ALL' ? 'همه اشخاص' : mode === 'DEBTOR' ? 'بدهکاران به ما' : 'بستانکاران از ما'}
                  </button>
                ))}
              </div>
            )}

            {activeCategory === 'INVENTORY' && (
              <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">وضعیت موجودی:</span>
                {(['ALL', 'LOW_STOCK', 'IN_STOCK'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setInventoryFilter(mode)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                      inventoryFilter === mode
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mode === 'ALL' ? 'همه کالاها' : mode === 'LOW_STOCK' ? 'کسری / زیر نقطه سفارش' : 'دارای موجودی'}
                  </button>
                ))}
              </div>
            )}

            {/* 1. PROFIT_LOSS */}
            {activeCategory === 'PROFIT_LOSS' && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-3.5">ردیف سود و زیان و وضعیت مالی</th>
                        <th className="p-3.5">جزئیات</th>
                        <th className="p-3.5 text-left">مبلغ ({currLabel})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      <tr>
                        <td className="p-3.5 font-bold text-slate-900 dark:text-white">فروش کل دوره</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">
                          {salesInvoices.filter((i) => i.status !== 'CANCELLED').length.toLocaleString('fa-IR')} فاکتور فروش
                        </td>
                        <td className="p-3.5 text-left font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {formatIrrDisplay(financialTotals.totalSalesIrr, displayCurrency)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-medium text-slate-700 dark:text-slate-300">کسر می‌شود: برگشت از فروش</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">
                          {salesReturns.length.toLocaleString('fa-IR')} سند مرجوعی
                        </td>
                        <td className="p-3.5 text-left font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          ({formatIrrDisplay(financialTotals.totalSalesReturnsIrr, displayCurrency)})
                        </td>
                      </tr>
                      <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                        <td className="p-3.5 font-black text-slate-900 dark:text-white">فروش خالص</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">مجموع فروش پس از کسر مرجوعی</td>
                        <td className="p-3.5 text-left font-mono tabular-nums font-black text-blue-700 dark:text-blue-400">
                          {formatIrrDisplay(financialTotals.netSalesIrr, displayCurrency)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-medium text-slate-700 dark:text-slate-300">کسر می‌شود: بهای تمام‌شده کالای فروش‌رفته</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">بهای خروج انبار (COGS)</td>
                        <td className="p-3.5 text-left font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          ({formatIrrDisplay(financialTotals.totalCogsIrr, displayCurrency)})
                        </td>
                      </tr>
                      <tr className="bg-emerald-50/50 dark:bg-emerald-950/20">
                        <td className="p-3.5 font-black text-emerald-900 dark:text-emerald-300">سود ناخالص فروش</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">حاشیه سود ناخالص تجاری</td>
                        <td className="p-3.5 text-left font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-400">
                          {formatIrrDisplay(financialTotals.grossProfitIrr, displayCurrency)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-medium text-slate-700 dark:text-slate-300">به علاوه: درآمدهای متفرقه و عملیاتی</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">{operationalIncomes.length.toLocaleString('fa-IR')} مورد</td>
                        <td className="p-3.5 text-left font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatIrrDisplay(financialTotals.otherIncomeIrr, displayCurrency)}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-medium text-slate-700 dark:text-slate-300">کسر می‌شود: هزینه‌های جاری و عملیاتی</td>
                        <td className="p-3.5 text-slate-500 dark:text-slate-400">{operationalExpenses.length.toLocaleString('fa-IR')} مورد</td>
                        <td className="p-3.5 text-left font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          ({formatIrrDisplay(financialTotals.operatingExpenseIrr, displayCurrency)})
                        </td>
                      </tr>
                      <tr className="bg-slate-900 text-white">
                        <td className="p-4 font-black text-sm">سود (زیان) خالص دوره</td>
                        <td className="p-4 text-slate-300">جمع‌بندی نهایی عملکرد مالی</td>
                        <td className="p-4 text-left font-mono tabular-nums font-black text-sm text-emerald-400">
                          {formatIrrDisplay(financialTotals.netProfitIrr, displayCurrency)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Balance snapshot rows */}
                <div className="p-4 bg-slate-50/70 dark:bg-slate-950/50 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">نقدینگی بانک و صندوق</span>
                    <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white mt-1 block">
                      {formatIrrDisplay(financialTotals.totalLiquidityIrr, displayCurrency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">ارزش موجودی انبار</span>
                    <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white mt-1 block">
                      {formatIrrDisplay(financialTotals.inventoryValuationIrr, displayCurrency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">مطالبات از مشتریان</span>
                    <span className="font-mono tabular-nums font-black text-rose-600 dark:text-rose-400 mt-1 block">
                      {formatIrrDisplay(financialTotals.receivablesIrr, displayCurrency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">بدهی به تأمین‌کنندگان</span>
                    <span className="font-mono tabular-nums font-black text-amber-600 dark:text-amber-400 mt-1 block">
                      {formatIrrDisplay(financialTotals.supplierPayablesIrr, displayCurrency)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 2. SALES */}
            {activeCategory === 'SALES' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">شماره فاکتور</th>
                      <th className="p-3">مشتری</th>
                      <th className="p-3 text-center">تاریخ</th>
                      <th className="p-3 text-left">مبلغ کل ({currLabel})</th>
                      <th className="p-3 text-left">دریافتی ({currLabel})</th>
                      <th className="p-3 text-left">مانده ({currLabel})</th>
                      <th className="p-3 text-left">سود ناخالص ({currLabel})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filteredSales.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          فاکتور فروشی در این بازه و فیلتر یافت نشد.
                        </td>
                      </tr>
                    ) : (
                      filteredSales.map((inv, idx) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="p-3 text-center font-mono tabular-nums text-slate-400">{idx + 1}</td>
                          <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{inv.invoiceNumber}</td>
                          <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{inv.customerTitleFa}</td>
                          <td className="p-3 text-center font-mono tabular-nums text-slate-500">{inv.dateJalali}</td>
                          <td className="p-3 text-left font-mono tabular-nums font-bold">
                            {irrToDisplayAmount(inv.totalInvoiceAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {irrToDisplayAmount(inv.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums text-rose-600 dark:text-rose-400">
                            {irrToDisplayAmount(inv.remainingBalanceIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                            {irrToDisplayAmount(inv.totalInvoiceAmountIrr - inv.totalCogsIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. PURCHASES */}
            {activeCategory === 'PURCHASES' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">شماره فاکتور</th>
                      <th className="p-3">تأمین‌کننده</th>
                      <th className="p-3 text-center">تاریخ</th>
                      <th className="p-3 text-left">بهای خرید ({currLabel})</th>
                      <th className="p-3 text-left">بهای تمام‌شده انبار ({currLabel})</th>
                      <th className="p-3 text-left">پرداختی ({currLabel})</th>
                      <th className="p-3 text-left">مانده بدهی ({currLabel})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filteredPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          فاکتور خریدی در این بازه و فیلتر یافت نشد.
                        </td>
                      </tr>
                    ) : (
                      filteredPurchases.map((inv, idx) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="p-3 text-center font-mono tabular-nums text-slate-400">{idx + 1}</td>
                          <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{inv.invoiceNumber}</td>
                          <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{inv.supplierTitleFa}</td>
                          <td className="p-3 text-center font-mono tabular-nums text-slate-500">{inv.dateJalali}</td>
                          <td className="p-3 text-left font-mono tabular-nums font-bold">
                            {irrToDisplayAmount(inv.totalInvoicePayableToSupplierIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                            {irrToDisplayAmount(inv.totalInventoryValuationIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {irrToDisplayAmount(inv.paidAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-3 text-left font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                            {irrToDisplayAmount(inv.remainingDebtIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 4. INVENTORY */}
            {activeCategory === 'INVENTORY' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">کد کالا</th>
                      <th className="p-3">نام و مدل کالا</th>
                      <th className="p-3 text-center">موجودی</th>
                      <th className="p-3 text-center">نقطه سفارش</th>
                      <th className="p-3 text-left">قیمت خرید ({currLabel})</th>
                      <th className="p-3 text-left">قیمت فروش ({currLabel})</th>
                      <th className="p-3 text-left">ارزش موجودی ({currLabel})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filteredItems.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          کالایی مطابق فیلتر یافت نشد.
                        </td>
                      </tr>
                    ) : (
                      filteredItems.map((itm, idx) => {
                        const stock = Number(itm.totalStock ?? itm.inventoryOnHand ?? 0);
                        const isLow = stock <= Number(itm.minStockAlert || 0);
                        return (
                          <tr key={itm.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 text-center font-mono tabular-nums text-slate-400">{idx + 1}</td>
                            <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{itm.itemCode}</td>
                            <td className="p-3">
                              <div className="font-bold text-slate-900 dark:text-white">{itm.titleFa}</div>
                              <div className="text-[11px] text-slate-500">
                                {itm.categoryNameFa || 'عمومی'} · {itm.model || '-'}
                              </div>
                            </td>
                            <td
                              className={`p-3 text-center font-mono tabular-nums font-black ${
                                isLow ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {stock.toLocaleString('fa-IR')} {itm.unitNameFa || 'عدد'}
                            </td>
                            <td className="p-3 text-center font-mono tabular-nums text-slate-500">
                              {Number(itm.minStockAlert || 0).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-left font-mono tabular-nums">
                              {irrToDisplayAmount(itm.purchasePriceIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-left font-mono tabular-nums">
                              {irrToDisplayAmount(itm.salePriceIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-left font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                              {irrToDisplayAmount(stock * Number(itm.purchasePriceIrr || 0), displayCurrency).toLocaleString('fa-IR')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 5. PARTIES */}
            {activeCategory === 'PARTIES' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">کد</th>
                      <th className="p-3">نام شخص / شرکت</th>
                      <th className="p-3">نوع</th>
                      <th className="p-3">تلفن</th>
                      <th className="p-3 text-left">مانده حساب ({currLabel})</th>
                      <th className="p-3 text-center">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filteredParties.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400">
                          شخصی مطابق فیلتر یافت نشد.
                        </td>
                      </tr>
                    ) : (
                      filteredParties.map((p, idx) => {
                        const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 text-center font-mono tabular-nums text-slate-400">{idx + 1}</td>
                            <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{p.partyCode}</td>
                            <td className="p-3 font-bold text-slate-900 dark:text-white">
                              {p.fullName}
                              {p.companyTitle && <span className="text-slate-500 font-normal mr-1">· {p.companyTitle}</span>}
                            </td>
                            <td className="p-3 text-slate-600 dark:text-slate-300">
                              {p.primaryType === 'CUSTOMER'
                                ? 'مشتری'
                                : p.primaryType === 'SUPPLIER'
                                ? 'تأمین‌کننده'
                                : p.primaryType === 'INSTALLER'
                                ? 'نصاب'
                                : 'سایر'}
                            </td>
                            <td className="p-3 font-mono tabular-nums text-slate-500">{p.mobile || '-'}</td>
                            <td
                              className={`p-3 text-left font-mono tabular-nums font-black ${
                                bal < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : bal > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {irrToDisplayAmount(Math.abs(bal), displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300 font-semibold">
                              {bal < 0 ? 'بدهکار به ما' : bal > 0 ? 'بستانکار از ما' : 'بی‌حساب'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 6. TREASURY */}
            {activeCategory === 'TREASURY' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-3">نوع منبع مالی / سند</th>
                        <th className="p-3">عنوان / بانک / طرف حساب</th>
                        <th className="p-3">شماره حساب یا چک</th>
                        <th className="p-3 text-center">سررسید</th>
                        <th className="p-3 text-left">مبلغ / موجودی ({currLabel})</th>
                        <th className="p-3 text-center">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {bankAccounts
                        .filter((b) => matchesText(b.bankNameFa, b.accountNumber, b.accountCode))
                        .map((b) => (
                          <tr key={`bank-${b.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 font-bold text-blue-700 dark:text-blue-400">حساب بانکی</td>
                            <td className="p-3 font-bold text-slate-900 dark:text-white">{b.bankNameFa}</td>
                            <td className="p-3 font-mono tabular-nums text-slate-500">{b.accountNumber}</td>
                            <td className="p-3 text-center text-slate-400">-</td>
                            <td className="p-3 text-left font-mono tabular-nums font-black text-slate-900 dark:text-white">
                              {irrToDisplayAmount(b.balanceIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300">
                              {b.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                            </td>
                          </tr>
                        ))}
                      {cashBoxes
                        .filter((c) => matchesText(c.titleFa, c.boxCode))
                        .map((c) => (
                          <tr key={`cash-${c.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 font-bold text-emerald-700 dark:text-emerald-400">صندوق نقدی</td>
                            <td className="p-3 font-bold text-slate-900 dark:text-white">{c.titleFa}</td>
                            <td className="p-3 font-mono tabular-nums text-slate-500">{c.boxCode}</td>
                            <td className="p-3 text-center text-slate-400">-</td>
                            <td className="p-3 text-left font-mono tabular-nums font-black text-slate-900 dark:text-white">
                              {irrToDisplayAmount(c.balanceIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300">
                              {c.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
                            </td>
                          </tr>
                        ))}
                      {cheques
                        .filter((ch) => matchesDateRange(ch.dueDateJalali) && matchesText(ch.chequeNumber, ch.partyNameFa, ch.bankNameFa))
                        .map((ch) => (
                          <tr key={`chq-${ch.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 font-bold text-amber-700 dark:text-amber-400">
                              {ch.chequeType === 'INBOUND' ? 'چک دریافتی' : 'چک پرداختی'}
                            </td>
                            <td className="p-3 font-bold text-slate-900 dark:text-white">
                              {ch.partyNameFa} · {ch.bankNameFa}
                            </td>
                            <td className="p-3 font-mono tabular-nums text-slate-500">{ch.chequeNumber}</td>
                            <td className="p-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {ch.dueDateJalali}
                            </td>
                            <td className="p-3 text-left font-mono tabular-nums font-bold">
                              {irrToDisplayAmount(ch.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300">
                              {ch.status === 'IN_HAND'
                                ? 'نزد صندوق'
                                : ch.status === 'DEPOSITED'
                                ? 'واگذارشده به بانک'
                                : ch.status === 'CLEARED'
                                ? 'وصول / پاس شده'
                                : ch.status === 'BOUNCED'
                                ? 'برگشتی'
                                : 'لغوشده'}
                            </td>
                          </tr>
                        ))}
                      {installments
                        .filter((ins) => matchesDateRange(ins.dueDateJalali) && matchesText(ins.installmentCode, ins.titleFa, ins.partyNameFa))
                        .map((ins) => (
                          <tr key={`ins-${ins.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3 font-bold text-purple-700 dark:text-purple-400">قسط</td>
                            <td className="p-3 font-bold text-slate-900 dark:text-white">
                              {ins.partyNameFa} · {ins.titleFa}
                            </td>
                            <td className="p-3 font-mono tabular-nums text-slate-500">{ins.installmentCode}</td>
                            <td className="p-3 text-center font-mono tabular-nums">{ins.dueDateJalali}</td>
                            <td className="p-3 text-left font-mono tabular-nums font-bold">
                              {irrToDisplayAmount(ins.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300">
                              {ins.status === 'PAID' ? 'پرداخت‌شده' : ins.status === 'OVERDUE' ? 'معوق' : 'در انتظار'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 7. EXPENSES & INCOMES */}
            {activeCategory === 'EXPENSES_INCOMES' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3">نوع</th>
                      <th className="p-3">کد</th>
                      <th className="p-3">دسته‌بندی</th>
                      <th className="p-3">شرح</th>
                      <th className="p-3 text-center">تاریخ</th>
                      <th className="p-3 text-left">مبلغ ({currLabel})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {operationalExpenses.length === 0 && operationalIncomes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400">
                          هزینه یا درآمد متفرقه‌ای ثبت نشده است.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {operationalExpenses
                          .filter((e) => matchesDateRange(e.dateJalali) && matchesText(e.expenseCode, e.categoryFa, e.titleFa))
                          .map((e) => (
                            <tr key={`exp-${e.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="p-3 font-bold text-rose-600 dark:text-rose-400">هزینه</td>
                              <td className="p-3 font-mono tabular-nums text-slate-500">{e.expenseCode}</td>
                              <td className="p-3 text-slate-600 dark:text-slate-300">{e.categoryFa}</td>
                              <td className="p-3 font-bold text-slate-900 dark:text-white">{e.titleFa}</td>
                              <td className="p-3 text-center font-mono tabular-nums text-slate-500">{e.dateJalali}</td>
                              <td className="p-3 text-left font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                                {irrToDisplayAmount(e.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                              </td>
                            </tr>
                          ))}
                        {operationalIncomes
                          .filter((inc) => matchesDateRange(inc.dateJalali) && matchesText(inc.incomeCode, inc.categoryFa, inc.titleFa))
                          .map((inc) => (
                            <tr key={`inc-${inc.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="p-3 font-bold text-emerald-700 dark:text-emerald-400">درآمد</td>
                              <td className="p-3 font-mono tabular-nums text-slate-500">{inc.incomeCode}</td>
                              <td className="p-3 text-slate-600 dark:text-slate-300">{inc.categoryFa}</td>
                              <td className="p-3 font-bold text-slate-900 dark:text-white">{inc.titleFa}</td>
                              <td className="p-3 text-center font-mono tabular-nums text-slate-500">{inc.dateJalali}</td>
                              <td className="p-3 text-left font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                                {irrToDisplayAmount(inc.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                              </td>
                            </tr>
                          ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 8. PROJECTS & ACCOUNTING */}
            {activeCategory === 'PROJECTS_ACCOUNTING' && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3">نوع رکورد</th>
                      <th className="p-3">شماره / کد</th>
                      <th className="p-3">شرح سند یا پروژه</th>
                      <th className="p-3 text-center">تاریخ</th>
                      <th className="p-3 text-left">مبلغ / گردش ({currLabel})</th>
                      <th className="p-3 text-center">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {accountingDocuments.length === 0 && projects.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400">
                          سند حسابداری یا پروژه‌ای ثبت نشده است.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {accountingDocuments
                          .filter((d) => matchesDateRange(d.dateJalali) && matchesText(d.docNumber, d.descriptionFa, d.referenceNumber))
                          .map((d) => (
                            <tr key={`doc-${d.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="p-3 font-bold text-purple-700 dark:text-purple-400">سند حسابداری</td>
                              <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{d.docNumber}</td>
                              <td className="p-3 text-slate-800 dark:text-slate-200">{d.descriptionFa}</td>
                              <td className="p-3 text-center font-mono tabular-nums text-slate-500">{d.dateJalali}</td>
                              <td className="p-3 text-left font-mono tabular-nums font-bold">
                                {irrToDisplayAmount(d.totalDebitIrr, displayCurrency).toLocaleString('fa-IR')}
                              </td>
                              <td className="p-3 text-center text-slate-600 dark:text-slate-300">
                                {d.status === 'PERMANENT' ? 'قطعی' : d.status === 'APPROVED' ? 'تأییدشده' : 'پیش‌نویس'}
                              </td>
                            </tr>
                          ))}
                        {projects
                          .filter((p) => matchesDateRange(p.startDateJalali) && matchesText(p.projectCode, p.titleFa, p.customerTitleFa))
                          .map((p) => (
                            <tr key={`prj-${p.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="p-3 font-bold text-cyan-700 dark:text-cyan-400">پروژه نصب</td>
                              <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{p.projectCode}</td>
                              <td className="p-3 text-slate-800 dark:text-slate-200">
                                {p.titleFa} {p.customerTitleFa ? `· ${p.customerTitleFa}` : ''}
                              </td>
                              <td className="p-3 text-center font-mono tabular-nums text-slate-500">
                                {p.startDateJalali || '-'}
                              </td>
                              <td className="p-3 text-left font-mono tabular-nums font-bold">
                                {irrToDisplayAmount(p.contractAmountIrr, displayCurrency).toLocaleString('fa-IR')}
                              </td>
                              <td className="p-3 text-center text-slate-600 dark:text-slate-300">{p.status}</td>
                            </tr>
                          ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeCategory === 'DEAD_STOCK_PROFIT' && (
              <div className="p-4">
                <DeadStockProfitabilityReport
                  items={items}
                  salesInvoices={salesInvoices}
                  displayCurrency={displayCurrency}
                />
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
