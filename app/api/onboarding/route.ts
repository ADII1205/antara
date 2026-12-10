import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createPatient, updateUser } from '@/lib/store';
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
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const role: Role = body.role && ROLES.includes(body.role) ? body.role : user.role;

  let patientId = body.patientId ?? user.patientId ?? null;

  if (body.newPatient) {
    const name = String(body.newPatient.name ?? '').trim();
    const age = Number(body.newPatient.age);
    const sex = body.newPatient.sex && SEXES.includes(body.newPatient.sex) ? body.newPatient.sex : 'F';
    const conditions = (body.newPatient.conditions ?? []).filter((c) => CONDITIONS.includes(c));

    if (name.length < 2) {
      return NextResponse.json({ error: 'Add a name for this person.' }, { status: 400 });
    }
    if (!Number.isFinite(age) || age < 1 || age > 120) {
      return NextResponse.json({ error: 'Age needs to be between 1 and 120.' }, { status: 400 });
    }

    const created = createPatient({ name, age, sex, conditions });
    patientId = created.id;
  }

  if (role !== 'clinician' && !patientId) {
    return NextResponse.json({ error: 'Choose who this record is for.' }, { status: 400 });
  }

  updateUser(user.id, {
    role,
    patientId: role === 'clinician' ? patientId : patientId,
    onboarded: true,
  });

  const redirect =
    role === 'clinician' && !patientId
      ? '/clinic'
      : patientId
        ? `/p/${patientId}`
        : '/clinic';

  return NextResponse.json({ redirect, patientId, role });
}
