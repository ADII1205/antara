import { notFound } from 'next/navigation';
import { getDemoPatient } from '@/lib/store';
import { buildBundle } from '@/lib/bundle';
import { Workspace } from '@/components/Workspace';

export const dynamic = 'force-dynamic';

export default async function DemoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const patient = await getDemoPatient(id);
  if (!patient) notFound();

  const bundle = await buildBundle(patient);
  return <Workspace initial={bundle} demo />;
}
