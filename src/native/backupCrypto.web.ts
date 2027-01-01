// Browser preview for development only.
import type { BackupCrypto } from '../data/backup';

const unavailable = () => {
  throw new Error('not available in the browser preview');
};

export const backupCrypto: BackupCrypto = {
  randomBytes: unavailable, argon2id: unavailable, encrypt: unavailable, decrypt: unavailable,
};
