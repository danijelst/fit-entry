import { BODY_PARTS, catalogExercise, CATALOG, isFree, trains } from '../src/domain/catalog';
import { defaultPlan } from '../src/domain/defaultPlan';
import { another, assign, draftPlan, DURATIONS, minutes, notTrained, type Source, type Split, units } from '../src/domain/planner';
import type { BodyPart, Exercise } from '../src/domain/types';
import { newRepo } from './helpers';

const ALL = BODY_PARTS.map((b) => b.key);
const source = (over: Partial<Source> = {}): Source => ({
  stored: [], familiar: () => false,
  itemOf: (exercise) => ({ exercise, targets: CATALOG[exercise.id]?.targets ?? { sets: 3, min: 8, max: 12 }, restSeconds: CATALOG[exercise.id]?.restSeconds ?? 75 }),
  ...over,
});
const AB = ['A', 'B'];
const UPPER: BodyPart[] = ['midChest', 'lats', 'sideDelt', 'biceps', 'tricepsLong'];

test('the plan the app starts with takes about an hour', () => {
  for (const day of ['A', 'B'] as const) expect(minutes(defaultPlan(day))).toBeGreaterThanOrEqual(45);
  for (const day of ['A', 'B'] as const) expect(minutes(defaultPlan(day))).toBeLessThanOrEqual(60);
});

test.each(DURATIONS.flatMap((d) => (['both', 'split'] as Split[]).map((s) => [d, s] as const)))('%i minutes, %s: fits the time, only selected parts, no exercise twice a day', (limit, split) => {
  for (const selected of [ALL, UPPER, ['gluteSide'], ['hamstrings', 'midChest'], ...units(ALL)] as BodyPart[][]) {
    for (const keys of [AB, ['A'], ['A', 'B', 'C', 'D', 'E']]) {
    const days = assign(selected, split, keys);
    const plan = draftPlan(days, limit, source());
    for (const day of keys) {
      const { slots, left } = plan[day]!;
      expect(slots.length).toBeGreaterThan(0);
      expect(minutes(slots.map((s) => s.item))).toBeLessThanOrEqual(limit);
      expect(new Set(slots.map((s) => s.item.exercise.id)).size).toBe(slots.length);
      for (const { item, parts } of slots) {
        expect(parts.length).toBeGreaterThan(0);
        for (const k of parts) expect(days[day].includes(k) && trains(item.exercise).main.includes(k)).toBe(true);
      }
      const main = slots.flatMap((s) => s.parts);
      expect([...left].sort()).toEqual(days[day].filter((k) => !main.includes(k)).sort());
    }
    }
  }
});

test('an hour is enough for every upper body group, and day B adds what day A leaves out', () => {
  const plan = draftPlan(assign(UPPER, 'both', AB), 60, source());
  expect(plan.A!.left).toEqual([]);
  const all = assign(ALL, 'both', AB);
  const full = draftPlan(all, 60, source());
  expect(notTrained(all, full).length).toBeLessThan(Math.min(full.A!.left.length, full.B!.left.length));
});

test('a split puts every selected part on at least one day', () => {
  for (const selected of [ALL, UPPER, ['midChest', 'sideDelt'], ['biceps']] as BodyPart[][]) {
    const { A, B } = assign(selected, 'split', AB);
    expect(new Set([...A, ...B])).toEqual(new Set(selected));
    expect(A.length && B.length).toBeTruthy();
  }
  const { A, B } = assign(ALL, 'split', AB);
  expect(A.filter((k) => B.includes(k))).toEqual([]);
  expect(A).toContain('midChest');
  expect(B).toContain('hamstrings');
});

test('the plan starts a group with its best known part', () => {
  const plan = draftPlan(assign(ALL, 'split', AB), 60, source());
  expect(plan.A!.left).not.toContain('biceps');
  expect(plan.A!.left).not.toContain('midChest');
});

test('a day without parts gets no draft', () => {
  expect(draftPlan({ A: ['biceps'], B: [] }, 30, source()).B).toBeNull();
});

