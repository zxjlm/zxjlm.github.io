const formatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeZone: 'Asia/Shanghai' });

function validDate(value?: string | null) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return null;
  const day = value.slice(0, 10);
  const calendar = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== day) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function albumDate(value?: string | null) {
  const date = validDate(value);
  return date ? formatter.format(date) : '';
}

/** Missing capture metadata stays missing: publication/update dates are separate facts. */
export function albumDateSummary(photos: Array<{ capturedAt: string }>) {
  const dates = photos.map(photo => validDate(photo.capturedAt)).filter((date): date is Date => date !== null).sort((a, b) => a.getTime() - b.getTime());
  if (!dates.length) return '';
  return [...new Set([formatter.format(dates[0]), formatter.format(dates[dates.length - 1])])].join(' — ');
}
