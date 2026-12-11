import { createHash, randomBytes } from 'node:crypto';

// ---------------------------------------------------------------------------
// Token + secret helpers.
//
// Session cookies and share/reset links carry a random 256-bit token. Only the
// SHA-256 of the token is stored, so a database leak cannot be replayed as a
// login. The app secret is mixed in as a pepper.
// ---------------------------------------------------------------------------

let warned = false;

export function appSecret(): string {
  const configured = process.env.ANTARA_SECRET;
  if (configured && configured.length >= 16) return configured;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'ANTARA_SECRET must be set to a random string of at least 16 characters in production.'
    );
  }

  if (!warned) {
    warned = true;
    console.warn(
      '[antara] ANTARA_SECRET is not set; using an insecure development secret. Set it before deploying.'
    );
  }
  return 'antara-development-secret-change-me';
}

export function newToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(`${appSecret()}:${raw}`).digest('base64url');
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
