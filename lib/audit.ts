import { nextId } from './ids';
import type { AuditEntry } from './types';
import { getRepo } from './db';

// ---------------------------------------------------------------------------
// Audit log.
//
// Every write that touches a record or an account leaves a row. The row stores
// ids, an action name and a small metadata object — never clinical free text.
// The account page shows the tenant's recent activity back to the user.
// ---------------------------------------------------------------------------

export type AuditInput = {
  tenantId: string;
  actorId: string;
  action: string;
  patientId?: string | null;
  meta?: Record<string, unknown>;
};

export async function recordAudit(input: AuditInput): Promise<void> {
  const entry: AuditEntry = {
    id: nextId('aud'),
    at: new Date().toISOString(),
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: input.action,
    patientId: input.patientId ?? null,
    meta: input.meta,
  };
  try {
    await getRepo().appendAudit(entry);
  } catch (err) {
    // An audit failure must not take down a clinical action, but it must be
    // visible in the server log.
    console.error('[antara] audit write failed', err);
  }
}

export async function recentAudit(tenantId: string, limit = 20): Promise<AuditEntry[]> {
  return getRepo().listAudit(tenantId, Math.min(Math.max(limit, 1), 100));
}
