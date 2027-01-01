import { addDays, weekStart } from './dates';

export const STEP_TARGET = { min: 8000, max: 10000 };
export const CARDIO_TARGET = { sessions: 2, minMinutes: 30 };
export const WEIGHT_DAYS = 49;
/** Increase it whenever the app asks for more values. */
export const HEALTH_ASKED = '2';

export interface CardioSession { date: string; minutes: number; kind: 'cycling' | 'walking' }

/** A part is null when the user did not allow it. */
export interface HealthData {
  steps: { date: string; count: number }[] | null;
  weight: { date: string; kg: number }[] | null;
  cardio: CardioSession[] | null;
}

/** Values of a body scale, in the order they are shown. */
export const BODY_MEASURES = [
  { key: 'weight', name: 'Gewicht', unit: 'kg', digits: 1 },
  { key: 'bodyFat', name: 'Körperfett', unit: '%', digits: 1 },
  { key: 'leanMass', name: 'Magere Körpermasse', unit: 'kg', digits: 1 },
  { key: 'bodyWater', name: 'Gesamtkörperwasser', unit: 'kg', digits: 1 },
  { key: 'boneMass', name: 'Knochenmasse', unit: 'kg', digits: 2 },
  { key: 'basalRate', name: 'Grundumsatz', unit: 'kcal', digits: 0 },
] as const;
export type BodyKey = (typeof BODY_MEASURES)[number]['key'];
export type BodyRow = { date: string; value: number };
/** A part is null when the user did not allow it. */
export type BodyData = Record<BodyKey, BodyRow[] | null>;

/** The last value of each day, rounded, oldest first. The rows must be in the order they were measured. */
export function daily(rows: BodyRow[], digits: number): BodyRow[] {
  const size = 10 ** digits;
  const byDate = new Map(rows.map((r) => [r.date, Math.round(r.value * size) / size]));
  return [...byDate].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Blocked: iOS refuses because the installed app was signed without the right to read health data. */
export type HealthAccess = 'unsupported' | 'needs-provider' | 'blocked' | 'ready';

/** The last seven days including today, days without data as 0. */
export function lastSevenDays(rows: { date: string; count: number }[], today: string) {
  const byDate = new Map(rows.map((r) => [r.date, r.count]));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, count: byDate.get(date) ?? 0 };
  });
}

/** Sessions since Monday, newest first, and how many are long enough for the target. */
export function cardioThisWeek(sessions: CardioSession[], today: string) {
  const start = weekStart(today);
  const week = sessions.filter((s) => s.date >= start && s.date <= today).sort((a, b) => b.date.localeCompare(a.date));
  return { sessions: week, counted: week.filter((s) => s.minutes >= CARDIO_TARGET.minMinutes).length };
}

/** One value per day, the last one of the day, oldest first. */
export function weightTrend(rows: { date: string; kg: number }[]) {
  const byDate = new Map<string, number>();
  for (const r of rows) byDate.set(r.date, r.kg);
  const days = [...byDate].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) return null;
  const [first, last] = [days[0], days[days.length - 1]];
  return { days, latest: last.kg, change: Math.round((last.kg - first.kg) * 10) / 10, since: first.date };
}
