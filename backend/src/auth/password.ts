import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// Version 1 uses OWASP's scrypt parameters: N=2^17, r=8, p=1.
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 15 || password.length > 128) {
    throw new Error('Use a password between 15 and 128 characters. Spaces are allowed.');
  }
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:v1:${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (password.length > 128) return false;
  const match = /^scrypt:v1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(storedHash);
  if (!match) return false;
  const actual = await derive(password, Buffer.from(match[1], 'hex'));
  return timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}
