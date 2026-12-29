import React from 'react';
import {
  CreditCard,
  DollarSign,
  ArrowRightLeft,
  UserCheck,
  Zap,
  Building2,
  Percent,
  Coins,
  Receipt,
  Plus,
  CheckCircle2,
  Info,
  Check,
  Calendar,
  Eye,
  EyeOff,
  TrendingUp,
} from 'lucide-react';
import {
  SalesPaymentMethod,
  SalesSplitPaymentPayload,
  WarehouseRecord,
  BankAccountRecord,
  CashBoxRecord,
} from '../../types/foundation';
import { PriceInput } from '../PriceInput';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { JalaliDatePicker } from '../ui/JalaliDatePicker';
import { SplitPaymentPanel, calcSplitPaymentTotalIrr } from './SplitPaymentPanel';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
} from '../../utils/currencyUtils';

export interface InvoiceSummaryPanelProps {
  warehouses: WarehouseRecord[];
  selectedWarehouseId: number;
  onSelectWarehouse: (id: number) => void;
  onQuickAddWarehouse: () => void;
  paymentMethod: SalesPaymentMethod;
  onSelectPaymentMethod: (method: SalesPaymentMethod) => void;
  paidAmountIrr: number;
  onChangePaidAmountIrr: (amountIrr: number) => void;
  terminalName: string;
  onChangeTerminalName: (name: string) => void;
  trackingRef: string;
  onChangeTrackingRef: (ref: string) => void;
  bankAccounts: BankAccountRecord[];
  cashBoxes: CashBoxRecord[];
  onQuickAddBankOrCash: (type: 'BANK_ACCOUNT' | 'CASH_BOX') => void;
  grossSubtotalIrr: number;
  totalDiscountIrr: number;
  vatTotalIrr: number;
  totalPayableIrr: number;
  onApplyGlobalPercentDiscount: (percent: number) => void;
  onApplyGlobalAmountDiscount: (amountToman: number) => void;
  onClearDiscounts: () => void;
  isSubmitting: boolean;
  onSubmit: () => void;
  canSubmit: boolean;
  discountInputToman: number;
  onChangeDiscountInputToman: (toman: number) => void;
  displayCurrency?: DisplayCurrencyMode;
  isWalkInCustomerSelected?: boolean;
  isEditing?: boolean;
  submitLabel?: string;
  onCancelEdit?: () => void;
  invoiceDateJalali?: string;
  onChangeInvoiceDateJalali?: (date: string) => void;
  compact?: boolean;
  instantProfitIrr?: number;
  instantProfitMarginPct?: number;
  missingCostCount?: number;
  showInstantProfit?: boolean;
  onToggleInstantProfit?: () => void;
  splitPaymentEnabled?: boolean;
  onToggleSplitPayment?: () => void;
  splitPaymentValue?: SalesSplitPaymentPayload;
  onChangeSplitPayment?: (next: SalesSplitPaymentPayload) => void;
  paidInputId?: string;
  className?: string;
  section?: 'ALL' | 'CONTROLS' | 'SUMMARY';
  salespersonUsers?: Array<{ id: number; fullName: string; username?: string }>;
  selectedSalespersonId?: number | null;
  onSelectSalesperson?: (id: number | null) => void;
}

