import type { AuthToken } from './types';
import { getRepo } from './db';
import { hashToken, newToken } from './hash';
import { findUserById } from './store';
import type { User } from './types';

// ---------------------------------------------------------------------------
// One-time email tokens: verify an address, or reset a password.
//
// The link carries a random token; only its hash is stored. Tokens are single
// use and short-lived. Consuming one marks it used before returning, so two
// racing requests cannot both succeed.
// ---------------------------------------------------------------------------

export type TokenPurpose = AuthToken['purpose'];

export async function issueAuthToken(
  userId: string,
  purpose: TokenPurpose,
  ttlMinutes: number
): Promise<string> {
  // One live token per purpose. Requesting a new link invalidates the old one.
  await getRepo().deleteTokensForUser(userId, purpose);

  const raw = newToken(32);
  const now = Date.now();
  await getRepo().saveToken({
    tokenHash: hashToken(raw),
    userId,
    purpose,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMinutes * 60_000).toISOString(),
  });
  return raw;
}

export async function peekAuthToken(raw: string, purpose: TokenPurpose): Promise<AuthToken | null> {
  if (!raw) return null;
  const token = await getRepo().getTokenByHash(hashToken(raw));
  if (!token || token.purpose !== purpose) return null;
  if (token.usedAt) return null;
  if (Date.parse(token.expiresAt) <= Date.now()) return null;
  return token;
}

export async function consumeAuthToken(
  raw: string,
  purpose: TokenPurpose
): Promise<{ token: AuthToken; user: User } | null> {
  const token = await peekAuthToken(raw, purpose);
  if (!token) return null;
  const user = await findUserById(token.userId);
  if (!user || user.disabledAt) return null;
  token.usedAt = new Date().toISOString();
  await getRepo().saveToken(token);
  return { token, user };
}

export function appUrl(origin?: string): string {
  const configured = process.env.ANTARA_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, '');
  if (origin) return origin.replace(/\/$/, '');
  return 'http://127.0.0.1:3000';
}
