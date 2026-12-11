import { NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// Request helpers shared by every API route.
// ---------------------------------------------------------------------------

/** Reject cross-site form posts. Same-origin fetches send Origin; curl does not. */
export function crossSiteRequest(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const expected = new URL(req.url).origin;
    return new URL(origin).origin !== expected;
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
