import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import type { Db } from '../data/db';
import { migrate } from '../data/schema';
import { databaseDirectory } from './storage';

const NAME = 'fit-entry.db';
const KEY = 'database_key';
const KEY_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export type OpenFailure = 'no-encryption' | 'key-missing' | 'unreadable';

/** Carries only a reason. The key and SQL never reach a message or log. */
export class DatabaseError extends Error {
  constructor(readonly reason: OpenFailure) {
    super(reason);
  }
}

export async function openDatabase(): Promise<Db> {
  const exists = databaseFile().exists;
  const key = exists ? await storedKey() : await newKey();
  const db = SQLite.openDatabaseSync(NAME, { useNewConnection: true }, databaseDirectory());
  try {
    // Without SQLCipher the key pragma silently does nothing, so ask for it first.
    const cipher = db.getFirstSync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version) throw new DatabaseError('no-encryption');
    db.execSync(`PRAGMA key = "x'${key}'"`);
    const adapter: Db = {
      exec: (sql) => db.execSync(sql),
      run: (sql, params = []) => void db.runSync(sql, params),
      all: <T,>(sql: string, params: (string | number | null)[] = []) => db.getAllSync<T>(sql, params),
    };
    adapter.all('SELECT count(*) FROM sqlite_master');
    migrate(adapter);
    return adapter;
  } catch (e) {
    try {
      db.closeSync();
    } catch {
      // The original failure matters more.
    }
    throw e instanceof DatabaseError ? e : new DatabaseError('unreadable');
  }
}

/** Only for the recovery screen, after the user confirmed. */
export function deleteDatabase(): void {
  SQLite.deleteDatabaseSync(NAME, databaseDirectory());
}

function databaseFile(): File {
  const directory = databaseDirectory();
  return new File(directory.startsWith('file:') ? directory : `file://${encodeURI(directory)}`, NAME);
}

async function storedKey(): Promise<string> {
  const key = await SecureStore.getItemAsync(KEY, KEY_OPTIONS).catch(() => null);
  if (!key || !/^[0-9a-f]{64}$/.test(key)) throw new DatabaseError('key-missing');
  return key;
}

/** No database yet. A key left over from an earlier install (iOS keeps them) is replaced. */
async function newKey(): Promise<string> {
  const key = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY, key, KEY_OPTIONS);
  return key;
}
