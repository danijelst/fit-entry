import { BODY_PARTS, CATALOG, catalogExercise, choices, isCatalogExercise, isFree, missingParts, partNames, trainedParts, trains } from '../src/domain/catalog';
import { defaultPlan } from '../src/domain/defaultPlan';
import { migrate } from '../src/data/schema';
import { Repository } from '../src/data/repository';
import type { BodyPart, Exercise } from '../src/domain/types';
import { memoryDb, newRepo } from './helpers';

const own = (over: Partial<Exercise> = {}): Exercise => ({ id: 'x1', name: 'Eigene', unit: 'reps', cue: '', imageKey: null, parts: null, ...over });
const ids = (list: { exercise: Exercise }[]) => list.map((c) => c.exercise.id);

test('every body part has at least three exercises that train it most', () => {
  for (const { key } of BODY_PARTS) expect(choices([key], []).main.length).toBeGreaterThanOrEqual(3);
});

test('every entry is valid for the database, with unique names and IDs the web import accepts', () => {
  const repo = newRepo();
  for (const [id, e] of Object.entries(CATALOG)) {
    expect(id).toMatch(/^(?!x)[A-Za-z0-9]+$/);
    expect(e.main.length).toBeGreaterThan(0);
    expect(e.main.filter((p) => e.also.includes(p))).toEqual([]);
    if (repo.plan('A').some((i) => i.exercise.id === id)) continue;
    repo.putInPlan('A', { exercise: catalogExercise(id), targets: e.targets, restSeconds: e.restSeconds }, { existingId: id });
  }
  expect(new Set(Object.values(CATALOG).map((e) => e.name)).size).toBe(Object.keys(CATALOG).length);
});

test('shows only exercises for the selected parts, the best match first', () => {
  const { main, also } = choices(['lowerChest', 'tricepsLateral'], []);
  expect(ids(main)[0]).toBe('dips');
  expect(ids(main)).toContain('tricepsPushdown');
  expect(ids(main)).not.toContain('A1');
  expect(ids(also)).toEqual(expect.arrayContaining(['B2', 'A2']));
  const all = choices([], []);
  expect(all.main).toHaveLength(Object.keys(CATALOG).length);
  expect(all.also).toEqual([]);
});

test('without equipment only matching exercises are left, and own ones go by their picture', () => {
  const stored = [own({ parts: ['midChest'] }), own({ id: 'x2', imageKey: 'pushUp', parts: ['midChest'] }), own({ id: 'x3', imageKey: 'A2', parts: ['midChest'] })];
  const { main, also } = choices(['midChest'], stored, true);
  expect(ids(main)).toEqual(expect.arrayContaining(['pushUp', 'x2']));
  for (const id of ['x1', 'x3', 'A2']) expect(ids(main)).not.toContain(id);
  expect([...main, ...also].every((c) => isFree(c.exercise))).toBe(true);
  expect(ids(choices(['midChest'], stored).main)).toEqual(expect.arrayContaining(['x1', 'x2', 'x3', 'A2']));
});

test('only these parts have no exercise of their own without equipment', () => {
  const without = BODY_PARTS.map((b) => b.key).filter((k) => !choices([k], [], true).main.length);
  expect(without).toEqual(['upperTraps', 'sideDelt', 'brachialis', 'tricepsLong', 'forearmInner', 'forearmOuter']);
});

test('an exercise with one focus comes before one that also trains other parts', () => {
  expect(ids(choices(['gluteMax'], []).main).slice(0, 2).sort()).toEqual(['gluteBridge', 'hipThrust']);
});

test('own exercises count by their parts, then by their picture, and stored names win', () => {
  expect(trains(own())).toEqual({ main: [], also: [] });
  expect(trains(own({ imageKey: 'barbellCurl' })).main).toEqual(['biceps']);
  expect(trains(own({ imageKey: 'barbellCurl', parts: ['upperCalf'] })).main).toEqual(['upperCalf']);
  const renamed = { ...catalogExercise('A1'), name: 'Tiefe Kniebeuge' };
  const { main } = choices(['vasti'], [renamed, own({ parts: ['vasti'] })]);
  expect(main.map((c) => c.exercise.name)).toEqual(expect.arrayContaining(['Tiefe Kniebeuge', 'Eigene']));
  expect(main.map((c) => c.exercise.name)).not.toContain('Kniebeuge');
  expect(isCatalogExercise('constructor')).toBe(false);
});

