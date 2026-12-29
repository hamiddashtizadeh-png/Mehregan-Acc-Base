import { formatWithCommas } from './numberFormat';

export type DisplayCurrencyMode = 'IRT' | 'IRR';

export function getDisplayCurrencyMode(
  settings?: { displayCurrencyCode?: 'IRT' | 'IRR' | string } | null
): DisplayCurrencyMode {
  return settings?.displayCurrencyCode === 'IRR' ? 'IRR' : 'IRT';
}

export function getCurrencyLabel(mode: DisplayCurrencyMode): string {
  return mode === 'IRR' ? 'ریال' : 'تومان';
}

export function getCurrencyShortLabel(mode: DisplayCurrencyMode): string {
  return mode === 'IRR' ? 'ریال' : 'ت';
}

/**
 * Converts canonical backend Rial (IRR) integer to the UI display unit (Toman or Rial).
 */
export function irrToDisplayAmount(amountIrr: number | string | null | undefined, mode: DisplayCurrencyMode): number {
  const n = Number(amountIrr) || 0;
  if (mode === 'IRR') return Math.round(n);
  return Math.round(n / 10);
}

/**
 * Converts a UI-entered amount (in current DisplayCurrencyMode) back to canonical backend Rial (IRR).
 */
export function displayAmountToIrr(displayValue: number | string | null | undefined, mode: DisplayCurrencyMode): number {
  const n = Number(displayValue) || 0;
  if (mode === 'IRR') return Math.round(n);
  return Math.round(n * 10);
}

/**
 * Formats an IRR amount in the active UI unit (with 3-digit separators and Persian/Arabic formatting).
 */
export function formatIrrDisplay(
  amountIrr: number | string | null | undefined,
  mode: DisplayCurrencyMode,
  options?: { withUnit?: boolean; shortUnit?: boolean; locale?: 'fa-IR' | 'en-US' }
): string {
  const n = Number(amountIrr) || 0;
  const displayVal = mode === 'IRR' ? Math.round(n) : n / 10;
  const formatted =
    options?.locale === 'en-US'
      ? formatWithCommas(Math.round(displayVal))
      : displayVal.toLocaleString('fa-IR');
  if (options?.withUnit === false) return formatted;
  const unit = options?.shortUnit ? getCurrencyShortLabel(mode) : getCurrencyLabel(mode);
  return `${formatted} ${unit}`;
}

/**
 * Returns an informative counter-unit helper string (e.g. "معادل ۱,۲۹۲,۵۰۰,۰۰۰ ریال" when in Toman mode).
 */
export function formatCounterUnitEquivalent(
  amountIrr: number | string | null | undefined,
  mode: DisplayCurrencyMode
): string {
  const n = Math.round(Number(amountIrr) || 0);
  if (n === 0) return '';
  if (mode === 'IRT') {
    return `معادل ${n.toLocaleString('fa-IR')} ریال`;
  }
  return `معادل ${(n / 10).toLocaleString('fa-IR')} تومان`;
}

function toAsciiDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * Converts inline "940,000,000 ریال" / "۴۶۰٬۰۰۰٬۰۰۰ ریال" expressions inside
 * transaction notes/titles and printouts to the active display currency (Toman when IRT).
 * Never mutates stored backend data — pure display formatting only.
 */
export function normalizeInlineCurrencyText(
  text: string | null | undefined,
  mode: DisplayCurrencyMode
): string {
  if (!text) return '';
  if (mode === 'IRR') return text;
  // Skip explicit "(معادل ... ریال)" helper notes if someone intentionally wrote a counter-unit
  return text.replace(
    /([0-9۰-۹٠-٩][0-9۰-۹٠-٩,٬٫،\s]*[0-9۰-۹٠-٩]|[0-9۰-۹٠-٩])\s*(?:ریال|ريال)/g,
    (match, rawNum: string) => {
      // Preserve explicit negative sign handled before number naturally; skip tiny non-currency fragments
      const ascii = toAsciiDigits(rawNum).replace(/[,٬،\s]/g, '').replace(/٫/g, '.');
      const val = Number(ascii);
      if (!Number.isFinite(val) || val < 10) return match;
      const tomanVal = Math.round(val / 10);
      return `${tomanVal.toLocaleString('fa-IR')} تومان`;
    }
  );
}

