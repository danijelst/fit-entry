import { catalogExercise } from '../src/domain/catalog';
import { readReminder } from '../src/domain/reminder';
import type { TrainingDay } from '../src/domain/types';
import { firstWeek, planReached, plannedPerWeek, setsFor, weeks, type WeekSet, zoneLevels, zoneSets } from '../src/domain/weeks';
import { newRepo } from './helpers';

const row = (date: string, id: string, weightKg: number | null, value: number | null, index = 0): WeekSet =>
  ({ workoutId: `${date}-A`, date, exercise: catalogExercise(id), set: { index, weightKg, value } });

test('weeks run from Monday to Sunday, also across the year', () => {
  const rows = [row('2027-01-03', 'A1', 60, 10), row('2026-12-28', 'A1', 60, 5), row('2026-12-28', 'A1', null, 5, 1), row('2026-12-27', 'A6', 10, 60)];
  expect(weeks(rows, '2027-01-01', 3).map((w) => [w.start, w.end, w.sets, w.workouts, w.volume])).toEqual([
    ['2026-12-14', '2026-12-20', 0, 0, 0], ['2026-12-21', '2026-12-27', 1, 1, 0], ['2026-12-28', '2027-01-03', 3, 2, 900],
  ]);
  expect(firstWeek('2027-01-01', 3)).toBe('2026-12-14');
});

test('the plan comes from weekdays, then from the reminder, then from the number of units', () => {
  const day = (key: string, ...weekdays: number[]): TrainingDay => ({ key, name: key, weekdays });
  const off = readReminder(null);
  const on = { ...off, on: true, days: [1, 3, 5] };
  expect(plannedPerWeek([day('A', 1, 4), day('B')], on)).toBe(2);
  expect(plannedPerWeek([day('A', 1, 4), day('B', 1, 2, 3, 4, 5, 6, 7)], on)).toBe(9);
  expect(plannedPerWeek([day('A'), day('B')], on)).toBe(3);
  expect(plannedPerWeek([day('A'), day('B')], off)).toBe(2);
});

test('only finished weeks since the first workout count for the plan', () => {
  const rows = [row('2026-12-16', 'A1', 60, 5), row('2026-12-22', 'A1', 60, 5), row('2026-12-24', 'A1', 60, 5), row('2026-12-28', 'A1', 60, 5)];
  expect(planReached(weeks(rows, '2027-01-01', 5), 2, '2026-12-16')).toEqual({ reached: 1, of: 2 });
  expect(planReached(weeks([], '2027-01-01', 5), 2, '2027-01-01')).toEqual({ reached: 0, of: 0 });
});

test('a set counts once per zone, and half where it only helps', () => {
  const rows = [row('2026-12-28', 'A2', 60, 8), row('2026-12-28', 'A2', 60, 8, 1)]; // bench press
  const of = (label: string) => zoneSets(rows).find((z) => z.label === label)!.sets;
  expect(of('Brust')).toBe(2);
  expect(of('Waden')).toBe(0);
  const { main, also } = { main: setsFor(['midChest'], rows), also: zoneSets(rows).filter((z) => z.sets === 1).length };
  expect(main).toBe(2);
  expect(also).toBeGreaterThan(0);
  expect(zoneLevels(rows).midChest).toBe(1);
  expect(zoneLevels(rows).upperCalf).toBeUndefined();
  expect(zoneLevels([])).toEqual({});
});

test('the repository returns the sets of the last weeks with their exercise', () => {
  const repo = newRepo();
  for (const date of ['2026-12-01', '2026-12-28']) repo.saveSet(date, 'A', '2026-12-31', 'A1', { index: 0, weightKg: 50, value: 8 });
  expect(repo.setsSince('2026-12-07').map((r) => [r.workoutId, r.exercise.name, r.set.weightKg])).toEqual([['2026-12-28-A', 'Kniebeuge', 50]]);
});
