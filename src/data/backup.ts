import { isIsoDate } from '../domain/dates';
import { type Dump, firstDays, TABLES } from './repository';
import { SCHEMA_VERSION } from './schema';

/** Implemented by OpenSSL on the phone and by a JavaScript library in tests. */
export interface BackupCrypto {
  randomBytes(n: number): Uint8Array;
  argon2id(password: string, salt: Uint8Array, memoryKiB: number, passes: number): Promise<Uint8Array>;
  /** AES-256-GCM. The 16 byte tag follows the ciphertext. */
  encrypt(key: Uint8Array, iv: Uint8Array, aad: Uint8Array, plain: Uint8Array): Uint8Array;
  /** Throws when the tag does not match. */
  decrypt(key: Uint8Array, iv: Uint8Array, aad: Uint8Array, data: Uint8Array): Uint8Array;
}

export class BackupError extends Error {
  constructor(readonly reason: 'format' | 'version' | 'password') {
    super(reason);
  }
}

export interface BackupContent {
  createdAt: string;
  dump: Dump;
}

export const MIN_PASSWORD = 12;
export const BACKUP_EXTENSION = 'fitentry';

const FORMAT = 'fit-entry-backup';
const VERSION = 1;
const MEMORY_KIB = 64 * 1024;
const PASSES = 3;

interface Header {
  format: string;
  version: number;
  kdf: { name: string; memoryKiB: number; passes: number; parallelism: number; salt: string };
  cipher: { name: string; iv: string };
}

const utf8 = (s: string) => new TextEncoder().encode(s);
// NFC, so that "ü" typed on another keyboard still gives the same key.
const normalize = (password: string) => password.normalize('NFC');

/** Header fields in fixed order. GCM authenticates them, so parameters cannot be swapped. */
const canonical = (h: Header) =>
  utf8(
    JSON.stringify([
      h.format, h.version, h.kdf.name, h.kdf.memoryKiB, h.kdf.passes, h.kdf.parallelism, h.kdf.salt, h.cipher.name, h.cipher.iv,
    ]),
  );

/** A key made from the password, and the salt that a restore needs to make it again. */
export interface BackupKey { key: Uint8Array; salt: Uint8Array }

export async function deriveBackupKey(password: string, crypto: BackupCrypto): Promise<BackupKey> {
  const salt = crypto.randomBytes(16);
  return { salt, key: await crypto.argon2id(normalize(password), salt, MEMORY_KIB, PASSES) };
}

export async function createBackup(dump: Dump, password: string, crypto: BackupCrypto, now = new Date()): Promise<string> {
  return sealBackup(dump, await deriveBackupKey(password, crypto), crypto, now);
}

/** Every file gets a new IV, so one key can encrypt many backups. */
export function sealBackup(dump: Dump, { key, salt }: BackupKey, crypto: BackupCrypto, now: Date): string {
  const iv = crypto.randomBytes(12);
  const header: Header = {
    format: FORMAT,
    version: VERSION,
    kdf: { name: 'argon2id', memoryKiB: MEMORY_KIB, passes: PASSES, parallelism: 1, salt: toBase64(salt) },
    cipher: { name: 'aes-256-gcm', iv: toBase64(iv) },
  };
  const plain = utf8(JSON.stringify({ schema: SCHEMA_VERSION, createdAt: now.toISOString(), dump }));
  return JSON.stringify({ ...header, data: toBase64(crypto.encrypt(key, iv, canonical(header), plain)) });
}

export async function openBackup(raw: string, password: string, crypto: BackupCrypto): Promise<BackupContent> {
  const file = readHeader(raw);
  const key = await crypto.argon2id(normalize(password), fromBase64(file.kdf.salt), file.kdf.memoryKiB, file.kdf.passes);
  let plain: Uint8Array;
  try {
    plain = crypto.decrypt(key, fromBase64(file.cipher.iv), canonical(file), fromBase64(file.data));
  } catch {
    throw new BackupError('password');
  }
  const content = JSON.parse(new TextDecoder().decode(plain)) as { schema: number; createdAt: string; dump: Dump };
  if (content.schema > SCHEMA_VERSION) throw new BackupError('version');
  // Before version 7 a training day had at most one weekday, and its first name was "Tag A".
  if (content.schema < 7 && Array.isArray(content.dump?.training_day))
    content.dump.training_day = content.dump.training_day.map((d) => d && {
      ...d, weekdays: String(d.weekday ?? ''), name: typeof d.name === 'string' ? d.name.replace(/^Tag (?=[A-Z]$)/, 'Einheit ') : d.name,
    });
  // Before version 4 there were only days A and B, without a table.
  if (content.schema < 4 && content.dump) content.dump.training_day = firstDays();
  if (!TABLES.every((t) => Array.isArray(content.dump?.[t]))) throw new BackupError('format');
  // Without an active training day the app could not open afterwards.
  if (!content.dump.training_day.some((d) => d && (d as { position?: unknown }).position != null)) throw new BackupError('format');
  return { createdAt: content.createdAt, dump: content.dump };
}

export const isBackup = (raw: string) => raw.slice(0, 200).includes(`"${FORMAT}"`);

export function describeDump(dump: Dump) {
  const dates = dump.workout.map((w) => w.date).filter(isIsoDate).sort();
  return {
    workouts: dump.workout.length,
    sets: dump.workout_set.length,
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
  };
}

function readHeader(raw: string): Header & { data: string } {
  let f: Partial<Header & { data: string }>;
  try {
    f = JSON.parse(raw);
  } catch {
    throw new BackupError('format');
  }
  if (f?.format !== FORMAT) throw new BackupError('format');
  if (f.version !== VERSION) throw new BackupError('version');
  // Bounds keep a crafted file from exhausting the phone's memory.
  const ok =
    f.kdf?.name === 'argon2id' && f.kdf.parallelism === 1 &&
    Number.isInteger(f.kdf.memoryKiB) && f.kdf.memoryKiB >= 8 && f.kdf.memoryKiB <= 128 * 1024 &&
    Number.isInteger(f.kdf.passes) && f.kdf.passes >= 1 && f.kdf.passes <= 10 &&
    f.cipher?.name === 'aes-256-gcm' &&
    [f.kdf.salt, f.cipher.iv, f.data].every((s) => typeof s === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(s));
  if (!ok) throw new BackupError('format');
  return f as Header & { data: string };
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    parts.push(
      ALPHABET[n >> 18] + ALPHABET[(n >> 12) & 63] +
        (i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? ALPHABET[n & 63] : '='),
    );
  }
  return parts.join('');
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let count = 0;
  let o = 0;
  for (const c of clean) {
    bits = ((bits << 6) | ALPHABET.indexOf(c)) & 0xffffff;
    count += 6;
    if (count >= 8) {
      count -= 8;
      out[o++] = (bits >> count) & 0xff;
    }
  }
  return out;
}
