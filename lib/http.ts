import { NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// Request helpers shared by every API route.
// ---------------------------------------------------------------------------

/**
 * Reject cross-site form posts. Same-origin fetches send Origin; curl does not.
 *
 * Compare against the Host header rather than `req.url`: behind a proxy (or
 * when the server is reached by IP instead of hostname) Next can report a
 * different origin in `req.url`, which made every in-browser POST fail with 403.
 * `host` is what the client actually addressed, so it is the right anchor.
 */
export function crossSiteRequest(req: Request): boolean {
  const origin = req.headers.get('origin');
  // Non-browser clients (curl, server-to-server) omit Origin. SameSite=Lax
  // cookies already stop a cross-site POST from carrying a session.
  if (!origin) return false;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!host) return true;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') ?? 'local';
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function rateLimited(retryAfterSeconds: number) {
  return NextResponse.json(
    { error: 'Too many attempts. Try again in a minute.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

/** A cheap content-length guard so a giant body cannot exhaust a route. */
export function bodyTooLarge(req: Request, maxBytes: number): boolean {
  const length = Number(req.headers.get('content-length') ?? '0');
  return Number.isFinite(length) && length > maxBytes;
}

export function safeNext(value: unknown): string | null {
  const next = typeof value === 'string' ? value : '';
  if (!next.startsWith('/') || next.startsWith('//')) return null;
  return next;
}
