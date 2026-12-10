// ---------------------------------------------------------------------------
// Share tokens.
//
// The most common real use of this app is not the patient. It is a son or
// daughter in another city who wants the summary. A read-only link is the
// smallest possible version of "caregiver mode".
//
// In-memory, like the rest of the store. The shape is what matters here.
// ---------------------------------------------------------------------------

export type ShareRecord = {
  token: string;
  patientId: string;
  createdAt: string;
};

const KEY = '__antara_shares_v1';

function store(): Map<string, ShareRecord> {
  const g = globalThis as unknown as Record<string, Map<string, ShareRecord> | undefined>;
  if (!g[KEY]) g[KEY] = new Map();
  return g[KEY]!;
}

function newToken(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function createShare(patientId: string): ShareRecord {
  // One active link per patient keeps the demo predictable.
  for (const rec of store().values()) {
    if (rec.patientId === patientId) return rec;
  }
  const rec: ShareRecord = {
    token: newToken(),
    patientId,
    createdAt: new Date().toISOString(),
  };
  store().set(rec.token, rec);
  return rec;
}

export function resolveShare(token: string): ShareRecord | null {
  return store().get(token) ?? null;
}
