import type { Db } from './repo';
import type { Credential, Patient, ShareRecord, Tenant, User } from './types';
import { DEMO_PATIENTS } from '../data/demo/patients';
import { DEMO_PASSWORD, DEMO_TENANT_ID, DEMO_USERS } from '../data/demo/users';
import { hashPasswordSync } from './password';
import { hashToken } from './hash';

// ---------------------------------------------------------------------------
// Seeding and migration.
//
// A fresh install gets the three demo records inside one demo tenant, plus the
// five demo accounts. Their password is the same printed passcode as before,
// but it is now scrypt-hashed and verified like any other account.
//
// A version-1 document (the pre-SaaS JSON file) is upgraded in place: every
// patient/user is moved into the demo tenant, and legacy share tokens are
// converted to hashes with a 30-day expiry.
// ---------------------------------------------------------------------------

function demoCredentials(): Credential[] {
  const hash = hashPasswordSync(DEMO_PASSWORD);
  return DEMO_USERS.map((u) => ({
    userId: u.id,
    passwordHash: hash,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }));
}

function demoTenant(): Tenant {
  return {
    id: DEMO_TENANT_ID,
    name: 'Antara demo clinic',
    plan: 'clinic',
    planStatus: 'demo',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function seedDb(): Db {
  return {
    version: 2,
    tenants: [demoTenant()],
    users: DEMO_USERS.map((u) => ({ ...u })),
    credentials: demoCredentials(),
    patients: DEMO_PATIENTS.map((p) => ({ ...p })),
    shares: [],
    sessions: [],
    tokens: [],
    audit: [],
    usage: [],
  };
}

/** Returns a v2 document, or null when the input is not recognisably ours. */
export function upgradeDb(raw: unknown): Db | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  if (doc.version === 2 && Array.isArray(doc.users) && Array.isArray(doc.patients)) {
    return {
      version: 2,
      tenants: Array.isArray(doc.tenants) ? (doc.tenants as Tenant[]) : [demoTenant()],
      users: doc.users as User[],
      credentials: Array.isArray(doc.credentials) ? (doc.credentials as Credential[]) : [],
      patients: doc.patients as Patient[],
      shares: Array.isArray(doc.shares) ? (doc.shares as ShareRecord[]) : [],
      sessions: Array.isArray(doc.sessions) ? (doc.sessions as Db['sessions']) : [],
      tokens: Array.isArray(doc.tokens) ? (doc.tokens as Db['tokens']) : [],
      audit: Array.isArray(doc.audit) ? (doc.audit as Db['audit']) : [],
      usage: Array.isArray(doc.usage) ? (doc.usage as Db['usage']) : [],
    };
  }

  if (
    doc.version === 1 &&
    Array.isArray(doc.users) &&
    Array.isArray(doc.patients) &&
    Array.isArray(doc.shares)
  ) {
    const users = (doc.users as Array<Partial<User>>).map((u) => ({
      ...u,
      tenantId: u.tenantId ?? DEMO_TENANT_ID,
      emailVerified: u.emailVerified ?? true,
    })) as User[];

    const patients = (doc.patients as Array<Partial<Patient>>).map((p) => {
      const linked = users.find((u) => u.patientId === p.id)?.id;
      return {
        ...p,
        tenantId: p.tenantId ?? DEMO_TENANT_ID,
        ownerId:
          p.ownerId ??
          linked ??
          users.find((u) => u.role === 'patient')?.id ??
          'u_meera',
        careTeamIds: p.careTeamIds ?? (p.id === 'meera' ? ['u_family'] : []),
      } as Patient;
    });

    const legacyShares = doc.shares as Array<{ token?: string; patientId: string; createdAt: string }>;
    const shares: ShareRecord[] = legacyShares
      .filter((s) => typeof s.token === 'string' && s.token.length > 0)
      .map((s) => ({
        tokenHash: hashToken(s.token!),
        patientId: s.patientId,
        tenantId: DEMO_TENANT_ID,
        createdBy: 'u_meera',
        createdAt: s.createdAt,
        expiresAt: new Date(Date.parse(s.createdAt) + 30 * 86_400_000).toISOString(),
      }));

    return {
      version: 2,
      tenants: [demoTenant()],
      users,
      credentials: demoCredentials(),
      patients,
      shares,
      sessions: [],
      tokens: [],
      audit: [],
      usage: [],
    };
  }

  return null;
}
