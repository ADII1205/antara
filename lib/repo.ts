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
// Repository contract.
//
// The domain layer (store.ts) talks to this interface only. Two backends are
// provided:
//
//   repo-json.ts      one JSON document, for local development and demos
//   repo-postgres.ts  real SQL tables when DATABASE_URL is set
//
// Keeping the interface small is deliberate. If a new feature needs storage,
// add a method here and implement it twice, rather than reaching into a driver
// from a route handler.
// ---------------------------------------------------------------------------

export type Db = {
  version: 2;
  tenants: Tenant[];
  users: User[];
  credentials: Credential[];
  patients: Patient[];
  shares: ShareRecord[];
  sessions: Session[];
  tokens: AuthToken[];
  audit: AuditEntry[];
  usage: UsageRow[];
};

export type UsageRow = { tenantId: string; key: string; day: string; count: number };

export type Repo = {
  readonly kind: 'json' | 'postgres';

  listTenants(): Promise<Tenant[]>;
  getTenant(id: string): Promise<Tenant | null>;
  saveTenant(tenant: Tenant): Promise<void>;
  deleteTenant(id: string): Promise<void>;

  listUsers(tenantId?: string): Promise<User[]>;
  getUser(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  saveUser(user: User): Promise<void>;
  deleteUser(id: string): Promise<void>;

  getCredential(userId: string): Promise<Credential | null>;
  saveCredential(credential: Credential): Promise<void>;
  deleteCredential(userId: string): Promise<void>;

  listPatients(tenantId?: string): Promise<Patient[]>;
  getPatient(id: string): Promise<Patient | null>;
  savePatient(patient: Patient): Promise<void>;
  deletePatient(id: string): Promise<void>;

  getShareByHash(tokenHash: string): Promise<ShareRecord | null>;
  listShares(tenantId?: string): Promise<ShareRecord[]>;
  saveShare(share: ShareRecord): Promise<void>;
  deleteSharesForPatient(patientId: string): Promise<void>;

  getSessionByHash(tokenHash: string): Promise<Session | null>;
  listSessionsForUser(userId: string): Promise<Session[]>;
  saveSession(session: Session): Promise<void>;
  deleteSession(id: string): Promise<void>;
  deleteSessionsForUser(userId: string): Promise<void>;

  getTokenByHash(tokenHash: string): Promise<AuthToken | null>;
  saveToken(token: AuthToken): Promise<void>;
  deleteTokensForUser(userId: string, purpose?: AuthToken['purpose']): Promise<void>;

  appendAudit(entry: AuditEntry): Promise<void>;
  listAudit(tenantId: string, limit: number): Promise<AuditEntry[]>;

  /** Count guide answers for a tenant on an ISO day. */
  bumpUsage(tenantId: string, key: string, day: string): Promise<number>;
  getUsage(tenantId: string, key: string, day: string): Promise<number>;
};

export function emptyDb(): Db {
  return {
    version: 2,
    tenants: [],
    users: [],
    credentials: [],
    patients: [],
    shares: [],
    sessions: [],
    tokens: [],
    audit: [],
    usage: [],
  };
}
