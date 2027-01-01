import { ImportError, importWebExport, parseWebExport } from '../src/data/webImport';
import { newRepo } from './helpers';

const workout = (over = {}) => ({
  datum: '2026-12-29', tag: 'B', notiz: '', geaendert: '2026-12-29T11:00:00.000Z', plan: ['B1', 'B2'],
  werte: { B1_0_kg: 20, B1_0_wdh: 10, B1_1_kg: 22.5, B2_0_wdh: 8 }, ...over,
});
const file = (workouts: unknown[], plan: unknown = null) =>
  JSON.stringify({ format: 'fit-entry-web-export', version: 1, workouts, plan });

test('imports workouts with the default plan when the web app never stored one', () => {
  const repo = newRepo();
  const parsed = parseWebExport(file([workout()]));
  expect(parsed).toMatchObject({ workouts: 1, sets: 3, firstDate: '2026-12-29', lastDate: '2026-12-29' });
  importWebExport(repo, parsed);
  expect(repo.history()).toEqual([{ id: '2026-12-29-B', date: '2026-12-29', day: 'B', setCount: 3 }]);
  expect(repo.exerciseHistory('B1')[0].sets).toEqual([
    { index: 0, weightKg: 20, value: 10 }, { index: 1, weightKg: 22.5, value: null },
  ]);
  expect(repo.plan('B')).toHaveLength(7);
});

test('takes over a changed plan, former exercises and units', () => {
  const repo = newRepo();
  const plan = {
    uebungen: {
      B1: { name: 'Kreuzheben', n: 3, lo: 8, hi: 10, cue: 'x', u: 'Wdh.', bild: 'B1' },
      x1: { name: 'Hängen', n: 2, lo: 20, hi: 40, cue: '', u: 's', bild: '' },
    },
    tage: { A: [], B: ['x1'] },
  };
  importWebExport(repo, parseWebExport(file([workout({ werte: { B1_0_kg: 20, x1_0_wdh: 30 }, plan: ['B1'] })], plan)));
  expect(repo.plan('A')).toEqual([]);
  expect(repo.plan('B')[0]).toMatchObject({ exercise: { id: 'x1', unit: 'seconds', imageKey: null }, targets: { sets: 2, min: 20, max: 40 } });
  expect(repo.formerExercises().map((e) => e.name)).toEqual(['Kreuzheben']);
  expect(repo.workoutDetail('2026-12-29-B').items.map((i) => i.exercise.id)).toEqual(['B1', 'x1']);
});

test('sets of an exercise missing from the export stay as a former exercise', () => {
  const repo = newRepo();
  importWebExport(repo, parseWebExport(file([workout({ werte: { gone_0_wdh: 5 }, plan: [] })])));
  expect(repo.formerExercises()).toMatchObject([{ id: 'gone', name: 'Frühere Übung' }]);
});

test('importing twice gives the same result and keeps workouts from the phone', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-30', 'A', '2026-12-30', 'A1', { index: 0, weightKg: 80, value: 8 });
  const parsed = parseWebExport(file([workout()]));
  importWebExport(repo, parsed);
  const once = repo.dump();
  importWebExport(repo, parsed);
  expect(repo.dump()).toEqual(once);
  expect(repo.history()).toHaveLength(2);
});

test.each([
  ['no JSON', 'hallo'],
  ['foreign JSON', '{"a":1}'],
  ['invalid date', file([workout({ datum: '2026-02-30' })])],
  ['unknown value', file([workout({ werte: { B1_0_kg: 'viel' } })])],
  ['weight out of range', file([workout({ werte: { B1_0_kg: 1200 } })])],
  ['duplicate workout', file([workout(), workout()])],
])('refuses %s', (_, raw) => {
  expect(() => parseWebExport(raw)).toThrow(ImportError);
});

test('an incomplete import is rolled back and names the workout', () => {
  const repo = newRepo();
  const parsed = parseWebExport(file([workout()]));
  const before = repo.dump();
  const history = repo.history.bind(repo);
  repo.history = () => history().map((w) => ({ ...w, setCount: w.setCount - 1 }));
  expect(() => importWebExport(repo, parsed)).toThrow('2026-12-29-B');
  expect(repo.dump()).toEqual(before);
});

test('a set index beyond the limit is refused', () => {
  const file = JSON.stringify({
    format: 'fit-entry-web-export', version: 1, plan: null,
    workouts: [{ datum: '2026-12-30', tag: 'A', notiz: '', geaendert: '2026-12-30T10:00:00.000Z', plan: ['A1'], werte: { A1_0_kg: 20, A1_30000000_kg: 5 } }],
  });
  expect(() => parseWebExport(file)).toThrow(ImportError);
});
