import { NextResponse } from 'next/server';
import { landingFor, startSession } from '@/lib/auth';
import { findUserByEmail } from '@/lib/store';
import { getRepo } from '@/lib/db';
import { verifyPassword, hashPasswordSync } from '@/lib/password';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ROLES: Role[] = ['patient', 'caregiver', 'clinician'];

let dummyHash: string | null = null;

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (checkRateLimit(`login:${clientIp(req)}`, 12, 10 * 60_000).ok === false) {
    return rateLimited(60);
  }

  let body: { email?: string; password?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  if (!email || !email.includes('@') || !password) {
    return jsonError('Enter your email and password.');
  }
  if (checkRateLimit(`login-email:${email}`, 6, 15 * 60_000).ok === false) {
    return rateLimited(120);
  }

  const user = await findUserByEmail(email);
  const credential = user ? await getRepo().getCredential(user.id) : null;

  // Always run a scrypt verification so "unknown email" and "wrong password"
  // take the same time and return the same message.
  dummyHash ??= hashPasswordSync('antara-dummy-password');
  const hash = credential?.passwordHash ?? dummyHash;
  const valid = await verifyPassword(password, hash);

  if (!user || !credential || !valid || user.disabledAt) {
    await recordAudit({
      tenantId: user?.tenantId ?? 'anonymous',
      actorId: user?.id ?? 'anonymous',
      action: 'auth.login_failed',
      meta: { email },
    });
    return jsonError('Email or password is not right.', 401);
  }

  await startSession(user.id, {
    ip: clientIp(req),
    userAgent: req.headers.get('user-agent') ?? undefined,
  });
  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    action: 'auth.login',
    meta: { role: user.role },
  });

  return NextResponse.json({
    redirect: landingFor(user),
    user: { name: user.name, role: ROLES.includes(user.role) ? user.role : 'patient' },
  });
}
