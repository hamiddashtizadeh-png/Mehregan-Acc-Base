const ones = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const teens = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانده', 'شانزده', 'هفده', 'هجده', 'نوزده'].map((w, idx) =>
  idx === 5 ? 'پانزده' : w
);
const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const hundreds = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const thousands = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون'];

function convertThreeDigits(num: number): string {
  if (num === 0) return '';
  const parts: string[] = [];

  const h = Math.floor(num / 100);
  const remainder = num % 100;

  if (h > 0) parts.push(hundreds[h]);

  if (remainder > 0) {
    if (remainder < 10) {
      parts.push(ones[remainder]);
    } else if (remainder < 20) {
      parts.push(teens[remainder - 10]);
    } else {
      const t = Math.floor(remainder / 10);
      const o = remainder % 10;
      parts.push(tens[t]);
      if (o > 0) parts.push(ones[o]);
    }
  }

  return parts.join(' و ');
}

export function numberToPersianWords(amount: number | string | undefined | null): string {
  const num = Math.round(Number(amount || 0));
  if (Number.isNaN(num) || num === 0) return 'صفر تومان';
  if (num < 0) return 'منفی ' + numberToPersianWords(Math.abs(num));

  const parts: string[] = [];
  let temp = num;
  let groupIndex = 0;

  while (temp > 0) {
    const chunk = temp % 1000;
    if (chunk > 0) {
      const chunkText = convertThreeDigits(chunk);
      const groupName = thousands[groupIndex];
      parts.unshift(groupName ? `${chunkText} ${groupName}` : chunkText);
    }
    temp = Math.floor(temp / 1000);
    groupIndex++;
  }

  return parts.join(' و ') + ' تومان';
}

export function toPersianDigits(n: string | number | undefined | null): string {
  if (n === null || n === undefined) return '';
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(n).replace(/[0-9]/g, (w) => persianDigits[Number(w)]);
}

export function formatPrice(n: number | string | undefined | null): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '۰';
  const parts = Math.round(Number(n)).toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return toPersianDigits(parts[0]);
}

export function parsePrice(val: string | number | undefined | null): number {
  if (!val) return 0;
  const english = String(val)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/,/g, '')
    .trim();
  const num = parseFloat(english);
  return Number.isNaN(num) ? 0 : num;
}
