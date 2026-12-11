import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Session, User } from './types';
import { getRepo } from './db';
import { findUserById } from './store';
import { hashToken, newToken } from './hash';

// ---------------------------------------------------------------------------
// Session handling.
//
// The cookie holds a random 256-bit token. The database stores only its hash,
// along with expiry, IP and user agent, so sessions can be listed and revoked.
// There is no HMAC payload to forge and no shared passcode.
// ---------------------------------------------------------------------------

export const SESSION_COOKIE = 'antara_session';
export const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function cookieSecure(): boolean {
  if (process.env.ANTARA_SECURE_COOKIE === '1') return true;
  if (process.env.ANTARA_INSECURE_COOKIE === '1') return false;
  return process.env.NODE_ENV === 'production';
}

export async function createSession(
  userId: string,
  meta: { ip?: string; userAgent?: string } = {}
): Promise<{ token: string; session: Session }> {
  const token = newToken(32);
  const now = Date.now();
  const session: Session = {
    id: newToken(12),
    userId,
    tokenHash: hashToken(token),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + MAX_AGE_SECONDS * 1000).toISOString(),
    ip: meta.ip,
    userAgent: meta.userAgent?.slice(0, 300),
  };
  await getRepo().saveSession(session);
  return { token, session };
}

export async function startSession(
  userId: string,
  meta: { ip?: string; userAgent?: string } = {}
): Promise<void> {
  const { token } = await createSession(userId, meta);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
    secure: cookieSecure(),
  });
}

async function currentSession(): Promise<{ raw: string; session: Session } | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = await getRepo().getSessionByHash(hashToken(raw));
  if (!session) return null;
  if (session.revokedAt) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) return null;
  return { raw, session };
}

/** Read the current user in a server component or route handler. */
export async function getSessionUser(): Promise<User | null> {
  const current = await currentSession();
  if (!current) return null;
  const user = await findUserById(current.session.userId);
  if (!user || user.disabledAt) return null;
  return user;
}

/** Server-component guard: redirect to sign-in, preserving where they wanted to go. */
export async function requireUser(next?: string): Promise<User> {
  const user = await getSessionUser();
  if (!user) {
    redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  }
  return user;
}

export async function endSession(): Promise<void> {
  const current = await currentSession();
  if (current) {
    await getRepo().deleteSession(current.session.id);
  }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await getRepo().deleteSessionsForUser(userId);
}

export async function listSessions(userId: string): Promise<Session[]> {
  return getRepo().listSessionsForUser(userId);
}

/** Where a user should land after signing in. */
export function landingFor(user: User): string {
  if (!user.onboarded) return '/welcome';
  if (user.role === 'clinician' && !user.patientId) return '/clinic';
  if (user.patientId) return `/p/${user.patientId}`;
  return '/clinic';
}
