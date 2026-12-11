import { NextResponse } from 'next/server';
import { landingFor, startSession } from '@/lib/auth';
import { createTenant, createUser, findUserByEmail } from '@/lib/store';
import { getRepo } from '@/lib/db';
import { hashPassword, passwordProblem } from '@/lib/password';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';
import { issueAuthToken, appUrl } from '@/lib/tokens';
import { sendMail } from '@/lib/email';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ROLES: Role[] = ['patient', 'caregiver', 'clinician'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`signup:${clientIp(req)}`, 8, 30 * 60_000).ok) return rateLimited(300);

  let body: {
    name?: string;
    email?: string;
    password?: string;
    role?: Role;
    consent?: boolean;
    organisation?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const role: Role = body.role && ROLES.includes(body.role) ? body.role : 'patient';

  if (name.length < 2) return jsonError('Add your name.');
  if (!EMAIL_RE.test(email)) return jsonError('Enter a valid email address.');
  const problem = passwordProblem(password);
  if (problem) return jsonError(problem);
  if (body.consent !== true) {
    return jsonError('Accept the terms and privacy notice to create an account.');
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    return jsonError('An account with that email already exists. Sign in instead.', 409);
  }

  const org = String(body.organisation ?? '').trim();
  const tenant = await createTenant({
    name: role === 'clinician' ? org || `${name}'s clinic` : `${name}'s care`,
    plan: 'free',
  });

  const user = await createUser({
    tenantId: tenant.id,
    name,
    email,
    role,
    onboarded: false,
    emailVerified: false,
  });

  await getRepo().saveCredential({
    userId: user.id,
    passwordHash: await hashPassword(password),
    updatedAt: new Date().toISOString(),
  });

  await startSession(user.id, {
    ip: clientIp(req),
    userAgent: req.headers.get('user-agent') ?? undefined,
  });

  const rawToken = await issueAuthToken(user.id, 'verify', 24 * 60);
  const verifyUrl = `${appUrl(req.headers.get('origin') ?? undefined)}/verify?token=${rawToken}`;
  const mail = await sendMail({
    to: email,
    subject: 'Confirm your Antara email',
    text: `Welcome to Antara.\n\nConfirm your email: ${verifyUrl}\n\nThis link expires in 24 hours. If you did not create an account, ignore this message.`,
  });

  await recordAudit({
    tenantId: tenant.id,
    actorId: user.id,
    action: 'auth.signup',
    meta: { role },
  });

  return NextResponse.json({
    redirect: landingFor(user),
    verifyUrl: mail.preview ? verifyUrl : undefined,
    emailSent: mail.delivered,
    user: { name: user.name, role: user.role },
  });
}
