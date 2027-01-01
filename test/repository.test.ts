import { newRepo } from './helpers';

const today = '2026-12-31';
const set = (index: number, weightKg: number | null, value: number | null) => ({ index, weightKg, value });
const input = (name: string) => ({
  exercise: { name, unit: 'reps' as const, cue: '', imageKey: null, parts: null }, targets: { sets: 4, min: 8, max: 12 }, restSeconds: 90,
});

test('starts with the web app plan and its IDs', () => {
  const repo = newRepo();
  expect(repo.plan('A').map((i) => i.exercise.id)).toEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7']);
  expect(repo.plan('B').map((i) => i.restSeconds)).toEqual([150, 150, 75, 150, 75, 75, 75]);
  expect(repo.history()).toEqual([]);
});

test('a replaced exercise keeps its sets and past workouts show it', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-28', 'A', '2026-12-28', 'A1', set(0, 80, 8));
  const id = repo.putInPlan('A', input('Hackenschmidt'), { replaces: 'A1' });
  expect(id).toMatch(/^x/);
  expect(repo.plan('A')[0].exercise.name).toBe('Hackenschmidt');
  expect(repo.plan('A')).toHaveLength(7);
  const past = repo.session('2026-12-28', 'A', today);
  expect(past.items[0]).toMatchObject({ exercise: { id: 'A1' }, targets: { sets: 3, min: 6, max: 10 }, sets: [set(0, 80, 8)] });
  expect(repo.session(today, 'A', today).items[0].exercise.id).toBe(id);
  expect(repo.formerExercises().map((e) => e.id)).toEqual(['A1']);
  expect(repo.exerciseHistory('A1')).toEqual([{ date: '2026-12-28', sets: [set(0, 80, 8)] }]);
});

test('replacing during a workout keeps what was already logged today', () => {
  const repo = newRepo();
  repo.saveSet(today, 'A', today, 'A1', set(0, 80, 8));
  repo.saveSet(today, 'A', today, 'A2', set(0, 60, 8));
  repo.putInPlan('A', input('Neu'), { replaces: 'A1' });
  repo.removeFromPlan('A', 'A3');
  repo.saveSet(today, 'A', today, 'A2', set(1, 60, 8));
  const later = repo.session(today, 'A', '2027-01-05');
  expect(later.items.map((i) => i.exercise.name)).toEqual([
    'Neu', 'Bankdrücken', 'Beinbeuger', 'Seitheben', 'Plank', 'Rückenstrecken (Hyperextension)', 'Kniebeuge',
  ]);
  expect(later.items[6].sets).toEqual([set(0, 80, 8)]);
  expect(repo.history()[0].setCount).toBe(3);
});

test('later target changes do not alter past workouts', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-28', 'A', '2026-12-28', 'A1', set(0, 80, 8));
  repo.editInPlan('A', 'A1', input('Kniebeuge'));
  repo.saveSet('2026-12-28', 'A', today, 'A1', set(1, 80, 7));
  expect(repo.session('2026-12-28', 'A', today).items[0].targets).toEqual({ sets: 3, min: 6, max: 10 });
  expect(repo.plan('A')[0].targets.sets).toBe(4);
});

test('the unit is locked once sets exist', () => {
  const repo = newRepo();
  const seconds = { ...input('Plank'), exercise: { name: 'Plank', unit: 'reps' as const, cue: '', imageKey: null, parts: null } };
  repo.saveSet(today, 'A', today, 'A6', set(0, null, 45));
  repo.editInPlan('A', 'A6', seconds);
  expect(repo.plan('A')[5].exercise.unit).toBe('seconds');
});

test('plan changes can be undone and leave no unused exercise', () => {
  const repo = newRepo();
  const before = repo.planSnapshot();
  repo.putInPlan('A', input('Neu'), { replaces: 'A1' });
  repo.moveInPlan('A', 0, 3);
  expect(repo.plan('A')[3].exercise.name).toBe('Neu');
  repo.restorePlan(before);
  expect(repo.planSnapshot()).toEqual(before);
});

