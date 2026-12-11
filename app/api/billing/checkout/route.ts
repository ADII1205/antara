import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserById, getTenant } from '@/lib/store';
import { createCheckout, billingMode } from '@/lib/billing';
import { PLANS } from '@/lib/plans';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import type { PlanId } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`checkout:${clientIp(req)}`, 10, 10 * 60_000).ok) return rateLimited(60);

  const sessionUser = await getSessionUser();
  if (!sessionUser) return jsonError('Sign in first.', 401);

  let body: { plan?: PlanId };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const plan = body.plan;
  if (!plan || !PLANS[plan]) return jsonError('Unknown plan.');

  const user = (await findUserById(sessionUser.id)) ?? sessionUser;
  const tenant = await getTenant(user.tenantId);
  if (!tenant) return jsonError('Account is missing its workspace.', 409);

  const origin = req.headers.get('origin') ?? new URL(req.url).origin;
  const result = await createCheckout(tenant, plan, origin, user.email);

  if (result.mode === 'error') return jsonError(result.error, 502);

  await recordAudit({
    tenantId: tenant.id,
    actorId: user.id,
    action: 'billing.checkout',
    meta: { plan, mode: result.mode },
  });

  return NextResponse.json({
    mode: result.mode,
    url: result.mode === 'stripe' ? result.url : null,
    plan,
    billingMode: billingMode(),
  });
}
