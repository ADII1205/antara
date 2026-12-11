import type { Pool, PoolClient } from 'pg';
import type { Db, Repo } from './repo';
import type {
  AuditEntry,
  AuthToken,
  Credential,
  Patient,
  Session,
  ShareRecord,
  Tenant,
  User,
} from './types';
import { seedDb } from './seed';

// ---------------------------------------------------------------------------
// Postgres backend.
//
// Activated by DATABASE_URL. Tables are created on first boot; there is no
// migration tool in the beta, but the schema is additive and every statement is
// parameterised.
//
// Patients are stored as JSONB payloads. That keeps the rule engine's input
// shape exactly the same as the JSON backend while still giving us durable,
// multi-instance storage and SQL-level isolation by tenant_id.
// ---------------------------------------------------------------------------

const SCHEMA = `
create table if not exists antara_tenants (
  id text primary key,
  name text not null,
  plan text not null default 'free',
  plan_status text not null default 'demo',
  trial_ends_at text,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at text not null
);

create table if not exists antara_users (
  id text primary key,
  tenant_id text not null,
  name text not null,
  email text not null unique,
  role text not null,
  patient_id text,
  onboarded boolean not null default false,
  email_verified boolean not null default false,
  created_at text not null,
  disabled_at text
);

create table if not exists antara_credentials (
  user_id text primary key,
  password_hash text not null,
  updated_at text not null
);

create table if not exists antara_patients (
  id text primary key,
  tenant_id text not null,
  owner_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists antara_patients_tenant on antara_patients (tenant_id);

create table if not exists antara_shares (
  token_hash text primary key,
  patient_id text not null,
  tenant_id text not null,
  created_by text not null,
  created_at text not null,
  expires_at text not null,
  revoked_at text
);
create index if not exists antara_shares_patient on antara_shares (patient_id);

create table if not exists antara_sessions (
  id text primary key,
  user_id text not null,
  token_hash text not null unique,
  created_at text not null,
  expires_at text not null,
  revoked_at text,
  ip text,
  user_agent text
);
create index if not exists antara_sessions_user on antara_sessions (user_id);

create table if not exists antara_tokens (
  token_hash text primary key,
  user_id text not null,
  purpose text not null,
  created_at text not null,
  expires_at text not null,
  used_at text
);

create table if not exists antara_audit (
  id text primary key,
  at text not null,
  tenant_id text not null,
  actor_id text not null,
  action text not null,
  patient_id text,
  meta jsonb
);
create index if not exists antara_audit_tenant on antara_audit (tenant_id, at desc);

create table if not exists antara_usage (
  tenant_id text not null,
  "key" text not null,
  day text not null,
  count integer not null default 0,
  primary key (tenant_id, "key", day)
);
`;

type Row = Record<string, unknown>;

