import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';

process.env.ANTARA_SECRET = 'test-secret-at-least-16-characters-long';

describe('version-1 migration', () => {
  it('moves legacy users, patients and shares into the demo tenant', async () => {
    const { upgradeDb } = await import('@/lib/seed');
    const upgraded = upgradeDb({
      version: 1,
      users: [
        {
          id: 'u_legacy',
          name: 'Legacy',
          email: 'legacy@example.com',
          role: 'patient',
          patientId: 'legacy',
          onboarded: true,
          createdAt: '2026-01-01',
        },
      ],
      patients: [
        {
          id: 'legacy',
          name: 'Legacy Person',
          age: 40,
          sex: 'F',
          conditions: [],
          allergies: [],
          medicines: [],
          labs: [],
          imaging: [],
          symptoms: [],
          narrative: '',
        },
      ],
      shares: [{ token: 'rawtoken123', patientId: 'legacy', createdAt: '2026-12-01T00:00:00.000Z' }],
    });

    expect(upgraded).not.toBeNull();
    expect(upgraded!.users[0].tenantId).toBe('t_demo');
    expect(upgraded!.patients[0].ownerId).toBe('u_legacy');
    expect(upgraded!.patients[0].tenantId).toBe('t_demo');
    expect(upgraded!.shares).toHaveLength(1);
    expect(upgraded!.shares[0].tokenHash).not.toBe('rawtoken123');
    expect(JSON.stringify(upgraded!.shares)).not.toContain('rawtoken123');
    expect(upgraded!.credentials).toHaveLength(5);
  });

  it('rejects unrelated JSON', async () => {
    const { upgradeDb } = await import('@/lib/seed');
    expect(upgradeDb({ hello: 'world' })).toBeNull();
    expect(upgradeDb(null)).toBeNull();
  });

  it('uses a secret pepper when hashing tokens', async () => {
    const { hashToken } = await import('@/lib/hash');
    const expected = createHash('sha256')
      .update(`${process.env.ANTARA_SECRET}:abc`)
      .digest('base64url');
    expect(hashToken('abc')).toBe(expected);
  });
});
