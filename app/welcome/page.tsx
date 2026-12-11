import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { patientsForUser } from '@/lib/store';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';
import { Onboarding, type PersonSummary } from '@/components/Onboarding';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Welcome' };

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ replay?: string }>;
}) {
  const user = await requireUser('/welcome');
  const { replay } = await searchParams;

  if (user.onboarded && replay !== '1') {
    redirect(
      user.role === 'clinician' && !user.patientId
        ? '/clinic'
        : user.patientId
          ? `/p/${user.patientId}`
          : '/clinic'
    );
  }

  const people: PersonSummary[] = (await patientsForUser(user)).map((p) => ({
    id: p.id,
    name: p.name,
    age: p.age,
    sex: p.sex,
    conditions: p.conditions,
    medicines: p.medicines.length,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));

  return <Onboarding userName={user.name} initialRole={user.role} people={people} />;
}
