import { NextResponse } from 'next/server';
import { buildCost } from '@/lib/cost';
import { buildDiet } from '@/lib/diet';
import { answerGuide, type GuideTurn } from '@/lib/guide';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';
import { getPatient } from '@/lib/store';

export const dynamic = 'force-dynamic';

type Body = { patientId?: string; question?: string; history?: GuideTurn[] };

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const patient = getPatient(String(body.patientId ?? ''));
  if (!patient) {
    return NextResponse.json({ error: 'No such record' }, { status: 404 });
  }

  const question = String(body.question ?? '').slice(0, 500);
  const history = Array.isArray(body.history)
    ? body.history
        .slice(-12)
        .filter((t): t is GuideTurn => !!t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string')
        .map((t) => ({ role: t.role, text: t.text.slice(0, 600) }))
    : [];

  const started = Date.now();
  const run = runRules(patient, CLINICAL_RULES);
  const answer = answerGuide(
    question,
    {
      patient,
      cards: run.cards,
      cost: buildCost(patient),
      diet: buildDiet(patient),
    },
    history
  );

  return NextResponse.json({
    answer,
    meta: {
      ms: Date.now() - started,
      cards: run.cards.length,
      grounded: true,
      version: 'antara-guide-v1',
    },
  });
}
