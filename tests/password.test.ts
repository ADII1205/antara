import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  hashPasswordSync,
  passwordProblem,
  passwordStrength,
  verifyPassword,
} from '@/lib/password';

describe('password hashing', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('correct horse battery staple', hash)).resolves.toBe(true);
    await expect(verifyPassword('correct horse battery stapl', hash)).resolves.toBe(false);
  });

  it('never stores the password in the hash', async () => {
    const hash = await hashPassword('antara-secret-password');
    expect(hash).not.toContain('antara-secret-password');
  });

  it('produces a distinct salt for the same password', async () => {
    const [a, b] = await Promise.all([hashPassword('same-password'), hashPassword('same-password')]);
    expect(a).not.toBe(b);
  });

  it('supports the synchronous variant used for seeded demo accounts', async () => {
    const hash = hashPasswordSync('antara');
    await expect(verifyPassword('antara', hash)).resolves.toBe(true);
    await expect(verifyPassword('Antara', hash)).resolves.toBe(false);
  });

  it('rejects malformed hashes without throwing', async () => {
    await expect(verifyPassword('x', 'not-a-hash')).resolves.toBe(false);
    await expect(verifyPassword('x', 'scrypt$1$2$3')).resolves.toBe(false);
  });

  it('enforces a minimum length and reports strength', () => {
    expect(passwordProblem('short')).toMatch(/at least 8/i);
    expect(passwordProblem('long-enough')).toBeNull();
    expect(passwordStrength('short')).toBe('weak');
    expect(passwordStrength('longenough')).toBe('ok');
    expect(passwordStrength('LongEnough-2026!')).toBe('strong');
  });
});
