import { addDays, formatDay, isIsoDate, weekStart } from '../src/domain/dates';
import { formatGoal, formatSet, formatTargets, formatThousands } from '../src/domain/format';
import {
  allAtTop, elapsedSeconds, nextOpen, parseWeight, prefill, progress, setCount, stepValue, stepWeight, suggestDay,
} from '../src/domain/training';
import { FIRST_DAYS, newDay, readWeekdays, shortDay, toggleWeekday, withCount } from '../src/domain/days';
import type { SessionItem, TrainingDay, WorkoutSummary } from '../src/domain/types';

const set = (index: number, weightKg: number | null, value: number | null) => ({ index, weightKg, value });
const item = (sets: SessionItem['sets'], targets = { sets: 3, min: 6, max: 10 }): SessionItem => ({
  exercise: { id: 'A1', name: 'Kniebeuge', unit: 'reps', cue: '', imageKey: null, parts: null }, targets, restSeconds: 150, sets,
});

const workout = (date: string, day: string) => ({ id: `${date}-${day}`, date, day, setCount: 1 });
const suggest = (days: TrainingDay[], history: WorkoutSummary[], today: string, done: string[] = []) =>
  suggestDay(days, history, today, (d) => done.includes(d));
const on = (days: TrainingDay[], key: string, ...weekdays: number[]) => days.map((d) => (d.key === key ? { ...d, weekdays } : d));

test('the stopwatch counts full seconds and stays within what a set can hold', () => {
  expect(elapsedSeconds(1000, 1999)).toBe(0);
  expect(elapsedSeconds(1000, 46_000)).toBe(45);
  expect(elapsedSeconds(1000, 500)).toBe(0);
  expect(elapsedSeconds(0, 3_600_000)).toBe(999);
});

test('units without weekdays alternate, a workout from today is continued', () => {
  const last = [workout('2026-12-31', 'B')];
  expect(suggest(FIRST_DAYS, [], '2026-12-31')).toBe('A');
  expect(suggest(FIRST_DAYS, last, '2026-12-31')).toBe('B');
  expect(suggest(FIRST_DAYS, last, '2026-12-31', ['B'])).toBe('B');
  expect(suggest(FIRST_DAYS, last, '2027-01-02')).toBe('A');
  const three = withCount(FIRST_DAYS, 3, []);
  expect(suggest(three, last, '2027-01-02')).toBe('C');
  expect(suggest(three, [workout('2026-12-31', 'X')], '2027-01-02')).toBe('A');
});

test('a unit can have several weekdays, and a weekday several units', () => {
  // 2027-01-04 is a Monday, 2027-01-03 a Sunday.
  const three = withCount(FIRST_DAYS, 3, []);
  const fixed = on(on(three, 'B', 1, 3), 'A', 1, 7);
  const last = [workout('2026-12-31', 'B')];
  expect(['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'].map((d) => suggest(fixed, last, d))).toEqual(['A', 'A', 'C', 'B']);
  const monday = [workout('2027-01-04', 'A'), ...last];
  expect(suggest(fixed, monday, '2027-01-04')).toBe('A');
  expect(suggest(fixed, monday, '2027-01-04', ['A'])).toBe('B');
  expect(suggest(fixed, monday, '2027-01-04', ['A', 'B'])).toBe('A');
});

test('units with weekdays do not disturb the turns of the others', () => {
  const days = on(withCount(FIRST_DAYS, 3, []), 'C', 1);
  const history = [workout('2027-01-04', 'C'), workout('2027-01-02', 'A')];
  expect(suggest(days, history, '2027-01-05')).toBe('B');
});

test('new units take free keys and names', () => {
  const three = withCount(FIRST_DAYS, 3, ['A', 'B', 'C']);
  expect(three[2]).toEqual({ key: 'D', name: 'Einheit C', weekdays: [] });
  expect(newDay([FIRST_DAYS[0]], ['A', 'B'])).toEqual({ key: 'C', name: 'Einheit B', weekdays: [] });
  expect(withCount(three, 1, [])).toEqual([FIRST_DAYS[0]]);
  expect(toggleWeekday(toggleWeekday([5], 1), 5)).toEqual([1]);
  expect(readWeekdays('41')).toEqual([1, 4]);
  expect(['Tag A', 'Einheit B', 'Push', 'Tag', 'Ö'].map(shortDay)).toEqual(['A', 'B', 'Pu', 'Ta', 'Ö']);
});

