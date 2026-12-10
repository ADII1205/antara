import { NextResponse } from 'next/server';
import { DEMO_PASSCODE } from '@/data/demo/users';
import { landingFor, startSession } from '@/lib/auth';
import { createUser, findUserByEmail } from '@/lib/store';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ROLES: Role[] = ['patient', 'caregiver', 'clinician'];

export async function POST(req: Request) {
  let body: { email?: string; name?: string; passcode?: string; role?: Role };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const passcode = String(body.passcode ?? '').trim();

  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Enter an email address.' }, { status: 400 });
  }
  if (passcode.toLowerCase() !== DEMO_PASSCODE) {
    return NextResponse.json(
      { error: 'That passcode is not right. The demo passcode is “antara”.' },
      { status: 401 }
    );
  }

  let user = findUserByEmail(email);
  if (!user) {
    const role = body.role && ROLES.includes(body.role) ? body.role : 'patient';
    user = createUser({
      name: String(body.name ?? '').trim() || email.split('@')[0],
      email,
      role,
      onboarded: false,
    });
  }

  await startSession(user.id);
  return NextResponse.json({
    redirect: landingFor(user),
    user: { name: user.name, role: user.role },
  });
}
