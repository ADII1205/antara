import { NextResponse } from 'next/server';
import { findUserByEmail } from '@/lib/store';
import { issueAuthToken, appUrl } from '@/lib/tokens';
import { sendMail } from '@/lib/email';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`forgot:${clientIp(req)}`, 6, 30 * 60_000).ok) return rateLimited(300);

  let body: { email?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) return jsonError('Enter your email address.');

  let preview: string | undefined;
  const user = await findUserByEmail(email);
  if (user && !user.disabledAt) {
    const raw = await issueAuthToken(user.id, 'reset', 30);
    const resetUrl = `${appUrl(req.headers.get('origin') ?? undefined)}/reset?token=${raw}`;
    const mail = await sendMail({
      to: email,
      subject: 'Reset your Antara password',
      text: `Someone asked to reset the Antara password for ${email}.\n\nSet a new password: ${resetUrl}\n\nThis link expires in 30 minutes. If this was not you, ignore the message.`,
    });
    if (mail.preview) preview = resetUrl;
    await recordAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      action: 'auth.reset_requested',
    });
  }

  // Same response whether or not the account exists.
  return NextResponse.json({
    ok: true,
    message: 'If that email has an account, a reset link is on its way.',
    resetUrl: preview,
  });
}
