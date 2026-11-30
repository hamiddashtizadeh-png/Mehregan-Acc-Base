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
