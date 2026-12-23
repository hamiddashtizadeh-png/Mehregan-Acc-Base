import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Users,
  ShoppingCart,
  Package,
  Wrench,
  BookOpen,
  ChevronLeft,
  CreditCard,
  PlusCircle,
  Wallet,
  BarChart3,
  FilePlus2,
  UserPlus,
  AlertCircle,
  CornerDownLeft,
  Zap,
} from 'lucide-react';
import { FoundationDataResponse } from '../types/foundation';
import { normalizePersianText, format3Digit, parsePersianDigits } from '../utils/agentEngine';
import { getDisplayCurrencyMode, getCurrencyLabel, irrToDisplayAmount } from '../utils/currencyUtils';

export interface CommandPaletteActionPayload {
  tab: string;
  subTab?: string;
  entityId?: number | string;
  partyAction?: {
    action: 'OPEN_LEDGER' | 'SEARCH' | 'OPEN_CREATE' | 'FILTER_BALANCE';
    partyId?: number;
    query?: string;
    balanceFilter?: 'ALL' | 'DEBTORS' | 'CREDITORS' | 'SETTLED';
  };
  salesCommand?: {
    action: 'OPEN_POS';
    customerId?: number;
    customerName?: string;
  };
  openEdit?: {
    target: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'INSTALLATION_JOB' | 'TREASURY_CHEQUE' | 'TREASURY_TX';
    id?: number;
    invoiceNumber?: string;
  };
}

export interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string, entityId?: number | string) => void;
  onExecuteCommand?: (payload: CommandPaletteActionPayload) => void;
  foundationData: FoundationDataResponse | null;
}

type EntityCategory =
  | 'ALL'
  | 'ACTIONS'
  | 'PARTIES'
  | 'INVOICES'
  | 'CHEQUES'
  | 'ITEMS'
  | 'PROJECTS'
  | 'ACCOUNTING';

interface SearchResultItem {
  id: string;
  category: EntityCategory;
  categoryFa: string;
  titleFa: string;
  subtitleFa: string;
  dateOrBadge?: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  payload: CommandPaletteActionPayload;
  secondaryAction?: {
    label: string;
    payload: CommandPaletteActionPayload;
  };
}

const INTENT_STOP_WORDS = new Set([
  'فاکتور',
  'پیش',
  'فروش',
  'خرید',
  'جدید',
  'ثبت',
  'برای',
  'به',
  'مشتری',
  'شخص',
  'گردش',
  'حساب',
  'صورتحساب',
  'مانده',
  'بدهی',
  'طلب',
  'موجودی',
  'قیمت',
  'کالا',
  'چک',
  'چکهای',
  'چک‌های',
  'این',
  'هفته',
  'امروز',
  'باز',
  'نمایش',
  'لیست',
  'فهرست',
  'در',
  'از',
  'با',
]);

