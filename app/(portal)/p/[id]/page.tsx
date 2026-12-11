import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser, getSessionUser } from '@/lib/auth';
import { canAccessPatient } from '@/lib/access';
import { buildBundle } from '@/lib/bundle';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { getPatient, patientsForUser } from '@/lib/store';
import { PortalChrome } from '@/components/PortalChrome';
import { Workspace } from '@/components/Workspace';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return { title: 'Record' };
  const patient = await getPatient(id);
  if (!patient || !canAccessPatient(user, patient)) return { title: 'Record' };
  return { title: patient.name };
}

export default async function PatientWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/p/${id}`);
  const patient = await getPatient(id);
  if (!patient || !canAccessPatient(user, patient)) notFound();

  const bundle = await buildBundle(patient);
  const people = (await patientsForUser(user)).map((p) => ({
    id: p.id,
    name: p.name,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));

  return (
    <PortalChrome user={user} people={people} currentPatientId={id}>
      <Workspace initial={bundle} user={{ name: user.name, role: user.role }} />
    </PortalChrome>
  );
}
