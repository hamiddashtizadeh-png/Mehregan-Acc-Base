import React, { useState } from 'react';
import { User, Phone, Plus, Check, ChevronDown, AlertCircle, Sparkles } from 'lucide-react';
import { PartyRecord } from '../../types/foundation';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';

export interface CustomerSelectorProps {
  customers: PartyRecord[];
  selectedCustomerId: number;
  onSelectCustomer: (customerId: number) => void;
  walkInCustomer: PartyRecord | null;
  onQuickAddCustomer: () => void;
  displayCurrency?: DisplayCurrencyMode;
  showGoldBalance?: boolean;
  compact?: boolean;
  className?: string;
}

export const CustomerSelector: React.FC<CustomerSelectorProps> = ({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  walkInCustomer,
  onQuickAddCustomer,
  displayCurrency = 'IRT',
  showGoldBalance = false,
  compact = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const currentCustomer = customers.find((c) => c.id === selectedCustomerId) || walkInCustomer || customers[0];

  const filteredCustomers = customers.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.partyCode.toLowerCase().includes(q) ||
      (c.mobile && c.mobile.includes(q))
    );
  });

  const netBalanceIrr = Number(currentCustomer?.transactionsSummary?.netBalanceIrr || 0);
  const netBalanceDisplay = irrToDisplayAmount(netBalanceIrr, displayCurrency);
  const creditLimitDisplay = currentCustomer?.creditLimitIrr
    ? irrToDisplayAmount(currentCustomer.creditLimitIrr, displayCurrency)
    : 0;
  const goldBalanceGrams = currentCustomer?.goldBalanceGrams ?? currentCustomer?.transactionsSummary?.netGoldBalanceGrams;

  return (
    <div className={`${compact ? 'space-y-1.5' : 'space-y-2'} select-none ${className}`}>
      {/* Label and Actions */}
      <div className="flex items-center justify-between text-xs">
        <label className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <User className="w-3.5 h-3.5" style={{ color: 'var(--theme-primary)' }} />
          <span>مشتری / طرف حساب:</span>
        </label>
        <div className="flex items-center gap-1.5">
          {walkInCustomer && walkInCustomer.id !== selectedCustomerId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectCustomer(walkInCustomer.id)}
              className="text-[11px] h-7 px-2.5 font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
              style={{ color: 'var(--theme-primary)', borderColor: 'color-mix(in srgb, var(--theme-primary) 35%, transparent)' }}
            >
              مشتری حضوری
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onQuickAddCustomer}
            leftIcon={<Plus className="w-3.5 h-3.5 text-emerald-600" />}
            className="text-[11px] text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 h-7 px-2.5 font-bold"
          >
            مشتری جدید
          </Button>
        </div>
      </div>

      {/* Main Selected Customer Card */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full ${compact ? 'p-2 rounded-xl gap-2' : 'p-3 rounded-2xl gap-3'} border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 hover:bg-white dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all text-right flex items-center justify-between cursor-pointer shadow-2xs focus-ring`}
        >
          <div className={`flex items-center ${compact ? 'gap-2' : 'gap-2.5'} min-w-0`}>
            <div
              className={`${compact ? 'w-8 h-8 rounded-lg text-xs' : 'w-10 h-10 rounded-xl text-sm'} flex items-center justify-center font-black shrink-0 shadow-2xs`}
              style={{
                background: 'color-mix(in srgb, var(--theme-primary) 15%, transparent)',
                color: 'var(--theme-primary)',
              }}
            >
              {currentCustomer?.fullName ? currentCustomer.fullName.charAt(0) : 'م'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-black ${compact ? 'text-xs' : 'text-xs sm:text-sm'} text-slate-900 dark:text-slate-100 truncate`}>
                  {currentCustomer?.fullName || 'انتخاب مشتری'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  ({currentCustomer?.partyCode || 'PRT'})
                </span>
              </div>

              {/* Customer Financial & Contact Badges */}
              <div className={`flex items-center gap-1 flex-wrap text-[11px] ${compact ? 'mt-0.5' : 'mt-1'}`}>
                {!compact && currentCustomer?.mobile && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-700/60 px-1.5 py-0.5 rounded-md">
                    <Phone className="w-2.5 h-2.5 text-slate-400" />
                    {currentCustomer.mobile}
                  </span>
                )}

                {/* Net Financial Standing Badge */}
                {netBalanceIrr < 0 ? (
                  <Badge
                    variant="danger"
                    size="sm"
                    className="tabular-nums font-mono text-[10px] px-2 py-0.5"
                  >
                    بدهکار: {Math.abs(netBalanceDisplay).toLocaleString('fa-IR')} {currLabel}
                  </Badge>
                ) : netBalanceIrr > 0 ? (
                  <Badge
                    variant="success"
                    size="sm"
                    className="tabular-nums font-mono text-[10px] px-2 py-0.5"
                  >
                    بستانکار: {netBalanceDisplay.toLocaleString('fa-IR')} {currLabel}
                  </Badge>
                ) : (
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">
                    تسویه / بی‌حساب
                  </span>
                )}

                {/* Credit Limit Badge (if defined) */}
                {creditLimitDisplay > 0 && (
                  <span className="text-[10px] font-mono font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-1.5 py-0.5 rounded-md">
                    سقف اعتبار: {creditLimitDisplay.toLocaleString('fa-IR')} {currShort}
                  </span>
                )}

                {/* Gold Balance (for gold/jewelry profile only) */}
                {showGoldBalance && goldBalanceGrams !== undefined && goldBalanceGrams !== 0 && (
                  <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/40 px-1.5 py-0.5 rounded-md">
                    طلا: {Number(goldBalanceGrams).toLocaleString('fa-IR')} گرم
                  </span>
                )}
              </div>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {/* Dropdown Menu */}
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <div className="absolute right-0 top-full mt-2 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام، کد یا شماره تماس مشتری..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--theme-primary)] focus-ring outline-hidden transition-colors"
                autoFocus
              />

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCustomers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    مشتری منطبق یافت نشد.
                  </div>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = cust.id === selectedCustomerId;
                    const bIrr = Number(cust.transactionsSummary?.netBalanceIrr || 0);
                    const bDisplay = irrToDisplayAmount(bIrr, displayCurrency);
                    const cLimit = cust.creditLimitIrr ? irrToDisplayAmount(cust.creditLimitIrr, displayCurrency) : 0;
                    return (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => {
                          onSelectCustomer(cust.id);
                          setIsOpen(false);
                          setSearchQuery('');
                        }}
                        className={`w-full p-2.5 rounded-xl text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'font-extrabold border-r-4'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: 'var(--theme-primary)',
                                backgroundColor: 'color-mix(in srgb, var(--theme-primary) 12%, transparent)',
                                color: 'var(--theme-primary)',
                              }
                            : undefined
                        }
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{cust.fullName}</p>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-0.5 flex-wrap">
                            <span>کد: {cust.partyCode}</span>
                            {cust.mobile && <span>· {cust.mobile}</span>}
                            {cLimit > 0 && (
                              <span className="text-amber-600 dark:text-amber-400">
                                · سقف: {cLimit.toLocaleString('fa-IR')} {currShort}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {bIrr !== 0 ? (
                            <span
                              className={`text-[10px] font-mono tabular-nums px-2 py-0.5 rounded-md font-bold ${
                                bIrr < 0
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50'
                              }`}
                            >
                              {bIrr < 0
                                ? `بدهکار: ${Math.abs(bDisplay).toLocaleString('fa-IR')} ${currShort}`
                                : `بستانکار: ${bDisplay.toLocaleString('fa-IR')} ${currShort}`}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                              بی‌حساب
                            </span>
                          )}
                          {isSelected && <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-primary)' }} />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