test('names the parts the plan leaves out', () => {
  const plan = [...defaultPlan('A'), ...defaultPlan('B')].map((i) => i.exercise);
  expect(missingParts(plan)).toEqual<BodyPart[]>(['neckMuscles', 'upperTraps', 'biceps', 'brachialis', 'tricepsLong', 'tricepsLateral', 'forearmInner', 'forearmOuter', 'adductors', 'upperCalf', 'lowerCalf']);
  expect(missingParts([...plan, catalogExercise('dips'), own({ parts: ['upperTraps', 'biceps', 'forearmOuter', 'adductors', 'lowerCalf'] })])).toEqual([]);
});

test('a catalogue exercise keeps its ID and history when it leaves the plan and returns', () => {
  const repo = newRepo();
  const put = () => repo.putInPlan('A', { exercise: catalogExercise('dips'), targets: CATALOG.dips.targets, restSeconds: 150 }, { existingId: 'dips' });
  put();
  repo.saveSet('2026-12-31', 'A', '2026-12-31', 'dips', { index: 0, weightKg: null, value: 9 });
  repo.removeFromPlan('A', 'dips');
  put();
  expect(repo.exerciseHistory('dips')).toHaveLength(1);
});

test('body parts are stored, undone and part of a backup', () => {
  const repo = newRepo();
  const before = repo.planSnapshot();
  const { id, ...exercise } = own({ parts: ['lowerCalf', 'biceps'] });
  const stored = repo.putInPlan('A', { exercise, targets: { sets: 3, min: 8, max: 12 }, restSeconds: 60 });
  expect(repo.plan('A')[7].exercise.parts).toEqual(['biceps', 'lowerCalf']);
  const other = newRepo();
  other.replaceAll(repo.dump());
  expect(other.exercises().find((e) => e.id === stored)?.parts).toEqual(['biceps', 'lowerCalf']);
  repo.restorePlan(before);
  expect(repo.planSnapshot()).toEqual(before);
});

test('data and backups from the version before body parts still open', () => {
  const db = memoryDb();
  migrate(db, 1);
  db.exec("INSERT INTO exercise VALUES ('A1', 'Kniebeuge', 'reps', '', 'A1')");
  migrate(db);
  const repo = new Repository(db);
  expect(repo.exercises()).toMatchObject([{ id: 'A1', parts: null }]);
  const old = newRepo().dump();
  for (const e of old.exercise) delete e.parts;
  repo.replaceAll(old);
  expect(repo.plan('A')).toHaveLength(7);
});

test('separates the focus of a day from what is trained along', () => {
  const { main, also } = trainedParts(defaultPlan('B').map((i) => i.exercise));
  expect(main.sort()).toEqual(['frontDelt', 'gluteMax', 'hamstrings', 'lats', 'lowerAbs', 'upperChest', 'vasti']);
  expect(also.sort()).toEqual(['biceps', 'lowerBack', 'midBack', 'midChest', 'rectusFemoris', 'sideDelt', 'tricepsLateral', 'tricepsLong']);
});

test('the parts of chest and belly together read as one, also in data that knew only one', () => {
  expect(partNames(['upperChest', 'midChest', 'lowerChest', 'biceps'])).toBe('Brust, Bizeps');
  expect(partNames(['upperChest', 'midChest'])).toBe('Obere Brust, Mittlere Brust');
  const repo = newRepo();
  const dump = repo.dump();
  dump.exercise.push({ id: 'x1', name: 'Alt', unit: 'reps', cue: '', image_key: null, parts: 'abs,chest,biceps,back,calves' });
  repo.replaceAll(dump);
  expect(repo.exercises().find((e) => e.id === 'x1')?.parts).toEqual(['upperChest', 'midChest', 'lowerChest', 'midBack', 'lats', 'biceps', 'upperAbs', 'lowerAbs', 'obliques', 'upperCalf', 'lowerCalf']);
});
