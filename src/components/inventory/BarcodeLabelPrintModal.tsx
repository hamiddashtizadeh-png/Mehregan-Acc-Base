import React, { useMemo, useState } from 'react';
import { Barcode, Printer, Search, CheckSquare, Square, Tag } from 'lucide-react';
import { ItemRecord } from '../../types/foundation';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import { printHtmlContent } from '../../utils/printUtils';
import { showToast } from '../ui/ToastProvider';

export interface BarcodeLabelPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: ItemRecord[];
  displayCurrency: DisplayCurrencyMode;
  storeTitleFa?: string;
}

type LabelSizeKey = 'SMALL_40x25' | 'SHELF_50x30' | 'WIDE_60x40';

const LABEL_SIZES: Record<
  LabelSizeKey,
  { labelFa: string; widthMm: number; heightMm: number; titleSize: string; priceSize: string }
> = {
  SMALL_40x25: { labelFa: 'کوچک ۴۰×۲۵ میلی‌متر', widthMm: 40, heightMm: 25, titleSize: '8px', priceSize: '10px' },
  SHELF_50x30: { labelFa: 'استاندارد قفسه ۵۰×۳۰ میلی‌متر', widthMm: 50, heightMm: 30, titleSize: '9px', priceSize: '12px' },
  WIDE_60x40: { labelFa: 'بزرگ ۶۰×۴۰ میلی‌متر', widthMm: 60, heightMm: 40, titleSize: '11px', priceSize: '14px' },
};

// Standard Code-39 encoding map (deterministic, offline-safe, works in thermal/A4 printers)
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn',
  F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn',
  P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', $: 'nwnwnwnnn',
};

function sanitizeCode39(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^0-9A-Z\-.\s/+%$]/g, '');
  return cleaned || '0001';
}

