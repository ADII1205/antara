import { NextResponse } from 'next/server';
import { getRepo } from '@/lib/db';
import { billingMode } from '@/lib/billing';

export const dynamic = 'force-dynamic';

/**
 * Deployment self-check.
 *
 * A missing ANTARA_SECRET or an unreachable database shows up as a blank 500 on
 * the login screen. This endpoint answers the question in one request: is the
 * secret set, which store is active, is it reachable, and is billing real or
 * demo? It never returns secrets or patient data.
 */
export async function GET() {
  const secret = process.env.ANTARA_SECRET ?? '';
  const secretConfigured = secret.length >= 16;

  const repo = getRepo();
  let reachable = true;
  let error: string | null = null;
  try {
    // Touches the store and creates the schema on Postgres.
    await repo.getTenant('__health__');
  } catch (err) {
    reachable = false;
    error = (err instanceof Error ? err.message : 'database error').slice(0, 180);
  }

  const ok = secretConfigured && reachable;

  return NextResponse.json(
    {
      ok,
      secretConfigured,
      db: { kind: repo.kind, reachable, error },
      billing: billingMode(),
      demoSeed: process.env.ANTARA_SEED_DEMO !== '0',
      appUrl: process.env.ANTARA_APP_URL ?? null,
      at: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 }
  );
}
