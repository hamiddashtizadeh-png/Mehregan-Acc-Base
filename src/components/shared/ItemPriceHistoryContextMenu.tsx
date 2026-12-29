import React, { useEffect, useMemo } from 'react';
import { History, ShoppingBag, ShoppingCart, X } from 'lucide-react';
import {
  ItemRecord,
  PurchaseInvoiceRecord,
  SalesInvoiceRecord,
} from '../../types/foundation';
import { DisplayCurrencyMode, formatIrrDisplay } from '../../utils/currencyUtils';
import { normalizeJalaliDateString } from '../../utils/jalaliDate';

export interface ItemPriceHistoryMenuState {
  itemId: number;
  x: number;
  y: number;
}

export interface ItemPriceHistoryContextMenuProps {
  menu: ItemPriceHistoryMenuState | null;
  onClose: () => void;
  items: ItemRecord[];
  salesInvoices: SalesInvoiceRecord[];
  purchaseInvoices: PurchaseInvoiceRecord[];
  displayCurrency: DisplayCurrencyMode;
}

export const ItemPriceHistoryContextMenu: React.FC<ItemPriceHistoryContextMenuProps> = ({
  menu,
  onClose,
  items,
  salesInvoices,
  purchaseInvoices,
  displayCurrency,
}) => {
  useEffect(() => {
    if (!menu) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleMouseDown = () => onClose();
    const handleScroll = () => onClose();

    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menu, onClose]);

  const data = useMemo(() => {
    if (!menu) return null;
    const item = items.find((i) => i.id === menu.itemId);
    if (!item) return null;

    const purchaseHistory: Array<{
      unitPriceIrr: number;
      dateJalali: string;
      sortKey: string;
      id: number;
      partyName: string;
      qty: number;
    }> = [];

    for (const inv of purchaseInvoices || []) {
      if (inv.status === 'CANCELLED') continue;
      for (const line of inv.lines || []) {
        if (line.itemId === item.id) {
          const normDate = normalizeJalaliDateString(inv.dateJalali);
          purchaseHistory.push({
            unitPriceIrr: Number(line.unitPriceIrr || line.finalLandedCostPerUnitIrr || 0),
            dateJalali: normDate || inv.dateJalali || '—',
            sortKey: normDate,
            id: inv.id,
            partyName: inv.supplierTitleFa || '',
            qty: Number(line.quantity || 0),
          });
        }
      }
    }
    purchaseHistory.sort((a, b) => {
      if (b.sortKey !== a.sortKey) return b.sortKey.localeCompare(a.sortKey);
      return b.id - a.id;
    });

    const salesHistory: Array<{
      unitPriceIrr: number;
      dateJalali: string;
      sortKey: string;
      id: number;
      partyName: string;
      qty: number;
    }> = [];

    for (const inv of salesInvoices || []) {
      if (inv.status === 'CANCELLED') continue;
      for (const line of inv.lines || []) {
        if (line.itemId === item.id) {
          const normDate = normalizeJalaliDateString(inv.dateJalali);
          salesHistory.push({
            unitPriceIrr: Number(line.unitPriceIrr || 0),
            dateJalali: normDate || inv.dateJalali || '—',
            sortKey: normDate,
            id: inv.id,
            partyName: inv.customerTitleFa || '',
            qty: Number(line.quantity || 0),
          });
        }
      }
    }
    salesHistory.sort((a, b) => {
      if (b.sortKey !== a.sortKey) return b.sortKey.localeCompare(a.sortKey);
      return b.id - a.id;
    });

    return {
      item,
      lastPurchase: purchaseHistory[0] || null,
      lastSale: salesHistory[0] || null,
      recentSales: salesHistory.slice(0, 3),
    };
  }, [menu, items, salesInvoices, purchaseInvoices]);

  if (!menu || !data) return null;

  const menuWidth = 268;
  const menuHeight = 235;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const clampedLeft = Math.max(8, Math.min(menu.x, vw - menuWidth - 8));
  const clampedTop = Math.max(8, Math.min(menu.y, vh - menuHeight - 8));

  return (
    <div
      dir="rtl"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ top: clampedTop, left: clampedLeft, width: menuWidth }}
      className="fixed z-[120] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-1.5 min-w-0">
          <History className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="font-extrabold text-[11px] text-slate-900 dark:text-slate-100 truncate">
            {data.item.titleFa}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
          title="بستن"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="p-2.5 space-y-2">
        {/* Last Purchase */}
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/60">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-800 dark:text-sky-300 shrink-0">
            <ShoppingBag className="w-3 h-3" />
            آخرین خرید:
          </span>
          <div className="text-left min-w-0">
            <div className="font-mono font-black text-[11px] text-sky-950 dark:text-sky-100 tabular-nums">
              {data.lastPurchase
                ? formatIrrDisplay(data.lastPurchase.unitPriceIrr, displayCurrency)
                : Number(data.item.purchasePriceIrr || 0) > 0
                ? formatIrrDisplay(data.item.purchasePriceIrr, displayCurrency)
                : 'ثبت نشده'}
            </div>
            <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {data.lastPurchase ? data.lastPurchase.dateJalali : 'قیمت پایه کالا'}
            </div>
          </div>
        </div>

        {/* Last Sale */}
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0">
            <ShoppingCart className="w-3 h-3" />
            آخرین فروش:
          </span>
          <div className="text-left min-w-0">
            <div className="font-mono font-black text-[11px] text-emerald-950 dark:text-emerald-100 tabular-nums">
              {data.lastSale
                ? formatIrrDisplay(data.lastSale.unitPriceIrr, displayCurrency)
                : Number(data.item.salePriceIrr || 0) > 0
                ? formatIrrDisplay(data.item.salePriceIrr, displayCurrency)
                : 'ثبت نشده'}
            </div>
            <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {data.lastSale ? data.lastSale.dateJalali : 'قیمت پایه کالا'}
            </div>
          </div>
        </div>

        {/* Last 3 Sales */}
        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
          <div className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 px-0.5">
            ۳ فروش آخر این کالا:
          </div>
          {data.recentSales.length === 0 ? (
            <div className="text-[10px] text-slate-400 dark:text-slate-500 text-center py-1.5">
              هنوز فروش ثبت‌شده‌ای وجود ندارد.
            </div>
          ) : (
            <div className="space-y-1">
              {data.recentSales.map((s, idx) => (
                <div
                  key={`${s.id}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-[10px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {s.partyName || 'مشتری'}
                    </div>
                    <div className="text-[9px] text-slate-400 tabular-nums">
                      {s.dateJalali} • {s.qty.toLocaleString('fa-IR')} عدد
                    </div>
                  </div>
                  <div className="font-mono font-bold text-slate-900 dark:text-slate-100 shrink-0 tabular-nums">
                    {formatIrrDisplay(s.unitPriceIrr, displayCurrency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
