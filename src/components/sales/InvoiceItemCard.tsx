import React from 'react';
import { Trash2, Barcode, Tag, Percent } from 'lucide-react';
import { QuantityStepper } from '../ui/QuantityStepper';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { PriceInput } from '../PriceInput';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
} from '../../utils/currencyUtils';

export interface CartLine {
  itemId: number;
  itemCode: string;
  itemTitleFa: string;
  unitNameFa: string;
  isSerialized: boolean;
  quantity: number;
  unitPriceIrr: number;
  discountIrr: number;
  vatAmountIrr: number;
  selectedSerials: string[];
}

export interface InvoiceItemCardProps {
  line: CartLine & { skipInventoryMovement?: boolean; isService?: boolean };
  index: number;
  displayCurrency?: DisplayCurrencyMode;
  availableStock?: number | null;
  onUpdateQuantity: (index: number, quantity: number) => void;
  onUpdatePrice: (index: number, priceDisplay: number) => void;
  onUpdateDiscount: (index: number, discountDisplay: number) => void;
  onRemove: (index: number) => void;
  onOpenSerialPicker?: (index: number) => void;
  lastCustomerPrice?: { unitPriceIrr: number; dateJalali: string; invoiceNumber: string } | null;
  onApplyLastCustomerPrice?: (index: number, unitPriceIrr: number) => void;
  onItemContextMenu?: (e: React.MouseEvent, itemId: number) => void;
}

export const InvoiceItemCard: React.FC<InvoiceItemCardProps> = ({
  line,
  index,
  displayCurrency = 'IRT',
  availableStock = null,
  onUpdateQuantity,
  onUpdatePrice,
  onUpdateDiscount,
  onRemove,
  onOpenSerialPicker,
  lastCustomerPrice = null,
  onApplyLastCustomerPrice,
  onItemContextMenu,
}) => {
  const currLabel = getCurrencyLabel(displayCurrency);
  const lineNetIrr = (line.unitPriceIrr - line.discountIrr) * line.quantity + line.vatAmountIrr;
  const lineNetDisplay = irrToDisplayAmount(lineNetIrr, displayCurrency);
  const unitPriceDisplay = irrToDisplayAmount(line.unitPriceIrr, displayCurrency);
  const discountDisplay = irrToDisplayAmount(line.discountIrr, displayCurrency);
  const isOverStock =
    availableStock !== null &&
    !line.skipInventoryMovement &&
    !line.isService &&
    line.quantity > availableStock;
  void displayAmountToIrr;

  return (
    <div
      onContextMenu={
        onItemContextMenu && line.itemId > 0
          ? (e) => onItemContextMenu(e, line.itemId)
          : undefined
      }
      className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-2xs transition-all hover:border-slate-300 dark:hover:border-slate-700"
    >
      {/* Top Row: Index Badge, Title, Code, and Delete Button */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black font-mono shrink-0 mt-0.5"
            style={{
              background: 'color-mix(in srgb, var(--theme-primary) 12%, transparent)',
              color: 'var(--theme-primary)',
            }}
          >
            {(index + 1).toLocaleString('fa-IR')}
          </span>
          <div className="min-w-0">
            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
              {line.itemTitleFa}
            </h4>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              <span>کد: {line.itemCode}</span>
              {availableStock !== null && !line.skipInventoryMovement && !line.isService && (
                <span
                  className={`font-sans px-1.5 py-0.2 rounded font-bold border ${
                    availableStock <= 0
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                      : isOverStock
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  }`}
                >
                  موجودی: {availableStock.toLocaleString('fa-IR')} {line.unitNameFa || 'عدد'}
                  {isOverStock ? ' (بیش از موجودی!)' : ''}
                </span>
              )}
              {line.isSerialized && (
                <Badge variant="purple" size="sm" className="font-sans">
                  سریال‌دار
                </Badge>
              )}
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onRemove(index)}
          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors h-9 w-9 min-h-0 min-w-0 shrink-0"
          title="حذف کالا از فاکتور"
          aria-label="حذف کالا"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {/* Serial Numbers Button if serialized */}
      {line.isSerialized && onOpenSerialPicker && (
        <Button
          type="button"
          variant={line.selectedSerials.length === line.quantity ? 'outline' : 'warning'}
          size="sm"
          onClick={() => onOpenSerialPicker(index)}
          className={`w-full justify-between font-bold text-xs h-9 px-3 rounded-xl ${
            line.selectedSerials.length === line.quantity
              ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'border-amber-300 dark:border-amber-700 animate-pulse'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Barcode className="w-3.5 h-3.5" />
            <span>
              {line.selectedSerials.length === line.quantity
                ? `سریال‌های ثبت‌شده (${line.selectedSerials.length.toLocaleString('fa-IR')})`
                : `انتخاب سریال (${line.selectedSerials.length.toLocaleString('fa-IR')} از ${line.quantity.toLocaleString('fa-IR')})`}
            </span>
          </span>
          <span className="text-[10px] font-black underline">ویرایش</span>
        </Button>
      )}

      {/* Inputs Grid: Responsive and Touch-Friendly */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        {/* Quantity Stepper */}
        <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1.5 bg-slate-50/80 dark:bg-slate-850 p-2 sm:p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">تعداد ({line.unitNameFa || 'واحد'}):</span>
          <QuantityStepper
            value={line.quantity}
            onChange={(val) => onUpdateQuantity(index, val)}
            unit={line.unitNameFa}
            size="sm"
          />
        </div>

        {/* Unit Price Input */}
        <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1.5 bg-slate-50/80 dark:bg-slate-850 p-2 sm:p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">قیمت واحد ({currLabel}):</span>
          <div className="flex flex-col items-end sm:items-stretch gap-1 w-40 sm:w-full">
            <PriceInput
              value={unitPriceDisplay}
              onChange={(val) => onUpdatePrice(index, val)}
              className="w-full text-[11px] font-mono font-bold tabular-nums py-1.5 px-2 bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
            {lastCustomerPrice && lastCustomerPrice.unitPriceIrr > 0 && (
              <button
                type="button"
                onClick={() => onApplyLastCustomerPrice?.(index, lastCustomerPrice.unitPriceIrr)}
                className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-md px-1.5 py-0.5 text-right hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors cursor-pointer truncate tabular-nums"
                title={`آخرین فروش به این مشتری در فاکتور ${lastCustomerPrice.invoiceNumber} (${lastCustomerPrice.dateJalali}) — کلیک برای اعمال`}
              >
                آخرین فروش: {irrToDisplayAmount(lastCustomerPrice.unitPriceIrr, displayCurrency).toLocaleString('fa-IR')}
              </button>
            )}
          </div>
        </div>

        {/* Unit Discount Input */}
        <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1.5 bg-slate-50/80 dark:bg-slate-850 p-2 sm:p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">تخفیف واحد ({currLabel}):</span>
          <PriceInput
            value={discountDisplay}
            onChange={(val) => onUpdateDiscount(index, val)}
            className="w-28 sm:w-full text-xs font-mono py-1.5 px-2 bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            placeholder="۰"
            unit={currLabel}
          />
        </div>
      </div>

      {/* Bottom Summary: Line Total */}
      <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80">
        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">جمع کل ردیف:</span>
        <div className="flex items-baseline gap-1 text-emerald-700 dark:text-emerald-400">
          <span className="font-black font-mono text-base sm:text-lg tabular-nums">
            {lineNetDisplay.toLocaleString('fa-IR')}
          </span>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{currLabel}</span>
        </div>
      </div>
    </div>
  );
};
