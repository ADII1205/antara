import type {
  Condition,
  LabCode,
  LabEntry,
  LabSeries,
  Medicine,
  Patient,
  PlanId,
  Role,
  Sex,
  Symptom,
  SymptomCode,
  Tenant,
  User,
} from './types';
import { ckdEpi2021 } from './units';
import type { ParsedLab } from './parseReport';
import { DEMO_TODAY } from './clock';
import { DEMO_PATIENTS } from '../data/demo/patients';
import { getRepo } from './db';
import { DEMO_TENANT_ID } from './access';
import { filterAccessible } from './access';
import { nextId } from './ids';

export { nextId };

// ---------------------------------------------------------------------------
// Domain store.
//
// Every function is async because the production backend is Postgres. The
// domain rules are unchanged: API routes and server components are the seam.
// All reads are tenant-aware; callers still authorise an individual record with
// canAccessPatient before rendering or mutating it.
// ---------------------------------------------------------------------------

export function loadDemoPatients(): Patient[] {
  return DEMO_PATIENTS;
}

export async function listPatients(tenantId?: string): Promise<Patient[]> {
  return getRepo().listPatients(tenantId);
}

export async function patientsForUser(user: User): Promise<Patient[]> {
  const patients = await getRepo().listPatients(user.tenantId);
  return filterAccessible(user, patients);
}

export async function getPatient(id: string): Promise<Patient | null> {
  return getRepo().getPatient(id);
}

/** Only the three worked demo fixtures are reachable without signing in. */
export async function getDemoPatient(id: string): Promise<Patient | null> {
  if (!DEMO_PATIENTS.some((p) => p.id === id)) return null;
  const patient = await getRepo().getPatient(id);
  return patient && patient.tenantId === DEMO_TENANT_ID ? patient : null;
}

export async function resetPatient(id: string): Promise<Patient | null> {
  const original = DEMO_PATIENTS.find((p) => p.id === id);
  if (!original) return null;
  const existing = await getRepo().getPatient(id);
  if (!existing) return null;
  const restored: Patient = {
    ...JSON.parse(JSON.stringify(original)),
    tenantId: existing.tenantId,
    ownerId: existing.ownerId,
    careTeamIds: existing.careTeamIds,
  };
  await getRepo().savePatient(restored);
  return restored;
}

export async function resetAll(): Promise<void> {
  for (const p of DEMO_PATIENTS) {
    await resetPatient(p.id);
  }
}

// --- Patients --------------------------------------------------------------

export async function createPatient(input: {
  name: string;
  age: number;
  sex: Sex;
  conditions: Condition[];
  allergies?: string[];
  tenantId: string;
  ownerId: string;
  careTeamIds?: string[];
}): Promise<Patient> {
  const slug =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 22) || 'person';
  const patient: Patient = {
    id: `${slug}-${Math.random().toString(36).slice(2, 7)}`,
    tenantId: input.tenantId,
    ownerId: input.ownerId,
    careTeamIds: input.careTeamIds ?? [],
    name: input.name.trim(),
    age: input.age,
    sex: input.sex,
    conditions: input.conditions,
    allergies: input.allergies ?? [],
    medicines: [],
    labs: [],
    imaging: [],
    symptoms: [],
    narrative:
      'This record is new. Add a medicine strip, a lab report or a symptom and Antara will start joining the dots between them.',
    createdAt: new Date().toISOString(),
  };
  await getRepo().savePatient(patient);
  return patient;
}

export async function countPatients(tenantId: string): Promise<number> {
  return (await getRepo().listPatients(tenantId)).length;
}

export async function deletePatient(id: string): Promise<void> {
  await getRepo().deletePatient(id);
}

export async function removeFromCareTeam(patientId: string, userId: string): Promise<void> {
  const patient = await getPatient(patientId);
  if (!patient) return;
  if (!patient.careTeamIds.includes(userId)) return;
  patient.careTeamIds = patient.careTeamIds.filter((id) => id !== userId);
  await getRepo().savePatient(patient);
}

