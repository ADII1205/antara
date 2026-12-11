import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { buildBundle } from '@/lib/bundle';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { getPatient, listPatients } from '@/lib/store';
import { PortalChrome } from '@/components/PortalChrome';
import { Workspace } from '@/components/Workspace';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const patient = getPatient(id);
  return { title: patient ? patient.name : 'Record' };
}

export default async function PatientWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/p/${id}`);
  const patient = getPatient(id);
  if (!patient) notFound();

  const [bundle] = await Promise.all([buildBundle(patient)]);
  const people = listPatients().map((p) => ({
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