test('an exercise can return to the plan and rejects duplicates', () => {
  const repo = newRepo();
  repo.removeFromPlan('A', 'A1');
  repo.putInPlan('A', input('Kniebeuge'), { existingId: 'A1' });
  expect(repo.plan('A').map((i) => i.exercise.id)).toEqual(['A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A1']);
  expect(() => repo.putInPlan('A', input('Kniebeuge'), { existingId: 'A1' })).toThrow();
  expect(repo.plan('A')).toHaveLength(7);
});

test('deleting a workout removes its rows and can be undone', () => {
  const repo = newRepo();
  repo.saveSet(today, 'B', today, 'B1', set(0, 20, 10));
  repo.saveNote(today, 'B', today, 'Lief gut');
  const before = repo.dump();
  const snapshot = repo.deleteWorkout(`${today}-B`);
  expect(repo.dump().workout_set).toEqual([]);
  expect(repo.dump().workout_exercise).toEqual([]);
  expect(repo.restoreWorkout(snapshot)).toBe(true);
  expect(repo.dump()).toEqual(before);
  expect(repo.restoreWorkout(snapshot)).toBe(false);
});

test('a workout disappears with its last set and note', () => {
  const repo = newRepo();
  repo.saveNote(today, 'A', today, 'Notiz');
  repo.saveSet(today, 'A', today, 'A1', set(0, null, 8));
  repo.clearSet(today, 'A', 'A1', 0);
  expect(repo.history()).toHaveLength(1);
  repo.saveNote(today, 'A', today, '  ');
  expect(repo.history()).toHaveLength(0);
  repo.saveNote(today, 'A', today, '');
  expect(repo.history()).toHaveLength(0);
});

test('previous sets come from the latest earlier workout with that exercise', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-20', 'A', '2026-12-20', 'A1', set(0, 70, 8));
  repo.saveSet('2026-12-28', 'A', '2026-12-28', 'A2', set(0, 60, 8));
  repo.saveSet(today, 'A', today, 'A1', set(0, 90, 8));
  expect(repo.recentSets('A1', today)[0]).toEqual({ date: '2026-12-20', sets: [set(0, 70, 8)] });
  expect(repo.recentSets('A3', today)).toEqual([]);
});

test('values outside the allowed range are refused without a trace', () => {
  const repo = newRepo();
  expect(() => repo.saveSet(today, 'A', today, 'A1', set(0, 1000, 8))).toThrow();
  expect(() => repo.saveSet(today, 'A', today, 'A1', set(0, null, null))).toThrow();
  expect(repo.history()).toEqual([]);
});

test('a default weight remembers the last workout, survives plan changes, backup and undo', () => {
  const repo = newRepo();
  const weight = () => repo.exercises().find((e) => e.id === 'A1')!.defaultWeight;
  repo.setDefaultWeight('A1', 40);
  expect(weight()).toEqual({ kg: 40, after: '' });
  repo.saveSet('2026-12-30', 'A', '2026-12-30', 'A1', { index: 0, weightKg: 40, value: 8 });
  const before = repo.planSnapshot();
  repo.setDefaultWeight('A1', 50);
  expect(weight()).toEqual({ kg: 50, after: '2026-12-30' });
  const { defaultWeight: _, ...plain } = repo.plan('A')[0].exercise;
  repo.editInPlan('A', 'A1', { exercise: plain, targets: { sets: 3, min: 5, max: 8 }, restSeconds: 60 });
  expect(weight()!.kg).toBe(50);
  const dump = repo.dump();
  repo.restorePlan(before);
  expect(weight()).toEqual({ kg: 40, after: '' });
  repo.replaceAll(dump);
  expect(weight()!.kg).toBe(50);
  // Backups from before this feature have no such columns.
  repo.replaceAll({ ...dump, exercise: dump.exercise.map(({ default_kg: _kg, default_after: _after, ...r }) => r) });
  expect(weight()).toBeUndefined();
  repo.setDefaultWeight('A1', 40);
  repo.setDefaultWeight('A1', null);
  expect(weight()).toBeUndefined();
  expect(() => repo.setDefaultWeight('A1', -1)).toThrow();
});
