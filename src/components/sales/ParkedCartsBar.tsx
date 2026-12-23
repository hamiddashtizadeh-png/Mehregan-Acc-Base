import React, { useState } from 'react';
import {
  PauseCircle,
  Play,
  Trash2,
  Edit3,
  Check,
  X,
  Clock,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SalesPaymentMethod } from '../../types/foundation';
import {
  DisplayCurrencyMode,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import type { CartLine } from './InvoiceItemCard';

export interface ParkedPosCart {
  id: string;
  label: string;
  parkedAtIso: string;
  customerId: number;
  customerNameFa: string;
  warehouseId: number;
  dateJalali: string;
  lines: Array<
    CartLine & {
      isService?: boolean;
      skipInventoryMovement?: boolean;
      installerId?: number | null;
      installerTitleFa?: string | null;
      installerWageIrr?: number;
      additionalExpensesIrr?: number;
    }
  >;
  paymentMethod: SalesPaymentMethod;
  paidAmountIrr: number;
  terminalName: string;
  trackingRef: string;
  notes: string;
  mergedServiceTicketIds: number[];
  mergedInstallationJobIds: number[];
  totalPayableIrr: number;
}

export interface ParkedCartsBarProps {
  parkedCarts: ParkedPosCart[];
  canParkCurrent: boolean;
  displayCurrency: DisplayCurrencyMode;
  onParkCurrent: () => void;
  onResumeCart: (cartId: string) => void;
  onRenameCart: (cartId: string, newLabel: string) => void;
  onDeleteCart: (cartId: string) => void;
}

function formatParkedTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ParkedCartsBar: React.FC<ParkedCartsBarProps> = ({
  parkedCarts,
  canParkCurrent,
  displayCurrency,
  onParkCurrent,
  onResumeCart,
  onRenameCart,
  onDeleteCart,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const currShort = getCurrencyShortLabel(displayCurrency);

  const handleStartRename = (cart: ParkedPosCart) => {
    setEditingId(cart.id);
    setEditingText(cart.label);
  };

  const handleSaveRename = (cartId: string) => {
    const cleaned = editingText.trim();
    if (cleaned) {
      onRenameCart(cartId, cleaned);
    }
    setEditingId(null);
    setEditingText('');
  };

  if (parkedCarts.length === 0 && !canParkCurrent) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => parkedCarts.length > 0 && setIsExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold transition-colors ${
              parkedCarts.length > 0
                ? 'text-amber-800 dark:text-amber-300 cursor-pointer hover:opacity-80'
                : 'text-slate-500 dark:text-slate-400 cursor-default'
            }`}
          >
            <PauseCircle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>فاکتورهای پارک‌شده</span>
            <span
              className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black tabular-nums ${
                parkedCarts.length > 0
                  ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {parkedCarts.length.toLocaleString('fa-IR')}
            </span>
            {parkedCarts.length > 0 &&
              (isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-70" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              ))}
          </button>

          {!isExpanded && parkedCarts.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto max-w-md scrollbar-none">
              {parkedCarts.slice(0, 3).map((cart) => (
                <button
                  key={cart.id}
                  type="button"
                  onClick={() => onResumeCart(cart.id)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors cursor-pointer shrink-0"
                  title="کلیک برای بازگردانی این سبد"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span className="truncate max-w-[110px]">{cart.label}</span>
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">
                    ({cart.lines.length.toLocaleString('fa-IR')})
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!canParkCurrent}
          onClick={onParkCurrent}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="نگه‌داشتن موقت سبد فعلی و شروع فاکتور جدید (F9)"
        >
          <PauseCircle className="w-3.5 h-3.5" />
          <span>پارک سبد فعلی</span>
          <kbd className="hidden md:inline px-1 py-0 rounded bg-amber-200/70 dark:bg-amber-900 text-[9px] font-mono">
            F9
          </kbd>
        </button>
      </div>

      {isExpanded && parkedCarts.length > 0 && (
        <div className="px-3 pb-3 pt-1.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 bg-slate-50/60 dark:bg-slate-950/40">
          {parkedCarts.map((cart) => {
            const isEditing = editingId === cart.id;
            return (
              <div
                key={cart.id}
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/90 dark:border-amber-800/60 flex flex-col justify-between gap-2 shadow-2xs"
              >
                <div className="space-y-1">
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(cart.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-amber-400 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(cart.id)}
                        className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                        title="ذخیره نام"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                        title="انصراف"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                        {cart.label}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleStartRename(cart)}
                        className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                        title="تغییر نام سبد"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-0.5">
                      <ShoppingBag className="w-3 h-3" />
                      {cart.lines.length.toLocaleString('fa-IR')} ردیف
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                      <Clock className="w-3 h-3" />
                      {formatParkedTime(cart.parkedAtIso)}
                    </span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 mr-auto tabular-nums">
                      {irrToDisplayAmount(cart.totalPayableIrr, displayCurrency).toLocaleString('fa-IR')}{' '}
                      {currShort}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onResumeCart(cart.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold transition-colors cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>بازگردانی</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCart(cart.id)}
                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="حذف سبد پارک‌شده"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
