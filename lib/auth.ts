import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User } from './types';
import { findUserById } from './store';

// ---------------------------------------------------------------------------
// Session handling.
//
// A signed, httpOnly cookie — no session table, no third-party auth service.
// The signature is HMAC-SHA256, the payload only carries a user id and an
// expiry. That is enough for a product-feel demo and it has the right seam for
// a real provider (set `user.id` from the provider and keep everything else).
//
// The passcode is printed on the sign-in page on purpose. This is a demo, and
// pretending otherwise would be worse than saying it out loud.
// ---------------------------------------------------------------------------

export const SESSION_COOKIE = 'antara_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const SECRET =
  process.env.ANTARA_SECRET ?? 'antara-demo-secret-not-for-production-2026';

type Payload = { uid: string; exp: number };

function sign(input: string): string {
  return createHmac('sha256', SECRET).update(input).digest('base64url');
}

export function encodeSession(userId: string): string {
  const payload: Payload = {
    uid: userId,
    exp: Date.now() + MAX_AGE_SECONDS * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${body}.${sign(body)}`;
}

function decodeSession(raw: string): Payload | null {
  const [body, signature] = raw.split('.');
  if (!body || !signature) return null;

  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Payload;
    if (typeof payload.uid !== 'string' || typeof payload.exp !== 'number') return null;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Read the current user in a server component or route handler. */
export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const payload = decodeSession(raw);
  if (!payload) return null;
  return findUserById(payload.uid);
}

/** Server-component guard: redirect to sign-in, preserving where they wanted to go. */
export async function requireUser(next?: string): Promise<User> {
  const user = await getSessionUser();
  if (!user) {
    redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  }
  return user;
}

export async function startSession(userId: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
    // Deliberately not `secure`: the demo is served over plain HTTP on a
    // laptop. Set ANTARA_SECURE_COOKIE=1 when this sits behind TLS.
    secure: process.env.ANTARA_SECURE_COOKIE === '1',
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Where a user should land after signing in. */
export function landingFor(user: User): string {
  if (!user.onboarded) return '/welcome';
  if (user.role === 'clinician' && !user.patientId) return '/clinic';
  if (user.patientId) return `/p/${user.patientId}`;
  return '/clinic';
}
