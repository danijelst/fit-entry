import { addDays, toIsoDate } from '../domain/dates';
import { BACKUP_EXTENSION, type BackupCrypto, type BackupKey, sealBackup } from './backup';
import type { Repository } from './repository';

export type Interval = 'daily' | 'weekly';

export interface AutoBackup {
  interval: Interval;
  folder: string;
  folderName: string;
  /** Time of the last good backup. */
  at: string;
  /** Fingerprint of the data in it. */
  mark: string;
  /** Files this app wrote, newest first. Nothing else in the folder is ever deleted. */
  files: { uri: string; at: string }[];
  failed: boolean;
}

export interface BackupFolder {
  /** Returns the new file's URI, and throws unless the file can be read back unchanged. */
  write(folder: string, name: string, content: string): string;
  remove(uri: string): void;
}

export type BackupResult = 'skipped' | 'done' | 'failed';

export const KEEP_FILES = 10;

export function readAutoBackup(repo: Repository): AutoBackup | null {
  const raw = repo.setting('auto_backup');
  return raw ? (JSON.parse(raw) as AutoBackup) : null;
}

export const saveAutoBackup = (repo: Repository, state: AutoBackup | null) =>
  repo.setSetting('auto_backup', state ? JSON.stringify(state) : '');

/** Writes a backup if one is due. `force` is for the first one, right after switching it on. */
export function backUp(
  repo: Repository, state: AutoBackup, key: BackupKey | null, crypto: BackupCrypto, folder: BackupFolder, now: Date, force = false,
): BackupResult {
  const today = toIsoDate(now);
  if (!force && state.interval === 'weekly' && today < addDays(toIsoDate(new Date(state.at)), 7)) return 'skipped';
  const dump = repo.dump();
  const mark = fingerprint(JSON.stringify(dump));
  // An emptied app must not push the good backups out of the folder.
  if (!force && (mark === state.mark || !dump.workout.length)) return 'skipped';
  try {
    if (!key) throw new Error('no key');
    const time = `${now.getHours()}`.padStart(2, '0') + `${now.getMinutes()}`.padStart(2, '0') + `${now.getSeconds()}`.padStart(2, '0');
    const uri = folder.write(state.folder, `fit-entry-auto-${today}-${time}.${BACKUP_EXTENSION}`, sealBackup(dump, key, crypto, now));
    const { keep, drop } = prune([{ uri, at: now.toISOString() }, ...state.files]);
    saveAutoBackup(repo, { ...state, at: now.toISOString(), mark, files: keep, failed: false });
    for (const f of drop) {
      try {
        folder.remove(f.uri);
      } catch {
        // The user may have moved or deleted it.
      }
    }
    return 'done';
  } catch {
    saveAutoBackup(repo, { ...state, failed: true });
    return 'failed';
  }
}

/** Keeps the newest file of each day, for the last KEEP_FILES days that have one. */
export function prune(files: AutoBackup['files']) {
  const days = new Set<string>();
  const keep: AutoBackup['files'] = [];
  const drop: AutoBackup['files'] = [];
  for (const f of files) {
    const day = toIsoDate(new Date(f.at));
    if (days.has(day) || days.size >= KEEP_FILES) drop.push(f);
    else {
      days.add(day);
      keep.push(f);
    }
  }
  return { keep, drop };
}

/** FNV-1a. Only tells whether the data changed, it protects nothing. */
function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return `${s.length}-${(h >>> 0).toString(16)}`;
}
