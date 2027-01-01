import { formatChange } from '../src/domain/format';
import { allTimeBest, axisTicks, development, inPeriod, maxRecord, periodsFor, recordIndex } from '../src/domain/stats';
import { newRepo } from './helpers';

const set = (index: number, weightKg: number | null, value: number | null) => ({ index, weightKg, value });

test('a record is the best set of the workout and beats all earlier ones', () => {
  const earlier = [set(0, 60, 8), set(1, 55, 12)];
  expect(recordIndex([set(0, 60, 8)], earlier)).toBeNull();
  expect(recordIndex([set(0, 55, 15)], earlier)).toBeNull();
  expect(recordIndex([set(0, 60, 9), set(1, 60, 9)], earlier)).toBe(0);
  expect(recordIndex([set(0, 60, 9), set(1, 62.5, 4)], earlier)).toBe(1);
  expect(recordIndex([set(0, 100, 9)], [])).toBeNull();
  expect(recordIndex([], earlier)).toBeNull();
  expect(recordIndex([set(0, 0, 15), set(1, null, 16)], [set(0, 0, 15)])).toBe(1);
});

test('records on a past date only look at what came before it', () => {
  const repo = newRepo();
  for (const [date, kg] of [['2026-12-01', 50], ['2026-12-20', 70], ['2026-12-10', 60]] as const)
    repo.saveSet(date, 'A', '2026-12-31', 'A1', set(0, kg, 8));
  expect(repo.setsBefore('A1', '2026-12-10')).toEqual([set(0, 50, 8)]);
  expect(allTimeBest(repo.exerciseHistory('A1', 500))).toEqual({ date: '2026-12-20', set: set(0, 70, 8) });
});

test('weight and reps develop from the same set, one point per day', () => {
  const rows = [
    { date: '2026-12-01', sets: [set(0, 60, 1), set(1, 50, 9)] },
    { date: '2026-12-05', sets: [set(0, 60, 10)] },
    { date: '2026-12-05', sets: [set(0, 62.5, 4)] },
    { date: '2026-12-08', sets: [set(0, null, 12)] },
  ];
  const { days, lines } = development(rows, 'reps');
  expect(days.map((d) => d.best)).toEqual([set(0, 60, 1), set(0, 62.5, 4), set(0, null, 12)]);
  expect(lines).toEqual([
    { measure: 'weight', points: [{ date: '2026-12-01', value: 60 }, { date: '2026-12-05', value: 62.5 }] },
    { measure: 'value', points: [{ date: '2026-12-01', value: 1 }, { date: '2026-12-05', value: 4 }, { date: '2026-12-08', value: 12 }] },
    { measure: 'max', points: [{ date: '2026-12-01', value: 65 }, { date: '2026-12-05', value: 80 }] },
  ]);
});

test('without weight only reps or seconds are shown, and seconds have no maximum', () => {
  expect(development([{ date: '2026-12-01', sets: [set(0, 0, 45), set(1, null, 60)] }], 'seconds').lines)
    .toEqual([{ measure: 'value', points: [{ date: '2026-12-01', value: 60 }] }]);
  expect(development([{ date: '2026-12-01', sets: [set(0, 10, 45)] }], 'seconds').lines.map((l) => l.measure)).toEqual(['weight', 'value']);
  expect(development([{ date: '2026-12-01', sets: [] }], 'reps').days).toEqual([]);
});

test('a period is only offered when it hides something', () => {
  const today = '2027-01-01';
  expect(periodsFor('2026-12-01', today)).toEqual(['all']);
  expect(periodsFor('2026-06-01', today)).toEqual(['3m', 'all']);
  expect(periodsFor('2025-06-01', today)).toEqual(['3m', '1y', 'all']);
  const rows = ['2025-06-01', '2026-01-01', '2026-10-02', '2027-01-01'].map((date) => ({ date }));
  expect([inPeriod(rows, '3m', today), inPeriod(rows, '1y', today), inPeriod(rows, 'all', today)].map((r) => r.length)).toEqual([2, 3, 4]);
});

test('a lighter set with many reps can be a new estimated maximum', () => {
  const earlier = [set(0, 60, 8)]; // 76
  expect(maxRecord([set(0, 55, 15)], earlier, 0)).toBe(82.5);
  expect(maxRecord([set(0, 55, 11)], earlier, 0)).toBeNull();
  expect(maxRecord([set(0, 55, 15), set(1, 55, 15)], earlier, 1)).toBeNull();
  expect(maxRecord([set(0, 55, 15)], [], 0)).toBeNull();
  expect(maxRecord([set(0, null, 30)], earlier, 0)).toBeNull();
});

test('changes carry their sign', () => {
  expect([2.5, -3, 0].map(formatChange)).toEqual(['+2,5', '−3', '±0']);
});

test('axis values are round, few and enclose the data', () => {
  for (const values of [[60, 80], [77.3], [0], [100, 100.4], [12, 15, 13], [2.5, 187.5], [0.5, 1]]) {
    const ticks = axisTicks(values);
    expect(ticks[0]).toBeLessThanOrEqual(Math.min(...values));
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(Math.max(...values));
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(4);
  }
});
