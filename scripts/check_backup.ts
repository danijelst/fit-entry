// Opens a backup from the phone with other libraries than the app uses there.
// Usage: tsx scripts/check_backup.ts <file> <password> <workouts> <sets>
import { gcm } from '@noble/ciphers/aes.js';
import { argon2id } from '@noble/hashes/argon2.js';
import { readFileSync } from 'node:fs';
import { type BackupCrypto, describeDump, openBackup } from '../src/data/backup';

const crypto: BackupCrypto = {
  randomBytes: () => { throw new Error('unused'); },
  encrypt: () => { throw new Error('unused'); },
  argon2id: async (password, salt, m, t) => argon2id(new TextEncoder().encode(password), salt, { m, t, p: 1, dkLen: 32 }),
  decrypt: (key, iv, aad, data) => gcm(key, iv, aad).decrypt(data),
};

const [file, password, workouts, sets] = process.argv.slice(2);
void openBackup(readFileSync(file, 'utf8'), password, crypto).then(({ dump }) => {
  const info = describeDump(dump);
  console.log(info);
  if (info.workouts !== Number(workouts) || info.sets !== Number(sets)) process.exit(1);
});