export async function saveClinicianNote(patientId: string, note: string): Promise<Patient | null> {
  const p = await getPatient(patientId);
  if (!p) return null;
  p.clinicianNotes = note.trim();
  await getRepo().savePatient(p);
  return p;
}

export async function markReviewed(patientId: string): Promise<Patient | null> {
  const p = await getPatient(patientId);
  if (!p) return null;
  p.lastReviewedAt = new Date().toISOString();
  await getRepo().savePatient(p);
  return p;
}

// --- Medicines -------------------------------------------------------------

export async function addMedicine(
  patientId: string,
  input: Omit<Medicine, 'id' | 'source'> & { source?: Medicine['source'] }
): Promise<Medicine | null> {
  const p = await getPatient(patientId);
  if (!p) return null;
  const med: Medicine = {
    ...input,
    id: nextId('med'),
    source: input.source ?? 'scan',
  };
  p.medicines.push(med);
  await getRepo().savePatient(p);
  return med;
}

export async function removeMedicine(patientId: string, medicineId: string): Promise<boolean> {
  const p = await getPatient(patientId);
  if (!p) return false;
  const before = p.medicines.length;
  p.medicines = p.medicines.filter((m) => m.id !== medicineId);
  const changed = p.medicines.length !== before;
  if (changed) await getRepo().savePatient(p);
  return changed;
}

// --- Symptoms --------------------------------------------------------------

export async function addSymptom(
  patientId: string,
  input: { code: SymptomCode; since?: string; note?: string }
): Promise<Symptom | null> {
  const p = await getPatient(patientId);
  if (!p) return null;
  p.symptoms = p.symptoms ?? [];
  // One entry per code keeps the clinical picture unambiguous; re-adding
  // updates the onset date instead of stacking duplicates.
  p.symptoms = p.symptoms.filter((s) => s.code !== input.code);
  const symptom: Symptom = {
    id: nextId('sym'),
    code: input.code,
    since: input.since ?? DEMO_TODAY,
    note: input.note,
  };
  p.symptoms.push(symptom);
  await getRepo().savePatient(p);
  return symptom;
}

export async function removeSymptom(patientId: string, symptomId: string): Promise<boolean> {
  const p = await getPatient(patientId);
  if (!p) return false;
  const before = (p.symptoms ?? []).length;
  p.symptoms = (p.symptoms ?? []).filter((s) => s.id !== symptomId);
  const changed = p.symptoms.length !== before;
  if (changed) await getRepo().savePatient(p);
  return changed;
}

// --- Labs ------------------------------------------------------------------

function ensureSeries(patient: Patient, code: LabCode): LabSeries {
  let s = patient.labs.find((l) => l.code === code);
  if (!s) {
    s = { code, entries: [] };
    patient.labs.push(s);
  }
  return s;
}

/**
 * Merge parsed labs into the timeline.
 *
 * Two things worth noticing:
 *  - same code + same date is treated as an update, not a duplicate;
 *  - if the report gave creatinine but no eGFR, we compute CKD-EPI 2021 from
 *    the patient's age and sex. That single step is what makes the
 *    "NSAID started, kidneys fell" card possible on real reports.
 */
