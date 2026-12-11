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
import { getSessionUser } from '@/lib/auth';
import { canAccessPatient, canResetPatient, canReviewPatient, canWritePatient } from '@/lib/access';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  bodyTooLarge,
  clientIp,
  crossSiteRequest,
  jsonError,
  rateLimited,
} from '@/lib/http';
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
  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);

  const patient = await getPatient(id);
  if (!patient) return jsonError(`No patient "${id}"`, 404);
  if (!canAccessPatient(user, patient)) return jsonError('You do not have access to this record.', 403);

  const bundle = await buildBundle(patient);
  return NextResponse.json(bundle);
}

export async function POST(req: Request, { params }: Params) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (bodyTooLarge(req, 128_000)) return jsonError('Request body is too large.', 413);
  if (!checkRateLimit(`patient-write:${clientIp(req)}`, 120, 60_000).ok) return rateLimited(30);

  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);

  const patient = await getPatient(id);
  if (!patient) return jsonError(`No patient "${id}"`, 404);
  if (!canWritePatient(user, patient)) {
    return jsonError('You do not have access to this record.', 403);
  }

  let body: Action;
  try {
    body = (await req.json()) as Action;
  } catch {
    return jsonError('Invalid JSON body');
  }

  // Clinical actions are narrower than record edits.
  if ((body.type === 'save-note' || body.type === 'mark-reviewed') && !canReviewPatient(user, patient)) {
    return jsonError('Only a clinician can write the prep note.', 403);
  }
  if (body.type === 'reset' && !canResetPatient(user, patient)) {
    return jsonError('Only the demo fixtures can be reset.', 403);
  }

  let notice: string | null = null;
  let auditAction = String(body.type);

  switch (body.type) {
    case 'add-medicine': {
      const med = body.medicine;
      if (!med?.brand || !med?.molecule) return jsonError('A medicine needs a brand and molecule.');
      const added = await addMedicine(id, {
        brand: String(med.brand).slice(0, 120),
        molecule: String(med.molecule).slice(0, 120),
        strength: String(med.strength ?? '').slice(0, 40),
        form: String(med.form ?? 'tablet').slice(0, 40),
        drugClass: med.drugClass,
        startedOn: med.startedOn ?? '2026-12-10',
      });
      notice = added ? `Added ${added.brand} (${added.molecule})` : 'Could not add medicine';
      break;
    }
    case 'remove-medicine': {
      const ok = await removeMedicine(id, String(body.medicineId ?? ''));
      notice = ok ? 'Medicine removed' : 'Medicine not found';
      break;
    }
    case 'add-symptom': {
      const added = await addSymptom(id, {
        code: body.code,
        since: body.since,
        note: body.note ? String(body.note).slice(0, 500) : undefined,
      });
      notice = added ? `Recorded symptom: ${added.code}` : 'Could not add symptom';
      break;
    }
    case 'remove-symptom': {
      const ok = await removeSymptom(id, String(body.symptomId ?? ''));
      notice = ok ? 'Symptom removed' : 'Symptom not found';
      break;
    }
    case 'save-note': {
      const saved = await saveClinicianNote(id, String(body.note ?? '').slice(0, 4000));
      notice = saved ? 'Prep note saved' : 'Could not save note';
      break;
    }
    case 'mark-reviewed': {
      const saved = await markReviewed(id);
      notice = saved ? 'Visit marked as reviewed' : 'Could not mark visit';
      break;
    }
    case 'merge-report': {
      const text = String(body.text ?? '').slice(0, 20_000);
      const parsed = parseReportText(text);
      if (!parsed.labs.length) {
        return NextResponse.json(
          { error: 'No lab values recognised in that text.', warnings: parsed.warnings },
          { status: 422 }
        );
      }
      const result = await mergeLabs(id, parsed.labs);
      notice = `Filed ${result.added.length} value(s)${
        result.computedEgfr ? ' and computed eGFR from creatinine' : ''
      }`;
      break;
    }
    case 'reset': {
      await resetPatient(id);
      notice = 'Patient reset to the demo fixture';
      break;
    }
    default:
      return jsonError('Unknown action');
  }

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    patientId: id,
    action: `patient.${auditAction}`,
    meta: { notice },
  });

  const fresh = await getPatient(id);
  if (!fresh) return jsonError('Record disappeared.', 404);
  const bundle = await buildBundle(fresh);
  return NextResponse.json({ ...bundle, notice });
}
