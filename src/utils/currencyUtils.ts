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
