import { blocks, exercisePulse, pulseLines, pulseWindow } from '../src/domain/pulse';
import { daily } from '../src/domain/health';
import { createBackup, openBackup } from '../src/data/backup';
import { newRepo, testCrypto } from './helpers';

const min = (n: number) => n * 60_000;
const t = (exerciseId: string, at: number) => ({ exerciseId, at: min(at) });

test('the time up to a set belongs to its exercise, a long break to none', () => {
  const list = blocks([t('a', 10), t('a', 13), t('b', 16), t('b', 30), t('a', 32)]);
  expect(list).toEqual([
    { exerciseId: 'a', from: min(5), to: min(13) }, { exerciseId: 'b', from: min(13), to: min(16) },
    { exerciseId: 'b', from: min(25), to: min(30) }, { exerciseId: 'a', from: min(30), to: min(32) },
  ]);
  expect(pulseWindow([])).toBeNull();
  expect(pulseWindow([t('a', 10), t('b', 20)])).toEqual({ from: min(5), to: min(22) });
});

test('pulse per exercise counts every beat once', () => {
  const list = blocks([t('a', 10), t('b', 13), t('a', 15)]);
  const beats = [[4, 60], [8, 100], [10, 120], [11, 90], [13, 150], [14, 130]].map(([at, bpm]) => ({ at: min(at), bpm }));
  expect(exercisePulse(beats, list, 'a')).toEqual({ average: 117, max: 130 });
  expect(exercisePulse(beats, list, 'b')).toEqual({ average: 120, max: 150 });
  expect(exercisePulse(beats, list, 'c')).toBeNull();
});

test('the line has a gap where nothing was measured', () => {
  const beats = [0, 1, 2, 10, 11].map((at) => ({ at: min(at), bpm: 100 + at }));
  expect(pulseLines(beats, 0, min(60)).map((l) => l.length)).toEqual([3, 2]);
  expect(pulseLines([], 0, min(60))).toEqual([]);
});

test('a set keeps the time it was done, also after a correction and an undo', async () => {
  let now = new Date('2027-01-01T17:00:00.000Z');
  const repo = newRepo(() => now);
  const set = { index: 0, weightKg: 60, value: 8 };
  repo.saveSet('2027-01-01', 'A', '2027-01-01', 'A1', set);
  const first = [{ exerciseId: 'A1', at: now.getTime() }];
  now = new Date('2027-01-01T18:00:00.000Z');
  repo.saveSet('2027-01-01', 'A', '2027-01-01', 'A1', { ...set, value: 9 });
  expect(repo.setTimes('2027-01-01-A')).toEqual(first);
  const doneAt = repo.clearSet('2027-01-01', 'A', 'A1', 0);
  repo.saveSet('2027-01-01', 'A', '2027-01-01', 'A1', set, doneAt);
  expect(repo.setTimes('2027-01-01-A')).toEqual(first);

  // A set of another day was not done now.
  repo.saveSet('2026-12-30', 'A', '2027-01-01', 'A1', set);
  expect(repo.setTimes('2026-12-30-A')).toEqual([]);

  const snapshot = repo.deleteWorkout('2027-01-01-A');
  repo.restoreWorkout(snapshot);
  const { dump } = await openBackup(await createBackup(repo.dump(), 'Hantelbank-2026', testCrypto), 'Hantelbank-2026', testCrypto);
  const other = newRepo();
  other.replaceAll(dump);
  expect(other.setTimes('2027-01-01-A')).toEqual(first);
  // Backups from before have no times.
  for (const r of dump.workout_set) delete (r as Record<string, unknown>).done_at;
  other.replaceAll(dump);
  expect(other.setTimes('2027-01-01-A')).toEqual([]);
  expect(other.history()).toHaveLength(2);
});

test('body values: the last one of a day, rounded', () => {
  const rows = [{ date: '2027-01-01', value: 82.44 }, { date: '2026-12-25', value: 83.06 }, { date: '2027-01-01', value: 82.36 }];
  expect(daily(rows, 1)).toEqual([{ date: '2026-12-25', value: 83.1 }, { date: '2027-01-01', value: 82.4 }]);
});
