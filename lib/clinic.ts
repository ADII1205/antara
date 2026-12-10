import type { Condition, Patient, Urgency } from './types';
import { CLINICAL_RULES } from './rules';
import { runRules } from './rules/engine';
import { latestEntry } from './store';

// ---------------------------------------------------------------------------
// The clinician's queue.
//
// A visit queue is not a patient list. It is an ordered answer to "who needs a
// phone call before the end of the day, and why". The ordering is derived from
// the same urgency the patient sees, so the two views can never disagree.
// ---------------------------------------------------------------------------

export type ClinicRow = {
  id: string;
  name: string;
  age: number;
  sex: string;
  conditions: Condition[];
  critical: number;
  warning: number;
  now: number;
  total: number;
  topQuestion: string;
  topUrgency: Urgency;
  latestLabDate: string | null;
  lastReviewedAt: string | null;
  hasNote: boolean;
  medicineCount: number;
  symptomCount: number;
};

export function buildClinicRows(patients: Patient[]): ClinicRow[] {
  const rows = patients.map((p) => {
    const run = runRules(p, CLINICAL_RULES);
    const critical = run.cards.filter((c) => c.severity === 'critical').length;
    const warning = run.cards.filter((c) => c.severity === 'warning').length;
    const now = run.cards.filter((c) => c.urgency === 'now').length;
    const top =
      [...run.cards].sort((a, b) => b.score - a.score)[0] ?? null;

    const labDates = p.labs
      .flatMap((l) => l.entries.map((e) => e.date))
      .sort((a, b) => b.localeCompare(a));

    return {
      id: p.id,
      name: p.name,
      age: p.age,
      sex: p.sex,
      conditions: p.conditions,
      critical,
      warning,
      now,
      total: run.cards.length,
      topQuestion: top?.question ?? 'No flag on the current record.',
      topUrgency: top?.urgency ?? 'routine',
      latestLabDate: labDates[0] ?? null,
      lastReviewedAt: p.lastReviewedAt ?? null,
      hasNote: !!p.clinicianNotes?.trim(),
      medicineCount: p.medicines.length,
      symptomCount: p.symptoms.length,
    } satisfies ClinicRow;
  });

  return rows.sort(
    (a, b) =>
      b.now - a.now ||
      b.critical - a.critical ||
      b.warning - a.warning ||
      a.name.localeCompare(b.name)
  );
}

export function latestLab(patient: Patient): { label: string; date: string; value: string } | null {
  let best: { label: string; date: string; value: string } | null = null;
  for (const series of patient.labs) {
    const entry = latestEntry(patient, series.code);
    if (entry && (!best || entry.date > best.date)) {
      best = { label: series.code, date: entry.date, value: `${entry.value} ${entry.unit}` };
    }
  }
  return best;
}

// Kept re-exported so server pages can import it alongside buildClinicRows.
// Client components should import from '@/lib/dates' directly.
export { shortDate } from './dates';
