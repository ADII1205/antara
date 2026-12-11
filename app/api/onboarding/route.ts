import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  countPatients,
  createPatient,
  getPatient,
  getTenant,
  updateUser,
} from '@/lib/store';
import { canAccessPatient } from '@/lib/access';
import { canAddRecord } from '@/lib/plans';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import type { Condition, Role, Sex } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ROLES: Role[] = ['patient', 'caregiver', 'clinician'];
const SEXES: Sex[] = ['F', 'M', 'O'];
const CONDITIONS: Condition[] = ['t2dm', 'htn', 'ckd', 'hypothyroid', 'anemia', 'afib', 'oa', 'cad'];

type Body = {
  role?: Role;
  patientId?: string | null;
  newPatient?: {
    name?: string;
    age?: number | string;
    sex?: Sex;
    conditions?: Condition[];
  } | null;
};

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`onboarding:${clientIp(req)}`, 20, 10 * 60_000).ok) return rateLimited(60);

  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const role: Role = body.role && ROLES.includes(body.role) ? body.role : user.role;
  let patientId = body.patientId ?? user.patientId ?? null;

  // Linking to an existing record requires access to it.
  if (patientId) {
    const existing = await getPatient(patientId);
    if (!existing || !canAccessPatient(user, existing)) {
      return jsonError('That record is not available on this account.', 403);
    }
  }

  if (body.newPatient) {
    const name = String(body.newPatient.name ?? '').trim();
    const age = Number(body.newPatient.age);
    const sex = body.newPatient.sex && SEXES.includes(body.newPatient.sex) ? body.newPatient.sex : 'F';
    const conditions = (body.newPatient.conditions ?? []).filter((c) => CONDITIONS.includes(c));

    if (name.length < 2) return jsonError('Add a name for this person.');
    if (!Number.isFinite(age) || age < 1 || age > 120) {
      return jsonError('Age needs to be between 1 and 120.');
    }

    const tenant = await getTenant(user.tenantId);
    if (!tenant) return jsonError('Account is missing its workspace.', 409);

    const currentCount = await countPatients(tenant.id);
    const allowed = canAddRecord(tenant, currentCount);
    if (!allowed.ok) {
      return NextResponse.json({ error: allowed.reason, upgrade: '/pricing' }, { status: 402 });
    }

    const created = await createPatient({
      name,
      age,
      sex,
      conditions,
      tenantId: tenant.id,
      ownerId: user.id,
    });
    patientId = created.id;
  }

  if (role !== 'clinician' && !patientId) {
    return jsonError('Choose who this record is for.');
  }

  await updateUser(user.id, { role, patientId, onboarded: true });
  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    patientId,
    action: 'onboarding.completed',
    meta: { role, createdRecord: Boolean(body.newPatient) },
  });

  const redirect =
    role === 'clinician' && !patientId
      ? '/clinic'
      : patientId
        ? `/p/${patientId}`
        : '/clinic';

  return NextResponse.json({ redirect, patientId, role });
}
