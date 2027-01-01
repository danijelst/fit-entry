import type { Day, TrainingDay } from './types';

export const MAX_DAYS = 7;
export const MAX_DAY_NAME = 20;
const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

export const FIRST_DAYS: TrainingDay[] = ['A', 'B'].map((key) => ({ key, name: `Einheit ${key}`, weekdays: [] }));

/**
 * One more unit. Its key is one that no workout uses as long as there are any,
 * so that earlier workouts of a removed unit keep their name.
 */
export function newDay(active: TrainingDay[], used: Day[]): TrainingDay {
  const free = KEYS.filter((k) => !active.some((d) => d.key === k));
  const key = free.find((k) => !used.includes(k)) ?? free[0];
  const name = KEYS.map((k) => `Einheit ${k}`).find((n) => !active.some((d) => d.name === n))!;
  return { key, name, weekdays: [] };
}

/** The first `count` days, with new ones if there are fewer. */
export function withCount(active: TrainingDay[], count: number, used: Day[]): TrainingDay[] {
  const days = active.slice(0, count);
  while (days.length < count) days.push(newDay(days, [...used, ...active.map((d) => d.key)]));
  return days;
}

export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

/** Adds the weekday or takes it away, in the order of the week. */
export const toggleWeekday = (days: number[], day: number): number[] =>
  days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);

/** Weekdays are stored as digits: "14" for Monday and Thursday. */
export const readWeekdays = (stored: unknown): number[] => EVERY_DAY.filter((d) => String(stored ?? '').includes(String(d)));

/** One or two letters for narrow places: "A" for "Einheit A", "Pu" for "Push". */
export const shortDay = (name: string) => [...name.replace(/^(Tag|Einheit) (?=\S)/, '')].slice(0, 2).join('');