function buildCode39BarsSvgInner(value: string, height = 34): { svg: string; width: number } {
  const text = `*${sanitizeCode39(value)}*`;
  let x = 4;
  const rects: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const pattern = CODE39_MAP[text[i]] || CODE39_MAP['-'];
    for (let j = 0; j < pattern.length; j++) {
      const barWidth = pattern[j] === 'w' ? 2.6 : 1.1;
      if (j % 2 === 0) {
        rects.push(`<rect x="${x.toFixed(1)}" y="0" width="${barWidth.toFixed(1)}" height="${height}" fill="#0f172a"/>`);
      }
      x += barWidth;
    }
    x += 1.4; // inter-character gap
  }
  const totalWidth = Math.ceil(x + 4);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" style="width:100%;max-width:100%;height:${height}px;display:block;">${rects.join('')}</svg>`,
    width: totalWidth,
  };
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const BarcodeLabelPrintModal: React.FC<BarcodeLabelPrintModalProps> = ({
  isOpen,
  onClose,
  items,
  displayCurrency,
  storeTitleFa = 'فروشگاه',
}) => {
  const currLabel = getCurrencyLabel(displayCurrency);
  const [search, setSearch] = useState('');
  const [onlyMissingBarcode, setOnlyMissingBarcode] = useState(false);
  const [labelSize, setLabelSize] = useState<LabelSizeKey>('SHELF_50x30');
  const [showStoreName, setShowStoreName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showSku, setShowSku] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [selectedCopies, setSelectedCopies] = useState<Record<number, number>>({});

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (onlyMissingBarcode && item.barcode && item.barcode.trim()) return false;
      if (!q) return true;
      return (
        (item.titleFa || '').toLowerCase().includes(q) ||
        (item.itemCode || '').toLowerCase().includes(q) ||
        (item.barcode || '').toLowerCase().includes(q) ||
        (item.model || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, onlyMissingBarcode]);

  const selectedEntries = useMemo(() => {
    return items
      .filter((it) => (selectedCopies[it.id] || 0) > 0)
      .map((item) => ({ item, copies: selectedCopies[item.id] }));
  }, [items, selectedCopies]);

  const totalLabelsCount = selectedEntries.reduce((sum, e) => sum + e.copies, 0);

  const toggleItem = (itemId: number) => {
    setSelectedCopies((prev) => {
      const next = { ...prev };
      if (next[itemId]) {
        delete next[itemId];
      } else {
        next[itemId] = 1;
      }
      return next;
    });
  };

  const setItemCopies = (itemId: number, copies: number) => {
    const safe = Math.max(0, Math.min(200, Math.round(copies || 0)));
    setSelectedCopies((prev) => {
      const next = { ...prev };
      if (safe <= 0) delete next[itemId];
      else next[itemId] = safe;
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedCopies((prev) => {
      const next = { ...prev };
      for (const it of filteredItems) {
        if (!next[it.id]) next[it.id] = 1;
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setSelectedCopies({});
  };

  const handlePrint = () => {
    if (selectedEntries.length === 0) return;
    const size = LABEL_SIZES[labelSize];
    const cardsHtml: string[] = [];

    for (const { item, copies } of selectedEntries) {
      const codeValue = sanitizeCode39(item.barcode?.trim() || item.itemCode || `ITM${item.id}`);
      const barcodeData = showBarcode ? buildCode39BarsSvgInner(codeValue, labelSize === 'SMALL_40x25' ? 24 : 32) : null;
      const priceText = irrToDisplayAmount(Number(item.salePriceIrr || 0), displayCurrency).toLocaleString('fa-IR');

      const card = `
        <div class="label-card">
          ${showStoreName ? `<div class="store">${escapeHtml(storeTitleFa)}</div>` : ''}
          <div class="title">${escapeHtml(item.titleFa)}</div>
          ${showPrice ? `<div class="price"><span>${priceText}</span> <small>${escapeHtml(currLabel)}</small></div>` : ''}
          ${barcodeData ? `<div class="bc-wrap">${barcodeData.svg}<div class="bc-text">${escapeHtml(codeValue)}</div></div>` : ''}
          ${showSku && !barcodeData ? `<div class="sku">کد: ${escapeHtml(item.itemCode)}</div>` : ''}
          ${showSku && barcodeData ? `<div class="sku-inline">کد: ${escapeHtml(item.itemCode)}</div>` : ''}
        </div>
      `;

      for (let i = 0; i < copies; i++) {
        cardsHtml.push(card);
      }
    }

    const bodyHtml = `
      <style>
        .barcode-sheet { display: flex; flex-wrap: wrap; gap: 3mm; align-items: flex-start; direction: rtl; }
        .barcode-sheet .label-card {
          width: ${size.widthMm}mm;
          height: ${size.heightMm}mm;
          border: 0.4pt dashed #94a3b8;
          border-radius: 1.5mm;
          padding: 1.6mm 2mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          align-items: center;
          text-align: center;
          page-break-inside: avoid;
          break-inside: avoid;
          overflow: hidden;
          background: #fff;
        }
        .barcode-sheet .store { font-size: 7px; font-weight: 700; color: #475569; line-height: 1.1; }
        .barcode-sheet .title { font-size: ${size.titleSize}; font-weight: 800; line-height: 1.2; max-height: 2.5em; overflow: hidden; width: 100%; }
        .barcode-sheet .price { font-size: ${size.priceSize}; font-weight: 900; color: #0f172a; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .barcode-sheet .price small { font-size: 7px; font-weight: 700; color: #475569; }
        .barcode-sheet .bc-wrap { width: 100%; }
        .barcode-sheet .bc-text { font-family: monospace; font-size: 7px; letter-spacing: 0.8px; color: #334155; margin-top: 0.5mm; }
        .barcode-sheet .sku, .barcode-sheet .sku-inline { font-family: monospace; font-size: 6.5px; color: #64748b; }
        @media print {
          .barcode-sheet .label-card { border-color: #cbd5e1; }
        }
      </style>
      <div class="barcode-sheet">${cardsHtml.join('')}</div>
    `;

    printHtmlContent({ title: 'چاپ برچسب قیمت و بارکد', bodyHtml });
    showToast({
      variant: 'success',
      title: 'آماده چاپ شد',
      message: `${totalLabelsCount.toLocaleString('fa-IR')} برچسب به پنجره چاپ ارسال گردید.`,
    });
  };

  const previewItem = selectedEntries[0]?.item || filteredItems[0] || null;
  const previewCode = previewItem
    ? sanitizeCode39(previewItem.barcode?.trim() || previewItem.itemCode || `ITM${previewItem.id}`)
    : 'ITM-1001';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="چاپ برچسب قیمت قفسه و لیبل بارکد اختصاصی"
      size="xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Right 7 cols: Item Selector */}
          <div className="lg:col-span-7 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی نام، کد کالا یا بارکد..."
                  className="w-full pr-8 pl-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={onlyMissingBarcode}
                  onChange={(e) => setOnlyMissingBarcode(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-indigo-600"
                />
                فقط بدون بارکد کارخانه‌ای
              </label>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  انتخاب همه فیلترشده ({filteredItems.length.toLocaleString('fa-IR')})
                </button>
                {selectedEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    لغو انتخاب‌ها
                  </button>
                )}
              </div>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                مجموع لیبل: {totalLabelsCount.toLocaleString('fa-IR')} عدد
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  کالایی با این فیلتر یافت نشد.
                </div>
              ) : (
                filteredItems.slice(0, 120).map((item) => {
                  const copies = selectedCopies[item.id] || 0;
                  const isSelected = copies > 0;
                  const hasFactoryBarcode = Boolean(item.barcode && item.barcode.trim());
                  return (
                    <div
                      key={item.id}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                        isSelected
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.titleFa}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                            کد: {item.itemCode}
                            {hasFactoryBarcode ? ` · بارکد: ${item.barcode}` : ' · بارکد اختصاصی از کد کالا'}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums hidden sm:inline">
                          {irrToDisplayAmount(Number(item.salePriceIrr || 0), displayCurrency).toLocaleString('fa-IR')}
                        </span>
                        {isSelected && (
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={copies}
                            onChange={(e) => setItemCopies(item.id, Number(e.target.value))}
                            className="w-14 px-1.5 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 text-center font-mono font-bold text-xs tabular-nums"
                            title="تعداد برچسب"
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Left 5 cols: Settings & Live Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-indigo-500" />
                <span>تنظیمات چاپ برچسب</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  اندازه لیبل:
                </label>
                <select
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value as LabelSizeKey)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(LABEL_SIZES) as LabelSizeKey[]).map((key) => (
                    <option key={key} value={key}>
                      {LABEL_SIZES[key].labelFa}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPrice}
                    onChange={(e) => setShowPrice(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600"
                  />
                  نمایش قیمت فروش
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBarcode}
                    onChange={(e) => setShowBarcode(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600"
                  />
                  نمایش بارکد خطی
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSku}
                    onChange={(e) => setShowSku(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600"
                  />
                  نمایش کد کالا
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showStoreName}
                    onChange={(e) => setShowStoreName(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600"
                  />
                  نمایش نام فروشگاه
                </label>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-950/60 flex flex-col items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                پیش‌نمایش برچسب ({LABEL_SIZES[labelSize].widthMm}×{LABEL_SIZES[labelSize].heightMm} میلی‌متر)
              </span>
              <div className="w-full max-w-[230px] bg-white text-slate-900 border border-slate-300 rounded-lg p-2.5 shadow-sm flex flex-col items-center text-center gap-1">
                {showStoreName && (
                  <span className="text-[9px] font-bold text-slate-500 truncate w-full">
                    {storeTitleFa}
                  </span>
                )}
                <span className="text-xs font-extrabold leading-tight line-clamp-2 w-full">
                  {previewItem ? previewItem.titleFa : 'نمونه نام کالا'}
                </span>
                {showPrice && (
                  <span className="text-sm font-black font-mono tabular-nums">
                    {previewItem
                      ? irrToDisplayAmount(Number(previewItem.salePriceIrr || 0), displayCurrency).toLocaleString('fa-IR')
                      : '۱,۲۵۰,۰۰۰'}{' '}
                    <small className="font-sans text-[10px] text-slate-500 font-bold">{currLabel}</small>
                  </span>
                )}
                {showBarcode && (
                  <div className="w-full pt-0.5">
                    <div
                      className="w-full overflow-hidden"
                      // Safe deterministic SVG generated from sanitized Code-39 characters only
                      dangerouslySetInnerHTML={{
                        __html: buildCode39BarsSvgInner(previewCode, 28).svg,
                      }}
                    />
                    <span className="block font-mono text-[9px] text-slate-600 tracking-wider mt-0.5">
                      {previewCode}
                    </span>
                  </div>
                )}
                {showSku && (
                  <span className="font-mono text-[9px] text-slate-500">
                    کد: {previewItem?.itemCode || 'ITM-1001'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            بستن
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={totalLabelsCount === 0}
            onClick={handlePrint}
            leftIcon={<Printer className="w-4 h-4" />}
            className="bg-emerald-600 hover:bg-emerald-700 font-black"
          >
            چاپ {totalLabelsCount > 0 ? totalLabelsCount.toLocaleString('fa-IR') : ''} برچسب
          </Button>
        </div>
      </div>
    </Modal>
  );
};
