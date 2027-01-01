import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { type AutoBackup, backUp, type BackupFolder, type BackupResult, type Interval, readAutoBackup, saveAutoBackup } from '../data/autoBackup';
import { type BackupKey, deriveBackupKey, fromBase64, toBase64 } from '../data/backup';
import type { Repository } from '../data/repository';
import { Platform } from 'react-native';
import { backupCrypto } from './backupCrypto';
import { DEVICE } from './device';
import { excludeFromBackup } from './storage';

const KEY = 'auto_backup_key';
const KEY_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
// The picker opens here. Android does not allow choosing the storage root or "Download" itself.
const DOCUMENTS = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

/**
 * iOS lets an app keep access to a folder of its own only. The Files app shows it under this name.
 * Its path changes with every update, so the stored URIs only tell the names of the files.
 */
const own = Platform.OS === 'ios';
export const BACKUP_PLACE = own ? `Auf meinem ${DEVICE} > Fit Entry` : null;

const folder: BackupFolder = {
  write(uri, name, content) {
    const file = (own ? Paths.document : new Directory(uri)).createFile(name, 'application/octet-stream');
    try {
      file.writeSync(content);
      if (file.textSync() !== content) throw new Error('incomplete');
      if (own) excludeFromBackup(file.uri);
    } catch (e) {
      file.delete();
      throw e;
    }
    return file.uri;
  },
  remove: (uri) => (own ? new File(Paths.document, Paths.basename(uri)) : new File(uri)).delete(),
};

export const autoBackup = readAutoBackup;

/** Lets the user pick a folder and writes the first backup. Null if they left the picker. */
export async function enableAutoBackup(repo: Repository, interval: Interval, password: string): Promise<AutoBackup | null> {
  let picked: Directory;
  try {
    picked = own ? Paths.document : await Directory.pickDirectoryAsync(DOCUMENTS);
  } catch (e) {
    if (/cancel/i.test(String((e as { code?: string }).code ?? e))) return null;
    throw e;
  }
  const key = await deriveBackupKey(password, backupCrypto);
  const now = new Date();
  const state: AutoBackup = {
    interval, folder: picked.uri, folderName: BACKUP_PLACE ?? (picked.name.split(':').pop() || 'Ordner'), at: now.toISOString(), mark: '', files: [], failed: false,
  };
  // The password itself is never stored.
  await SecureStore.setItemAsync(KEY, JSON.stringify({ key: toBase64(key.key), salt: toBase64(key.salt) }), KEY_OPTIONS);
  if (backUp(repo, state, key, backupCrypto, folder, now, true) !== 'done') {
    await disableAutoBackup(repo);
    throw new Error('first backup failed');
  }
  return readAutoBackup(repo);
}

export async function disableAutoBackup(repo: Repository): Promise<void> {
  saveAutoBackup(repo, null);
  await SecureStore.deleteItemAsync(KEY, KEY_OPTIONS);
}

export function setAutoBackupInterval(repo: Repository, interval: Interval): void {
  const state = readAutoBackup(repo);
  if (state) saveAutoBackup(repo, { ...state, interval });
}

/** Synchronous, so that it finishes before Android pauses an app that was just left. */
export function runAutoBackup(repo: Repository): BackupResult {
  const state = readAutoBackup(repo);
  return state ? backUp(repo, state, storedKey(), backupCrypto, folder, new Date()) : 'skipped';
}

function storedKey(): BackupKey | null {
  try {
    const { key, salt } = JSON.parse(SecureStore.getItem(KEY, KEY_OPTIONS) ?? '') as { key: string; salt: string };
    return { key: fromBase64(key), salt: fromBase64(salt) };
  } catch {
    return null;
  }
}
