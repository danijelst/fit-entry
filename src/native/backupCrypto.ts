import QuickCrypto from 'react-native-quick-crypto';
import type { BackupCrypto } from '../data/backup';

const TAG = 16;

const concat = (a: Uint8Array, b: Uint8Array, c: Uint8Array = new Uint8Array(0)) => {
  const out = new Uint8Array(a.length + b.length + c.length);
  out.set(a);
  out.set(b, a.length);
  out.set(c, a.length + b.length);
  return out;
};

export const backupCrypto: BackupCrypto = {
  randomBytes: (n) => new Uint8Array(QuickCrypto.randomBytes(n)),
  argon2id: (password, salt, memoryKiB, passes) =>
    new Promise((resolve, reject) =>
      QuickCrypto.argon2(
        'argon2id',
        { message: password, nonce: salt, parallelism: 1, tagLength: 32, memory: memoryKiB, passes },
        (error, key) => (error ? reject(error) : resolve(new Uint8Array(key))),
      ),
    ),
  encrypt(key, iv, aad, plain) {
    const cipher = QuickCrypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(aad as never);
    const body = new Uint8Array(cipher.update(plain) as unknown as ArrayBuffer);
    const end = new Uint8Array(cipher.final() as unknown as ArrayBuffer);
    return concat(body, end, new Uint8Array(cipher.getAuthTag()));
  },
  decrypt(key, iv, aad, data) {
    if (data.length < TAG) throw new Error('too short');
    const decipher = QuickCrypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad as never);
    decipher.setAuthTag(data.slice(-TAG) as never);
    const body = new Uint8Array(decipher.update(data.slice(0, -TAG)) as unknown as ArrayBuffer);
    return concat(body, new Uint8Array(decipher.final() as unknown as ArrayBuffer));
  },
};