export const InvoiceSummaryPanel: React.FC<InvoiceSummaryPanelProps> = ({
  warehouses,
  selectedWarehouseId,
  onSelectWarehouse,
  onQuickAddWarehouse,
  paymentMethod,
  onSelectPaymentMethod,
  paidAmountIrr,
  onChangePaidAmountIrr,
  terminalName,
  onChangeTerminalName,
  trackingRef,
  onChangeTrackingRef,
  bankAccounts,
  cashBoxes,
  onQuickAddBankOrCash,
  grossSubtotalIrr,
  totalDiscountIrr,
  vatTotalIrr,
  totalPayableIrr,
  onApplyGlobalPercentDiscount,
  onApplyGlobalAmountDiscount,
  onClearDiscounts,
  isSubmitting,
  onSubmit,
  canSubmit,
  discountInputToman,
  onChangeDiscountInputToman,
  displayCurrency = 'IRT',
  isWalkInCustomerSelected = false,
  isEditing = false,
  submitLabel,
  onCancelEdit,
  invoiceDateJalali,
  onChangeInvoiceDateJalali,
  compact = false,
  instantProfitIrr,
  instantProfitMarginPct = 0,
  missingCostCount = 0,
  showInstantProfit = true,
  onToggleInstantProfit,
  splitPaymentEnabled = false,
  onToggleSplitPayment,
  splitPaymentValue,
  onChangeSplitPayment,
  paidInputId = 'pos-paid-amount-input',
  className = '',
  section = 'ALL',
  salespersonUsers = [],
  selectedSalespersonId = null,
  onSelectSalesperson,
}) => {
  const showControls = section === 'ALL' || section === 'CONTROLS';
  const showSummary = section === 'ALL' || section === 'SUMMARY';
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);
  const effectivePaidIrr =
    splitPaymentEnabled && splitPaymentValue
      ? calcSplitPaymentTotalIrr(splitPaymentValue)
      : paidAmountIrr;
  const payableToman = irrToDisplayAmount(totalPayableIrr, displayCurrency);
  const paidToman = irrToDisplayAmount(effectivePaidIrr, displayCurrency);
  const grossToman = irrToDisplayAmount(grossSubtotalIrr, displayCurrency);
  const discountToman = irrToDisplayAmount(totalDiscountIrr, displayCurrency);
  const vatToman = irrToDisplayAmount(vatTotalIrr, displayCurrency);

  // Change or debt
  const changeToman = Math.max(0, paidToman - payableToman);
  const debtToman = Math.max(0, payableToman - paidToman);
  const isSplitOverpaid = Boolean(
    splitPaymentEnabled && splitPaymentValue && totalPayableIrr > 0 && effectivePaidIrr > totalPayableIrr
  );

  // Settlement status indicators
  const isCreditOnly = !splitPaymentEnabled && paymentMethod === 'CREDIT' && paidToman === 0;
  const isMixedSettlement = payableToman > 0 && paidToman > 0 && debtToman > 0;
  const isExactFullSettlement = payableToman > 0 && paidToman === payableToman;
  const isOverpaidSettlement = changeToman > 0;

  const handleQuickExact = () => {
    onChangePaidAmountIrr(totalPayableIrr);
  };

  const handleQuickRound = (stepBaseToman: number) => {
    const stepDisplay = displayCurrency === 'IRR' ? stepBaseToman * 10 : stepBaseToman;
    const roundedDisplay = Math.ceil(payableToman / stepDisplay) * stepDisplay;
    onChangePaidAmountIrr(displayAmountToIrr(roundedDisplay, displayCurrency));
  };

  const handleAddTender = (amountBaseToman: number) => {
    const addDisplay = displayCurrency === 'IRR' ? amountBaseToman * 10 : amountBaseToman;
    onChangePaidAmountIrr(paidAmountIrr + displayAmountToIrr(addDisplay, displayCurrency));
  };

  const handleQuickZeroCredit = () => {
    onChangePaidAmountIrr(0);
  };

  const paymentMethods: {
    id: SalesPaymentMethod;
    titleFa: string;
    subFa: string;
    icon: React.ElementType;
  }[] = [
    { id: 'POS', titleFa: 'کارتخوان (POS)', subFa: 'بانک و شاپرک', icon: CreditCard },
    { id: 'CASH', titleFa: 'نقدی / صندوق', subFa: 'اسکناس و نقد', icon: DollarSign },
    { id: 'BANK_TRANSFER', titleFa: 'حواله / پایا', subFa: 'واریز حسابی', icon: ArrowRightLeft },
    { id: 'CREDIT', titleFa: 'نسیه / دفتری', subFa: 'ثبت در حساب خریدار', icon: UserCheck },
  ];

  return (
    <div className={`${compact ? 'space-y-2' : 'space-y-4'} select-none ${className}`}>
      {showControls && (
      <>
      {/* 1. Warehouse Selection + Invoice Date (Compact 2-column layout when date picker exists) */}
      <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl ${compact ? 'p-2.5' : 'p-3.5'} shadow-2xs`}>
        <div className={`grid ${onChangeInvoiceDateJalali ? 'grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid-cols-1'}`}>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between text-[11px]">
              <label className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1 truncate">
                <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-primary)' }} />
                <span>انبار خروج:</span>
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onQuickAddWarehouse}
                leftIcon={<Plus className="w-3 h-3" style={{ color: 'var(--theme-primary)' }} />}
                className="text-[10px] font-bold h-5 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                style={{ color: 'var(--theme-primary)' }}
              >
                جدید
              </Button>
            </div>
            <select
              value={selectedWarehouseId}
              onChange={(e) => onSelectWarehouse(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.titleFa} ({w.warehouseCode})
                </option>
              ))}
            </select>
          </div>

          {onChangeInvoiceDateJalali && (
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] h-5">
                <label className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1 truncate">
                  <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-primary)' }} />
                  <span>تاریخ فاکتور:</span>
                </label>
              </div>
              <JalaliDatePicker
                value={invoiceDateJalali || ''}
                onChange={(val) => onChangeInvoiceDateJalali(val)}
              />
            </div>
          )}
        </div>

        {onSelectSalesperson && salespersonUsers.length > 0 && (
          <div className="flex items-center gap-2 pt-1.5 mt-1 border-t border-slate-100 dark:border-slate-800">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 shrink-0">
              <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-primary)' }} />
              <span>کارشناس فروش:</span>
            </label>
            <select
              value={selectedSalespersonId ?? ''}
              onChange={(e) => onSelectSalesperson(e.target.value ? Number(e.target.value) : null)}
              className="flex-1 min-w-0 px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-lg text-[11px] font-bold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
            >
              <option value="">ثبت‌کننده جاری (پیش‌فرض)</option>
              {salespersonUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 2. Settlement Method & Tender */}
      <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3.5'} shadow-2xs`}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
          <h3 className="font-extrabold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
            <CreditCard className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-primary)' }} />
            <span className="truncate">روش تسویه و دریافت وجه</span>
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditing && onToggleSplitPayment && (
              <button
                type="button"
                onClick={onToggleSplitPayment}
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                  splitPaymentEnabled
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                }`}
                title="تقسیم مبلغ فاکتور بین نقد، کارتخوان، حواله، چک و نسیه"
              >
                {splitPaymentEnabled ? 'حالت ساده' : 'ترکیبی پیشرفته'}
              </button>
            )}
            <span
              className="text-[10px] font-extrabold px-2 py-0.5 rounded-full"
              style={{
                background: 'color-mix(in srgb, var(--theme-primary) 12%, transparent)',
                color: 'var(--theme-primary)',
              }}
            >
              {splitPaymentEnabled
                ? 'نقد+پوز+چک'
                : paymentMethod === 'POS'
                ? 'کارتخوان شاپرک'
                : paymentMethod === 'CASH'
                ? 'صندوق نقدی'
                : paymentMethod === 'BANK_TRANSFER'
                ? 'حواله بانکی'
                : 'نسیه / دفتری'}
            </span>
          </div>
        </div>

        {splitPaymentEnabled && splitPaymentValue && onChangeSplitPayment ? (
          <SplitPaymentPanel
            value={splitPaymentValue}
            onChange={onChangeSplitPayment}
            totalPayableIrr={totalPayableIrr}
            bankAccounts={bankAccounts}
            cashBoxes={cashBoxes}
            displayCurrency={displayCurrency}
          />
        ) : (
        <>

        {/* Payment Method Selector Grid (4 Methods) */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          {paymentMethods.map((m) => {
            const isSelected = paymentMethod === m.id;
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectPaymentMethod(m.id)}
                className={`w-full ${compact ? 'p-1.5' : 'p-2.5'} rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                  isSelected
                    ? 'border-[var(--theme-primary)] shadow-2xs'
                    : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'color-mix(in srgb, var(--theme-primary) 10%, transparent)',
                        color: 'var(--theme-primary)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                  </div>
                  <div className="min-w-0">
                    <p className={`${compact ? 'text-[11px]' : 'text-xs'} font-black truncate ${isSelected ? 'text-[var(--theme-primary)]' : 'text-slate-800 dark:text-slate-200'}`}>
                      {m.titleFa}
                    </p>
                    {!compact && (
                      <p className="text-[10px] text-slate-400 truncate">
                        {m.subFa}
                      </p>
                    )}
                  </div>
                </div>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-primary)' }} />
                )}
              </button>
            );
          })}
        </div>

        {/* Dynamic Settlement Status Callout (وضوح پرداخت نقدی، کارتخوان، اعتباری و ترکیبی) */}
        {payableToman > 0 && (
          <div
            className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all ${
              isCreditOnly
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                : isMixedSettlement
                ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60 text-indigo-900 dark:text-indigo-200'
                : isOverpaidSettlement
                ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800/60 text-cyan-900 dark:text-cyan-200'
                : isExactFullSettlement
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {isCreditOnly ? (
                <UserCheck className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : isMixedSettlement ? (
                <ArrowRightLeft className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              ) : isOverpaidSettlement ? (
                <Coins className="w-4 h-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="font-bold text-[11px] truncate">
                {isCreditOnly
                  ? `فروش اعتباری: تماماً نسیه (${payableToman.toLocaleString('fa-IR')} ${currShort})`
                  : isMixedSettlement
                  ? `تسویه ترکیبی: ${paidToman.toLocaleString('fa-IR')} ${currShort} نقد + ${debtToman.toLocaleString('fa-IR')} ${currShort} نسیه`
                  : isOverpaidSettlement
                  ? `دریافتی مازاد: برگشت ${changeToman.toLocaleString('fa-IR')} ${currShort} باقی پول`
                  : `تسویه نقدی کامل: ${paidToman.toLocaleString('fa-IR')} ${currLabel}`}
              </span>
            </div>
            <span className="font-mono text-[10px] font-black shrink-0 tabular-nums">
              {isCreditOnly ? '۱۰۰٪ نسیه' : isMixedSettlement ? 'ترکیبی' : 'تسویه نقدی'}
            </span>
          </div>
        )}

        {paymentMethod === 'CREDIT' && isWalkInCustomerSelected && (
          <div className="p-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 text-[11px] font-semibold">
            <Info className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span>مشتری پیش‌فرض انتخاب شده؛ برای ثبت بدهی به نام شخص مشخص، مشتری را از کادر بالا تغییر دهید.</span>
          </div>
        )}

        {/* Paid Amount Input */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label className="font-extrabold text-slate-700 dark:text-slate-300">
              مبلغ دریافتی صندوق / تسویه:
            </label>
            <div className="flex items-center gap-1">
              {paymentMethod === 'CREDIT' && paidToman > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleQuickZeroCredit}
                  className="text-[11px] font-extrabold text-amber-700 dark:text-amber-400 hover:text-amber-800 h-6 px-1.5"
                >
                  نسیه کامل (۰)
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleQuickExact}
                className="text-[11px] font-extrabold text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 h-6 px-2"
              >
                تسویه دقیق
              </Button>
            </div>
          </div>
          <PriceInput
            id={paidInputId}
            value={paidToman}
            onChange={(val) => onChangePaidAmountIrr(displayAmountToIrr(val, displayCurrency))}
            unit={currLabel}
            className="w-full text-base font-black font-mono text-emerald-700 dark:text-emerald-400 py-2.5 px-3 bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700"
          />

          {/* Quick Tender Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleQuickExact}
              className="text-[11px] font-bold h-7 px-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              style={{
                color: 'var(--theme-primary)',
                borderColor: 'color-mix(in srgb, var(--theme-primary) 35%, transparent)',
                background: 'color-mix(in srgb, var(--theme-primary) 8%, transparent)',
              }}
            >
              دقیق
            </Button>
            <Button
              type="button"
              variant="subtle"
              size="sm"
              onClick={() => handleQuickRound(50000)}
              className="text-[11px] font-bold h-7 px-2.5"
            >
              رند ۵۰هزار
            </Button>
            <Button
              type="button"
              variant="subtle"
              size="sm"
              onClick={() => handleQuickRound(100000)}
              className="text-[11px] font-bold h-7 px-2.5"
            >
              رند ۱۰۰هزار
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddTender(100000)}
              className="text-[11px] font-mono h-7 px-2"
            >
              +۱۰۰هزار
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddTender(500000)}
              className="text-[11px] font-mono h-7 px-2"
            >
              +۵۰۰هزار
            </Button>
          </div>
        </div>

        {/* Bank or POS Terminal Name & Tracking Ref */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                {paymentMethod === 'CASH' ? 'نام صندوق:' : 'بانک / پوز:'}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onQuickAddBankOrCash(paymentMethod === 'CASH' ? 'CASH_BOX' : 'BANK_ACCOUNT')}
                className="text-[10px] font-bold h-5 px-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                style={{ color: 'var(--theme-primary)' }}
              >
                + جدید
              </Button>
            </div>
            <input
              type="text"
              list="pos-payment-sources"
              value={terminalName}
              onChange={(e) => onChangeTerminalName(e.target.value)}
              placeholder={paymentMethod === 'CASH' ? 'صندوق اصلی' : 'کارتخوان سامان / ملت'}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
            />
            <datalist id="pos-payment-sources">
              {bankAccounts.map((b) => (
                <option key={`bank-${b.id}`} value={`${b.bankNameFa} (${b.accountNumber})`} />
              ))}
              {cashBoxes.map((c) => (
                <option key={`cash-${c.id}`} value={`صندوق ${c.titleFa}`} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              شماره پیگیری / ارجاع:
            </label>
            <input
              type="text"
              value={trackingRef}
              onChange={(e) => onChangeTrackingRef(e.target.value)}
              placeholder="اختیاری..."
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
            />
          </div>
        </div>
        </>
        )}
      </div>

      {/* 3. Global Discount Bar */}
      <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl ${compact ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'} shadow-2xs`}>
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5" style={{ color: 'var(--theme-primary)' }} />
            <span>تخفیف کلی فاکتور:</span>
          </span>
          {discountToman > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearDiscounts}
              className="text-[11px] text-rose-600 dark:text-rose-400 font-bold h-6 px-2"
            >
              حذف تخفیف‌ها
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[5, 10, 15, 20].map((pct) => (
            <Button
              key={pct}
              type="button"
              variant="subtle"
              size="sm"
              onClick={() => onApplyGlobalPercentDiscount(pct)}
              className="h-7 px-2.5 text-[11px] font-extrabold border-slate-200 dark:border-slate-700 hover:border-[var(--theme-primary)]"
            >
              %{pct}
            </Button>
          ))}

          <div className="flex items-center gap-1 mr-auto">
            <PriceInput
              value={discountInputToman}
              onChange={onChangeDiscountInputToman}
              placeholder={`مبلغ ${currLabel}...`}
              className="w-24 text-xs py-1 px-2"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={discountInputToman <= 0}
              onClick={() => onApplyGlobalAmountDiscount(discountInputToman)}
              className="h-7 px-2.5 text-[11px] font-bold"
            >
              اعمال
            </Button>
          </div>
        </div>
      </div>
      </>
      )}

      {showSummary && (
      /* 4. Signature Price Summary Card (همیشه خوانا و در دسترس بدون اسکرول) */
      <div className={`bg-slate-900 text-white rounded-2xl ${compact ? 'p-3 space-y-2' : 'p-4 sm:p-5 space-y-4'} shadow-lg border border-slate-800`}>
        <div className={`flex items-center justify-between border-b border-slate-800 ${compact ? 'pb-1.5' : 'pb-2'} text-xs`}>
          <span className="font-bold text-slate-300">{compact ? 'مبلغ فاکتور و تسویه نهایی' : 'خلاصه محاسبات مالی فاکتور'}</span>
          <div className="flex items-center gap-1.5">
            {onToggleInstantProfit && (
              <button
                type="button"
                onClick={onToggleInstantProfit}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                  showInstantProfit
                    ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
                title={showInstantProfit ? 'مخفی کردن سود آنی از صفحه' : 'نمایش سود آنی کالا (بدون نصب)'}
              >
                {showInstantProfit ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>سود</span>
              </button>
            )}
            <span className="text-[10px] text-slate-400">{currLabel}</span>
          </div>
        </div>

        <div className={`${compact ? 'space-y-1' : 'space-y-2.5'} text-xs`}>
          {/* Gross Subtotal (compact only shows when discount or VAT differs) */}
          {(!compact || discountToman > 0 || vatToman > 0) && (
            <div className="flex justify-between items-center text-slate-300 text-[11px]">
              <span>جمع ناخالص اقلام:</span>
              <span className="font-mono font-bold tabular-nums">
                {grossToman.toLocaleString('fa-IR')} <span className="text-[10px] text-slate-400 font-sans">{currShort}</span>
              </span>
            </div>
          )}

          {/* Discount */}
          {discountToman > 0 && (
            <div className="flex justify-between items-center text-emerald-400 font-bold text-[11px]">
              <span>تخفیف فاکتور:</span>
              <span className="font-mono tabular-nums">
                -{discountToman.toLocaleString('fa-IR')} <span className="text-[10px] text-emerald-500 font-sans">{currShort}</span>
              </span>
            </div>
          )}

          {/* VAT */}
          {vatToman > 0 && (
            <div className="flex justify-between items-center text-slate-300 text-[11px]">
              <span>مالیات بر ارزش افزوده:</span>
              <span className="font-mono tabular-nums">
                +{vatToman.toLocaleString('fa-IR')} <span className="text-[10px] text-slate-400 font-sans">{currShort}</span>
              </span>
            </div>
          )}

          {/* Big Signature Total Line */}
          <div className={`${compact ? 'pt-1.5' : 'pt-3'} ${(!compact || discountToman > 0 || vatToman > 0) ? 'border-t border-slate-800' : ''} flex items-baseline justify-between gap-2`}>
            <span className={`${compact ? 'text-xs' : 'text-sm'} font-black text-white whitespace-nowrap`}>قابل پرداخت:</span>
            <div className="flex items-baseline gap-1 text-emerald-400 min-w-0">
              <span className={`${compact ? 'text-2xl' : 'text-2xl sm:text-3xl'} font-black font-mono tabular-nums tracking-tight`}>
                {payableToman.toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-400 font-sans shrink-0">{currLabel}</span>
            </div>
          </div>

          {/* Paid / Change / Debt Compact Status Row */}
          {payableToman > 0 && compact ? (
            <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-800/80">
              <span className="text-slate-300 whitespace-nowrap">
                دریافتی:{' '}
                <strong className="font-mono text-white tabular-nums">{paidToman.toLocaleString('fa-IR')}</strong>{' '}
                <span className="text-[9.5px] text-slate-400">{currShort}</span>
              </span>
              {changeToman > 0 ? (
                <span className="text-emerald-300 font-bold whitespace-nowrap tabular-nums">
                  باقی پول: <strong className="font-mono text-white">{changeToman.toLocaleString('fa-IR')}</strong> {currShort}
                </span>
              ) : debtToman > 0 ? (
                <span className="text-rose-300 font-bold whitespace-nowrap tabular-nums">
                  مانده نسیه: <strong className="font-mono text-white">{debtToman.toLocaleString('fa-IR')}</strong> {currShort}
                </span>
              ) : (
                <span className="text-emerald-300 font-bold inline-flex items-center gap-1 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  تسویه کامل
                </span>
              )}
            </div>
          ) : (
            payableToman > 0 && (
              <div className="flex justify-between items-center text-xs text-slate-400 pt-1 border-t border-slate-800/80">
                <span>مبلغ دریافتی صندوق / نقدی:</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {paidToman.toLocaleString('fa-IR')} <span className="text-[10px] text-slate-400 font-sans">{currLabel}</span>
                </span>
              </div>
            )
          )}

          {/* Live Instant Profit (Excluding Installation / Service Lines) */}
          {instantProfitIrr !== undefined && showInstantProfit && (
            <div
              className={`mt-1 ${compact ? 'px-2.5 py-1.5' : 'px-2.5 py-2'} rounded-xl border flex items-center justify-between gap-2 text-[11px] ${
                instantProfitIrr >= 0
                  ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                  : 'bg-rose-950/60 border-rose-500/35 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0">
                  <span className="font-bold block truncate">سود آنی کالا (بدون نصب)</span>
                  {!compact && missingCostCount > 0 && (
                    <span className="text-[9px] text-amber-300/90 block">
                      {missingCostCount.toLocaleString('fa-IR')} کالا بدون قیمت خرید ثبت‌شده
                    </span>
                  )}
                </div>
              </div>
              <div className="text-left font-mono shrink-0 flex items-center gap-2">
                <span className="text-[10px] opacity-80">
                  {instantProfitMarginPct.toLocaleString('fa-IR')}٪
                </span>
                <span className="font-black text-xs tabular-nums" dir="ltr">
                  {irrToDisplayAmount(instantProfitIrr, displayCurrency).toLocaleString('fa-IR')}{' '}
                  <small className="font-sans text-[10px] opacity-80">{currShort}</small>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Full-mode Change or Debt Banner */}
        {!compact && changeToman > 0 && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 flex items-center justify-between text-xs text-emerald-300">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-bold">مبلغ عودت به مشتری (باقی پول):</span>
            </div>
            <span className="font-mono font-black tabular-nums text-white text-sm">
              {changeToman.toLocaleString('fa-IR')} <span className="text-[10px] font-sans">{currLabel}</span>
            </span>
          </div>
        )}

        {!compact && debtToman > 0 && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 flex items-center justify-between text-xs text-rose-300">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-bold">مانده بدهی مشتری (ثبت نسیه دفتری):</span>
            </div>
            <span className="font-mono font-black tabular-nums text-white text-sm">
              {debtToman.toLocaleString('fa-IR')} <span className="text-[10px] font-sans">{currLabel}</span>
            </span>
          </div>
        )}

        {!compact && payableToman > 0 && debtToman === 0 && changeToman === 0 && (
          <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-bold">تسویه کامل و دقیق — بدون مانده حساب</span>
          </div>
        )}

        {/* Final Submit Button */}
        <div className="space-y-1.5">
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={!canSubmit || isSubmitting || isSplitOverpaid}
            onClick={onSubmit}
            isLoading={isSubmitting}
            leftIcon={<Zap className="w-4 h-4 fill-current" />}
            className={`w-full font-black text-sm ${compact ? 'h-11' : 'h-12'} shadow-lg ${
              isEditing
                ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
                : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
            }`}
          >
            {isSubmitting
              ? isEditing
                ? 'در حال ذخیره تغییرات فاکتور...'
                : 'در حال صدور فاکتور و خروج انبار...'
              : submitLabel || (isEditing ? 'ذخیره تغییرات فاکتور فروش' : 'ثبت نهایی و صدور فاکتور فروش')}
          </Button>
          {isEditing && onCancelEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancelEdit}
              className="w-full text-xs text-slate-300 border-slate-700 hover:bg-slate-800 h-8"
            >
              انصراف از ویرایش فاکتور
            </Button>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
