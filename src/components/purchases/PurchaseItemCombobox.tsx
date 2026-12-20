import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check, Package, AlertTriangle, X, Plus } from 'lucide-react';
import { ItemRecord } from '../../types/foundation';
import { DisplayCurrencyMode, formatIrrDisplay } from '../../utils/currencyUtils';

function normalizeSearchToken(input: string): string {
  const faDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arDigits = '٠١٢٣٤٥٦٧٨٩';
  let out = (input || '').trim().toLowerCase();
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(faDigits[i], 'g'), String(i)).replace(new RegExp(arDigits[i], 'g'), String(i));
  }
  return out.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ');
}

export function getPurchaseItemStockMeta(item: ItemRecord, warehouseId: number) {
  const totalStock = Number(item.totalStock ?? item.inventoryOnHand ?? 0);
  const hasWhStock =
    Boolean(item.warehouseStocks) &&
    Object.prototype.hasOwnProperty.call(item.warehouseStocks, warehouseId);
  const warehouseStock = hasWhStock ? Number(item.warehouseStocks![warehouseId] ?? 0) : null;
  const activeStock = warehouseStock !== null ? warehouseStock : totalStock;
  const minAlert = Number(item.minStockAlert || 0);
  const unit = item.unitNameFa || 'عدد';
  const isZero = activeStock <= 0;
  const isLow = !isZero && activeStock <= minAlert;
  return {
    totalStock,
    warehouseStock,
    activeStock,
    unit,
    isZero,
    isLow,
  };
}

interface PurchaseItemComboboxProps {
  items: ItemRecord[];
  selectedItemId: number;
  warehouseId: number;
  displayCurrency: DisplayCurrencyMode;
  onSelectItem: (item: ItemRecord) => void;
  onCreateNewItem?: (seedQuery: string) => void;
}

export const PurchaseItemCombobox: React.FC<PurchaseItemComboboxProps> = ({
  items,
  selectedItemId,
  warehouseId,
  displayCurrency,
  onSelectItem,
  onCreateNewItem,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeSearchToken(query);
    if (!q) return items.slice(0, 40);
    const tokens = q.split(' ').filter(Boolean);
    const matches = items.filter((item) => {
      const haystack = normalizeSearchToken(
        [
          item.titleFa,
          item.itemCode,
          item.model,
          item.barcode || '',
          item.categoryNameFa || '',
          item.brandName || '',
        ].join(' ')
      );
      return tokens.every((t) => haystack.includes(t));
    });

    matches.sort((a, b) => {
      const aExact =
        normalizeSearchToken(a.barcode || '') === q || normalizeSearchToken(a.itemCode) === q ? 1 : 0;
      const bExact =
        normalizeSearchToken(b.barcode || '') === q || normalizeSearchToken(b.itemCode) === q ? 1 : 0;
      return bExact - aExact;
    });

    return matches.slice(0, 40);
  }, [items, query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  const selectedStock = selectedItem ? getPurchaseItemStockMeta(selectedItem, warehouseId) : null;

  const handleChoose = (item: ItemRecord) => {
    onSelectItem(item);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full text-right px-2.5 py-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-slate-900'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400'
        }`}
      >
        <div className="min-w-0 flex-1">
          {selectedItem ? (
            <div className="space-y-0.5">
              <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedItem.titleFa} {selectedItem.isSerialized ? '★' : ''}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="font-mono">{selectedItem.itemCode}</span>
                {selectedStock && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded font-bold ${
                      selectedStock.isZero
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : selectedStock.isLow
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    موجودی: {selectedStock.activeStock.toLocaleString('fa-IR')} {selectedStock.unit}
                    {selectedStock.warehouseStock !== null &&
                      selectedStock.warehouseStock !== selectedStock.totalStock && (
                        <span className="opacity-80">
                          {' '}
                          (کل: {selectedStock.totalStock.toLocaleString('fa-IR')})
                        </span>
                      )}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <span className="text-slate-400 font-medium">انتخاب یا جستجوی کالا...</span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-blue-600' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 left-0 sm:w-[360px] mt-1.5 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (filteredItems.length > 0) {
                      setHighlightIndex((prev) => (prev + 1) % filteredItems.length);
                    }
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (filteredItems.length > 0) {
                      setHighlightIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
                    }
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const picked = filteredItems[highlightIndex] || filteredItems[0];
                    if (picked) handleChoose(picked);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsOpen(false);
                  }
                }}
                placeholder="جستجو با نام، کد، مدل، بارکد..."
                className="w-full pr-8 pl-7 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute left-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredItems.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400 space-y-2">
                <div>کالایی با عبارت «{query}» یافت نشد.</div>
                {onCreateNewItem && (
                  <button
                    type="button"
                    onClick={() => {
                      const seed = query.trim();
                      setIsOpen(false);
                      setQuery('');
                      onCreateNewItem(seed);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>تعریف کالای جدید{query.trim() ? ` «${query.trim()}»` : ''}</span>
                  </button>
                )}
              </div>
            ) : (
              filteredItems.map((item, i) => {
                const stock = getPurchaseItemStockMeta(item, warehouseId);
                const isSelected = item.id === selectedItemId;
                const isHighlighted = i === highlightIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChoose(item)}
                    onMouseEnter={() => setHighlightIndex(i)}
                    className={`w-full text-right px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : isSelected
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                          {item.titleFa} {item.isSerialized ? '★' : ''}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                        {item.itemCode}
                        {item.model ? ` · ${item.model}` : ''}
                        {item.categoryNameFa ? ` · ${item.categoryNameFa}` : ''}
                      </div>
                    </div>

                    <div className="text-left shrink-0 space-y-0.5">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                          stock.isZero
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            : stock.isLow
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {stock.isZero ? (
                          <AlertTriangle className="w-2.5 h-2.5" />
                        ) : (
                          <Package className="w-2.5 h-2.5" />
                        )}
                        {stock.isZero
                          ? `ناموجود (۰ ${stock.unit})`
                          : `${stock.activeStock.toLocaleString('fa-IR')} ${stock.unit}`}
                      </span>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        خرید: {formatIrrDisplay(item.purchasePriceIrr || 0, displayCurrency)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {onCreateNewItem && (
            <div className="p-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/70">
              <button
                type="button"
                onClick={() => {
                  const seed = query.trim();
                  setIsOpen(false);
                  setQuery('');
                  onCreateNewItem(seed);
                }}
                className="w-full py-1.5 rounded-xl text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>تعریف کالای جدید و انتخاب در این ردیف</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
