import { NextResponse } from 'next/server';
import { landingFor, startSession } from '@/lib/auth';
import { findUserById } from '@/lib/store';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// Public demo accounts. This is a deliberate no-password path into the synthetic
// records only; it cannot reach a real tenant.
const ACCOUNTS: Record<string, string> = {
  meera: 'u_meera',
  ravi: 'u_ravi',
  asha: 'u_asha',
  family: 'u_family',
  clinician: 'u_nair',
};

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`demo:${clientIp(req)}`, 60, 10 * 60_000).ok) return rateLimited(60);

  let body: { account?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const userId = ACCOUNTS[String(body.account ?? '')];
  const user = userId ? await findUserById(userId) : null;
  if (!user) return jsonError('Unknown demo account', 404);

  await startSession(user.id, {
    ip: clientIp(req),
    userAgent: req.headers.get('user-agent') ?? undefined,
  });
  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    action: 'auth.demo_login',
  });

  return NextResponse.json({
    redirect: landingFor(user),
    user: { name: user.name, role: user.role },
  });
}
