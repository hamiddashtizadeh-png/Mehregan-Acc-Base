import React from 'react';
import {
  DollarSign,
  CreditCard,
  ArrowRightLeft,
  FileCheck,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  BankAccountRecord,
  CashBoxRecord,
  SalesSplitChequeInput,
  SalesSplitPaymentPayload,
} from '../../types/foundation';
import { PriceInput } from '../PriceInput';
import { JalaliDatePicker } from '../ui/JalaliDatePicker';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import { getTodayJalali } from '../../utils/jalaliDate';

export interface SplitPaymentPanelProps {
  value: SalesSplitPaymentPayload;
  onChange: (next: SalesSplitPaymentPayload) => void;
  totalPayableIrr: number;
  bankAccounts: BankAccountRecord[];
  cashBoxes: CashBoxRecord[];
  displayCurrency: DisplayCurrencyMode;
}

export function calcSplitPaymentTotalIrr(split: SalesSplitPaymentPayload): number {
  const cash = Math.max(0, Number(split.cashAmountIrr) || 0);
  const pos = Math.max(0, Number(split.posAmountIrr) || 0);
  const transfer = Math.max(0, Number(split.bankTransferAmountIrr) || 0);
  const cheques = (split.cheques || []).reduce(
    (sum, ch) => sum + Math.max(0, Number(ch.amountIrr) || 0),
    0
  );
  return cash + pos + transfer + cheques;
}

