import { BODY_PARTS, groupOf, trains } from './catalog';
import { addDays, weekStart } from './dates';
import type { Reminder } from './reminder';
import type { BodyPart, Exercise, LoggedSet, TrainingDay } from './types';

export interface WeekSet {
  workoutId: string;
  date: string;
  exercise: Exercise;
  set: LoggedSet;
}

export interface Week {
  /** Monday */
  start: string;
  end: string;
  rows: WeekSet[];
  sets: number;
  workouts: number;
  /** Weight times reps of all sets. Exercises held for seconds move nothing. */
  volume: number;
}

export const WEEKS = 8;
export const firstWeek = (today: string, count = WEEKS) => addDays(weekStart(today), (1 - count) * 7);

/** The last weeks, Monday to Sunday, oldest first and ending with the current one. */
export function weeks(rows: WeekSet[], today: string, count = WEEKS): Week[] {
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(firstWeek(today, count), i * 7);
    const own = rows.filter((r) => weekStart(r.date) === start);
    return {
      start, end: addDays(start, 6), rows: own, sets: own.length, workouts: new Set(own.map((r) => r.workoutId)).size,
      volume: own.reduce((n, { exercise, set }) => n + (exercise.unit === 'reps' ? (set.weightKg ?? 0) * (set.value ?? 0) : 0), 0),
    };
  });
}

/** Workouts planned per week: the weekdays of all units first, then the days of the reminder, otherwise every unit once. */
export function plannedPerWeek(days: TrainingDay[], reminder: Reminder): number {
  return days.reduce((n, d) => n + d.weekdays.length, 0) || (reminder.on ? reminder.days.length : 0) || days.length;
}

/** In how many finished weeks the plan was reached. Weeks before the first workout do not count. */
export function planReached(all: Week[], planned: number, firstWorkout: string): { reached: number; of: number } {
  const done = all.slice(0, -1).filter((w) => w.end >= firstWorkout);
  return { reached: done.filter((w) => w.workouts >= planned).length, of: done.length };
}

/** A zone that is only trained along gets half a set. */
const ALONG = 0.5;
/** Body parts as the plan names them: groups, and parts that stand alone. */
const ZONES: { label: string; parts: BodyPart[] }[] = BODY_PARTS.flatMap((b) => {
  const group = groupOf(b.key);
  return !group ? [{ label: b.label, parts: [b.key] }] : group.parts[0] === b.key ? [group] : [];
});

/** Sets for any of the parts. A set counts once, however many of them it trains. */
export function setsFor(parts: BodyPart[], rows: WeekSet[]): number {
  return rows.reduce((n, { exercise }) => {
    const { main, also } = trains(exercise);
    return n + (main.some((p) => parts.includes(p)) ? 1 : also.some((p) => parts.includes(p)) ? ALONG : 0);
  }, 0);
}

/** Every zone with its sets, most first. */
export const zoneSets = (rows: WeekSet[]) =>
  ZONES.map((z) => ({ ...z, sets: setsFor(z.parts, rows) })).sort((a, b) => b.sets - a.sets);

/** For the body picture: each part's share of the most trained one, from 0 to 1. */
export function zoneLevels(rows: WeekSet[]): Partial<Record<BodyPart, number>> {
  const sets = BODY_PARTS.map(({ key }) => [key, setsFor([key], rows)] as const);
  const max = Math.max(...sets.map(([, n]) => n));
  return Object.fromEntries(sets.filter(([, n]) => n).map(([key, n]) => [key, n / max]));
}