test('exercises with entries and own exercises are used', () => {
  const pick = (over: Partial<Source>) => draftPlan({ A: ['biceps'], B: [] }, 30, source(over)).A!.slots.map((s) => s.item.exercise.id);
  expect(pick({ familiar: (id) => id === 'inclineCurl' })[0]).toBe('inclineCurl');
  const own: Exercise = { id: 'x1', name: 'Eigene', unit: 'reps', cue: '', imageKey: null, parts: ['biceps'] };
  expect(pick({ stored: [own], familiar: (id) => id === 'x1' })).toContain('x1');
});

test('a plan without equipment has only such exercises, also after swapping', () => {
  const free = source({ freeOnly: true });
  const plan = draftPlan(assign(ALL, 'split', AB), 60, free);
  for (const day of AB) {
    const { slots } = plan[day]!;
    expect(slots.length).toBeGreaterThan(3);
    slots.forEach((s, i) => {
      expect(isFree(s.item.exercise)).toBe(true);
      const next = another(slots, i, free);
      if (next) expect(isFree(next.item.exercise)).toBe(true);
    });
  }
  // Nothing trains it most without equipment.
  expect(draftPlan({ A: ['sideDelt'] }, 60, free).A).toEqual({ slots: [], left: ['sideDelt'] });
});

test('exercises that take long practice are planned only when they are familiar', () => {
  const pick = (familiar: Source['familiar']) => draftPlan({ A: ['frontDelt'] }, 90, source({ freeOnly: true, familiar })).A!.slots.map((s) => s.item.exercise.id);
  expect(pick(() => false)).toEqual(['pikePushUp']);
  expect(pick((id) => id === 'handstandPushUp')).toContain('handstandPushUp');
});

test('swapping walks through all exercises for the same parts', () => {
  const { slots } = draftPlan({ A: ['upperCalf'], B: [] }, 90, source()).A!;
  const seen = new Set<string>();
  let now = slots;
  for (let i = 0; i < 5; i++) {
    const next = another(now, 0, source());
    if (!next) break;
    expect(now.slice(1).map((s) => s.item.exercise.id)).not.toContain(next.item.exercise.id);
    now = [next, ...now.slice(1)];
    seen.add(next.item.exercise.id);
  }
  expect(seen.size).toBe(2);
});

test('a new plan replaces only its days, keeps entries and can be undone', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-31', 'A', '2026-12-31', 'A1', { index: 0, weightKg: 60, value: 8 });
  const before = repo.planSnapshot();
  const item = source().itemOf(catalogExercise('dips'));
  repo.replacePlan({ A: [item] });
  expect(repo.plan('A')).toEqual([item]);
  expect(repo.plan('B')).toHaveLength(7);
  expect(repo.exerciseHistory('A1')).toHaveLength(1);
  repo.restorePlan(before);
  expect(repo.planSnapshot()).toEqual(before);
});

test('more days divide the body in the usual ways', () => {
  const keys = (n: number) => [...'ABCDEFG'].slice(0, n);
  const all = (n: number, selected = ALL) => assign(selected, 'split', keys(n));
  const three = all(3);
  expect(three.A).toContain('midChest');
  expect(three.B).toContain('lats');
  expect(three.C).toEqual(expect.arrayContaining(['vasti', 'hamstrings', 'upperAbs']));
  expect(Object.values(three).flat().sort()).toEqual([...ALL].sort());
  expect(all(4).C).toEqual(all(4).A);
  expect(all(5).D).toEqual(all(2).A);
  expect(all(6).F).toEqual(three.C);
  expect(all(1).A).toEqual(ALL);
  for (let n = 1; n <= 7; n++) for (const selected of [ALL, UPPER, ['biceps'] as BodyPart[]]) {
    const days = all(n, selected);
    expect(Object.keys(days)).toEqual(keys(n));
    expect(new Set(Object.values(days).flat())).toEqual(new Set(selected));
    expect(Object.values(days).every((d) => d.length)).toBe(true);
  }
});
