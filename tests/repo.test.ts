import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Repo } from '@/lib/repo';
import { emptyDb } from '@/lib/repo';
import { createJsonRepo } from '@/lib/repo-json';

// The JSON backend reads ANTARA_DATA_DIR when its module loads, so set it
// before the dynamic imports below.
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'antara-test-'));
process.env.ANTARA_DATA_DIR = DATA_DIR;
process.env.ANTARA_SECRET = 'test-secret-at-least-16-characters-long';

let repo: Repo;
let store: typeof import('@/lib/store');
let access: typeof import('@/lib/access');

beforeAll(async () => {
  store = await import('@/lib/store');
  access = await import('@/lib/access');
  const db = await import('@/lib/db');
  repo = db.getRepo();
});

afterAll(() => {
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

describe('repository and tenancy', () => {
  it('seeds one demo tenant, five accounts and three records', async () => {
    expect(repo.kind).toBe('json');
    const tenants = await store.listTenants();
    expect(tenants.some((t) => t.id === 't_demo')).toBe(true);
    expect(await store.listUsers('t_demo')).toHaveLength(5);
    expect(await store.listPatients('t_demo')).toHaveLength(3);
  });

  it('finds accounts case-insensitively and stores credentials separately', async () => {
    const user = await store.findUserByEmail('MEERA@DEMO.ANTARA');
    expect(user?.id).toBe('u_meera');
    const credential = await repo.getCredential('u_meera');
    expect(credential?.passwordHash.startsWith('scrypt$')).toBe(true);
    expect(JSON.stringify(user)).not.toContain('scrypt$');
  });

  it('isolates a new tenant from the demo records', async () => {
    const tenant = await store.createTenant({ name: 'Test family' });
    const owner = await store.createUser({
      tenantId: tenant.id,
      name: 'Test Owner',
      email: 'owner@test.local',
      role: 'caregiver',
    });
    const record = await store.createPatient({
      tenantId: tenant.id,
      ownerId: owner.id,
      name: 'Test Person',
      age: 44,
      sex: 'F',
      conditions: [],
    });

    expect(await store.patientsForUser(owner)).toHaveLength(1);
    expect((await store.patientsForUser(owner))[0].id).toBe(record.id);

    const demoUser = (await store.findUserById('u_meera'))!;
    expect((await store.patientsForUser(demoUser)).map((p) => p.id)).toEqual(['meera']);
    expect(access.canAccessPatient(demoUser, record)).toBe(false);

    const clinician = await store.createUser({
      tenantId: tenant.id,
      name: 'Test Clinician',
      email: 'clinician@test.local',
      role: 'clinician',
    });
    expect((await store.patientsForUser(clinician)).map((p) => p.id)).toEqual([record.id]);
  });

  it('lets a caregiver on the care team see the record', async () => {
    const meera = (await store.getPatient('meera'))!;
    const family = (await store.findUserById('u_family'))!;
    expect(access.canAccessPatient(family, meera)).toBe(true);
  });

  it('only exposes the demo fixtures through the public demo lookup', async () => {
    expect((await store.getDemoPatient('meera'))?.name).toBe('Meera Sharma');
    expect(await store.getDemoPatient('not-a-fixture')).toBeNull();
  });

  it('persists a medicine and recomputes the bundle from the saved record', async () => {
    const added = await store.addMedicine('meera', {
      brand: 'Test Drug',
      molecule: 'Testmolecule',
      strength: '5 mg',
      form: 'tablet',
      drugClass: 'other',
      startedOn: '2026-12-01',
    });
    expect(added?.id).toBeTruthy();
    const fresh = await store.getPatient('meera');
    expect(fresh?.medicines.some((m) => m.brand === 'Test Drug')).toBe(true);
  });

  it('records audit rows and usage counters per tenant', async () => {    await repo.appendAudit({
      id: 'aud_test',
      at: new Date().toISOString(),
      tenantId: 't_demo',
      actorId: 'u_meera',
      action: 'test.action',
    });
    const rows = await repo.listAudit('t_demo', 5);
    expect(rows[0]?.action).toBe('test.action');

    expect(await repo.bumpUsage('t_demo', 'guide', '2026-12-11')).toBe(1);
    expect(await repo.bumpUsage('t_demo', 'guide', '2026-12-11')).toBe(2);
    expect(await repo.getUsage('t_demo', 'guide', '2026-12-11')).toBe(2);
  });

  it('flushes writes to disk without leaving temp files behind', async () => {
    // Exercise the JSON backend directly on a private directory. Going through
    // the shared store meant this test depended on a temp directory created at
    // module load, which Windows cleaning tools can remove mid-run.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'antara-write-'));
    const file = path.join(dir, 'db.json');
    const local = createJsonRepo({ file, seed: emptyDb, upgrade: () => null });

    await local.appendAudit({
      id: 'aud_flush',
      at: new Date().toISOString(),
      tenantId: 't_test',
      actorId: 'u_test',
      action: 'test.flush',
    });

    // Writes are queued and atomic (temp file + rename), so the caller cannot
    // read the file immediately after the mutation.
    const deadline = Date.now() + 3000;
    let raw = '';
    while (Date.now() < deadline) {
      try {
        raw = fs.readFileSync(file, 'utf8');
      } catch {
        raw = '';
      }
      if (raw.includes('aud_flush')) break;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }

    expect(JSON.parse(raw).audit[0].id).toBe('aud_flush');
    expect(fs.readdirSync(dir).filter((name) => name.endsWith('.tmp'))).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