export async function mergeLabs(
  patientId: string,
  parsed: ParsedLab[]
): Promise<{ added: LabCode[]; computedEgfr: boolean }> {
  const p = await getPatient(patientId);
  if (!p) return { added: [], computedEgfr: false };

  const added: LabCode[] = [];

  for (const lab of parsed) {
    const series = ensureSeries(p, lab.code);
    const existing = series.entries.find((e) => e.date === lab.date && e.source === 'report');
    if (existing) continue;
    series.entries.push({
      date: lab.date,
      value: lab.value,
      unit: lab.unit,
      source: 'report',
      raw: lab.raw,
    });
    series.entries.sort((a, b) => a.date.localeCompare(b.date));
    added.push(lab.code);
  }

  // Derive eGFR where the lab did not print it.
  const creat = p.labs.find((l) => l.code === 'creatinine');
  const egfr = p.labs.find((l) => l.code === 'egfr');
  let computedEgfr = false;

  if (creat) {
    for (const c of creat.entries) {
      const already = egfr?.entries.some((e) => e.date === c.date);
      if (already) continue;
      const value = ckdEpi2021(c.value, p.age, p.sex);
      const series = ensureSeries(p, 'egfr');
      series.entries.push({
        date: c.date,
        value,
        unit: 'mL/min/1.73m²',
        source: 'report',
        raw: `computed from creatinine ${c.value} mg/dL (CKD-EPI 2021)`,
      });
      series.entries.sort((a, b) => a.date.localeCompare(b.date));
      computedEgfr = true;
    }
  }

  await getRepo().savePatient(p);
  return { added: [...new Set(added)], computedEgfr };
}

export function latestEntry(patient: Patient, code: LabCode): LabEntry | null {
  const s = patient.labs.find((l) => l.code === code);
  if (!s || !s.entries.length) return null;
  const sorted = [...s.entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted[sorted.length - 1];
}

// --- Tenants ---------------------------------------------------------------

export async function listTenants(): Promise<Tenant[]> {
  return getRepo().listTenants();
}

export async function getTenant(id: string): Promise<Tenant | null> {
  return getRepo().getTenant(id);
}

export async function createTenant(input: { name: string; plan?: PlanId }): Promise<Tenant> {
  const tenant: Tenant = {
    id: nextId('t'),
    name: input.name.trim() || 'My care',
    plan: input.plan ?? 'free',
    planStatus: 'demo',
    createdAt: new Date().toISOString(),
  };
  await getRepo().saveTenant(tenant);
  return tenant;
}

export async function updateTenant(
  id: string,
  patch: Partial<Pick<Tenant, 'name' | 'plan' | 'planStatus' | 'stripeCustomerId' | 'stripeSubscriptionId' | 'trialEndsAt'>>
): Promise<Tenant | null> {
  const tenant = await getTenant(id);
  if (!tenant) return null;
  Object.assign(tenant, patch);
  await getRepo().saveTenant(tenant);
  return tenant;
}

export async function deleteTenant(id: string): Promise<void> {
  await getRepo().deleteTenant(id);
}

// --- Users -----------------------------------------------------------------

export async function listUsers(tenantId?: string): Promise<User[]> {
  return getRepo().listUsers(tenantId);
}

export async function findUserById(id: string): Promise<User | null> {
  return getRepo().getUser(id);
}

export async function findUserByEmail(email: string): Promise<User | null> {
  return getRepo().getUserByEmail(email);
}

export async function createUser(input: {
  tenantId: string;
  name: string;
  email: string;
  role: Role;
  patientId?: string | null;
  onboarded?: boolean;
  emailVerified?: boolean;
}): Promise<User> {
  const user: User = {
    id: nextId('u'),
    tenantId: input.tenantId,
    name: input.name.trim() || input.email.split('@')[0],
    email: input.email.trim().toLowerCase(),
    role: input.role,
    patientId: input.patientId ?? null,
    onboarded: input.onboarded ?? false,
    emailVerified: input.emailVerified ?? false,
    createdAt: new Date().toISOString(),
  };
  await getRepo().saveUser(user);
  return user;
}

export async function updateUser(
  id: string,
  patch: Partial<Pick<User, 'name' | 'role' | 'patientId' | 'onboarded' | 'emailVerified' | 'disabledAt'>>
): Promise<User | null> {
  const user = await findUserById(id);
  if (!user) return null;
  Object.assign(user, patch);
  await getRepo().saveUser(user);
  return user;
}

export async function deleteUser(id: string): Promise<void> {
  await getRepo().deleteUser(id);
}
