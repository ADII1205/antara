import { NextResponse } from 'next/server';
import { updateUser } from '@/lib/store';
import { getRepo } from '@/lib/db';
import { consumeAuthToken } from '@/lib/tokens';
import { hashPassword, passwordProblem } from '@/lib/password';
import { revokeAllSessions } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`reset:${clientIp(req)}`, 10, 30 * 60_000).ok) return rateLimited(300);

  let body: { token?: string; password?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const problem = passwordProblem(String(body.password ?? ''));
  if (problem) return jsonError(problem);

  const result = await consumeAuthToken(String(body.token ?? ''), 'reset');
  if (!result) return jsonError('That reset link is invalid or has expired.', 400);

  await getRepo().saveCredential({
    userId: result.user.id,
    passwordHash: await hashPassword(String(body.password)),
    updatedAt: new Date().toISOString(),
  });
  await revokeAllSessions(result.user.id);
  await updateUser(result.user.id, { emailVerified: true });
  await recordAudit({
    tenantId: result.user.tenantId,
    actorId: result.user.id,
    action: 'auth.password_reset',
  });

  return NextResponse.json({ ok: true, redirect: '/login?reset=1' });
}
