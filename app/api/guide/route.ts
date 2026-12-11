import { NextResponse } from 'next/server';
import { buildCost } from '@/lib/cost';
import { buildDiet } from '@/lib/diet';
import { answerGuide, type GuideTurn } from '@/lib/guide';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';
import { getDemoPatient, getPatient, getTenant } from '@/lib/store';
import type { Patient } from '@/lib/types';
import { getSessionUser } from '@/lib/auth';
import { canAccessPatient } from '@/lib/access';
import { entitlements } from '@/lib/plans';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';
import { getRepo } from '@/lib/db';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

type Body = { patientId?: string; question?: string; history?: GuideTurn[] };

export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`guide:${clientIp(req)}`, 60, 60_000).ok) return rateLimited(30);

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return jsonError('Invalid JSON body');
  }

  const patientId = String(body.patientId ?? '');
  const user = await getSessionUser();

  // The public demo stays usable without an account, but only for the three
  // synthetic fixtures. Any other patient id requires a session + access.
  let patient: Patient | null = null;
  let demo = false;
  if (!user) {
    patient = await getDemoPatient(patientId);
    demo = true;
    if (!patient) return jsonError('Sign in to use the guide on a real record.', 401);
  } else {
    patient = await getPatient(patientId);
    if (!patient) return jsonError('No such record', 404);
    if (!canAccessPatient(user, patient)) return jsonError('You do not have access to this record.', 403);
  }

  if (user && !demo) {
    const tenant = await getTenant(user.tenantId);
    if (tenant) {
      const ent = entitlements(tenant);
      const day = new Date().toISOString().slice(0, 10);
      const used = await getRepo().getUsage(tenant.id, 'guide', day);
      if (used >= ent.guidePerDay) {
        return NextResponse.json(
          {
            error: `The ${ent.plan.name} plan includes ${ent.guidePerDay} guide questions a day. Upgrade for more.`,
            upgrade: '/pricing',
          },
          { status: 429 }
        );
      }
      await getRepo().bumpUsage(tenant.id, 'guide', day);
    }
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

  if (user) {
    await recordAudit({
      tenantId: user.tenantId,
      actorId: user.id,
      patientId,
      action: 'guide.question',
      meta: { ms: Date.now() - started },
    });
  }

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
