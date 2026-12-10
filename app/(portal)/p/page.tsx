import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { listPatients } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function PortalIndex() {
  const user = await requireUser('/p');
  if (user.patientId) redirect(`/p/${user.patientId}`);
  if (user.role === 'clinician') redirect('/clinic');
  const first = listPatients()[0];
  if (first) redirect(`/p/${first.id}`);
  redirect('/welcome?replay=1');
}
