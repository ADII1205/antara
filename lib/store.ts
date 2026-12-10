import type {
  Condition,
  LabEntry,
  LabSeries,
  LabCode,
  Medicine,
  Patient,
  Role,
  Sex,
  Symptom,
  SymptomCode,
  User,
} from './types';
import { ckdEpi2021 } from './units';
import type { ParsedLab } from './parseReport';
import { DEMO_TODAY } from './clock';
import { DEMO_PATIENTS } from '../data/demo/patients';
import { readDb, resetDemoPatients, writeDb } from './db';

// ---------------------------------------------------------------------------
// Patient store.
//
// The public API is unchanged from the in-memory version: API routes are the
// seam. What changed underneath is that every mutation now persists to
// `.data/antara.json`, so a medicine added in the browser is still there after
// a restart. Swap this file for Prisma/Supabase later and the routes do not
// move.
// ---------------------------------------------------------------------------

export function loadDemoPatients(): Patient[] {
  return DEMO_PATIENTS;
}

export function listPatients(): Patient[] {
  return readDb().patients;
}

export function getPatient(id: string): Patient | null {
  return readDb().patients.find((p) => p.id === id) ?? null;
}

export function resetPatient(id: string): Patient | null {
  const original = DEMO_PATIENTS.find((p) => p.id === id);
  if (!original) return null;
  const d = readDb();
  const index = d.patients.findIndex((p) => p.id === id);
  if (index === -1) return null;
  d.patients[index] = JSON.parse(JSON.stringify(original)) as Patient;
  writeDb();
  return d.patients[index];
}

export function resetAll(): void {
  resetDemoPatients();
}

export function nextId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// --- Patients --------------------------------------------------------------

export function createPatient(input: {
  name: string;
  age: number;
  sex: Sex;
  conditions: Condition[];
  allergies?: string[];
}): Patient {
  const slug =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 22) || 'person';
  const patient: Patient = {
    id: `${slug}-${Math.random().toString(36).slice(2, 7)}`,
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
  readDb().patients.push(patient);
  writeDb();
  return patient;
}

export function saveClinicianNote(patientId: string, note: string): Patient | null {
  const p = getPatient(patientId);
  if (!p) return null;
  p.clinicianNotes = note.trim();
  writeDb();
  return p;
}

export function markReviewed(patientId: string): Patient | null {
  const p = getPatient(patientId);
  if (!p) return null;
  p.lastReviewedAt = new Date().toISOString();
  writeDb();
  return p;
}

// --- Medicines -------------------------------------------------------------

export function addMedicine(
  patientId: string,
  input: Omit<Medicine, 'id' | 'source'> & { source?: Medicine['source'] }
): Medicine | null {
  const p = getPatient(patientId);
  if (!p) return null;
  const med: Medicine = {
    ...input,
    id: nextId('med'),
    source: input.source ?? 'scan',
  };
  p.medicines.push(med);
  writeDb();
  return med;
}

export function removeMedicine(patientId: string, medicineId: string): boolean {
  const p = getPatient(patientId);
  if (!p) return false;
  const before = p.medicines.length;
  p.medicines = p.medicines.filter((m) => m.id !== medicineId);
  const changed = p.medicines.length !== before;
  if (changed) writeDb();
  return changed;
}

// --- Symptoms --------------------------------------------------------------

export function addSymptom(
  patientId: string,
  input: { code: SymptomCode; since?: string; note?: string }
): Symptom | null {
  const p = getPatient(patientId);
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
  writeDb();
  return symptom;
}

export function removeSymptom(patientId: string, symptomId: string): boolean {
  const p = getPatient(patientId);
  if (!p) return false;
  const before = (p.symptoms ?? []).length;
  p.symptoms = (p.symptoms ?? []).filter((s) => s.id !== symptomId);
  const changed = p.symptoms.length !== before;
  if (changed) writeDb();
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
export function mergeLabs(
  patientId: string,
  parsed: ParsedLab[]
): { added: LabCode[]; computedEgfr: boolean } {
  const p = getPatient(patientId);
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

  writeDb();
  return { added: [...new Set(added)], computedEgfr };
}

export function latestEntry(patient: Patient, code: LabCode): LabEntry | null {
  const s = patient.labs.find((l) => l.code === code);
  if (!s || !s.entries.length) return null;
  const sorted = [...s.entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted[sorted.length - 1];
}

// --- Users -----------------------------------------------------------------

export function listUsers(): User[] {
  return readDb().users;
}

export function findUserById(id: string): User | null {
  return readDb().users.find((u) => u.id === id) ?? null;
}

export function findUserByEmail(email: string): User | null {
  const target = email.trim().toLowerCase();
  return readDb().users.find((u) => u.email.toLowerCase() === target) ?? null;
}

export function createUser(input: {
  name: string;
  email: string;
  role: Role;
  patientId?: string | null;
  onboarded?: boolean;
}): User {
  const user: User = {
    id: nextId('u'),
    name: input.name.trim() || input.email.split('@')[0],
    email: input.email.trim().toLowerCase(),
    role: input.role,
    patientId: input.patientId ?? null,
    onboarded: input.onboarded ?? false,
    createdAt: new Date().toISOString(),
  };
  readDb().users.push(user);
  writeDb();
  return user;
}

export function updateUser(
  id: string,
  patch: Partial<Pick<User, 'name' | 'role' | 'patientId' | 'onboarded'>>
): User | null {
  const user = findUserById(id);
  if (!user) return null;
  Object.assign(user, patch);
  writeDb();
  return user;
}
