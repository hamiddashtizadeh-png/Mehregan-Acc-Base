import React, { useState, useEffect, useMemo } from 'react';
import { Printer, RotateCcw, SlidersHorizontal, Eye, EyeOff, FileCheck2 } from 'lucide-react';
import { ChequeRecord } from '../../types/foundation';
import { Button, Modal } from '../ui';
import { numberToWordsPersian } from '../../utils/numberToWords';

interface ChequePrintModalProps {
  cheque: ChequeRecord | null;
  onClose: () => void;
  companyName?: string;
}

type FieldKey =
  | 'dateNum'
  | 'dateWords'
  | 'amountWords'
  | 'payee'
  | 'amountNum'
  | 'description'
  | 'sayyadNumber';

interface FieldCoord {
  xMm: number; // distance from right edge in mm (RTL cheque layout)
  yMm: number; // distance from top edge in mm
  fontSizePt: number;
  visible: boolean;
}

type ChequeTemplateLayout = Record<FieldKey, FieldCoord>;

interface BankPreset {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
  layout: ChequeTemplateLayout;
}

const DEFAULT_SAYYAD_LAYOUT: ChequeTemplateLayout = {
  dateNum: { xMm: 14, yMm: 11, fontSizePt: 11, visible: true },
  dateWords: { xMm: 14, yMm: 19, fontSizePt: 9, visible: true },
  amountWords: { xMm: 22, yMm: 31, fontSizePt: 10, visible: true },
  payee: { xMm: 22, yMm: 42, fontSizePt: 11, visible: true },
  amountNum: { xMm: 118, yMm: 53, fontSizePt: 12, visible: true },
  description: { xMm: 22, yMm: 53, fontSizePt: 9, visible: true },
  sayyadNumber: { xMm: 114, yMm: 11, fontSizePt: 9, visible: false },
};

const BANK_PRESETS: BankPreset[] = [
  { id: 'SAYYAD_STD', label: 'صیادی استاندارد (عمومی)', widthMm: 175, heightMm: 85, layout: DEFAULT_SAYYAD_LAYOUT },
  {
    id: 'MELLAT',
    label: 'بانک ملت',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 15, yMm: 10, fontSizePt: 11, visible: true },
      dateWords: { xMm: 15, yMm: 18, fontSizePt: 9, visible: true },
      amountWords: { xMm: 24, yMm: 30, fontSizePt: 10, visible: true },
      payee: { xMm: 24, yMm: 41, fontSizePt: 11, visible: true },
      amountNum: { xMm: 116, yMm: 52, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'MELLI',
    label: 'بانک ملی',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 12, yMm: 11, fontSizePt: 11, visible: true },
      dateWords: { xMm: 12, yMm: 19, fontSizePt: 9, visible: true },
      amountWords: { xMm: 20, yMm: 32, fontSizePt: 10, visible: true },
      payee: { xMm: 20, yMm: 43, fontSizePt: 11, visible: true },
      amountNum: { xMm: 120, yMm: 54, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'SADERAT',
    label: 'بانک صادرات',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 16, yMm: 12, fontSizePt: 11, visible: true },
      dateWords: { xMm: 16, yMm: 20, fontSizePt: 9, visible: true },
      amountWords: { xMm: 22, yMm: 33, fontSizePt: 10, visible: true },
      payee: { xMm: 22, yMm: 44, fontSizePt: 11, visible: true },
      amountNum: { xMm: 118, yMm: 55, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'TEJARAT',
    label: 'بانک تجارت',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 14, yMm: 11, fontSizePt: 11, visible: true },
      dateWords: { xMm: 14, yMm: 18, fontSizePt: 9, visible: true },
      amountWords: { xMm: 21, yMm: 30, fontSizePt: 10, visible: true },
      payee: { xMm: 21, yMm: 42, fontSizePt: 11, visible: true },
      amountNum: { xMm: 119, yMm: 53, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'SEPAH',
    label: 'بانک سپه',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 13, yMm: 12, fontSizePt: 11, visible: true },
      dateWords: { xMm: 13, yMm: 20, fontSizePt: 9, visible: true },
      amountWords: { xMm: 23, yMm: 31, fontSizePt: 10, visible: true },
      payee: { xMm: 23, yMm: 43, fontSizePt: 11, visible: true },
      amountNum: { xMm: 117, yMm: 54, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'PASARGAD',
    label: 'بانک پاسارگاد',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 14, yMm: 10, fontSizePt: 11, visible: true },
      dateWords: { xMm: 14, yMm: 17, fontSizePt: 9, visible: true },
      amountWords: { xMm: 20, yMm: 29, fontSizePt: 10, visible: true },
      payee: { xMm: 20, yMm: 40, fontSizePt: 11, visible: true },
      amountNum: { xMm: 115, yMm: 51, fontSizePt: 12, visible: true },
    },
  },
  {
    id: 'SAMAN',
    label: 'بانک سامان',
    widthMm: 175,
    heightMm: 85,
    layout: {
      ...DEFAULT_SAYYAD_LAYOUT,
      dateNum: { xMm: 15, yMm: 11, fontSizePt: 11, visible: true },
      dateWords: { xMm: 15, yMm: 19, fontSizePt: 9, visible: true },
      amountWords: { xMm: 22, yMm: 31, fontSizePt: 10, visible: true },
      payee: { xMm: 22, yMm: 42, fontSizePt: 11, visible: true },
      amountNum: { xMm: 116, yMm: 52, fontSizePt: 12, visible: true },
    },
  },
];