function extractSearchKeywords(raw: string): string {
  const norm = normalizePersianText(raw);
  const tokens = norm.split(/\s+/).filter(Boolean);
  const filtered = tokens.filter((t) => !INTENT_STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered.join(' ') : norm;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onExecuteCommand,
  foundationData,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EntityCategory>('ALL');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const displayCurrency = getDisplayCurrencyMode(foundationData?.settings);
  const currLabel = getCurrencyLabel(displayCurrency);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
      setActiveIndex(0);
    } else {
      setQuery('');
      setSelectedCategory('ALL');
      setActiveIndex(0);
    }
  }, [isOpen]);

  // Check RBAC & industry feature flags
  const activeUser = foundationData?.activeUser;
  const isInstaller = Boolean(
    activeUser &&
      (Boolean(activeUser.installerPartyId) ||
        activeUser.assignedRoles?.includes('INSTALLER') ||
        activeUser.jobTitle?.includes('نصاب') ||
        activeUser.jobTitle?.includes('تکنسین'))
  );
  const enableInstallation =
    foundationData?.industryProfile?.features?.enableInstallationServices ?? true;
  const enableAccounting =
    foundationData?.settings?.enableDoubleEntryAccounting !== false;

  const canViewParties = !activeUser?.assignedRoles?.includes('GUEST');
  const canViewInvoices = !isInstaller;
  const canViewTreasury = !isInstaller && !activeUser?.assignedRoles?.includes('GUEST');
  const canViewAccounting =
    enableAccounting && !isInstaller && !activeUser?.assignedRoles?.includes('GUEST');
  const canViewProjects = enableInstallation;
  const canViewItems = true;

  const runPayload = useCallback(
    (payload: CommandPaletteActionPayload) => {
      onClose();
      if (onExecuteCommand) {
        onExecuteCommand(payload);
      } else {
        onNavigate(payload.tab, payload.entityId);
      }
    },
    [onClose, onExecuteCommand, onNavigate]
  );

  // Quick Actions list (always visible when query is empty, filtered when typing)
  const quickActions = useMemo<SearchResultItem[]>(() => {
    const actions: SearchResultItem[] = [];

    if (canViewInvoices) {
      actions.push({
        id: 'act_new_sale',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'ثبت فاکتور فروش جدید',
        subtitleFa: 'باز کردن صندوق فروش سریع (POS) و صدور فاکتور',
        dateOrBadge: 'فروش',
        icon: PlusCircle,
        colorClass:
          'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
        payload: { tab: 'SALES', subTab: 'QUICK_POS' },
      });
      actions.push({
        id: 'act_new_proforma',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'مشاهده و مدیریت پیش‌فاکتورها',
        subtitleFa: 'پیگیری و تبدیل پیش‌فاکتورهای باز به فاکتور فروش',
        dateOrBadge: 'پیش‌فاکتور',
        icon: FilePlus2,
        colorClass:
          'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
        payload: { tab: 'SALES', subTab: 'PROFORMAS' },
      });
      actions.push({
        id: 'act_new_purchase',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'ثبت فاکتور خرید جدید',
        subtitleFa: 'ورود مستقیم به فرم ثبت خرید از تأمین‌کننده',
        dateOrBadge: 'خرید',
        icon: ShoppingCart,
        colorClass:
          'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
        payload: { tab: 'PURCHASES', subTab: 'CREATE_INVOICE' },
      });
    }

    if (canViewTreasury) {
      actions.push({
        id: 'act_treasury_tx',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'ثبت دریافت و پرداخت جدید',
        subtitleFa: 'نقدی، کارتخوان، حواله بانکی یا تسویه حساب اشخاص',
        dateOrBadge: 'خزانه‌داری',
        icon: Wallet,
        colorClass:
          'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
        payload: { tab: 'TREASURY', subTab: 'TRANSACTIONS' },
      });
      actions.push({
        id: 'act_cheques',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'چک‌های دریافتی و پرداختی (این هفته)',
        subtitleFa: 'بررسی سررسید، وضعیت وصول و ثبت چک صیادی',
        dateOrBadge: 'چک',
        icon: CreditCard,
        colorClass:
          'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
        payload: { tab: 'TREASURY', subTab: 'CHEQUES' },
      });
    }

    if (canViewParties) {
      actions.push({
        id: 'act_new_party',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'تعریف شخص / مشتری جدید',
        subtitleFa: 'افزودن مشتری، تأمین‌کننده یا همکار به فهرست اشخاص',
        dateOrBadge: 'اشخاص',
        icon: UserPlus,
        colorClass:
          'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
        payload: { tab: 'PARTIES', partyAction: { action: 'OPEN_CREATE' } },
      });
      actions.push({
        id: 'act_debtors',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'لیست بدهکاران (مطالبات ما)',
        subtitleFa: 'فیلتر سریع اشخاص دارای مانده بدهکار',
        dateOrBadge: 'بدهکاران',
        icon: AlertCircle,
        colorClass:
          'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
        payload: {
          tab: 'PARTIES',
          partyAction: { action: 'FILTER_BALANCE', balanceFilter: 'DEBTORS' },
        },
      });
    }

    if (canViewItems) {
      actions.push({
        id: 'act_inventory',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'کالاها، موجودی و قیمت‌ها',
        subtitleFa: 'مشاهده موجودی انبار و مدیریت لیست کالا و خدمات',
        dateOrBadge: 'انبار',
        icon: Package,
        colorClass:
          'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
        payload: { tab: 'INVENTORY' },
      });
    }

    if (canViewInvoices) {
      actions.push({
        id: 'act_reports',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'گزارش‌ها و سود و زیان',
        subtitleFa: 'ورود به مرکز گزارش‌های مدیریتی و مالی',
        dateOrBadge: 'گزارش',
        icon: BarChart3,
        colorClass:
          'bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
        payload: { tab: 'REPORTS' },
      });
    }

    if (canViewProjects) {
      actions.push({
        id: 'act_installations',
        category: 'ACTIONS',
        categoryFa: 'دستور سریع',
        titleFa: 'پروژه‌ها و اجرت نصب',
        subtitleFa: 'مدیریت سفارش‌های نصب، خدمات فنی و تسویه نصابان',
        dateOrBadge: 'نصب',
        icon: Wrench,
        colorClass:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        payload: { tab: 'INSTALLATION' },
      });
    }

    return actions;
  }, [
    canViewInvoices,
    canViewTreasury,
    canViewParties,
    canViewItems,
    canViewProjects,
  ]);

  // Search indexing & smart intent-aware filtering
  const allResults = useMemo<SearchResultItem[]>(() => {
    const rawQ = query.trim();
    if (!rawQ) return quickActions;
    if (rawQ.length < 2) return quickActions;

    const normQ = normalizePersianText(rawQ);
    const smartQ = extractSearchKeywords(rawQ);
    const digitsQ = parsePersianDigits(rawQ).replace(/[^\d]/g, '');
    const wantsNewInvoice =
      normQ.includes('فاکتور') || normQ.includes('فروش جدید');
    const wantsLedger =
      normQ.includes('گردش') ||
      normQ.includes('صورتحساب') ||
      normQ.includes('مانده');

    const results: SearchResultItem[] = [];

    // 0. Quick Actions matching raw query
    quickActions.forEach((act) => {
      const hay = normalizePersianText(`${act.titleFa} ${act.subtitleFa} ${act.dateOrBadge || ''}`);
      if (hay.includes(normQ) || (normQ.includes('چک') && act.id === 'act_cheques')) {
        results.push(act);
      }
    });

    // 1. Search Parties (also supports smart queries like "فاکتور جدید علیزاده")
    if (canViewParties && foundationData?.parties) {
      foundationData.parties.forEach((p) => {
        const normName = normalizePersianText(p.fullName);
        const normComp = normalizePersianText(p.companyTitle || '');
        const normCode = normalizePersianText(p.partyCode || '');
        const mobile = p.mobile || '';
        const nationalId = p.nationalId || '';

        const match =
          normName.includes(normQ) ||
          normComp.includes(normQ) ||
          normCode.includes(normQ) ||
          (smartQ.length >= 2 && (normName.includes(smartQ) || normComp.includes(smartQ))) ||
          (digitsQ.length >= 3 && mobile.includes(digitsQ)) ||
          (digitsQ.length >= 3 && nationalId.includes(digitsQ));

        if (match) {
          const bal = Number(p.transactionsSummary?.netBalanceIrr || 0);
          const dispBal = irrToDisplayAmount(Math.abs(bal), displayCurrency).toLocaleString('fa-IR');
          const balText =
            bal < 0
              ? `بدهکار: ${dispBal} ${currLabel}`
              : bal > 0
              ? `بستانکار: ${dispBal} ${currLabel}`
              : 'بی‌حساب';

          const defaultPayload: CommandPaletteActionPayload =
            wantsNewInvoice && !wantsLedger && canViewInvoices
              ? {
                  tab: 'SALES',
                  salesCommand: {
                    action: 'OPEN_POS',
                    customerId: p.id,
                    customerName: p.fullName,
                  },
                }
              : {
                  tab: 'PARTIES',
                  entityId: p.id,
                  partyAction: { action: 'OPEN_LEDGER', partyId: p.id },
                };

          results.push({
            id: `party_${p.id}`,
            category: 'PARTIES',
            categoryFa: wantsNewInvoice && !wantsLedger ? 'فاکتور برای مشتری' : 'اشخاص و مشتریان',
            titleFa:
              wantsNewInvoice && !wantsLedger && canViewInvoices
                ? `فاکتور فروش جدید برای «${p.fullName}»`
                : p.fullName,
            subtitleFa: p.companyTitle ? `${p.companyTitle} | ${balText}` : balText,
            dateOrBadge: p.mobile || p.partyCode || 'طرف تجاری',
            icon: wantsNewInvoice && !wantsLedger ? PlusCircle : Users,
            colorClass:
              wantsNewInvoice && !wantsLedger
                ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                : 'badge-primary-theme',
            payload: defaultPayload,
            secondaryAction:
              canViewInvoices && !(wantsNewInvoice && !wantsLedger)
                ? {
                    label: '+ فاکتور جدید',
                    payload: {
                      tab: 'SALES',
                      salesCommand: {
                        action: 'OPEN_POS',
                        customerId: p.id,
                        customerName: p.fullName,
                      },
                    },
                  }
                : undefined,
          });
        }
      });
    }

    // 2. Search Invoices (Sales, Purchases, Proformas)
    if (canViewInvoices) {
      foundationData?.salesInvoices?.forEach((inv) => {
        const normInvNum = normalizePersianText(inv.invoiceNumber || '');
        const normCust = normalizePersianText(inv.customerTitleFa || '');
        const match =
          normInvNum.includes(normQ) ||
          normCust.includes(normQ) ||
          (smartQ.length >= 2 && (normInvNum.includes(smartQ) || normCust.includes(smartQ)));

        if (match) {
          results.push({
            id: `sale_inv_${inv.id}`,
            category: 'INVOICES',
            categoryFa: 'فاکتور فروش',
            titleFa: `فاکتور فروش ${inv.invoiceNumber}`,
            subtitleFa: `مشتری: ${inv.customerTitleFa || 'عمومی'} | مبلغ: ${format3Digit(
              irrToDisplayAmount(Number(inv.totalInvoiceAmountIrr || 0), displayCurrency)
            )} ${currLabel}`,
            dateOrBadge: inv.dateJalali || 'فروش',
            icon: ShoppingCart,
            colorClass:
              'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
            payload: {
              tab: 'SALES',
              entityId: inv.id,
              openEdit: {
                target: 'SALES_INVOICE',
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
              },
            },
          });
        }
      });

      foundationData?.purchaseInvoices?.forEach((inv) => {
        const normInvNum = normalizePersianText(inv.invoiceNumber || '');
        const normSup = normalizePersianText(inv.supplierTitleFa || '');
        const match =
          normInvNum.includes(normQ) ||
          normSup.includes(normQ) ||
          (smartQ.length >= 2 && (normInvNum.includes(smartQ) || normSup.includes(smartQ)));

        if (match) {
          results.push({
            id: `purchase_inv_${inv.id}`,
            category: 'INVOICES',
            categoryFa: 'فاکتور خرید',
            titleFa: `فاکتور خرید ${inv.invoiceNumber}`,
            subtitleFa: `تأمین‌کننده: ${inv.supplierTitleFa || 'عمومی'} | مبلغ: ${format3Digit(
              irrToDisplayAmount(Number(inv.totalInvoicePayableToSupplierIrr || 0), displayCurrency)
            )} ${currLabel}`,
            dateOrBadge: inv.dateJalali || 'خرید',
            icon: ShoppingCart,
            colorClass:
              'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
            payload: {
              tab: 'PURCHASES',
              entityId: inv.id,
              openEdit: {
                target: 'PURCHASE_INVOICE',
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
              },
            },
          });
        }
      });

      foundationData?.salesProformas?.forEach((pro) => {
        const normNum = normalizePersianText(pro.proformaNumber || '');
        const normCust = normalizePersianText(pro.customerTitleFa || '');
        const match =
          normNum.includes(normQ) ||
          normCust.includes(normQ) ||
          (smartQ.length >= 2 && (normNum.includes(smartQ) || normCust.includes(smartQ)));

        if (match) {
          results.push({
            id: `sale_pro_${pro.id}`,
            category: 'INVOICES',
            categoryFa: 'پیش‌فاکتور فروش',
            titleFa: `پیش‌فاکتور ${pro.proformaNumber}`,
            subtitleFa: `مشتری: ${pro.customerTitleFa || 'عمومی'} | مبلغ: ${format3Digit(
              irrToDisplayAmount(Number(pro.totalPayableIrr || 0), displayCurrency)
            )} ${currLabel}`,
            dateOrBadge: 'پیش‌فاکتور',
            icon: FilePlus2,
            colorClass:
              'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
            payload: { tab: 'SALES', subTab: 'PROFORMAS', entityId: pro.id },
          });
        }
      });
    }

    // 3. Search Cheques
    if (canViewTreasury && foundationData?.cheques) {
      const showAllCheques = normQ.includes('چک') && smartQ === normQ;
      foundationData.cheques.forEach((ch) => {
        const normNum = normalizePersianText(ch.chequeNumber || '');
        const normBank = normalizePersianText(ch.bankNameFa || '');
        const normParty = normalizePersianText(ch.partyNameFa || '');
        const match =
          showAllCheques ||
          normNum.includes(normQ) ||
          normBank.includes(normQ) ||
          normParty.includes(normQ) ||
          (smartQ.length >= 2 && (normBank.includes(smartQ) || normParty.includes(smartQ))) ||
          (digitsQ.length >= 3 && (ch.chequeNumber || '').includes(digitsQ));

        if (match) {
          results.push({
            id: `cheque_${ch.id}`,
            category: 'CHEQUES',
            categoryFa: ch.chequeType === 'INBOUND' ? 'چک دریافتی' : 'چک پرداختی',
            titleFa: `چک ${ch.chequeNumber || ''} ${ch.bankNameFa ? `- ${ch.bankNameFa}` : ''}`,
            subtitleFa: `طرف حساب: ${ch.partyNameFa || '—'} | مبلغ: ${format3Digit(
              irrToDisplayAmount(Number(ch.amountIrr || 0), displayCurrency)
            )} ${currLabel}`,
            dateOrBadge: ch.dueDateJalali || 'سررسید',
            icon: CreditCard,
            colorClass:
              'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
            payload: {
              tab: 'TREASURY',
              subTab: 'CHEQUES',
              entityId: ch.id,
              openEdit: { target: 'TREASURY_CHEQUE', id: ch.id },
            },
          });
        }
      });
    }

    // 4. Search Items & Inventory (supports "موجودی دوربین داهوا")
    if (canViewItems && foundationData?.items) {
      foundationData.items.forEach((item) => {
        const normTitle = normalizePersianText(item.titleFa || '');
        const normCode = normalizePersianText(item.itemCode || '');
        const normModel = normalizePersianText(item.model || '');
        const barcode = item.barcode || '';

        const smartMatch =
          smartQ.length >= 2 &&
          smartQ.split(/\s+/).every((tok) => `${normTitle} ${normCode} ${normModel}`.includes(tok));

        const match =
          normTitle.includes(normQ) ||
          normCode.includes(normQ) ||
          normModel.includes(normQ) ||
          smartMatch ||
          (digitsQ.length >= 3 && barcode.includes(digitsQ));

        if (match) {
          results.push({
            id: `item_${item.id}`,
            category: 'ITEMS',
            categoryFa: 'کالاها و خدمات',
            titleFa: item.titleFa,
            subtitleFa: `کد: ${item.itemCode} | موجودی: ${format3Digit(
              item.totalStock || 0
            )} ${item.unitNameFa || 'عدد'}`,
            dateOrBadge: (item.totalStock || 0) > 0 ? 'موجود' : 'کسری موجودی',
            icon: Package,
            colorClass:
              'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
            payload: { tab: 'INVENTORY', entityId: item.id },
          });
        }
      });
    }

    // 5. Search Projects & Installation Jobs
    if (canViewProjects && foundationData?.projects) {
      foundationData.projects.forEach((prj) => {
        if (
          isInstaller &&
          activeUser?.installerPartyId &&
          prj.installerId !== activeUser.installerPartyId
        ) {
          return;
        }
        const normTitle = normalizePersianText(prj.titleFa || '');
        const normNum = normalizePersianText(prj.projectCode || '');
        const normCust = normalizePersianText(prj.customerTitleFa || '');
        const normInst = normalizePersianText(prj.installerTitleFa || '');

        const match =
          normTitle.includes(normQ) ||
          normNum.includes(normQ) ||
          normCust.includes(normQ) ||
          normInst.includes(normQ) ||
          (smartQ.length >= 2 && (normTitle.includes(smartQ) || normCust.includes(smartQ)));

        if (match) {
          results.push({
            id: `project_${prj.id}`,
            category: 'PROJECTS',
            categoryFa: 'پروژه‌ها و نصب',
            titleFa: prj.titleFa,
            subtitleFa: `مشتری: ${prj.customerTitleFa || '-'} | نصاب: ${prj.installerTitleFa || '-'}`,
            dateOrBadge: prj.status || 'پروژه',
            icon: Wrench,
            colorClass:
              'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
            payload: { tab: 'INSTALLATION', entityId: prj.id },
          });
        }
      });
    }

    // 6. Search Accounting Documents
    if (canViewAccounting && foundationData?.accountingDocuments) {
      foundationData.accountingDocuments.forEach((doc) => {
        const normDocNum = normalizePersianText(doc.docNumber || '');
        const normDesc = normalizePersianText(doc.descriptionFa || '');

        const match =
          normDocNum.includes(normQ) ||
          normDesc.includes(normQ) ||
          (smartQ.length >= 2 && normDesc.includes(smartQ));

        if (match) {
          results.push({
            id: `doc_${doc.id}`,
            category: 'ACCOUNTING',
            categoryFa: 'اسناد حسابداری',
            titleFa: `سند شماره ${doc.docNumber}`,
            subtitleFa: doc.descriptionFa || 'سند حسابداری دفتر کل',
            dateOrBadge: doc.dateJalali || 'سند',
            icon: BookOpen,
            colorClass:
              'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 dark:border-fuchsia-800',
            payload: { tab: 'ACCOUNTING', entityId: doc.id },
          });
        }
      });
    }

    return results;
  }, [
    query,
    quickActions,
    foundationData,
    displayCurrency,
    currLabel,
    canViewParties,
    canViewInvoices,
    canViewTreasury,
    canViewAccounting,
    canViewProjects,
    canViewItems,
    isInstaller,
    activeUser,
  ]);

  const filteredResults = useMemo(() => {
    if (selectedCategory === 'ALL') return allResults;
    return allResults.filter((r) => r.category === selectedCategory);
  }, [allResults, selectedCategory]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, selectedCategory]);

  // Keyboard navigation inside Command Palette
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (filteredResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredResults.length) % filteredResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredResults[activeIndex];
      if (target) {
        runPayload(target.payload);
      }
    }
  };

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-cmd-index="${activeIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const categoryCounts = useMemo(() => {
    const counts: Record<EntityCategory, number> = {
      ALL: allResults.length,
      ACTIONS: 0,
      PARTIES: 0,
      INVOICES: 0,
      CHEQUES: 0,
      ITEMS: 0,
      PROJECTS: 0,
      ACCOUNTING: 0,
    };
    allResults.forEach((r) => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });
    return counts;
  }, [allResults]);

  if (!isOpen) return null;

  const tabs: Array<{ key: EntityCategory; label: string; show: boolean }> = [
    { key: 'ALL', label: 'همه', show: true },
    { key: 'ACTIONS', label: 'دستورات سریع', show: true },
    { key: 'PARTIES', label: 'اشخاص', show: canViewParties },
    { key: 'INVOICES', label: 'فاکتورها', show: canViewInvoices },
    { key: 'CHEQUES', label: 'چک‌ها', show: canViewTreasury },
    { key: 'ITEMS', label: 'کالا و انبار', show: canViewItems },
    { key: 'PROJECTS', label: 'پروژه‌ها', show: canViewProjects },
    { key: 'ACCOUNTING', label: 'اسناد مالی', show: canViewAccounting },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-8 sm:pt-16 p-3 sm:p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        dir="rtl"
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh] text-right text-slate-900 dark:text-slate-100"
      >
        {/* Search Header Input Bar */}
        <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50 dark:bg-slate-950/70">
          <Search className="w-5 h-5 text-[var(--theme-primary,#0891b2)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="فرمان یا جستجو... مثلاً: «فاکتور جدید علیزاده»، «چک‌های این هفته» یا «موجودی دوربین»"
            className="w-full bg-transparent border-none text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="پاک کردن"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Category Tabs Filter */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 overflow-x-auto select-none no-scrollbar">
          {tabs
            .filter((t) => t.show)
            .map((t) => {
              const isActive = selectedCategory === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSelectedCategory(t.key)}
                  className={`px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? 'btn-primary-theme shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono tabular-nums ${
                      isActive
                        ? 'bg-white/25 text-current'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {categoryCounts[t.key]}
                  </span>
                </button>
              );
            })}
        </div>

        {/* Results / Quick Actions List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {query.trim().length < 2 && selectedCategory === 'ALL' && (
            <div className="flex items-center gap-1.5 px-2 pb-1 text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>دسترسی سریع و فرمان‌ها</span>
            </div>
          )}

          {filteredResults.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                موردی مطابق با «{query}» یافت نشد.
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                نام مشتری، شماره فاکتور، کد کالا یا نام عملیات (مثل «چک» یا «فاکتور») را امتحان کنید.
              </p>
            </div>
          ) : (
            filteredResults.map((item, idx) => {
              const IconComp = item.icon;
              const isHighlighted = idx === activeIndex;
              return (
                <div
                  key={item.id}
                  data-cmd-index={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runPayload(item.payload)}
                  role="button"
                  tabIndex={-1}
                  className={`w-full p-3 rounded-2xl border transition-all text-right flex items-center justify-between gap-2 group cursor-pointer ${
                    isHighlighted
                      ? 'bg-sky-50/80 dark:bg-slate-800 border-[var(--theme-primary,#0891b2)] shadow-xs'
                      : 'bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-800/70 border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2.5 rounded-xl border shrink-0 ${item.colorClass}`}>
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                          {item.titleFa}
                        </span>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                          {item.categoryFa}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5 tabular-nums">
                        {item.subtitleFa}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.secondaryAction && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          runPayload(item.secondaryAction!.payload);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {item.secondaryAction.label}
                      </button>
                    )}
                    {item.dateOrBadge && (
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200/70 dark:border-slate-700 hidden sm:inline-block tabular-nums">
                        {item.dateOrBadge}
                      </span>
                    )}
                    {isHighlighted ? (
                      <CornerDownLeft className="w-4 h-4 text-[var(--theme-primary,#0891b2)]" />
                    ) : (
                      <ChevronLeft className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-[var(--theme-primary,#0891b2)] transition-colors" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Helper */}
        <div className="p-2.5 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-bold px-4">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] ml-1">↑↓</kbd>
            انتخاب ·
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] mx-1">Enter</kbd>
            اجرا ·
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] mx-1">Ctrl+K</kbd>
            باز کردن
          </span>
          <span className="tabular-nums">{filteredResults.length} مورد</span>
        </div>
      </div>
    </div>
  );
};
