import path from 'node:path';
import type { Repo } from './repo';
import { createJsonRepo } from './repo-json';
import { createPostgresRepo } from './repo-postgres';
import { seedDb, upgradeDb } from './seed';

// ---------------------------------------------------------------------------
// Backend selection.
//
//   DATABASE_URL set  -> Postgres (production, multi-instance)
//   otherwise         -> JSON document under ANTARA_DATA_DIR (local, demo)
//
// Both implement the same Repo interface, so no route or component knows which
// one is active.
// ---------------------------------------------------------------------------

const DATA_DIR = process.env.ANTARA_DATA_DIR ?? path.join(process.cwd(), '.data');
const JSON_FILE = path.join(DATA_DIR, 'antara.json');

let repo: Repo | null = null;

export function getRepo(): Repo {
  if (repo) return repo;

  if (process.env.DATABASE_URL) {
    repo = createPostgresRepo(process.env.DATABASE_URL);
  } else {
    repo = createJsonRepo({ file: JSON_FILE, seed: seedDb, upgrade: upgradeDb });
  }

  return repo;
}

export function dataFile(): string {
  return JSON_FILE;
}

/** Tests use this to swap in an isolated repository. */
export function setRepoForTests(next: Repo | null): void {
  repo = next;
}
