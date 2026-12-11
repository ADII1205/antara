import { NextResponse } from 'next/server';
import { getPatient } from '@/lib/store';
import { getSessionUser } from '@/lib/auth';
import { canAccessPatient } from '@/lib/access';
import { createShare } from '@/lib/share';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** POST { patientId } -> { token, path, expiresAt } */
export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`share:${clientIp(req)}`, 20, 10 * 60_000).ok) return rateLimited(60);

  const user = await getSessionUser();
  if (!user) return jsonError('Sign in first.', 401);

  let patientId = '';
  try {
    const body = (await req.json()) as { patientId?: string };
    patientId = String(body.patientId ?? '').trim();
  } catch {
    return jsonError('Invalid JSON body');
  }

  const patient = await getPatient(patientId);
  if (!patient) return jsonError('Unknown patient', 404);
  if (!canAccessPatient(user, patient)) return jsonError('You do not have access to this record.', 403);

  const share = await createShare({
    patientId: patient.id,
    tenantId: patient.tenantId,
    createdBy: user.id,
  });

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    patientId: patient.id,
    action: 'share.created',
    meta: { expiresAt: share.record.expiresAt },
  });

  return NextResponse.json({
    token: share.token,
    path: share.path,
    expiresAt: share.record.expiresAt,
  });
}
