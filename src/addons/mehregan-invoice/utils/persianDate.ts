export function getTodayShamsi(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now).split('/').join('/');
}

export function getTodayShamsiLong(): string {
  const now = new Date();
  const weekdayFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long' });
  const dayFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric' });
  const monthFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long' });
  const yearFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric' });

  const weekday = weekdayFormatter.format(now);
  const day = dayFormatter.format(now);
  const month = monthFormatter.format(now);
  const year = yearFormatter.format(now);

  return `${weekday} ${day} ${month} ${year}`;
}
