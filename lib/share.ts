import type { ShareRecord } from './types';
import { readDb, writeDb } from './db';

// ---------------------------------------------------------------------------
// Share tokens.
//
// The most common real use of this app is not the patient. It is a son or
// daughter in another city who wants the summary. A read-only link is the
// smallest possible version of "caregiver mode".
//
// Tokens now live in the same JSON document as the record, so a link sent on
// Friday still opens on Monday.
// ---------------------------------------------------------------------------

export type { ShareRecord };

function newToken(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function createShare(patientId: string): ShareRecord {
  const d = readDb();
  // One active link per patient keeps the demo predictable.
  const existing = d.shares.find((rec) => rec.patientId === patientId);
  if (existing) return existing;

  const rec: ShareRecord = {
    token: newToken(),
    patientId,
    createdAt: new Date().toISOString(),
  };
  d.shares.push(rec);
  writeDb();
  return rec;
}

export function resolveShare(token: string): ShareRecord | null {
  return readDb().shares.find((rec) => rec.token === token) ?? null;
}
