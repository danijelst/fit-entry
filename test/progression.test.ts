import { startValues, suggest, weightStep } from '../src/domain/progression';
import type { LoggedSet, SessionItem, Unit } from '../src/domain/types';

const today = '2026-12-31';
const sets = (...list: [number | null, number | null][]): LoggedSet[] => list.map(([weightKg, value], index) => ({ index, weightKg, value }));
const item = (unit: Unit = 'reps', targets = { sets: 3, min: 6, max: 10 }, logged: LoggedSet[] = []): SessionItem => ({
  exercise: { id: 'A1', name: 'Kniebeuge', unit, cue: '', imageKey: null, parts: null }, targets, restSeconds: 150, sets: logged,
});
const past = (s: LoggedSet[], date = '2026-12-28') => ({ date, sets: s });
const pairs = (s: LoggedSet[]) => s.map((x) => [x.weightKg, x.value]);

test('nothing to go by without an earlier workout', () => expect(suggest(item(), [], today)).toBeNull());

test('steps are about five percent and fit the equipment', () => {
  expect([10, 24, 30, 60, 100, 160].map(weightStep)).toEqual([1, 1, 2.5, 2.5, 5, 7.5]);
});

test('below the top the weakest set gets one rep more', () => {
  const s = suggest(item(), [past(sets([60, 10], [60, 8], [60, 8]))], today)!;
  expect(s.kind).toBe('more');
  expect(pairs(s.sets)).toEqual([[60, 10], [60, 9], [60, 8]]);
  expect(s.reason).toContain('Satz 2');
});

test('all sets at the top raise the weight, with reps that fit it', () => {
  const s = suggest(item(), [past(sets([60, 10], [60, 10], [60, 10]))], today)!;
  expect(s.kind).toBe('weight');
  expect(pairs(s.sets)).toEqual([[62.5, 8], [62.5, 8], [62.5, 8]]);
  expect(s.reason).toContain('2,5 kg mehr');
  // Never below the target range.
  expect(suggest(item('reps', { sets: 1, min: 10, max: 10 }), [past(sets([10, 10]))], today)!.sets).toEqual(sets([11, 10]));
});

test('without weight the reps or seconds go on', () => {
  expect(pairs(suggest(item(), [past(sets([null, 10], [null, 12], [null, 10]))], today)!.sets)).toEqual([[null, 11], [null, 13], [null, 11]]);
  const plank = item('seconds', { sets: 2, min: 30, max: 60 });
  expect(pairs(suggest(plank, [past(sets([null, 58], [null, 60]))], today)!.sets)).toEqual([[null, 60], [null, 60]]);
  expect(pairs(suggest(plank, [past(sets([null, 60], [null, 60]))], today)!.sets)).toEqual([[null, 65], [null, 65]]);
});

test('twice below the target means less weight, once does not', () => {
  const weak = sets([60, 5], [60, 5], [60, 4]);
  expect(suggest(item(), [past(weak)], today)!.kind).toBe('more');
  const s = suggest(item(), [past(weak), past(weak, '2026-12-24')], today)!;
  expect(s.kind).toBe('less');
  expect(pairs(s.sets)).toEqual([[55, 6], [55, 6], [55, 6]]);
  // Already lighter than the time before: no second reduction.
  expect(suggest(item(), [past(weak), past(sets([70, 4]), '2026-12-24')], today)!.kind).toBe('more');
});

test('a long break or missing sets do not raise anything', () => {
  const top = sets([60, 10], [60, 10], [60, 10]);
  const s = suggest(item(), [past(top, '2026-12-01')], today)!;
  expect(s.kind).toBe('same');
  expect(s.sets).toEqual(top);
  expect(suggest(item(), [past(top.slice(0, 2))], today)).toMatchObject({ kind: 'same', sets: top });
});

test('start values follow the suggestion until another weight is used', () => {
  const last = sets([60, 10], [60, 10], [60, 10]);
  const s = suggest(item(), [past(last)], today);
  expect(startValues(item(), 0, s, last)).toEqual({ weightKg: 62.5, value: 8 });
  expect(startValues(item('reps', undefined, sets([62.5, 7])), 1, s, last)).toEqual({ weightKg: 62.5, value: 8 });
  expect(startValues(item('reps', undefined, sets([65, 6])), 1, s, last)).toEqual({ weightKg: 65, value: 6 });
  expect(startValues(item(), 0, null, last)).toEqual({ weightKg: 60, value: 10 });
  // An extra set beyond the plan.
  expect(startValues(item(), 3, s, last)).toEqual({ weightKg: 60, value: 10 });
});

test('the default weight counts until the next workout', () => {
  const at = (kg: number, after: string): SessionItem => { const i = item(); return { ...i, exercise: { ...i.exercise, defaultWeight: { kg, after } } }; };
  expect(pairs(suggest(at(40, ''), [], today)!.sets)).toEqual([[40, 6], [40, 6], [40, 6]]);
  const last = past(sets([60, 8], [60, 8], [60, 8]));
  expect(suggest(at(50, last.date), [last], today)!.kind).toBe('default');
  expect(suggest(at(50, '2026-12-20'), [last], today)!.kind).toBe('more');
  // The same weight as last time is no reason to start over.
  expect(suggest(at(60, last.date), [last], today)!.kind).toBe('more');
});
