// Browser preview for development only. It is not encrypted and forgets everything on reload.
import * as SQLite from 'expo-sqlite';
import type { Db } from '../data/db';
import { migrate } from '../data/schema';

export type OpenFailure = 'no-encryption' | 'key-missing' | 'unreadable';
export class DatabaseError extends Error {
  constructor(readonly reason: OpenFailure) {
    super(reason);
  }
}

export async function openDatabase(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(':memory:');
  const adapter: Db = {
    exec: (sql) => db.execSync(sql),
    run: (sql, params = []) => void db.runSync(sql, params),
    all: <T,>(sql: string, params: (string | number | null)[] = []) => db.getAllSync<T>(sql, params),
  };
  migrate(adapter);
  return adapter;
}

export function deleteDatabase(): void {}
