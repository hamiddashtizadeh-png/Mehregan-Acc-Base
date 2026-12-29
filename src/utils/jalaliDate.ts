/**
 * Accurate Jalali (Shamsi) Date Utility & Helpers for Mehregan ERP
 */

export function isJalaliLeapYear(jy: number): boolean {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2093,
    2119, 2629, 2975, 3044, 3564, 3731
  ];
  let jp = breaks[0];
  let jump = 0;
  let leap = false;
  if (jy < jp || jy >= 3833) return false;

  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    jp = jm;
  }
  let n = jy - jp;
  if (jump - n < 6) n = n - jump;
  leap = ((((n + 25) % 33) + 1) % 4) === 0;
  return leap;
}

export function getTodayJalali(): string {
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Tehran',
    });
    const parts = formatter.formatToParts(new Date());
    let y = '1405';
    let m = '01';
    let d = '25';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') m = p.value;
      if (p.type === 'day') d = p.value;
    }
    // Normalize Persian numerals to English digits
    const enY = y.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
    const enM = m.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).padStart(2, '0');
    const enD = d.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).padStart(2, '0');
    return `${enY}/${enM}/${enD}`;
  } catch {
    return '1405/01/25';
  }
}

export function getJalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function addJalaliMonths(dateStr: string, monthsToAdd: number): string {
  const base = (dateStr || getTodayJalali()).trim();
  const normalized = base.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
  const parts = normalized.split('/').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return getTodayJalali();
  }
  let [y, m, d] = parts;
  const totalMonths = (m - 1) + Math.trunc(monthsToAdd);
  y += Math.floor(totalMonths / 12);
  m = ((totalMonths % 12) + 12) % 12 + 1;
  const maxDay = getJalaliMonthDays(y, m);
  if (d > maxDay) d = maxDay;
  if (d < 1) d = 1;
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
}

export function jalaliToDayNumber(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const normalized = String(dateStr)
    .trim()
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
  const parts = normalized.split(/[/-]/).map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  const [y, m, d] = parts;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  // Approximate continuous day counter anchored on Jalali year + exact month/leap days
  let days = (y - 1400) * 365;
  for (let yr = Math.min(1400, y); yr < Math.max(1400, y); yr++) {
    if (isJalaliLeapYear(yr)) {
      days += y >= 1400 ? 1 : -1;
    }
  }
  for (let mo = 1; mo < m; mo++) {
    days += getJalaliMonthDays(y, mo);
  }
  days += d;
  return days;
}

export function diffJalaliDays(fromJalali: string | null | undefined, toJalali?: string): number | null {
  const fromDay = jalaliToDayNumber(fromJalali);
  const toDay = jalaliToDayNumber(toJalali || getTodayJalali());
  if (fromDay === null || toDay === null) return null;
  return toDay - fromDay;
}

export function addJalaliDays(dateStr: string | null | undefined, daysToAdd: number): string {
  const base = (dateStr || getTodayJalali()).trim();
  const normalized = base
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
  const parts = normalized.split(/[/-]/).map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n <= 0)) {
    return getTodayJalali();
  }
  let [y, m, d] = parts;
  let remaining = Math.trunc(daysToAdd);
  while (remaining > 0) {
    const dim = getJalaliMonthDays(y, m);
    if (d + remaining <= dim) {
      d += remaining;
      remaining = 0;
    } else {
      remaining -= (dim - d + 1);
      d = 1;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }
  while (remaining < 0) {
    if (d + remaining >= 1) {
      d += remaining;
      remaining = 0;
    } else {
      remaining += d;
      m -= 1;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      d = getJalaliMonthDays(y, m);
    }
  }
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
}

/**
 * Normalizes Persian/Arabic numerals, hyphens, and single-digit month/day segments
 * into canonical YYYY/MM/DD format for reliable comparison and JalaliDatePicker display.
 */
export function normalizeJalaliDateString(
  raw: string | null | undefined,
  fallback = ''
): string {
  if (!raw) return fallback;
  const cleaned = String(raw)
    .trim()
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .replace(/-/g, '/');
  const match = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (!match) return fallback || cleaned;
  const [, y, m, d] = match;
  return `${y}/${m.padStart(2, '0')}/${d.padStart(2, '0')}`;
}
