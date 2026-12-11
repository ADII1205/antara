import { NextResponse } from 'next/server';
import { getSessionUser, listSessions, revokeAllSessions } from '@/lib/auth';
import { getRepo } from '@/lib/db';
import { recordAudit } from '@/lib/audit';
import { crossSiteRequest, jsonError } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);
  const sessions = await listSessions(user.id);
  return NextResponse.json({
    sessions: sessions
      .filter((s) => !s.revokedAt && Date.parse(s.expiresAt) > Date.now())
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        ip: s.ip ?? null,
        userAgent: s.userAgent ?? null,
      })),
  });
}

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);

  let body: { action?: string; id?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  if (body.action === 'revoke-all') {
    await revokeAllSessions(user.id);
    await recordAudit({ tenantId: user.tenantId, actorId: user.id, action: 'auth.sessions_revoked' });
    return NextResponse.json({ ok: true, signedOut: true });
  }

  if (body.action === 'revoke' && body.id) {
    const sessions = await listSessions(user.id);
    const match = sessions.find((s) => s.id === body.id);
    if (!match) return jsonError('Session not found.', 404);
    await getRepo().deleteSession(match.id);
    await recordAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: 'auth.session_revoked',
    });
    return NextResponse.json({ ok: true });
  }

  return jsonError('Unknown action');
}
