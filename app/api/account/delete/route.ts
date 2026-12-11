import { NextResponse } from 'next/server';
import { getSessionUser, endSession } from '@/lib/auth';
import {
  deletePatient,
  deleteTenant,
  deleteUser,
  findUserById,
  getTenant,
  listUsers,
  patientsForUser,
  removeFromCareTeam,
} from '@/lib/store';
import { getRepo } from '@/lib/db';
import { verifyPassword } from '@/lib/password';
import { DEMO_TENANT_ID } from '@/lib/access';
import { recordAudit } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * Delete the account, its owned records, and any care-team links.
 * Records owned by someone else are left in place; only this account's access
 * is removed. Demo accounts cannot be deleted.
 */
export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`delete-account:${clientIp(req)}`, 5, 60 * 60_000).ok) return rateLimited(300);

  const sessionUser = await getSessionUser();
  if (!sessionUser) return jsonError('Sign in first.', 401);

  let body: { password?: string; confirm?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  if (body.confirm !== 'DELETE') return jsonError('Type DELETE to confirm.');
  if (sessionUser.tenantId === DEMO_TENANT_ID) {
    return jsonError('Demo accounts are shared and cannot be deleted.', 403);
  }

  const user = (await findUserById(sessionUser.id)) ?? sessionUser;
  const credential = await getRepo().getCredential(user.id);
  if (!credential || !(await verifyPassword(String(body.password ?? ''), credential.passwordHash))) {
    return jsonError('Password is not right.', 401);
  }

  const tenant = await getTenant(user.tenantId);
  const patients = await patientsForUser(user);

  for (const patient of patients) {
    if (patient.ownerId === user.id) {
      await deletePatient(patient.id);
    } else {
      await removeFromCareTeam(patient.id, user.id);
    }
  }

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    action: 'account.deleted',
    meta: { recordsDeleted: patients.filter((p) => p.ownerId === user.id).length },
  });

  await deleteUser(user.id);
  await endSession();

  if (tenant) {
    const remaining = await listUsers(tenant.id);
    if (remaining.length === 0) await deleteTenant(tenant.id);
  }

  return NextResponse.json({ ok: true, redirect: '/' });
}
