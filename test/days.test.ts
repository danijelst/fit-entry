import { createBackup, openBackup } from '../src/data/backup';
import { Repository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { importWebExport, parseWebExport } from '../src/data/webImport';
import { newDay } from '../src/domain/days';
import { memoryDb, newRepo, testCrypto } from './helpers';

const today = '2026-12-31';
const set = { index: 0, weightKg: 60, value: 8 };
const three = (repo: Repository) => [...repo.days(), { key: 'C', name: 'Beine', weekdays: [1, 5] }];

test('a phone with days A and B keeps every plan entry, workout, set and note', () => {
  const db = memoryDb();
  migrate(db, 3);
  db.exec(`
    INSERT INTO exercise (id, name, unit, default_kg, default_after) VALUES ('A1', 'Kniebeuge', 'reps', 40, '2026-12-28'), ('B1', 'Rudern', 'reps', NULL, NULL);
    INSERT INTO plan_entry VALUES ('A', 0, 'A1', 3, 6, 10, 150), ('B', 0, 'B1', 3, 8, 12, 75);
    INSERT INTO workout VALUES ('2026-12-28-A', '2026-12-28', 'A', 'gut', 'x'), ('2026-12-30-B', '2026-12-30', 'B', '', 'y');
    INSERT INTO workout_exercise VALUES ('2026-12-28-A', 'A1', 0, 3, 6, 10), ('2026-12-30-B', 'B1', 0, 3, 8, 12);
    INSERT INTO workout_set VALUES ('2026-12-28-A', 'A1', 0, 60, 8), ('2026-12-28-A', 'A1', 1, 60, 7), ('2026-12-30-B', 'B1', 0, 40, 10);
  `);
  const tables = ['exercise', 'plan_entry', 'workout', 'workout_exercise', 'workout_set'];
  const read = () => tables.map((t) => db.all(`SELECT * FROM ${t}`));
  const before = read();
  migrate(db);
  // The time of a set came later and is unknown for these.
  before[tables.indexOf('workout_set')].forEach((r) => Object.assign(r as object, { done_at: null }));
  expect(read()).toEqual(before);
  expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  expect(db.all('PRAGMA foreign_keys')).toEqual([{ foreign_keys: 1 }]);
  const repo = new Repository(db);
  expect(repo.days()).toEqual([{ key: 'A', name: 'Einheit A', weekdays: [] }, { key: 'B', name: 'Einheit B', weekdays: [] }]);
  // Deleting a workout still takes its sets along, and unknown days are refused.
  repo.deleteWorkout('2026-12-28-A');
  expect(db.all('SELECT * FROM workout_set')).toHaveLength(1);
  expect(() => db.exec("INSERT INTO workout VALUES ('2026-12-29-Z', '2026-12-29', 'Z', '', '')")).toThrow();
});

test('a third day has its own plan and workouts', () => {
  const repo = newRepo();
  repo.setDays(three(repo));
  expect(repo.days().map((d) => d.name)).toEqual(['Einheit A', 'Einheit B', 'Beine']);
  expect(repo.plan('C')).toEqual([]);
  repo.putInPlan('C', repo.plan('A')[0], { existingId: 'A1' });
  repo.saveSet(today, 'C', today, 'A1', set);
  expect(repo.history()).toMatchObject([{ id: `${today}-C`, day: 'C', setCount: 1 }]);
});

test('a removed day keeps its workouts and name, and undo brings its plan back', () => {
  const repo = newRepo();
  repo.setDays(three(repo));
  repo.saveSet(today, 'B', today, 'B1', set);
  const before = repo.planSnapshot();
  repo.setDays(repo.days().filter((d) => d.key === 'A'));
  expect(repo.days()).toHaveLength(1);
  expect(repo.dayName('B')).toBe('Einheit B');
  expect(repo.usedDays()).toEqual(['A', 'B']);
  expect(newDay(repo.days(), repo.usedDays()).key).toBe('C');
  expect(repo.history()).toHaveLength(1);
  expect(repo.session(today, 'B', today).items).toMatchObject([{ exercise: { id: 'B1' }, sets: [set] }]);
  expect(repo.formerExercises().map((e) => e.id)).toEqual(['B1']);
  repo.restorePlan(before);
  expect(repo.planSnapshot()).toEqual(before);
});

test('order, names and weekdays are stored, and a plan can bring new days', () => {
  const repo = newRepo();
  const [a, b] = repo.days();
  repo.setDays([{ ...b, name: 'Push', weekdays: [1, 4] }, a]);
  expect(repo.days()).toEqual([{ key: 'B', name: 'Push', weekdays: [1, 4] }, a]);
  expect(repo.plan('A')).toHaveLength(7);
  const items = repo.plan('A').slice(0, 2);
  repo.replacePlan({ C: items }, three(repo));
  expect(repo.plan('C')).toEqual(items);
  expect(repo.plan('B')).toHaveLength(7);
});

test('backups carry the days, and those from before still open', async () => {
  const repo = newRepo();
  repo.setDays(three(repo));
  const dump = repo.dump();
  const { dump: restored } = await openBackup(await createBackup(dump, 'Hantelbank-2026', testCrypto), 'Hantelbank-2026', testCrypto);
  const other = newRepo();
  other.replaceAll(restored);
  expect(other.dump()).toEqual(dump);

  const old = await createBackup(newRepo().dump(), 'Hantelbank-2026', testCrypto);
  const plain = JSON.parse(old);
  const key = await testCrypto.argon2id('Hantelbank-2026', Buffer.from(plain.kdf.salt, 'base64'), plain.kdf.memoryKiB, plain.kdf.passes);
  const aad = new TextEncoder().encode(JSON.stringify([plain.format, plain.version, plain.kdf.name, plain.kdf.memoryKiB, plain.kdf.passes, plain.kdf.parallelism, plain.kdf.salt, plain.cipher.name, plain.cipher.iv]));
  const iv = Buffer.from(plain.cipher.iv, 'base64');
  const content = JSON.parse(new TextDecoder().decode(testCrypto.decrypt(key, iv, aad, Buffer.from(plain.data, 'base64'))));
  // Version 6 had one weekday and called the first days "Tag".
  const reseal = async (c: unknown) => openBackup(JSON.stringify({ ...plain, data: Buffer.from(testCrypto.encrypt(key, iv, aad, new TextEncoder().encode(JSON.stringify(c)))).toString('base64') }), 'Hantelbank-2026', testCrypto);
  const six = { ...content, schema: 6, dump: { ...content.dump, training_day: [{ key: 'A', name: 'Tag A', weekday: 3, position: 0 }, { key: 'B', name: 'Push', weekday: null, position: 1 }] } };
  other.replaceAll((await reseal(six)).dump);
  expect(other.days()).toEqual([{ key: 'A', name: 'Einheit A', weekdays: [3] }, { key: 'B', name: 'Push', weekdays: [] }]);

  content.schema = 3;
  delete content.dump.training_day;
  plain.data = Buffer.from(testCrypto.encrypt(key, iv, aad, new TextEncoder().encode(JSON.stringify(content)))).toString('base64');
  const { dump: upgraded } = await openBackup(JSON.stringify(plain), 'Hantelbank-2026', testCrypto);
  other.replaceAll(upgraded);
  expect(other.days().map((d) => d.key)).toEqual(['A', 'B']);
  expect(other.plan('A')).toHaveLength(7);
});

test('the web app import leaves other days alone and brings A and B back', () => {
  const file = JSON.stringify({
    format: 'fit-entry-web-export', version: 1, plan: null,
    workouts: [{ datum: '2026-01-02', tag: 'B', notiz: '', geaendert: '2026-01-02T10:00:00.000Z', plan: ['B1'], werte: { B1_0_kg: 20, B1_0_wdh: 10 } }],
  });
  const repo = newRepo();
  const [a] = repo.days();
  repo.setDays([{ ...a, name: 'Push' }, { key: 'C', name: 'Beine', weekdays: [1, 5] }]);
  repo.putInPlan('C', repo.plan('A')[0], { existingId: 'A1' });
  importWebExport(repo, parseWebExport(file));
  expect(repo.days().map((d) => d.name)).toEqual(['Push', 'Beine', 'Einheit B']);
  expect(repo.plan('C')).toHaveLength(1);
  expect(repo.plan('B')).toHaveLength(7);
  expect(repo.history()).toHaveLength(1);
});

test('the weekday of a training day stays when it becomes a unit', () => {
  const db = memoryDb();
  migrate(db, 6);
  db.exec("UPDATE training_day SET weekday = 2 WHERE key = 'A'; UPDATE training_day SET name = 'Tag der Beine' WHERE key = 'B'");
  migrate(db);
  const repo = new Repository(db);
  expect(repo.days()).toEqual([{ key: 'A', name: 'Einheit A', weekdays: [2] }, { key: 'B', name: 'Tag der Beine', weekdays: [] }]);
  expect(() => db.exec("UPDATE training_day SET weekdays = '18'")).toThrow();
});

test('a daily unit and one for today follow each other', () => {
  const repo = newRepo();
  const [a, b] = repo.days();
  // 2026-12-31 is a Thursday.
  repo.setDays([{ ...a, name: 'Zuhause', weekdays: [1, 2, 3, 4, 5, 6, 7] }, { ...b, weekdays: [1, 4] }]);
  repo.replacePlan({ A: repo.plan('A').slice(0, 1).map((i) => ({ ...i, targets: { ...i.targets, sets: 1 } })) });
  expect(repo.suggestedDay(today)).toBe('A');
  repo.saveSet(today, 'A', today, 'A1', set);
  expect(repo.suggestedDay(today)).toBe('B');
  repo.saveSet(today, 'B', today, 'B1', set);
  expect(repo.suggestedDay(today)).toBe('B');
  expect(repo.suggestedDay('2027-01-01')).toBe('A');
  // A unit that has no exercises yet is not opened.
  repo.replacePlan({ A: [] });
  expect(repo.suggestedDay('2027-01-04')).toBe('B');
  expect(repo.history().map((w) => w.day).sort()).toEqual(['A', 'B']);
});
