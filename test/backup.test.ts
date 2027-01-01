import { BackupError, createBackup, fromBase64, openBackup, toBase64 } from '../src/data/backup';
import { newRepo, testCrypto } from './helpers';

const password = 'Hantelbank-Fünf-Uhr';

function filledRepo() {
  const repo = newRepo();
  repo.saveSet('2026-12-31', 'B', '2026-12-31', 'B1', { index: 0, weightKg: 22.5, value: 10 });
  repo.saveNote('2026-12-31', 'B', '2026-12-31', 'Griff enger 💪');
  return repo;
}

test('a backup restores everything on another device', async () => {
  const source = filledRepo();
  const file = await createBackup(source.dump(), password, testCrypto);
  expect(file).not.toMatch(/Kreuzheben|Griff/);
  const target = newRepo();
  target.saveSet('2026-12-01', 'A', '2026-12-01', 'A1', { index: 0, weightKg: 1, value: 1 });
  target.replaceAll((await openBackup(file, password, testCrypto)).dump);
  expect(target.dump()).toEqual(source.dump());
});

test('wrong password, changed header and changed data are refused', async () => {
  const file = await createBackup(filledRepo().dump(), password, testCrypto);
  const reason = (raw: string, pw = password) =>
    openBackup(raw, pw, testCrypto).then(() => 'opened', (e: BackupError) => e.reason);
  expect(await reason(file, 'Hantelbank-Fuenf-Uhr')).toBe('password');
  const parsed = JSON.parse(file);
  expect(await reason(JSON.stringify({ ...parsed, kdf: { ...parsed.kdf, memoryKiB: 1024 } }))).toBe('password');
  const bytes = fromBase64(parsed.data);
  bytes[5] ^= 1;
  expect(await reason(JSON.stringify({ ...parsed, data: toBase64(bytes) }))).toBe('password');
  expect(await reason(JSON.stringify({ ...parsed, version: 2 }))).toBe('version');
  expect(await reason(JSON.stringify({ ...parsed, kdf: { ...parsed.kdf, memoryKiB: 9e9 } }))).toBe('format');
  expect(await reason('hallo')).toBe('format');
  expect(await reason(file.slice(0, 400))).toBe('format');
});

test('the password works in either Unicode form', async () => {
  const file = await createBackup(filledRepo().dump(), password.normalize('NFD'), testCrypto);
  await expect(openBackup(file, password.normalize('NFC'), testCrypto)).resolves.toBeDefined();
});

test('a damaged dump leaves the data as it was', () => {
  const repo = filledRepo();
  const before = repo.dump();
  expect(() => repo.replaceAll({ ...before, exercise: [] })).toThrow();
  expect(repo.dump()).toEqual(before);
});

test('base64 matches Node for every remainder', () => {
  for (let n = 0; n < 20; n++) {
    const bytes = testCrypto.randomBytes(n);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  }
});

test('a backup without an active training day is refused', async () => {
  const dump = filledRepo().dump();
  for (const d of dump.training_day) (d as { position: number | null }).position = null;
  const file = await createBackup(dump, password, testCrypto);
  await expect(openBackup(file, password, testCrypto)).rejects.toMatchObject({ reason: 'format' });
});

test('a KDF memory cost above the accepted bound is refused', async () => {
  const parsed = JSON.parse(await createBackup(filledRepo().dump(), password, testCrypto));
  const reason = (raw: string) => openBackup(raw, password, testCrypto).then(() => 'opened', (e: BackupError) => e.reason);
  expect(await reason(JSON.stringify({ ...parsed, kdf: { ...parsed.kdf, memoryKiB: 200 * 1024 } }))).toBe('format');
});

test('a restored dump with an out-of-range set index changes nothing', () => {
  const repo = newRepo();
  repo.saveSet('2026-12-30', 'A', '2026-12-30', 'A1', { index: 0, weightKg: 20, value: 10 });
  const before = repo.dump();
  const bad = repo.dump();
  (bad.workout_set[0] as { set_index: number }).set_index = 1000;
  expect(() => repo.replaceAll(bad)).toThrow();
  expect(repo.dump()).toEqual(before);
});