const FIELD_LABELS: Record<FieldKey, string> = {
  dateNum: 'تاریخ سررسید (عدد)',
  dateWords: 'تاریخ سررسید (حروف)',
  amountWords: 'مبلغ به حروف',
  payee: 'در وجه / گیرنده',
  amountNum: 'مبلغ به عدد (ریال)',
  description: 'بابت / شرح چک',
  sayyadNumber: 'شماره صیادی',
};

const PERSIAN_MONTHS = [
  '',
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const PERSIAN_DAYS = [
  '',
  'یکم',
  'دوم',
  'سوم',
  'چهارم',
  'پنجم',
  'ششم',
  'هفتم',
  'هشتم',
  'نهم',
  'دهم',
  'یازدهم',
  'دوازدهم',
  'سیزدهم',
  'چهاردهم',
  'پانزدهم',
  'شانزدهم',
  'هفدهم',
  'هجدهم',
  'نوزدهم',
  'بیستم',
  'بیست و یکم',
  'بیست و دوم',
  'بیست و سوم',
  'بیست و چهارم',
  'بیست و پنجم',
  'بیست و ششم',
  'بیست و هفتم',
  'بیست و هشتم',
  'بیست و نهم',
  'سی‌ام',
  'سی و یکم',
];

function toPersianDigits(val: string | number): string {
  return String(val).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function jalaliDateToPersianWords(dateStr: string): string {
  const en = String(dateStr || '')
    .trim()
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
  const parts = en.split('/').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return dateStr;
  const [y, m, d] = parts;
  const dayWord = PERSIAN_DAYS[d] || numberToWordsPersian(d);
  const monthWord = PERSIAN_MONTHS[m] || '';
  const yearWord = numberToWordsPersian(y);
  return `${dayWord} ${monthWord} ${yearWord}`.trim();
}

function guessPresetFromBankName(bankName?: string): string {
  const b = (bankName || '').trim();
  if (b.includes('ملت')) return 'MELLAT';
  if (b.includes('ملی')) return 'MELLI';
  if (b.includes('صادرات')) return 'SADERAT';
  if (b.includes('تجارت')) return 'TEJARAT';
  if (b.includes('سپه')) return 'SEPAH';
  if (b.includes('پاسارگاد')) return 'PASARGAD';
  if (b.includes('سامان')) return 'SAMAN';
  return 'SAYYAD_STD';
}

const STORAGE_KEY_PREFIX = 'mehregan_cheque_print_calib_v1_';

function loadCalibration(presetId: string): {
  layout: ChequeTemplateLayout;
  offsetX: number;
  offsetY: number;
} {
  const fallback = BANK_PRESETS.find((p) => p.id === presetId) || BANK_PRESETS[0];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + presetId);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        layout: { ...fallback.layout, ...(parsed.layout || {}) },
        offsetX: Number(parsed.offsetX) || 0,
        offsetY: Number(parsed.offsetY) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { layout: structuredClone(fallback.layout), offsetX: 0, offsetY: 0 };
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const ChequePrintModal: React.FC<ChequePrintModalProps> = ({
  cheque,
  onClose,
  companyName,
}) => {
  const [presetId, setPresetId] = useState<string>('SAYYAD_STD');
  const [layout, setLayout] = useState<ChequeTemplateLayout>(() => structuredClone(DEFAULT_SAYYAD_LAYOUT));
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [showBorderGuide, setShowBorderGuide] = useState<boolean>(false);
  const [crossAccountPayee, setCrossAccountPayee] = useState<boolean>(true);
  const [showCalibration, setShowCalibration] = useState<boolean>(false);
  const [useDueDate, setUseDueDate] = useState<boolean>(true);
  const [payeeOverride, setPayeeOverride] = useState<string>('');
  const [descOverride, setDescOverride] = useState<string>('');
  const [amountSuffix, setAmountSuffix] = useState<string>('ریال تمام');

  useEffect(() => {
    if (!cheque) return;
    const guessed = guessPresetFromBankName(cheque.bankNameFa);
    setPresetId(guessed);
    const loaded = loadCalibration(guessed);
    setLayout(loaded.layout);
    setOffsetX(loaded.offsetX);
    setOffsetY(loaded.offsetY);
    setUseDueDate(true);
    setPayeeOverride(
      cheque.chequeType === 'OUTBOUND' ? cheque.partyNameFa || '' : companyName || cheque.partyNameFa || ''
    );
    setDescOverride(cheque.notesFa || '');
  }, [cheque, companyName]);

  const activePreset = useMemo(
    () => BANK_PRESETS.find((p) => p.id === presetId) || BANK_PRESETS[0],
    [presetId]
  );

  const persistCalibration = (nextLayout: ChequeTemplateLayout, nextX: number, nextY: number) => {
    try {
      localStorage.setItem(
        STORAGE_KEY_PREFIX + presetId,
        JSON.stringify({ layout: nextLayout, offsetX: nextX, offsetY: nextY })
      );
    } catch {
      // ignore
    }
  };

  const handleSelectPreset = (nextPresetId: string) => {
    setPresetId(nextPresetId);
    const loaded = loadCalibration(nextPresetId);
    setLayout(loaded.layout);
    setOffsetX(loaded.offsetX);
    setOffsetY(loaded.offsetY);
  };

  const handleResetPreset = () => {
    const fallback = BANK_PRESETS.find((p) => p.id === presetId) || BANK_PRESETS[0];
    const cloned = structuredClone(fallback.layout);
    setLayout(cloned);
    setOffsetX(0);
    setOffsetY(0);
    try {
      localStorage.removeItem(STORAGE_KEY_PREFIX + presetId);
    } catch {
      // ignore
    }
  };

  const updateField = (key: FieldKey, patch: Partial<FieldCoord>) => {
    setLayout((prev) => {
      const next = { ...prev, [key]: { ...prev[key], ...patch } };
      persistCalibration(next, offsetX, offsetY);
      return next;
    });
  };

  if (!cheque) return null;

  const activeDate = useDueDate ? cheque.dueDateJalali : cheque.issueDateJalali;
  const amountFormatted = `${toPersianDigits(Number(cheque.amountIrr || 0).toLocaleString('en-US'))}***`;
  const amountInWords = `${numberToWordsPersian(Math.round(Number(cheque.amountIrr) || 0))} ${amountSuffix}`.trim();
  const dateInWords = jalaliDateToPersianWords(activeDate);

  const fieldTexts: Record<FieldKey, string> = {
    dateNum: toPersianDigits(activeDate),
    dateWords: dateInWords,
    amountWords: amountInWords,
    payee: payeeOverride || cheque.partyNameFa,
    amountNum: amountFormatted,
    description: descOverride,
    sayyadNumber: toPersianDigits(cheque.chequeNumber),
  };

  const handlePrint = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const itemsHtml = (Object.keys(layout) as FieldKey[])
      .filter((key) => layout[key].visible && fieldTexts[key])
      .map((key) => {
        const cfg = layout[key];
        const rightMm = (cfg.xMm + offsetX).toFixed(1);
        const topMm = (cfg.yMm + offsetY).toFixed(1);
        const dir = key === 'sayyadNumber' || key === 'amountNum' || key === 'dateNum' ? 'ltr' : 'rtl';
        return `<div class="f f-${key}" style="right:${rightMm}mm; top:${topMm}mm; font-size:${cfg.fontSizePt}pt; direction:${dir};">${escapeHtml(fieldTexts[key])}</div>`;
      })
      .join('');

    const crossHtml = crossAccountPayee
      ? `<div class="cross">فقط در وجه / غیرقابل انتقال</div>`
      : '';

    const guideCss = showBorderGuide
      ? 'border: 0.4mm dashed #64748b; background: #f8fafc;'
      : 'border: none; background: transparent;';

    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>چاپ چک ${escapeHtml(cheque.chequeNumber)}</title>
<style>
  @page {
    size: ${activePreset.widthMm}mm ${activePreset.heightMm}mm;
    margin: 0;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${activePreset.widthMm}mm;
    height: ${activePreset.heightMm}mm;
    font-family: "Vazirmatn", "Estedad", Tahoma, sans-serif;
    color: #000;
    background: #fff;
  }
  .canvas {
    position: relative;
    width: ${activePreset.widthMm}mm;
    height: ${activePreset.heightMm}mm;
    overflow: hidden;
    ${guideCss}
  }
  .f {
    position: absolute;
    font-weight: 700;
    line-height: 1.3;
    white-space: nowrap;
  }
  .f-amountWords {
    max-width: 135mm;
    white-space: normal;
  }
  .f-description {
    max-width: 88mm;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cross {
    position: absolute;
    left: 6mm;
    top: 8mm;
    transform: rotate(-28deg);
    transform-origin: center;
    border-top: 0.35mm solid #000;
    border-bottom: 0.35mm solid #000;
    padding: 0.8mm 3mm;
    font-size: 7.5pt;
    font-weight: 700;
    opacity: 0.9;
  }
</style>
</head>
<body>
  <div class="canvas">
    ${crossHtml}
    ${itemsHtml}
  </div>
</body>
</html>`);
    doc.close();

    const win = iframe.contentWindow;
    setTimeout(() => {
      win?.focus();
      win?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  };

  // Preview scale: 1mm -> 3.6px for comfortable on-screen review
  const scale = 3.6;

  return (
    <Modal
      isOpen={Boolean(cheque)}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          <Printer className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          چاپ روی برگ چک صیادی ({cheque.chequeNumber})
        </span>
      }
      subtitle="کالیبراسیون دقیق میلی‌متری برای چاپ مستقیم متن روی برگ چک خام بانک‌های ایرانی"
    >
      <div className="space-y-4 text-xs dir-rtl">
        {/* Top Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              قالب بانک:
            </label>
            <select
              value={presetId}
              onChange={(e) => handleSelectPreset(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-semibold"
            >
              {BANK_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              تاریخ درج‌شده روی چک:
            </label>
            <div className="grid grid-cols-2 gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-300 dark:border-slate-600">
              <button
                type="button"
                onClick={() => setUseDueDate(true)}
                className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  useDueDate ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                سررسید
              </button>
              <button
                type="button"
                onClick={() => setUseDueDate(false)}
                className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  !useDueDate ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                صدور
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-end gap-1.5">
            <label className="inline-flex items-center gap-2 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={crossAccountPayee}
                onChange={(e) => setCrossAccountPayee(e.target.checked)}
                className="rounded border-slate-300"
              />
              خط مورب «فقط در وجه / غیرقابل انتقال»
            </label>
            <label className="inline-flex items-center gap-2 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={showBorderGuide}
                onChange={(e) => setShowBorderGuide(e.target.checked)}
                className="rounded border-slate-300"
              />
              چاپ کادر راهنما (فقط برای تست روی کاغذ ساده)
            </label>
          </div>
        </div>

        {/* Editable text overrides */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              متن «در وجه»:
            </label>
            <input
              type="text"
              value={payeeOverride}
              onChange={(e) => setPayeeOverride(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              بابت / شرح:
            </label>
            <input
              type="text"
              value={descOverride}
              onChange={(e) => setDescOverride(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              پسوند مبلغ به حروف:
            </label>
            <input
              type="text"
              value={amountSuffix}
              onChange={(e) => setAmountSuffix(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Live WYSIWYG Preview */}
        <div className="overflow-x-auto pb-2 flex justify-center">
          <div
            className="relative shrink-0 rounded-lg border-2 border-dashed border-indigo-300 dark:border-indigo-700 shadow-inner bg-gradient-to-br from-violet-50 via-white to-sky-50 text-slate-900 select-none"
            style={{
              width: `${activePreset.widthMm * scale}px`,
              height: `${activePreset.heightMm * scale}px`,
            }}
          >
            {/* Watermark label */}
            <div className="absolute inset-x-0 bottom-2 text-center text-[10px] font-bold text-slate-400/70 pointer-events-none">
              پیش‌نمایش برگ چک ({activePreset.widthMm}×{activePreset.heightMm} میلی‌متر) — {cheque.bankNameFa}
            </div>

            {crossAccountPayee && (
              <div
                className="absolute border-y border-slate-900 px-2 py-0.5 text-[9px] font-extrabold text-slate-900 pointer-events-none"
                style={{
                  left: `${6 * scale}px`,
                  top: `${8 * scale}px`,
                  transform: 'rotate(-28deg)',
                }}
              >
                فقط در وجه / غیرقابل انتقال
              </div>
            )}

            {(Object.keys(layout) as FieldKey[])
              .filter((k) => layout[k].visible && fieldTexts[k])
              .map((key) => {
                const cfg = layout[key];
                const isLtr = key === 'sayyadNumber' || key === 'amountNum' || key === 'dateNum';
                return (
                  <div
                    key={key}
                    className="absolute font-bold text-slate-950 leading-snug"
                    style={{
                      right: `${(cfg.xMm + offsetX) * scale}px`,
                      top: `${(cfg.yMm + offsetY) * scale}px`,
                      fontSize: `${Math.max(10, cfg.fontSizePt * 1.25)}px`,
                      direction: isLtr ? 'ltr' : 'rtl',
                      maxWidth: key === 'amountWords' ? `${135 * scale}px` : key === 'description' ? `${88 * scale}px` : undefined,
                    }}
                  >
                    {fieldTexts[key]}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Calibration Panel Toggle */}
        <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => setShowCalibration((v) => !v)}
              className="flex items-center gap-2 text-[11px] font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
              <span>تنظیم دقیق جایگاه فیلدها و آفست پرینتر (ذخیره خودکار)</span>
            </button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={handleResetPreset}
              leftIcon={<RotateCcw className="w-3 h-3" />}
            >
              بازنشانی قالب
            </Button>
          </div>

          {showCalibration && (
            <div className="p-3 space-y-3 bg-white dark:bg-slate-900">
              <div className="grid grid-cols-2 gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    جابه‌جایی افقی کل (mm) — مثبت به چپ:
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={offsetX}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setOffsetX(val);
                      persistCalibration(layout, val, offsetY);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 font-mono text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    جابه‌جایی عمودی کل (mm) — مثبت به پایین:
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    value={offsetY}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setOffsetY(val);
                      persistCalibration(layout, offsetX, val);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 font-mono text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(layout) as FieldKey[]).map((key) => {
                  const cfg = layout[key];
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => updateField(key, { visible: !cfg.visible })}
                        className={`p-1 rounded-lg cursor-pointer ${
                          cfg.visible ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 bg-slate-100'
                        }`}
                        title={cfg.visible ? 'مخفی کردن' : 'نمایش دادن'}
                      >
                        {cfg.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <span className="flex-1 text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate">
                        {FIELD_LABELS[key]}
                      </span>
                      <label className="text-[10px] text-slate-500">X</label>
                      <input
                        type="number"
                        step={0.5}
                        value={cfg.xMm}
                        onChange={(e) => updateField(key, { xMm: Number(e.target.value) || 0 })}
                        className="w-12 rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 text-[10px] font-mono text-center bg-white dark:bg-slate-900"
                      />
                      <label className="text-[10px] text-slate-500">Y</label>
                      <input
                        type="number"
                        step={0.5}
                        value={cfg.yMm}
                        onChange={(e) => updateField(key, { yMm: Number(e.target.value) || 0 })}
                        className="w-12 rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 text-[10px] font-mono text-center bg-white dark:bg-slate-900"
                      />
                      <label className="text-[10px] text-slate-500">pt</label>
                      <input
                        type="number"
                        step={0.5}
                        min={6}
                        max={18}
                        value={cfg.fontSizePt}
                        onChange={(e) => updateField(key, { fontSizePt: Math.max(6, Math.min(18, Number(e.target.value) || 10)) })}
                        className="w-11 rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 text-[10px] font-mono text-center bg-white dark:bg-slate-900"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
            <span>در پنجره چاپ، حاشیه (Margins) را روی None قرار دهید.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              بستن
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              چاپ روی برگ چک
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
