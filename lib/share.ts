import type { ShareRecord } from './types';
import { getRepo } from './db';
import { hashToken, newToken } from './hash';

// ---------------------------------------------------------------------------
// Share tokens.
//
// The most common real use of this app is not the patient. It is a son or
// daughter in another city who wants the summary. A read-only link is the
// smallest possible version of "caregiver mode".
//
// Tokens are random, hashed at rest, expire after seven days and can be
// revoked. Creating a new link revokes the previous one for that patient.
// ---------------------------------------------------------------------------

export type { ShareRecord };

export const SHARE_TTL_DAYS = 7;

export type CreatedShare = { token: string; record: ShareRecord; path: string };

export function shareIsLive(record: ShareRecord, now = Date.now()): boolean {
  if (record.revokedAt) return false;
  return Date.parse(record.expiresAt) > now;
}

export async function createShare(input: {
  patientId: string;
  tenantId: string;
  createdBy: string;
}): Promise<CreatedShare> {
  const repo = getRepo();
  const now = Date.now();

  // One active link per patient, so "revoke" has a single obvious meaning.
  const existing = await repo.listShares(input.tenantId);
  for (const rec of existing) {
    if (rec.patientId === input.patientId && !rec.revokedAt) {
      rec.revokedAt = new Date(now).toISOString();
      await repo.saveShare(rec);
    }
  }

  const token = newToken(24);
  const record: ShareRecord = {
    tokenHash: hashToken(token),
    patientId: input.patientId,
    tenantId: input.tenantId,
    createdBy: input.createdBy,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SHARE_TTL_DAYS * 86_400_000).toISOString(),
  };
  await repo.saveShare(record);
  return { token, record, path: `/share/${token}` };
}

export async function resolveShare(token: string): Promise<ShareRecord | null> {
  if (!token) return null;
  const record = await getRepo().getShareByHash(hashToken(token));
  if (!record || !shareIsLive(record)) return null;
  return record;
}

export async function revokeShares(patientId: string): Promise<void> {
  const repo = getRepo();
  const now = new Date().toISOString();
  const records = await repo.listShares();
  for (const rec of records) {
    if (rec.patientId === patientId && !rec.revokedAt) {
      rec.revokedAt = now;
      await repo.saveShare(rec);
    }
  }
}
