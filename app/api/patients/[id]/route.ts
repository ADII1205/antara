import { NextResponse } from 'next/server';
import type { DrugClass, SymptomCode } from '@/lib/types';
import {
  addMedicine,
  addSymptom,
  getPatient,
  markReviewed,
  mergeLabs,
  removeMedicine,
  removeSymptom,
  resetPatient,
  saveClinicianNote,
} from '@/lib/store';
import { parseReportText } from '@/lib/parseReport';
import { buildBundle } from '@/lib/bundle';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

type Action =
  | {
      type: 'add-medicine';
      medicine: {
        brand: string;
        molecule: string;
        strength: string;
        form: string;
        drugClass: DrugClass;
        startedOn?: string;
      };
    }
  | { type: 'remove-medicine'; medicineId: string }
  | { type: 'merge-report'; text: string }
  | { type: 'add-symptom'; code: SymptomCode; since?: string; note?: string }
  | { type: 'remove-symptom'; symptomId: string }
  | { type: 'save-note'; note: string }
  | { type: 'mark-reviewed' }
  | { type: 'reset' };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const patient = getPatient(id);
  if (!patient) {
    return NextResponse.json({ error: `No patient "${id}"` }, { status: 404 });
  }
  const bundle = await buildBundle(patient);
  return NextResponse.json(bundle);
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const patient = getPatient(id);
  if (!patient) {
    return NextResponse.json({ error: `No patient "${id}"` }, { status: 404 });
  }

  let body: Action;
  try {
    body = (await req.json()) as Action;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  let notice: string | null = null;

  switch (body.type) {
    case 'add-medicine': {
      const med = body.medicine;
      const added = addMedicine(id, {
        brand: med.brand,
        molecule: med.molecule,
        strength: med.strength,
        form: med.form,
        drugClass: med.drugClass,
        startedOn: med.startedOn ?? '2026-12-10',
      });
      notice = added ? `Added ${added.brand} (${added.molecule})` : 'Could not add medicine';
      break;
    }
    case 'remove-medicine': {
      const ok = removeMedicine(id, body.medicineId);
      notice = ok ? 'Medicine removed' : 'Medicine not found';
      break;
    }
    case 'add-symptom': {
      const added = addSymptom(id, {
        code: body.code,
        since: body.since,
        note: body.note,
      });
      notice = added ? `Recorded symptom: ${added.code}` : 'Could not add symptom';
      break;
    }
    case 'remove-symptom': {
      const ok = removeSymptom(id, body.symptomId);
      notice = ok ? 'Symptom removed' : 'Symptom not found';
      break;
    }
    case 'save-note': {
      const saved = saveClinicianNote(id, String(body.note ?? '').slice(0, 4000));
      notice = saved ? 'Prep note saved' : 'Could not save note';
      break;
    }
    case 'mark-reviewed': {
      const saved = markReviewed(id);
      notice = saved ? 'Visit marked as reviewed' : 'Could not mark visit';
      break;
    }
    case 'merge-report': {
      const parsed = parseReportText(body.text);
      if (!parsed.labs.length) {
        return NextResponse.json(
          { error: 'No lab values recognised in that text.', warnings: parsed.warnings },
          { status: 422 }
        );
      }
      const result = mergeLabs(id, parsed.labs);
      notice = `Filed ${result.added.length} value(s)${
        result.computedEgfr ? ' and computed eGFR from creatinine' : ''
      }`;
      break;
    }
    case 'reset': {
      resetPatient(id);
      notice = 'Patient reset to the demo fixture';
      break;
    }
    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }

  const fresh = getPatient(id)!;
  const bundle = await buildBundle(fresh);
  return NextResponse.json({ ...bundle, notice });
}
