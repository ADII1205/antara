import fs from 'node:fs';
import path from 'node:path';
import type { Patient, ShareRecord, User } from './types';
import { DEMO_PATIENTS } from '../data/demo/patients';
import { DEMO_USERS } from '../data/demo/users';

// ---------------------------------------------------------------------------
// The smallest persistence layer that still behaves like a product.
//
// A single JSON document under `.data/` survives a server restart, which is
// enough to make "I added my mother's tablet and it was still there tomorrow"
// true. It is intentionally not a database: every read/write goes through the
// functions below, so swapping this for Postgres later is one file.
//
// Writes are best-effort. A read-only host (a serverless function, a locked
// OneDrive folder) still serves the app from memory instead of crashing the
// request.
// ---------------------------------------------------------------------------

export type Db = {
  version: 1;
  patients: Patient[];
  users: User[];
  shares: ShareRecord[];
};

const DATA_DIR = process.env.ANTARA_DATA_DIR ?? path.join(process.cwd(), '.data');
const FILE = path.join(DATA_DIR, 'antara.json');

let cache: Db | null = null;
let warned = false;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function seed(): Db {
  return {
    version: 1,
    patients: clone(DEMO_PATIENTS),
    users: clone(DEMO_USERS),
    shares: [],
  };
}

function isDb(v: unknown): v is Db {
  if (!v || typeof v !== 'object') return false;
  const d = v as Partial<Db>;
  return Array.isArray(d.patients) && Array.isArray(d.users) && Array.isArray(d.shares);
}

export function readDb(): Db {
  if (cache) return cache;

  try {
    const raw = fs.readFileSync(FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (isDb(parsed)) {
      cache = parsed;
      return cache;
    }
  } catch {
    // First run, or a half-written file. Fall through to the fixture.
  }

  cache = seed();
  writeDb();
  return cache;
}

export function writeDb(): void {
  if (!cache) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cache, null, 2), 'utf8');
    fs.renameSync(tmp, FILE);
  } catch (err) {
    if (!warned) {
      warned = true;
      console.warn(
        `[antara] Could not persist to ${FILE}; continuing in memory.`,
        err instanceof Error ? err.message : err
      );
    }
  }
}

/** Replace only the clinical fixtures, keep accounts and notes-free records. */
export function resetDemoPatients(): void {
  const d = readDb();
  d.patients = clone(DEMO_PATIENTS);
  writeDb();
}

export function resetEntireDb(): Db {
  cache = seed();
  writeDb();
  return cache;
}

export function dataFile(): string {
  return FILE;
}
