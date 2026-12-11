// ---------------------------------------------------------------------------
// A small in-process rate limiter.
//
// Good enough to stop credential stuffing and accidental loops on a single
// instance. On serverless or multi-instance deployments, swap the Map for
// Redis/Upstash: the call sites already go through checkRateLimit().
// ---------------------------------------------------------------------------

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateResult = { ok: boolean; remaining: number; retryAfterSeconds: number };

export function checkRateLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  sweep(now);

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  current.count += 1;
  if (current.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { ok: true, remaining: limit - current.count, retryAfterSeconds: 0 };
}

/** Used by tests and the demo reset path. */
export function resetRateLimits(): void {
  buckets.clear();
}
