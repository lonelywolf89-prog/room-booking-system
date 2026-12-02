import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('accepts the correct password and rejects an incorrect one', async () => {
    const password = 'A long test passphrase!';
    const hash = await hashPassword(password);
    expect(hash).not.toContain(password);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('An incorrect passphrase!', hash)).toBe(false);
  });

  it('uses a fresh salt for each password hash', async () => {
    const first = await hashPassword('Another test passphrase');
    const second = await hashPassword('Another test passphrase');
    expect(first).not.toBe(second);
  });

  it('rejects unsuitable lengths and malformed stored hashes', async () => {
    await expect(hashPassword('short')).rejects.toThrow('15 and 128');
    await expect(hashPassword('x'.repeat(129))).rejects.toThrow('15 and 128');
    expect(await verifyPassword('A long test passphrase', 'corrupt')).toBe(false);
  });
});