test('prefill uses the same set last time, then the latest earlier set, then the target', () => {
  const prev = [set(0, 60, 9), set(1, 57.5, 8)];
  expect(prefill(item([]), 1, prev)).toEqual({ weightKg: 57.5, value: 8 });
  expect(prefill(item([]), 2, prev)).toEqual({ weightKg: 57.5, value: 8 });
  expect(prefill(item([set(0, 40, 7)]), 1, null)).toEqual({ weightKg: 40, value: 7 });
  expect(prefill(item([]), 0, null)).toEqual({ weightKg: null, value: 6 });
});

test('only every planned set at the upper target counts as the top', () => {
  expect(allAtTop([set(0, 60, 10), set(1, 60, 10)], { sets: 3, min: 6, max: 10 })).toBe(false);
  const top = [set(0, 60, 10), set(1, 60, 11), set(2, 60, 10)];
  expect(allAtTop(top, { sets: 3, min: 6, max: 10 })).toBe(true);
});

test('next open set stays in the exercise, then moves on and wraps to skipped ones', () => {
  const full = [set(0, 1, 1), set(1, 1, 1), set(2, 1, 1)];
  expect(nextOpen([item(full.slice(0, 2)), item([])], 0)).toEqual({ item: 0, set: 2 });
  expect(nextOpen([item(full), item([])], 0)).toEqual({ item: 1, set: 0 });
  expect(nextOpen([item([full[1]]), item(full)], 1)).toEqual({ item: 0, set: 0 });
  expect(nextOpen([item(full)], 0)).toBeNull();
  expect(setCount(item([set(4, 1, 1)]))).toBe(5);
});

test('stepping and typing weights', () => {
  expect(stepWeight(null, 1)).toBe(2.5);
  expect(stepWeight(1.25, -1)).toBe(0);
  expect(stepWeight(0, -1)).toBeNull();
  expect(stepWeight(999, 1)).toBe(999.99);
  expect(stepValue(30, 1, 'seconds')).toBe(35);
  expect(stepValue(0, -1, 'reps')).toBe(0);
  expect(parseWeight('57,5')).toBe(57.5);
  expect(parseWeight('')).toBeNull();
  for (const bad of ['-1', '1000', '5,555', 'abc']) expect(parseWeight(bad)).toBeUndefined();
});

test('progress compares weight, or reps when no weight was used', () => {
  const p = progress([
    { date: '2026-12-01', sets: [set(0, 50, 10), set(1, 55, 6)] },
    { date: '2026-12-05', sets: [set(0, 55, 8), set(1, 55, 7)] },
  ]);
  expect(p.map((x) => x.set.value)).toEqual([6, 8]);
  expect(p[0].share).toBe(1);
  expect(progress([{ date: '2026-12-01', sets: [set(0, 0, 12), set(1, null, 15)] }])[0].set.value).toBe(15);
});

test('formats', () => {
  expect(formatSet(set(0, 57.5, 8), 'reps')).toBe('57,5\u00a0kg\u00a0×\u00a08');
  expect(formatSet(set(0, null, 45), 'seconds')).toBe('45\u00a0s');
  expect(formatSet(set(0, null, 12), 'reps')).toBe('12\u00a0Wdh.');
  expect(formatGoal([set(0, null, 8), set(1, null, 8)], 'reps')).toBe('8\u00a0Wdh. in beiden Sätzen');
  expect(formatGoal([set(0, null, 9), set(1, null, 8)], 'reps')).toBe('9\u00a0Wdh., 8\u00a0Wdh.');
  expect(formatTargets({ sets: 3, min: 30, max: 60 }, 'seconds')).toBe('3 × 30–60 s');
  expect(formatThousands(16240)).toBe('16.240');
  expect(formatDay('2026-12-31', '2027-01-02')).toBe('Do., 31. Dez. 2026');
  expect(isIsoDate('2026-02-30')).toBe(false);
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(weekStart('2027-01-03')).toBe('2026-12-28');
});

test('suggestDay falls back instead of crashing when there are no active days', () => {
  expect(suggest([], [], '2027-01-01')).toBe('A');
  expect(suggest([], [workout('2026-12-31', 'B')], '2027-01-01')).toBe('B');
});
