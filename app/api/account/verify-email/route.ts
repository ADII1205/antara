import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserById } from '@/lib/store';
import { issueAuthToken, appUrl } from '@/lib/tokens';
import { sendMail } from '@/lib/email';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`verify-send:${clientIp(req)}`, 5, 10 * 60_000).ok) return rateLimited(60);

  const sessionUser = await getSessionUser();
  if (!sessionUser) return jsonError('Sign in first.', 401);
  const user = (await findUserById(sessionUser.id)) ?? sessionUser;
  if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true });

  const raw = await issueAuthToken(user.id, 'verify', 24 * 60);
  const verifyUrl = `${appUrl(req.headers.get('origin') ?? undefined)}/verify?token=${raw}`;
  const mail = await sendMail({
    to: user.email,
    subject: 'Confirm your Antara email',
    text: `Confirm your email: ${verifyUrl}\n\nThis link expires in 24 hours.`,
  });

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    action: 'auth.verification_sent',
  });

  return NextResponse.json({
    ok: true,
    emailSent: mail.delivered,
    verifyUrl: mail.preview ? verifyUrl : undefined,
  });
}
