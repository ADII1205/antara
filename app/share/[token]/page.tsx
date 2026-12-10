import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { resolveShare } from '@/lib/share';
import { getPatient } from '@/lib/store';
import { buildBundle } from '@/lib/bundle';
import { SharedView } from '@/components/SharedView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Antara — shared visit summary',
  robots: { index: false, follow: false },
};

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const record = resolveShare(token);
  if (!record) notFound();

  const patient = getPatient(record.patientId);
  if (!patient) notFound();

  const bundle = await buildBundle(patient);
  return <SharedView bundle={bundle} />;
}
