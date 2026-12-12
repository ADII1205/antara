import fs from 'node:fs';
import path from 'node:path';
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

// ---------------------------------------------------------------------------
// JSON backend.
//
// One document, written atomically after every mutation, with an in-process
// cache. This is what runs on a laptop, in CI and in the public demo. It is not
// the production database: set DATABASE_URL to switch to Postgres.
//
// Writes are best-effort. A read-only host still serves the app from memory
// instead of crashing every request.
// ---------------------------------------------------------------------------

type Options = {
  file: string;
  seed: () => Db;
  upgrade: (raw: unknown) => Db | null;
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Write the whole document atomically: temp file, then rename.
 *
 * On Windows the rename can fail with EPERM/EBUSY/EACCES when OneDrive, an
 * antivirus scanner or the search indexer has the destination open for a few
 * milliseconds. Retrying beats losing the write, and an in-place copy is the
 * last resort â€” a torn file is recoverable (it re-seeds), a missing write is
 * not.
 */
async function writeAtomic(file: string, data: string): Promise<void> {
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(tmp, data, 'utf8');

  for (let attempt = 0; ; attempt++) {
    try {
      await fs.promises.rename(tmp, file);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      const retryable = code === 'EPERM' || code === 'EBUSY' || code === 'EACCES';
      if (retryable && attempt < 4) {
        await delay(20 * (attempt + 1));
        continue;
      }
      if (!retryable) throw err;
      await fs.promises.copyFile(tmp, file);
      await fs.promises.unlink(tmp).catch(() => {});
      return;
    }
  }
}

export function createJsonRepo({ file, seed, upgrade }: Options): Repo {
  let db: Db | null = null;
  let warned = false;
  let writeChain: Promise<void> = Promise.resolve();

  function persist(): Promise<void> {
    if (!db) return Promise.resolve();
    const snapshot = JSON.stringify(db, null, 2);
    writeChain = writeChain
      .then(() => writeAtomic(file, snapshot))
      .catch((err: unknown) => {
        if (!warned) {
          warned = true;
          console.warn(
            `[antara] Could not persist to ${file}; continuing in memory.`,
            err instanceof Error ? err.message : err
          );
        }
      });
    return writeChain;
  }

  // Seeding happens on the first read, which cannot wait for the disk without
  // making every getter async. The write is queued; later mutations await it.
  function load(): Db {
    if (db) return db;

    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
      const upgraded = upgrade(raw);
      if (upgraded) {
        db = upgraded;
        void persist();
        return db;
      }
    } catch {
      // First run, invalid JSON, or a half-written file. Fall through to seed.
    }

    db = seed();
    void persist();
    return db;
  }

  function save<T>(rows: T[], row: T, key: (item: T) => string): Promise<void> {
    const index = rows.findIndex((item) => key(item) === key(row));
    if (index === -1) rows.push(row);
    else rows[index] = row;
    return persist();
  }

  return {
    kind: 'json',

    async listTenants() {
      return load().tenants;
    },
    async getTenant(id) {
      return load().tenants.find((t) => t.id === id) ?? null;
    },
    async saveTenant(tenant: Tenant) {
      await save(load().tenants, tenant, (t) => t.id);
    },
    async deleteTenant(id) {
      const d = load();
      d.tenants = d.tenants.filter((t) => t.id !== id);
      await persist();
    },

    async listUsers(tenantId) {
      const users = load().users;
      return tenantId ? users.filter((u) => u.tenantId === tenantId) : users;
    },
    async getUser(id) {
      return load().users.find((u) => u.id === id) ?? null;
    },
    async getUserByEmail(email) {
      const target = email.trim().toLowerCase();
      return load().users.find((u) => u.email.toLowerCase() === target) ?? null;
    },
    async saveUser(user: User) {
      await save(load().users, user, (u) => u.id);
    },
    async deleteUser(id) {
      const d = load();
      d.users = d.users.filter((u) => u.id !== id);
      d.credentials = d.credentials.filter((c) => c.userId !== id);
      d.sessions = d.sessions.filter((s) => s.userId !== id);
      d.tokens = d.tokens.filter((t) => t.userId !== id);
      await persist();
    },

    async getCredential(userId) {
      return load().credentials.find((c) => c.userId === userId) ?? null;
    },
    async saveCredential(credential: Credential) {
      await save(load().credentials, credential, (c) => c.userId);
    },
    async deleteCredential(userId) {
      const d = load();
      d.credentials = d.credentials.filter((c) => c.userId !== userId);
      await persist();
    },

    async listPatients(tenantId) {
      const patients = load().patients;
      return tenantId ? patients.filter((p) => p.tenantId === tenantId) : patients;
    },
    async getPatient(id) {
      return load().patients.find((p) => p.id === id) ?? null;
    },
    async savePatient(patient: Patient) {
      await save(load().patients, patient, (p) => p.id);
    },
    async deletePatient(id) {
      const d = load();
      d.patients = d.patients.filter((p) => p.id !== id);
      d.shares = d.shares.filter((s) => s.patientId !== id);
      await persist();
    },

    async getShareByHash(tokenHash) {
      return load().shares.find((s) => s.tokenHash === tokenHash) ?? null;
    },
    async listShares(tenantId) {
      const shares = load().shares;
      return tenantId ? shares.filter((s) => s.tenantId === tenantId) : shares;
    },
    async saveShare(share: ShareRecord) {
      await save(load().shares, share, (s) => s.tokenHash);
    },
    async deleteSharesForPatient(patientId) {
      const d = load();
      d.shares = d.shares.filter((s) => s.patientId !== patientId);
      await persist();
    },

    async getSessionByHash(tokenHash) {
      return load().sessions.find((s) => s.tokenHash === tokenHash) ?? null;
    },
    async listSessionsForUser(userId) {
      return load()
        .sessions.filter((s) => s.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async saveSession(session: Session) {
      await save(load().sessions, session, (s) => s.id);
    },
    async deleteSession(id) {
      const d = load();
      d.sessions = d.sessions.filter((s) => s.id !== id);
      await persist();
    },
    async deleteSessionsForUser(userId) {
      const d = load();
      d.sessions = d.sessions.filter((s) => s.userId !== userId);
      await persist();
    },

    async getTokenByHash(tokenHash) {
      return load().tokens.find((t) => t.tokenHash === tokenHash) ?? null;
    },
    async saveToken(token: AuthToken) {
      await save(load().tokens, token, (t) => t.tokenHash);
    },
    async deleteTokensForUser(userId, purpose) {
      const d = load();
      d.tokens = d.tokens.filter(
        (t) => t.userId !== userId || (purpose ? t.purpose !== purpose : false)
      );
      await persist();
    },

    async appendAudit(entry: AuditEntry) {
      const d = load();
      d.audit.push(entry);
      if (d.audit.length > 5000) d.audit = d.audit.slice(-5000);
      await persist();
    },
    async listAudit(tenantId, limit) {
      return load()
        .audit.filter((a) => a.tenantId === tenantId)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit);
    },

    async bumpUsage(tenantId, key, day) {
      const d = load();
      const row = d.usage.find((u) => u.tenantId === tenantId && u.key === key && u.day === day);
      if (row) {
        row.count += 1;
        await persist();
        return row.count;
      }
      d.usage.push({ tenantId, key, day, count: 1 });
      await persist();
      return 1;
    },
    async getUsage(tenantId, key, day) {
      const row = load().usage.find(
        (u) => u.tenantId === tenantId && u.key === key && u.day === day
      );
      return row?.count ?? 0;
    },
  };
}