function toTenant(row: Row): Tenant {
  return {
    id: String(row.id),
    name: String(row.name),
    plan: row.plan as Tenant['plan'],
    planStatus: row.plan_status as Tenant['planStatus'],
    trialEndsAt: (row.trial_ends_at as string | null) ?? null,
    stripeCustomerId: (row.stripe_customer_id as string | null) ?? null,
    stripeSubscriptionId: (row.stripe_subscription_id as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

function toUser(row: Row): User {
  return {
    id: String(row.id),
    tenantId: String(row.tenant_id),
    name: String(row.name),
    email: String(row.email),
    role: row.role as User['role'],
    patientId: (row.patient_id as string | null) ?? null,
    onboarded: Boolean(row.onboarded),
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at),
    disabledAt: (row.disabled_at as string | null) ?? null,
  };
}

function toPatient(row: Row): Patient {
  return row.payload as Patient;
}

function toShare(row: Row): ShareRecord {
  return {
    tokenHash: String(row.token_hash),
    patientId: String(row.patient_id),
    tenantId: String(row.tenant_id),
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    revokedAt: (row.revoked_at as string | null) ?? null,
  };
}

function toSession(row: Row): Session {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    revokedAt: (row.revoked_at as string | null) ?? null,
    ip: (row.ip as string | null) ?? undefined,
    userAgent: (row.user_agent as string | null) ?? undefined,
  };
}

function toToken(row: Row): AuthToken {
  return {
    tokenHash: String(row.token_hash),
    userId: String(row.user_id),
    purpose: row.purpose as AuthToken['purpose'],
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    usedAt: (row.used_at as string | null) ?? null,
  };
}

function toAudit(row: Row): AuditEntry {
  return {
    id: String(row.id),
    at: String(row.at),
    tenantId: String(row.tenant_id),
    actorId: String(row.actor_id),
    action: String(row.action),
    patientId: (row.patient_id as string | null) ?? null,
    meta: (row.meta as Record<string, unknown> | null) ?? undefined,
  };
}

export function createPostgresRepo(connectionString: string): Repo {
  let poolPromise: Promise<Pool> | null = null;
  let initPromise: Promise<void> | null = null;

  async function pool(): Promise<Pool> {
    if (!poolPromise) {
      poolPromise = (async () => {
        const { Pool } = await import('pg');
        const instance = new Pool({
          connectionString,
          max: Number(process.env.ANTARA_PG_POOL ?? '10'),
          ssl: process.env.ANTARA_PGSSL === '1' ? { rejectUnauthorized: false } : undefined,
        });
        instance.on('error', (err) => console.error('[antara] postgres pool error', err));
        return instance;
      })();
    }
    return poolPromise;
  }

  async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await (await pool()).connect();
    try {
      await client.query('begin');
      const result = await fn(client);
      await client.query('commit');
      return result;
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async function seedIfEmpty(seed: Db): Promise<void> {
    const { rows } = await (await pool()).query('select count(*)::int as n from antara_tenants');
    if (Number(rows[0]?.n ?? 0) > 0) return;
    if (process.env.ANTARA_SEED_DEMO === '0') return;

    await tx(async (client) => {
      for (const t of seed.tenants) {
        await client.query(
          `insert into antara_tenants (id,name,plan,plan_status,trial_ends_at,stripe_customer_id,stripe_subscription_id,created_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing`,
          [
            t.id,
            t.name,
            t.plan,
            t.planStatus,
            t.trialEndsAt ?? null,
            t.stripeCustomerId ?? null,
            t.stripeSubscriptionId ?? null,
            t.createdAt,
          ]
        );
      }
      for (const u of seed.users) {
        await client.query(
          `insert into antara_users (id,tenant_id,name,email,role,patient_id,onboarded,email_verified,created_at,disabled_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (id) do nothing`,
          [
            u.id,
            u.tenantId,
            u.name,
            u.email,
            u.role,
            u.patientId ?? null,
            u.onboarded,
            u.emailVerified,
            u.createdAt,
            u.disabledAt ?? null,
          ]
        );
      }
      for (const c of seed.credentials) {
        await client.query(
          `insert into antara_credentials (user_id,password_hash,updated_at) values ($1,$2,$3)
           on conflict (user_id) do nothing`,
          [c.userId, c.passwordHash, c.updatedAt]
        );
      }
      for (const p of seed.patients) {
        await client.query(
          `insert into antara_patients (id,tenant_id,owner_id,payload) values ($1,$2,$3,$4)
           on conflict (id) do nothing`,
          [p.id, p.tenantId, p.ownerId, JSON.stringify(p)]
        );
      }
    });
  }

  async function init(): Promise<void> {
    if (!initPromise) {
      initPromise = (async () => {
        const client = await (await pool()).connect();
        try {
          await client.query(SCHEMA);
        } finally {
          client.release();
        }
        await seedIfEmpty(seedDb());
      })();
    }
    return initPromise;
  }

  async function query<T extends Row = Row>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> {
    await init();
    const { rows } = await (await pool()).query(sql, params);
    return rows as T[];
  }

  return {
    kind: 'postgres',

    async listTenants() {
      return (await query('select * from antara_tenants order by created_at')).map(toTenant);
    },
    async getTenant(id) {
      const rows = await query('select * from antara_tenants where id=$1', [id]);
      return rows[0] ? toTenant(rows[0]) : null;
    },
    async saveTenant(t) {
      await query(
        `insert into antara_tenants (id,name,plan,plan_status,trial_ends_at,stripe_customer_id,stripe_subscription_id,created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8)
         on conflict (id) do update set name=excluded.name, plan=excluded.plan,
           plan_status=excluded.plan_status, trial_ends_at=excluded.trial_ends_at,
           stripe_customer_id=excluded.stripe_customer_id,
           stripe_subscription_id=excluded.stripe_subscription_id`,
        [
          t.id,
          t.name,
          t.plan,
          t.planStatus,
          t.trialEndsAt ?? null,
          t.stripeCustomerId ?? null,
          t.stripeSubscriptionId ?? null,
          t.createdAt,
        ]
      );
    },
    async deleteTenant(id) {
      await query('delete from antara_tenants where id=$1', [id]);
    },

    async listUsers(tenantId) {
      const rows = tenantId
        ? await query('select * from antara_users where tenant_id=$1 order by created_at', [tenantId])
        : await query('select * from antara_users order by created_at');
      return rows.map(toUser);
    },
    async getUser(id) {
      const rows = await query('select * from antara_users where id=$1', [id]);
      return rows[0] ? toUser(rows[0]) : null;
    },
    async getUserByEmail(email) {
      const rows = await query('select * from antara_users where lower(email)=lower($1)', [email]);
      return rows[0] ? toUser(rows[0]) : null;
    },
    async saveUser(u) {
      await query(
        `insert into antara_users (id,tenant_id,name,email,role,patient_id,onboarded,email_verified,created_at,disabled_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         on conflict (id) do update set tenant_id=excluded.tenant_id, name=excluded.name,
           email=excluded.email, role=excluded.role, patient_id=excluded.patient_id,
           onboarded=excluded.onboarded, email_verified=excluded.email_verified,
           disabled_at=excluded.disabled_at`,
        [
          u.id,
          u.tenantId,
          u.name,
          u.email,
          u.role,
          u.patientId ?? null,
          u.onboarded,
          u.emailVerified,
          u.createdAt,
          u.disabledAt ?? null,
        ]
      );
    },
    async deleteUser(id) {
      await tx(async (client) => {
        await client.query('delete from antara_credentials where user_id=$1', [id]);
        await client.query('delete from antara_sessions where user_id=$1', [id]);
        await client.query('delete from antara_tokens where user_id=$1', [id]);
        await client.query('delete from antara_users where id=$1', [id]);
      });
    },

    async getCredential(userId) {
      const rows = await query('select * from antara_credentials where user_id=$1', [userId]);
      const row = rows[0];
      return row
        ? {
            userId: String(row.user_id),
            passwordHash: String(row.password_hash),
            updatedAt: String(row.updated_at),
          }
        : null;
    },
    async saveCredential(c: Credential) {
      await query(
        `insert into antara_credentials (user_id,password_hash,updated_at) values ($1,$2,$3)
         on conflict (user_id) do update set password_hash=excluded.password_hash, updated_at=excluded.updated_at`,
        [c.userId, c.passwordHash, c.updatedAt]
      );
    },
    async deleteCredential(userId) {
      await query('delete from antara_credentials where user_id=$1', [userId]);
    },

    async listPatients(tenantId) {
      const rows = tenantId
        ? await query('select payload from antara_patients where tenant_id=$1', [tenantId])
        : await query('select payload from antara_patients');
      return rows.map(toPatient);
    },
    async getPatient(id) {
      const rows = await query('select payload from antara_patients where id=$1', [id]);
      return rows[0] ? toPatient(rows[0]) : null;
    },
    async savePatient(p) {
      await query(
        `insert into antara_patients (id,tenant_id,owner_id,payload) values ($1,$2,$3,$4)
         on conflict (id) do update set tenant_id=excluded.tenant_id, owner_id=excluded.owner_id,
           payload=excluded.payload, updated_at=now()`,
        [p.id, p.tenantId, p.ownerId, JSON.stringify(p)]
      );
    },
    async deletePatient(id) {
      await query('delete from antara_patients where id=$1', [id]);
      await query('delete from antara_shares where patient_id=$1', [id]);
    },

    async getShareByHash(tokenHash) {
      const rows = await query('select * from antara_shares where token_hash=$1', [tokenHash]);
      return rows[0] ? toShare(rows[0]) : null;
    },
    async listShares(tenantId) {
      const rows = tenantId
        ? await query('select * from antara_shares where tenant_id=$1', [tenantId])
        : await query('select * from antara_shares');
      return rows.map(toShare);
    },
    async saveShare(s) {
      await query(
        `insert into antara_shares (token_hash,patient_id,tenant_id,created_by,created_at,expires_at,revoked_at)
         values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (token_hash) do update set revoked_at=excluded.revoked_at`,
        [s.tokenHash, s.patientId, s.tenantId, s.createdBy, s.createdAt, s.expiresAt, s.revokedAt ?? null]
      );
    },
    async deleteSharesForPatient(patientId) {
      await query('delete from antara_shares where patient_id=$1', [patientId]);
    },

    async getSessionByHash(tokenHash) {
      const rows = await query('select * from antara_sessions where token_hash=$1', [tokenHash]);
      return rows[0] ? toSession(rows[0]) : null;
    },
    async listSessionsForUser(userId) {
      const rows = await query(
        'select * from antara_sessions where user_id=$1 order by created_at desc',
        [userId]
      );
      return rows.map(toSession);
    },
    async saveSession(s) {
      await query(
        `insert into antara_sessions (id,user_id,token_hash,created_at,expires_at,revoked_at,ip,user_agent)
         values ($1,$2,$3,$4,$5,$6,$7,$8)
         on conflict (id) do update set revoked_at=excluded.revoked_at`,
        [s.id, s.userId, s.tokenHash, s.createdAt, s.expiresAt, s.revokedAt ?? null, s.ip ?? null, s.userAgent ?? null]
      );
    },
    async deleteSession(id) {
      await query('delete from antara_sessions where id=$1', [id]);
    },
    async deleteSessionsForUser(userId) {
      await query('delete from antara_sessions where user_id=$1', [userId]);
    },

    async getTokenByHash(tokenHash) {
      const rows = await query('select * from antara_tokens where token_hash=$1', [tokenHash]);
      return rows[0] ? toToken(rows[0]) : null;
    },
    async saveToken(t) {
      await query(
        `insert into antara_tokens (token_hash,user_id,purpose,created_at,expires_at,used_at)
         values ($1,$2,$3,$4,$5,$6)
         on conflict (token_hash) do update set used_at=excluded.used_at`,
        [t.tokenHash, t.userId, t.purpose, t.createdAt, t.expiresAt, t.usedAt ?? null]
      );
    },
    async deleteTokensForUser(userId, purpose) {
      if (purpose) {
        await query('delete from antara_tokens where user_id=$1 and purpose=$2', [userId, purpose]);
      } else {
        await query('delete from antara_tokens where user_id=$1', [userId]);
      }
    },

    async appendAudit(entry) {
      await query(
        `insert into antara_audit (id,at,tenant_id,actor_id,action,patient_id,meta)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [
          entry.id,
          entry.at,
          entry.tenantId,
          entry.actorId,
          entry.action,
          entry.patientId ?? null,
          entry.meta ? JSON.stringify(entry.meta) : null,
        ]
      );
    },
    async listAudit(tenantId, limit) {
      const rows = await query(
        'select * from antara_audit where tenant_id=$1 order by at desc limit $2',
        [tenantId, limit]
      );
      return rows.map(toAudit);
    },

    async bumpUsage(tenantId, key, day) {
      const rows = await query<{ count: number }>(
        `insert into antara_usage (tenant_id,"key",day,count) values ($1,$2,$3,1)
         on conflict (tenant_id,"key",day) do update set count = antara_usage.count + 1
         returning count`,
        [tenantId, key, day]
      );
      return Number(rows[0]?.count ?? 0);
    },
    async getUsage(tenantId, key, day) {
      const rows = await query<{ count: number }>(
        'select count from antara_usage where tenant_id=$1 and "key"=$2 and day=$3',
        [tenantId, key, day]
      );
      return Number(rows[0]?.count ?? 0);
    },
  };
}
