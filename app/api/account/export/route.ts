import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserById, getTenant, patientsForUser } from '@/lib/store';
import { recordAudit } from '@/lib/audit';
import { jsonError } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** Download everything Antara holds for this account, as JSON. */
export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return jsonError('Sign in first.', 401);
  const user = (await findUserById(sessionUser.id)) ?? sessionUser;
  const tenant = await getTenant(user.tenantId);
  const patients = await patientsForUser(user);

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    action: 'account.exported',
    meta: { records: patients.length },
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    product: 'Antara',
    note: 'Clinical flags are produced by deterministic rules; this export contains the source record, not a diagnosis.',
    account: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    },
    tenant: tenant
      ? {
          id: tenant.id,
          name: tenant.name,
          plan: tenant.plan,
          planStatus: tenant.planStatus,
          createdAt: tenant.createdAt,
        }
      : null,
    patients,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="antara-export-${user.id}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
