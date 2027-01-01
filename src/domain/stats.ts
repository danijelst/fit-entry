import { addDays } from './dates';
import { bestSet } from './training';
import type { LoggedSet } from './types';

const usesWeight = (sets: LoggedSet[]) => sets.some((s) => (s.weightKg ?? 0) > 0);

/**
 * Position of the workout's best set if it beats every earlier workout, by the same rule as the history:
 * heavier wins, more reps break a tie. The first workout with an exercise sets no record.
 */
export function recordIndex(sets: LoggedSet[], earlier: LoggedSet[]): number | null {
  if (!sets.length || !earlier.length) return null;
  const byWeight = usesWeight([...earlier, ...sets]);
  const best = bestSet(sets, byWeight);
  return bestSet([bestSet(earlier, byWeight), best], byWeight) === best ? best.index : null;
}

/** Best set of all time and the first day it was reached. */
export function allTimeBest(rows: { date: string; sets: LoggedSet[] }[]): { date: string; set: LoggedSet } | null {
  const all = rows.flatMap((r) => r.sets.map((set) => ({ date: r.date, set })));
  if (!all.length) return null;
  const best = bestSet(all.map((a) => a.set), usesWeight(all.map((a) => a.set)));
  return all.find((a) => a.set === best)!;
}

/** Weight that could be lifted once, after Epley. It makes sets with different reps comparable. */
export const estimatedMax = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

/** A set that promises a higher maximum than every earlier workout and every other set of this one, although it may not be the heaviest. */
export function maxRecord(sets: LoggedSet[], earlier: LoggedSet[], index: number): number | null {
  const size = (s: LoggedSet) => (s.weightKg && s.value ? Math.round(estimatedMax(s.weightKg, s.value) * 10) / 10 : 0);
  const own = sets.find((s) => s.index === index);
  const before = Math.max(0, ...earlier.map(size));
  if (!own || !before) return null;
  return size(own) > Math.max(before, ...sets.filter((s) => s !== own).map(size)) ? size(own) : null;
}

export type Measure = 'weight' | 'value' | 'max';

/**
 * How an exercise developed, one point per day, oldest first. Weight and reps come from the same set,
 * the best one of the day. Without any weight only the reps or seconds remain.
 */
export function development(rows: { date: string; sets: LoggedSet[] }[], unit: 'reps' | 'seconds') {
  const byWeight = usesWeight(rows.flatMap((r) => r.sets));
  // The same exercise can be part of two trainings on one day.
  const byDate = new Map<string, LoggedSet[]>();
  for (const r of rows) if (r.sets.length) byDate.set(r.date, [...(byDate.get(r.date) ?? []), ...r.sets]);
  const days = [...byDate].map(([date, sets]) => ({ date, sets, best: bestSet(sets, byWeight) }));
  const line = (measure: Measure, value: (d: (typeof days)[number]) => number | null) => ({
    measure,
    points: days.flatMap((d) => {
      const v = value(d);
      return v == null ? [] : [{ date: d.date, value: Math.round(v * 100) / 100 }];
    }),
  });
  const lines = [line('value', (d) => d.best.value)];
  if (byWeight) lines.unshift(line('weight', (d) => d.best.weightKg));
  if (byWeight && unit === 'reps') {
    lines.push(line('max', (d) => {
      const max = Math.max(...d.sets.map((s) => (s.weightKg && s.value ? estimatedMax(s.weightKg, s.value) : 0)));
      return max ? Math.round(max * 10) / 10 : null;
    }));
  }
  return { days: days.map(({ date, best }) => ({ date, best })), lines };
}

/** Periods that show less than everything, plus everything. */
export const PERIODS = [{ value: '3m', days: 91 }, { value: '1y', days: 365 }, { value: 'all', days: null }] as const;
export type Period = (typeof PERIODS)[number]['value'];
export const PERIOD_NAMES: Record<Period, string> = { '3m': '3 Monate', '1y': '1 Jahr', all: 'Alles' };

export const periodsFor = (first: string, today: string): Period[] =>
  PERIODS.filter((p) => p.days == null || first < addDays(today, -p.days)).map((p) => p.value);

export function inPeriod<T extends { date: string }>(rows: T[], period: Period, today: string): T[] {
  const { days } = PERIODS.find((p) => p.value === period)!;
  return days == null ? rows : rows.filter((r) => r.date >= addDays(today, -days));
}

/** Two to four round values that enclose the data. */
export function axisTicks(values: number[]): number[] {
  const max = Math.max(...values);
  const min = Math.min(...values);
  // Tiny changes should not look dramatic.
  const range = Math.max(max - min, max * 0.05, 2);
  const power = 10 ** Math.floor(Math.log10(range / 2));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= range / 2)!;
  const ticks = [Math.max(0, Math.floor(min / step) * step)];
  while (ticks[ticks.length - 1] < max || ticks.length < 2) ticks.push(Math.round((ticks[ticks.length - 1] + step) * 100) / 100);
  return ticks;
}
