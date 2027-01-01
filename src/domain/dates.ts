// Workout dates are local calendar days as YYYY-MM-DD, never timestamps.
const DAYS = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
const DAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const MONTHS_LONG = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && toIsoDate(fromIsoDate(s)) === s;
}

export function addDays(iso: string, n: number): string {
  const d = fromIsoDate(iso);
  return toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

/** "Do., 31. Dez.", with the year only when it differs from today's. */
export function formatDay(iso: string, today: string): string {
  const d = fromIsoDate(iso);
  const year = iso.slice(0, 4) === today.slice(0, 4) ? '' : ` ${d.getFullYear()}`;
  return `${DAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}${year}`;
}

/** "28.12." or "28.12.26" */
export function formatShort(iso: string, year = false): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${year ? iso.slice(2, 4) : ''}`;
}

/** "14. Dezember 2026" */
export function formatLong(iso: string): string {
  const d = fromIsoDate(iso);
  return `${d.getDate()}. ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** "17:05", on the phone's clock */
export function formatTime(at: number): string {
  const d = new Date(at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const weekdayShort = (iso: string) => DAYS[fromIsoDate(iso).getDay()].slice(0, 2);
export const weekdayLong = (iso: string) => DAYS_LONG[fromIsoDate(iso).getDay()];
export const monthTitle = (iso: string) => `${MONTHS_LONG[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** Monday of the week that contains the date. */
export function weekStart(iso: string): string {
  return addDays(iso, -((fromIsoDate(iso).getDay() + 6) % 7));
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
