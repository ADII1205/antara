import type {
  LabEntry,
  LabSeries,
  LabCode,
  Medicine,
  Patient,
  Symptom,
  SymptomCode,
} from './types';
import { ckdEpi2021 } from './units';
import type { ParsedLab } from './parseReport';
import { DEMO_TODAY } from './clock';
import { DEMO_PATIENTS } from '../data/demo/patients';

// ---------------------------------------------------------------------------
// In-memory store. Good enough for a demo and for the team to develop against.
//
// Deliberately not a database: a hackathon team should spend its hours on the
// reasoning layer, not on migrations. Swap this file for Prisma/Supabase later;
// the API routes are the seam.
//
// NOTE: the store lives on globalThis so that Next's dev-mode hot reload does
// not wipe the patient you just added a medicine to.
// ---------------------------------------------------------------------------

type Store = Map<string, Patient>;
const KEY = '__antara_store_v1';

export function loadDemoPatients(): Patient[] {
  return DEMO_PATIENTS;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function db(): Store {
  const g = globalThis as unknown as Record<string, Store | undefined>;
  if (!g[KEY]) {
    g[KEY] = new Map(loadDemoPatients().map((p) => [p.id, clone(p)]));
  }
  return g[KEY]!;
}

export function listPatients(): Patient[] {
  return [...db().values()];
}

export function getPatient(id: string): Patient | null {
  return db().get(id) ?? null;
}

export function resetPatient(id: string): Patient | null {
  const original = loadDemoPatients().find((p) => p.id === id);
  if (!original) return null;
  db().set(id, clone(original));
  return db().get(id)!;
}

export function resetAll(): void {
  const g = globalThis as unknown as Record<string, Store | undefined>;
  g[KEY] = new Map(loadDemoPatients().map((p) => [p.id, clone(p)]));
}

export function nextId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// --- Mutations -------------------------------------------------------------

export function addMedicine(
  patientId: string,
  input: Omit<Medicine, 'id' | 'source'> & { source?: Medicine['source'] }
): Medicine | null {
  const p = db().get(patientId);
  if (!p) return null;
  const med: Medicine = {
    ...input,
    id: nextId('med'),
    source: input.source ?? 'scan',
  };
  p.medicines.push(med);
  return med;
}

export function removeMedicine(patientId: string, medicineId: string): boolean {
  const p = db().get(patientId);
  if (!p) return false;
  const before = p.medicines.length;
  p.medicines = p.medicines.filter((m) => m.id !== medicineId);
  return p.medicines.length !== before;
}

export function addSymptom(
  patientId: string,
  input: { code: SymptomCode; since?: string; note?: string }
): Symptom | null {
  const p = db().get(patientId);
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
  return symptom;
}

export function removeSymptom(patientId: string, symptomId: string): boolean {
  const p = db().get(patientId);
  if (!p) return false;
  const before = (p.symptoms ?? []).length;
  p.symptoms = (p.symptoms ?? []).filter((s) => s.id !== symptomId);
  return p.symptoms.length !== before;
}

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
  const p = db().get(patientId);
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

  return { added: [...new Set(added)], computedEgfr };
}

export function latestEntry(patient: Patient, code: LabCode): LabEntry | null {
  const s = patient.labs.find((l) => l.code === code);
  if (!s || !s.entries.length) return null;
  const sorted = [...s.entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted[sorted.length - 1];
}
