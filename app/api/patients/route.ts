import { NextResponse } from 'next/server';
import { listPatients } from '@/lib/store';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';

export const dynamic = 'force-dynamic';

export async function GET() {
  const patients = listPatients().map((p) => {
    const run = runRules(p, CLINICAL_RULES);
    const counts = { critical: 0, warning: 0, info: 0 };
    for (const c of run.cards) counts[c.severity] += 1;
    return {
      id: p.id,
      name: p.name,
      age: p.age,
      sex: p.sex,
      conditions: p.conditions,
      narrative: p.narrative,
      medicineCount: p.medicines.length,
      counts,
    };
  });
  return NextResponse.json({ patients });
}
