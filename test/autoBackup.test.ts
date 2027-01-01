import { type AutoBackup, backUp, type BackupFolder, KEEP_FILES, readAutoBackup, saveAutoBackup } from '../src/data/autoBackup';
import { deriveBackupKey, openBackup } from '../src/data/backup';
import { newRepo, testCrypto } from './helpers';

const password = 'Hantelbank-Fünf-Uhr';

async function setUp(interval: AutoBackup['interval']) {
  const files = new Map<string, string>([['foreign', 'x']]);
  const folder: BackupFolder = {
    write: (dir, name, content) => { files.set(`${dir}/${name}`, content); return `${dir}/${name}`; },
    remove: (uri) => { if (!files.delete(uri)) throw new Error('gone'); },
  };
  const repo = newRepo();
  const key = await deriveBackupKey(password, testCrypto);
  let weight = 0;
  const train = () => repo.saveSet('2026-03-01', 'A', '2026-03-01', 'A1', { index: 0, weightKg: ++weight, value: 8 });
  train();
  saveAutoBackup(repo, { interval, folder: 'dir', folderName: 'dir', at: '', mark: '', files: [], failed: false });
  const run = (now: Date, options: { force?: boolean; to?: BackupFolder } = {}) =>
    backUp(repo, readAutoBackup(repo)!, key, testCrypto, options.to ?? folder, now, options.force);
  expect(run(new Date(2026, 2, 1, 9), { force: true })).toBe('done');
  return { repo, files, run, train };
}

test('daily: backs up only changes, one file per day, opens with the password', async () => {
  const { repo, files, run, train } = await setUp('daily');
  expect(run(new Date(2026, 2, 1, 10))).toBe('skipped');
  train();
  expect(run(new Date(2026, 2, 1, 11))).toBe('done');
  expect([...files.keys()]).toEqual(['foreign', 'dir/fit-entry-auto-2026-03-01-110000.fitentry']);
  const content = await openBackup(files.get('dir/fit-entry-auto-2026-03-01-110000.fitentry')!, password, testCrypto);
  expect(content.dump).toEqual(repo.dump());
});

test('weekly: waits seven calendar days', async () => {
  const { run, train } = await setUp('weekly');
  train();
  expect(run(new Date(2026, 2, 7, 23))).toBe('skipped');
  expect(run(new Date(2026, 2, 8, 7))).toBe('done');
});

test('old files go, others in the folder stay', async () => {
  const { files, run, train } = await setUp('daily');
  for (let d = 2; d <= 15; d++) {
    train();
    expect(run(new Date(2026, 2, d, 9))).toBe('done');
  }
  expect(files.size).toBe(KEEP_FILES + 1);
  expect(files.has('foreign')).toBe(true);
  expect(files.has('dir/fit-entry-auto-2026-03-15-090000.fitentry')).toBe(true);
  expect(files.has('dir/fit-entry-auto-2026-03-05-090000.fitentry')).toBe(false);
});

test('a failure is remembered, keeps earlier files and is tried again', async () => {
  const { repo, files, run, train } = await setUp('daily');
  train();
  const broken: BackupFolder = { write: () => { throw new Error('gone'); }, remove: () => {} };
  expect(run(new Date(2026, 2, 2, 9), { to: broken })).toBe('failed');
  expect(readAutoBackup(repo)).toMatchObject({ failed: true, files: [{}] });
  expect(files.size).toBe(2);
  expect(run(new Date(2026, 2, 2, 10))).toBe('done');
  expect(readAutoBackup(repo)!.failed).toBe(false);
});

test('an emptied app does not replace good backups', async () => {
  const { repo, run } = await setUp('daily');
  repo.reset();
  expect(run(new Date(2026, 2, 2, 9))).toBe('skipped');
});
