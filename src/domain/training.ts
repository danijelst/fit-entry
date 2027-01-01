import { fromIsoDate } from './dates';
import type { Day, LoggedSet, PlanItem, SessionItem, Targets, TrainingDay, Unit, WorkoutSummary } from './types';

export const WEIGHT_STEP = 2.5;
export const MAX_WEIGHT = 999.99;
export const MAX_VALUE = 999;
export const MAX_SET_INDEX = 999;

export const isFilled = (s: { weightKg: number | null; value: number | null }) =>
  s.weightKg != null || s.value != null;

/** Sets to show. More than planned if more were logged under an older plan. */
export const setCount = (item: { targets: Targets; sets: LoggedSet[] }) =>
  item.sets.reduce((n, s) => Math.max(n, s.index + 1), item.targets.sets);

export const setAt = (item: { sets: LoggedSet[] }, index: number) => item.sets.find((s) => s.index === index);

/** First set without an entry, or null when the exercise is done. */
export function nextSetIndex(item: SessionItem): number | null {
  for (let i = 0; i < setCount(item); i++) if (!setAt(item, i)) return i;
  return null;
}

/** Where to go after a set: same exercise first, then the following ones, then skipped ones. */
export function nextOpen(items: SessionItem[], from: number): { item: number; set: number } | null {
  for (let step = 0; step < items.length; step++) {
    const i = (from + step) % items.length;
    const set = nextSetIndex(items[i]);
    if (set != null) return { item: i, set };
  }
  return null;
}

/**
 * The unit to open. One started today goes on until it is done, then come the others planned for this weekday.
 * With nothing planned, the units without weekdays take turns, or all of them if each has some.
 * `history` is newest first, `done` tells whether nothing is left to log today, which is also true for a unit without exercises.
 */
export function suggestDay(days: TrainingDay[], history: WorkoutSummary[], today: string, done: (day: Day) => boolean): Day {
  const latest = history.length ? history[0] : null;
  const current = latest?.date === today ? latest.day : null;
  if (current && !done(current)) return current;
  const weekday = fromIsoDate(today).getDay() || 7;
  const due = days.find((d) => d.weekdays.includes(weekday) && !done(d.key));
  if (due) return due.key;
  if (current) return current;
  // A restored or corrupted state with no active unit must not crash the app.
  if (!days.length) return latest?.day ?? 'A';
  const free = days.filter((d) => !d.weekdays.length);
  const turns = free.length ? free : days;
  // A daily unit in between does not disturb the turns. Without an earlier workout the first one starts.
  const last = history.find((w) => turns.some((d) => d.key === w.day));
  return turns[(turns.findIndex((d) => d.key === last?.day) + 1) % turns.length].key;
}

export function allAtTop(sets: LoggedSet[], targets: Targets): boolean {
  for (let i = 0; i < targets.sets; i++) {
    const value = sets.find((s) => s.index === i)?.value;
    if (value == null || value < targets.max) return false;
  }
  return true;
}

/** Suggested values for a set. They are not an entry until the user saves them. */
export function prefill(
  item: PlanItem & { sets: LoggedSet[] },
  index: number,
  previous: LoggedSet[] | null,
): { weightKg: number | null; value: number | null } {
  const lastOf = (sets: LoggedSet[]) => sets.filter((s) => s.index < index).pop();
  const source = previous?.find((s) => s.index === index) ?? lastOf(item.sets) ?? (previous && lastOf(previous));
  return { weightKg: source?.weightKg ?? null, value: source?.value ?? item.targets.min };
}

/** Stepping below zero clears the weight, for exercises without one. */
export function stepWeight(current: number | null, direction: 1 | -1): number | null {
  if (current == null) return direction === 1 ? WEIGHT_STEP : null;
  const next = Math.round((current + direction * WEIGHT_STEP) * 100) / 100;
  if (current === 0 && direction === -1) return null;
  return Math.min(MAX_WEIGHT, Math.max(0, next));
}

export function stepValue(current: number | null, direction: 1 | -1, unit: Unit): number {
  const step = unit === 'seconds' ? 5 : 1;
  return Math.min(MAX_VALUE, Math.max(0, (current ?? 0) + direction * step));
}

/** Full seconds of the stopwatch, as many as a set can hold. */
export const elapsedSeconds = (startedAt: number, now: number) =>
  Math.min(MAX_VALUE, Math.max(0, Math.floor((now - startedAt) / 1000)));

/** null for empty input, undefined for input that is not a valid number. */
export function parseWeight(raw: string): number | null | undefined {
  const s = raw.trim().replace(',', '.');
  if (!s) return null;
  return /^\d{1,3}(\.\d{0,2})?$/.test(s) ? Number(s) : undefined;
}

export function parseValue(raw: string): number | null | undefined {
  const s = raw.trim();
  if (!s) return null;
  return /^\d{1,3}$/.test(s) ? Number(s) : undefined;
}

/** Heaviest set, more reps break a tie. Without any weight the most reps win. */
export function bestSet(sets: LoggedSet[], byWeight: boolean): LoggedSet {
  const rank = (s: LoggedSet) => (byWeight ? [s.weightKg ?? 0, s.value ?? 0] : [s.value ?? 0, 0]);
  return sets.reduce((best, s) => {
    const [a, b] = rank(s);
    const [x, y] = rank(best);
    return a > x || (a === x && b > y) ? s : best;
  });
}

export function progress(rows: { date: string; sets: LoggedSet[] }[]) {
  const byWeight = rows.some((r) => r.sets.some((s) => (s.weightKg ?? 0) > 0));
  const best = rows.map((r) => ({ date: r.date, set: bestSet(r.sets, byWeight) }));
  const size = (s: LoggedSet) => (byWeight ? s.weightKg : s.value) ?? 0;
  const max = Math.max(1, ...best.map((b) => size(b.set)));
  return best.map((b) => ({ ...b, share: size(b.set) / max }));
}
