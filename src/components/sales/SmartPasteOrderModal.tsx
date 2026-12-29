import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardPaste,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { ItemRecord } from '../../types/foundation';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import {
  DisplayCurrencyMode,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';

export interface SmartPasteParsedRow {
  rowId: string;
  rawLine: string;
  selected: boolean;
  itemId: number | null;
  quantity: number;
  confidence: 'HIGH' | 'MEDIUM' | 'NONE';
  score: number;
}

export interface SmartPasteOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: ItemRecord[];
  displayCurrency: DisplayCurrencyMode;
  onInsertLines: (lines: Array<{ item: ItemRecord; quantity: number }>) => void;
  initialText?: string;
  autoAnalyze?: boolean;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const UNIT_WORDS = [
  'عدد',
  'تا',
  'تایی',
  'متر',
  'سانتی',
  'بسته',
  'کارتن',
  'جعبه',
  'کیلو',
  'کیلوگرم',
  'گرم',
  'رول',
  'حلقه',
  'جفت',
  'ست',
  'دستگاه',
  'شاخه',
  'بطری',
  'قوطی',
  'لیتر',
  'دانه',
  'برگ',
  'تخته',
  'قرقره',
  'pcs',
  'pc',
  'm',
  'kg',
];

const NOISE_WORDS = new Set([
  ...UNIT_WORDS,
  'با',
  'و',
  'در',
  'از',
  'به',
  'برای',
  'نوع',
  'مدل',
  'برند',
  'رنگ',
  'سایز',
  'لطفا',
  'لطفاً',
  'سلام',
  'برام',
  'میخوام',
  'می‌خوام',
  'بدید',
  'بفرستید',
  'ارسال',
  'فاکتور',
  'سفارش',
  'نیاز',
  'موجود',
]);

function normalizeText(input: string): string {
  let out = (input || '').trim().toLowerCase();
  for (let i = 0; i < 10; i++) {
    out = out
      .replace(new RegExp(FA_DIGITS[i], 'g'), String(i))
      .replace(new RegExp(AR_DIGITS[i], 'g'), String(i));
  }
  return out
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/[×*]/g, ' x ')
    .replace(/[^\p{L}\p{N}\s.\-/x]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSingleOrderLine(rawLine: string): { qty: number; query: string } | null {
  const cleanedRaw = rawLine.trim();
  if (!cleanedRaw) return null;

  let text = normalizeText(cleanedRaw);
  // Strip leading bullet or row number like "1)", "1.", "-"
  text = text.replace(/^\d+\s*[).\-–]\s*/, '').replace(/^[-–•*]\s*/, '').trim();
  if (!text || text.length < 2) return null;

  const unitsPattern = UNIT_WORDS.join('|');
  let qty = 1;
  let query = text;

  // Pattern 1: Leading qty + explicit unit word (e.g. "4 تا دوربین داهوا", "50 متر کابل")
  const leadUnitRe = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(?:${unitsPattern})\\b\\s*(.*)$`, 'i');
  const mLeadUnit = text.match(leadUnitRe);
  if (mLeadUnit) {
    qty = Math.max(1, Math.round(parseFloat(mLeadUnit[1])));
    query = (mLeadUnit[2] || '').trim();
    return { qty, query: query || text };
  }

  // Pattern 2: Leading "3 x item" or "x3 item"
  const leadXRe = /^(\d+(?:\.\d+)?)\s*x\s*(.+)$/i;
  const mLeadX = text.match(leadXRe);
  if (mLeadX) {
    qty = Math.max(1, Math.round(parseFloat(mLeadX[1])));
    query = mLeadX[2].trim();
    return { qty, query };
  }

  // Pattern 3: Trailing qty + explicit unit word (e.g. "کابل شبکه 50 متر", "دوربین داهوا 4 عدد")
  const trailUnitRe = new RegExp(`^(.*?)\\s+(\\d+(?:\\.\\d+)?)\\s*(?:${unitsPattern})\\s*$`, 'i');
  const mTrailUnit = text.match(trailUnitRe);
  if (mTrailUnit) {
    qty = Math.max(1, Math.round(parseFloat(mTrailUnit[2])));
    query = mTrailUnit[1].trim();
    return { qty, query: query || text };
  }

  // Pattern 4: Trailing "x 3"
  const trailXRe = /^(.*?)\s+x\s*(\d+(?:\.\d+)?)\s*$/i;
  const mTrailX = text.match(trailXRe);
  if (mTrailX) {
    qty = Math.max(1, Math.round(parseFloat(mTrailX[2])));
    query = mTrailX[1].trim();
    return { qty, query: query || text };
  }

  // Pattern 5: Leading bare number followed by text (e.g. "4 دوربین داهوا 2 مگ")
  const leadNumRe = /^(\d+)\s+(.+)$/;
  const mLeadNum = text.match(leadNumRe);
  if (mLeadNum) {
    const parsedNum = parseInt(mLeadNum[1], 10);
    if (parsedNum > 0 && parsedNum < 10000) {
      qty = parsedNum;
      query = mLeadNum[2].trim();
      return { qty, query };
    }
  }

  // Pattern 6: Trailing bare integer after Persian text (e.g. "دوربین بولت داهوا 3")
  const trailNumRe = /^(.+?[ا-یa-z])\s+(\d+)$/i;
  const mTrailNum = text.match(trailNumRe);
  if (mTrailNum) {
    const parsedNum = parseInt(mTrailNum[2], 10);
    if (parsedNum > 0 && parsedNum < 10000) {
      qty = parsedNum;
      query = mTrailNum[1].trim();
      return { qty, query };
    }
  }

  return { qty, query };
}

function scoreItemMatch(queryNorm: string, item: ItemRecord): number {
  if (!queryNorm) return 0;

  const title = normalizeText(item.titleFa || '');
  const code = normalizeText(item.itemCode || '');
  const barcode = normalizeText(item.barcode || '');
  const model = normalizeText(item.model || '');
  const brand = normalizeText(item.brandName || '');
  const cat = normalizeText(item.categoryNameFa || '');
  const haystack = `${title} ${code} ${barcode} ${model} ${brand} ${cat}`;

  if (barcode && queryNorm === barcode) return 100;
  if (code && queryNorm === code) return 98;
  if (title && queryNorm === title) return 96;
  if (title.includes(queryNorm)) return 82;

  const rawTokens = queryNorm
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !NOISE_WORDS.has(t));

  if (rawTokens.length === 0) return 0;

  let matchedWeight = 0;
  let totalWeight = 0;

  for (const tok of rawTokens) {
    const weight = tok.length >= 3 ? 2 : 1;
    totalWeight += weight;

    if (barcode && barcode === tok) {
      matchedWeight += weight * 1.4;
    } else if (code && code.includes(tok)) {
      matchedWeight += weight * 1.25;
    } else if (model && model.includes(tok)) {
      matchedWeight += weight * 1.2;
    } else if (title.includes(tok)) {
      matchedWeight += weight;
    } else if (brand.includes(tok) || cat.includes(tok)) {
      matchedWeight += weight * 0.85;
    } else if (tok.length >= 3 && haystack.includes(tok.slice(0, tok.length - 1))) {
      matchedWeight += weight * 0.45;
    }
  }

  const ratio = totalWeight > 0 ? matchedWeight / totalWeight : 0;
  return Math.min(92, Math.round(ratio * 80));
}

export const SmartPasteOrderModal: React.FC<SmartPasteOrderModalProps> = ({
  isOpen,
  onClose,
  items,
  displayCurrency,
  onInsertLines,
  initialText,
  autoAnalyze = true,
}) => {
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<SmartPasteParsedRow[] | null>(null);
  const currShort = getCurrencyShortLabel(displayCurrency);

  const itemMap = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);

  const analyzeText = (textToParse: string) => {
    const rawLines = textToParse
      .split(/\r?\n|;|؛/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: SmartPasteParsedRow[] = [];
    rawLines.forEach((rawLine, idx) => {
      const extracted = parseSingleOrderLine(rawLine);
      if (!extracted) return;

      let bestItem: ItemRecord | null = null;
      let bestScore = 0;

      for (const item of items) {
        const s = scoreItemMatch(extracted.query, item);
        if (s > bestScore) {
          bestScore = s;
          bestItem = item;
        }
      }

      const confidence: 'HIGH' | 'MEDIUM' | 'NONE' =
        bestScore >= 65 ? 'HIGH' : bestScore >= 32 ? 'MEDIUM' : 'NONE';

      parsed.push({
        rowId: `sp-${Date.now()}-${idx}`,
        rawLine,
        selected: bestItem !== null && bestScore >= 32,
        itemId: bestScore >= 25 && bestItem ? bestItem.id : null,
        quantity: extracted.qty,
        confidence,
        score: bestScore,
      });
    });

    setRows(parsed);
  };

  const handleAnalyze = () => {
    analyzeText(rawText);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialText && initialText.trim()) {
      setRawText(initialText);
      if (autoAnalyze) {
        analyzeText(initialText);
      } else {
        setRows(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialText, autoAnalyze]);

  const handleUpdateRow = (rowId: string, patch: Partial<SmartPasteParsedRow>) => {
    setRows((prev) =>
      prev
        ? prev.map((r) => {
            if (r.rowId !== rowId) return r;
            const next = { ...r, ...patch };
            if (patch.itemId !== undefined) {
              next.selected = Boolean(patch.itemId);
              next.confidence = patch.itemId ? 'HIGH' : 'NONE';
            }
            return next;
          })
        : null
    );
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => (prev ? prev.filter((r) => r.rowId !== rowId) : null));
  };

  const selectedValidLines = useMemo(() => {
    if (!rows) return [];
    const out: Array<{ item: ItemRecord; quantity: number }> = [];
    for (const r of rows) {
      if (!r.selected || !r.itemId) continue;
      const item = itemMap.get(r.itemId);
      if (!item) continue;
      out.push({ item, quantity: Math.max(1, Math.round(r.quantity || 1)) });
    }
    return out;
  }, [rows, itemMap]);

  const handleInsert = () => {
    if (selectedValidLines.length === 0) return;
    onInsertLines(selectedValidLines);
    setRawText('');
    setRows(null);
    onClose();
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="چسباندن هوشمند متن سفارش (واتساپ / تلگرام / پیامک)"
      size="xl"
    >
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-xs text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            متن سفارش مشتری را دقیقاً همان‌طور که ارسال شده اینجا بچسبانید (هر کالا در یک خط). برنامه به‌صورت خودکار تعداد و نزدیک‌ترین کالای موجود در سیستم را تشخیص می‌دهد تا قبل از افزودن به سبد بررسی و اصلاح کنید.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <ClipboardPaste className="w-4 h-4 text-indigo-500" />
              متن سفارش مشتری:
            </span>
            {rawText && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setRows(null);
                }}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                پاک کردن متن
              </button>
            )}
          </label>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={'مثال:\n4 تا دوربین داهوا 2 مگ\n2 عدد هارد 1 ترا بنفش\nکابل شبکه 50 متر'}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 leading-6"
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!rawText.trim()}
              onClick={handleAnalyze}
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              className="bg-indigo-600 hover:bg-indigo-700 font-extrabold text-xs"
            >
              تشخیص و تطبیق اقلام
            </Button>
          </div>
        </div>

        {rows !== null && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-800 dark:text-slate-200">
                نتیجه تشخیص ({rows.length.toLocaleString('fa-IR')} خط)
              </span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                {selectedValidLines.length.toLocaleString('fa-IR')} ردیف آماده افزودن به سبد
              </span>
            </div>

            {rows.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                خط معتبری برای تحلیل یافت نشد.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => {
                  const matchedItem = r.itemId ? itemMap.get(r.itemId) : null;
                  const unitPriceDisplay = matchedItem
                    ? irrToDisplayAmount(Number(matchedItem.salePriceIrr || 0), displayCurrency)
                    : 0;
                  return (
                    <div
                      key={r.rowId}
                      className={`p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 text-xs transition-colors ${
                        r.selected
                          ? 'bg-white dark:bg-slate-900'
                          : 'bg-slate-50/70 dark:bg-slate-950/40 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 sm:w-52 shrink-0">
                        <input
                          type="checkbox"
                          checked={r.selected}
                          disabled={!r.itemId}
                          onChange={(e) => handleUpdateRow(r.rowId, { selected: e.target.checked })}
                          className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate" title={r.rawLine}>
                            {r.rawLine}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold">
                            {r.confidence === 'HIGH' ? (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                تطبیق دقیق
                              </span>
                            ) : r.confidence === 'MEDIUM' ? (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="w-3 h-3" />
                                نیازمند بررسی
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                                <XCircle className="w-3 h-3" />
                                یافت نشد
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <select
                          value={r.itemId ?? ''}
                          onChange={(e) =>
                            handleUpdateRow(r.rowId, {
                              itemId: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="">-- انتخاب دستی کالا --</option>
                          {items.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.titleFa} ({it.itemCode})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={1}
                          value={r.quantity}
                          onChange={(e) =>
                            handleUpdateRow(r.rowId, {
                              quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono font-black text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                          title="تعداد"
                        />
                        <span className="w-24 text-left font-mono font-bold text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {matchedItem
                            ? `${(unitPriceDisplay * r.quantity).toLocaleString('fa-IR')} ${currShort}`
                            : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(r.rowId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="حذف ردیف"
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
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            بستن
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={selectedValidLines.length === 0}
            onClick={handleInsert}
            leftIcon={<Plus className="w-4 h-4" />}
            className="bg-emerald-600 hover:bg-emerald-700 font-black"
          >
            افزودن {selectedValidLines.length > 0 ? selectedValidLines.length.toLocaleString('fa-IR') : ''} ردیف به سبد
          </Button>
        </div>
      </div>
    </Modal>
  );
};
