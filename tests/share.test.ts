import { describe, expect, it } from 'vitest';
import { shareIsLive, SHARE_TTL_DAYS } from '@/lib/share';
import type { ShareRecord } from '@/lib/types';

describe('share link policy', () => {
  const now = Date.parse('2026-12-11T00:00:00.000Z');

  function share(over: Partial<ShareRecord> = {}): ShareRecord {
    return {
      tokenHash: 'hash',
      patientId: 'meera',
      tenantId: 't_demo',
      createdBy: 'u_meera',
      createdAt: '2026-12-11T00:00:00.000Z',
      expiresAt: new Date(now + SHARE_TTL_DAYS * 86_400_000).toISOString(),
      ...over,
    };
  }

  it('is live before expiry', () => {
    expect(shareIsLive(share(), now + 1000)).toBe(true);
  });

  it('expires after seven days', () => {
    expect(SHARE_TTL_DAYS).toBe(7);
    expect(shareIsLive(share(), now + 7 * 86_400_000 + 1)).toBe(false);
  });

  it('is dead once revoked', () => {
    expect(shareIsLive(share({ revokedAt: '2026-12-11T01:00:00.000Z' }), now)).toBe(false);
  });
});
