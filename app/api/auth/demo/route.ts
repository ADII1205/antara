import { NextResponse } from 'next/server';
import { landingFor, startSession } from '@/lib/auth';
import { findUserById } from '@/lib/store';

export const dynamic = 'force-dynamic';

const ACCOUNTS: Record<string, string> = {
  meera: 'u_meera',
  ravi: 'u_ravi',
  asha: 'u_asha',
  family: 'u_family',
  clinician: 'u_nair',
};

export async function POST(req: Request) {
  let body: { account?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const userId = ACCOUNTS[String(body.account ?? '')];
  const user = userId ? findUserById(userId) : null;
  if (!user) {
    return NextResponse.json({ error: 'Unknown demo account' }, { status: 404 });
  }

  await startSession(user.id);
  return NextResponse.json({ redirect: landingFor(user), user: { name: user.name, role: user.role } });
}
