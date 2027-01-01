import { gcm } from '@noble/ciphers/aes.js';
import { argon2id } from '@noble/hashes/argon2.js';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { BackupCrypto } from '../src/data/backup';
import type { Db } from '../src/data/db';
import { Repository } from '../src/data/repository';
import { migrate } from '../src/data/schema';

export function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (sql) => db.exec(sql),
    run: (sql, params = []) => void db.prepare(sql).run(...params),
    all: <T,>(sql: string, params: (string | number | null)[] = []) => db.prepare(sql).all(...params) as T[],
  };
}

export function newRepo(now?: () => Date) {
  const db = memoryDb();
  migrate(db);
  const repo = new Repository(db, now);
  repo.seed();
  return repo;
}

/** Independent implementation of the primitives. The real memory cost would take JavaScript too long. */
export const testCrypto: BackupCrypto = {
  randomBytes: (n) => new Uint8Array(randomBytes(n)),
  argon2id: async (password, salt, memoryKiB, passes) =>
    argon2id(new TextEncoder().encode(password), salt, { m: Math.min(memoryKiB, 64), t: passes, p: 1, dkLen: 32 }),
  encrypt: (key, iv, aad, plain) => gcm(key, iv, aad).encrypt(plain),
  decrypt: (key, iv, aad, data) => gcm(key, iv, aad).decrypt(data),
};