export const SplitPaymentPanel: React.FC<SplitPaymentPanelProps> = ({
  value,
  onChange,
  totalPayableIrr,
  bankAccounts,
  cashBoxes,
  displayCurrency,
}) => {
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const cashIrr = Math.max(0, Number(value.cashAmountIrr) || 0);
  const posIrr = Math.max(0, Number(value.posAmountIrr) || 0);
  const transferIrr = Math.max(0, Number(value.bankTransferAmountIrr) || 0);
  const cheques = value.cheques || [];
  const chequesIrr = cheques.reduce((s, ch) => s + Math.max(0, Number(ch.amountIrr) || 0), 0);

  const totalSplitIrr = cashIrr + posIrr + transferIrr + chequesIrr;
  const remainingIrr = Math.max(0, totalPayableIrr - totalSplitIrr);
  const overpaidIrr = Math.max(0, totalSplitIrr - totalPayableIrr);

  const fillRemainder = (target: 'cash' | 'pos' | 'transfer') => {
    const othersIrr =
      totalSplitIrr -
      (target === 'cash' ? cashIrr : target === 'pos' ? posIrr : transferIrr);
    const nextIrr = Math.max(0, totalPayableIrr - othersIrr);
    if (target === 'cash') {
      onChange({ ...value, cashAmountIrr: nextIrr });
    } else if (target === 'pos') {
      onChange({ ...value, posAmountIrr: nextIrr });
    } else {
      onChange({ ...value, bankTransferAmountIrr: nextIrr });
    }
  };

  const handleAddCheque = () => {
    const nextCheque: SalesSplitChequeInput = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chequeNumber: '',
      bankNameFa: '',
      dueDateJalali: getTodayJalali(),
      amountIrr: remainingIrr > 0 ? remainingIrr : 0,
    };
    onChange({ ...value, cheques: [...cheques, nextCheque] });
  };

  const handleUpdateCheque = (index: number, patch: Partial<SalesSplitChequeInput>) => {
    const updated = cheques.map((ch, idx) => (idx === index ? { ...ch, ...patch } : ch));
    onChange({ ...value, cheques: updated });
  };

  const handleRemoveCheque = (index: number) => {
    onChange({ ...value, cheques: cheques.filter((_, idx) => idx !== index) });
  };

  const fillChequeRemainder = (index: number) => {
    const currentAmount = Math.max(0, Number(cheques[index]?.amountIrr) || 0);
    const othersIrr = totalSplitIrr - currentAmount;
    handleUpdateCheque(index, { amountIrr: Math.max(0, totalPayableIrr - othersIrr) });
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Cash Row */}
      <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 text-[11px]">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>نقدی / صندوق</span>
          </span>
          <button
            type="button"
            onClick={() => fillRemainder('cash')}
            className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            باقیمانده
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <PriceInput
            value={irrToDisplayAmount(cashIrr, displayCurrency)}
            onChange={(val) =>
              onChange({ ...value, cashAmountIrr: displayAmountToIrr(val, displayCurrency) })
            }
            placeholder="۰"
            unit={currShort}
            className="py-1.5 px-2 text-xs font-mono font-bold tabular-nums bg-white dark:bg-slate-900"
          />
          <select
            value={value.cashBoxId || cashBoxes[0]?.id || ''}
            onChange={(e) => onChange({ ...value, cashBoxId: Number(e.target.value) || undefined })}
            className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-200"
          >
            {cashBoxes.length === 0 ? (
              <option value="">صندوق اصلی</option>
            ) : (
              cashBoxes.map((c) => (
                <option key={c.id} value={c.id}>
                  صندوق {c.titleFa}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* POS Row */}
      <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 text-[11px]">
            <CreditCard className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>کارتخوان (POS)</span>
          </span>
          <button
            type="button"
            onClick={() => fillRemainder('pos')}
            className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            باقیمانده
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <PriceInput
            value={irrToDisplayAmount(posIrr, displayCurrency)}
            onChange={(val) =>
              onChange({ ...value, posAmountIrr: displayAmountToIrr(val, displayCurrency) })
            }
            placeholder="۰"
            unit={currShort}
            className="py-1.5 px-2 text-xs font-mono font-bold tabular-nums bg-white dark:bg-slate-900"
          />
          <select
            value={value.posBankAccountId || bankAccounts[0]?.id || ''}
            onChange={(e) =>
              onChange({ ...value, posBankAccountId: Number(e.target.value) || undefined })
            }
            className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-200"
          >
            {bankAccounts.length === 0 ? (
              <option value="">حساب بانکی اصلی</option>
            ) : (
              bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankNameFa} ({b.accountNumber})
                </option>
              ))
            )}
          </select>
        </div>
        {posIrr > 0 && (
          <input
            type="text"
            value={value.posTrackingRef || ''}
            onChange={(e) => onChange({ ...value, posTrackingRef: e.target.value })}
            placeholder="شماره پیگیری کارتخوان (اختیاری)"
            className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-800 dark:text-slate-200"
          />
        )}
      </div>

      {/* Bank Transfer Row */}
      <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 text-[11px]">
            <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>حواله / پایا / کارت به کارت</span>
          </span>
          <button
            type="button"
            onClick={() => fillRemainder('transfer')}
            className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            باقیمانده
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <PriceInput
            value={irrToDisplayAmount(transferIrr, displayCurrency)}
            onChange={(val) =>
              onChange({
                ...value,
                bankTransferAmountIrr: displayAmountToIrr(val, displayCurrency),
              })
            }
            placeholder="۰"
            unit={currShort}
            className="py-1.5 px-2 text-xs font-mono font-bold tabular-nums bg-white dark:bg-slate-900"
          />
          <select
            value={value.bankTransferBankAccountId || bankAccounts[0]?.id || ''}
            onChange={(e) =>
              onChange({
                ...value,
                bankTransferBankAccountId: Number(e.target.value) || undefined,
              })
            }
            className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-200"
          >
            {bankAccounts.length === 0 ? (
              <option value="">حساب بانکی اصلی</option>
            ) : (
              bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankNameFa} ({b.accountNumber})
                </option>
              ))
            )}
          </select>
        </div>
        {transferIrr > 0 && (
          <input
            type="text"
            value={value.bankTransferRef || ''}
            onChange={(e) => onChange({ ...value, bankTransferRef: e.target.value })}
            placeholder="شماره ارجاع / پیگیری حواله (اختیاری)"
            className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-800 dark:text-slate-200"
          />
        )}
      </div>

      {/* Cheques Section */}
      <div className="p-2.5 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/25 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-extrabold text-indigo-900 dark:text-indigo-200 inline-flex items-center gap-1.5 text-[11px]">
            <FileCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>چک صیادی دریافتی ({cheques.length.toLocaleString('fa-IR')})</span>
          </span>
          <button
            type="button"
            onClick={handleAddCheque}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            افزودن چک
          </button>
        </div>

        {cheques.map((ch, idx) => (
          <div
            key={ch.id || idx}
            className="p-2 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                چک #{(idx + 1).toLocaleString('fa-IR')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fillChequeRemainder(idx)}
                  className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  باقیمانده
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveCheque(idx)}
                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                  title="حذف چک"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <PriceInput
                value={irrToDisplayAmount(ch.amountIrr || 0, displayCurrency)}
                onChange={(val) =>
                  handleUpdateCheque(idx, {
                    amountIrr: displayAmountToIrr(val, displayCurrency),
                  })
                }
                placeholder="مبلغ چک"
                unit={currShort}
                className="py-1 px-2 text-[11px] font-mono font-bold tabular-nums"
              />
              <JalaliDatePicker
                value={ch.dueDateJalali || getTodayJalali()}
                onChange={(dateVal) => handleUpdateCheque(idx, { dueDateJalali: dateVal })}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={ch.bankNameFa || ''}
                onChange={(e) => handleUpdateCheque(idx, { bankNameFa: e.target.value })}
                placeholder="نام بانک (مثلاً ملت)"
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={ch.chequeNumber || ''}
                onChange={(e) => handleUpdateCheque(idx, { chequeNumber: e.target.value })}
                placeholder="شماره چک / صیادی"
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Live Split Status */}
      <div
        className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
          overpaidIrr > 0
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            : remainingIrr === 0 && totalPayableIrr > 0
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
        }`}
      >
        <div className="flex items-center justify-between font-bold">
          <span>جمع مبالغ ترکیبی ثبت‌شده:</span>
          <span className="font-mono tabular-nums">
            {irrToDisplayAmount(totalSplitIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
          </span>
        </div>
        {overpaidIrr > 0 ? (
          <div className="flex items-center gap-1.5 font-extrabold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {irrToDisplayAmount(overpaidIrr, displayCurrency).toLocaleString('fa-IR')} {currShort}{' '}
              بیش از مبلغ فاکتور است — لطفاً اصلاح کنید.
            </span>
          </div>
        ) : remainingIrr === 0 && totalPayableIrr > 0 ? (
          <div className="flex items-center gap-1.5 font-extrabold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>تسویه کامل ترکیبی (بدون مانده نسیه)</span>
          </div>
        ) : (
          <div className="flex items-center justify-between font-extrabold">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>مانده نسیه در حساب مشتری:</span>
            </span>
            <span className="font-mono tabular-nums">
              {irrToDisplayAmount(remainingIrr, displayCurrency).toLocaleString('fa-IR')} {currShort}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
