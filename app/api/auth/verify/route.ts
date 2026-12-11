import { NextResponse } from 'next/server';
import { updateUser } from '@/lib/store';
import { consumeAuthToken } from '@/lib/tokens';
import { getSessionUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`verify:${clientIp(req)}`, 20, 10 * 60_000).ok) return rateLimited(60);

  let body: { token?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const result = await consumeAuthToken(String(body.token ?? ''), 'verify');
  if (!result) return jsonError('That confirmation link is invalid or has expired.', 400);

  await updateUser(result.user.id, { emailVerified: true });
  const current = await getSessionUser();
  await recordAudit({
    tenantId: result.user.tenantId,
    actorId: current?.id ?? result.user.id,
    action: 'auth.email_verified',
  });

  return NextResponse.json({ ok: true, email: result.user.email });
}
