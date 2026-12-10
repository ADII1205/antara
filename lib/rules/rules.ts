import type { DrugClass, Evidence, LabCode, Medicine, Symptom } from '../types';
import { LAB_DEFS, flagFor, formatLab, projectThreshold } from '../units';
import { formatMonthYear } from '../clock';
import { symptomLabel } from '../symptoms';
import type { Rule, RuleContext, RuleDraft } from './engine';

// ---------------------------------------------------------------------------
// The clinical rule set.
//
// Every rule cites the guideline it encodes. Every rule asks a QUESTION; none
// of them tells the patient what to do. That constraint is not squeamishness,
// it is the reason this can ship: we generate the agenda for a clinician
// visit, we do not replace the clinician.
//
// Add rules here. That is the whole extension model.
// ---------------------------------------------------------------------------

const pct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;

function medEvidence(m: Medicine): Evidence {
  return {
    kind: 'med',
    label: m.brand,
    value: `${m.molecule} ${m.strength} · ${m.form} · since ${m.startedOn}${
      m.prescriber ? ` · ${m.prescriber}` : ''
    }`,
  };
}

/**
 * Brand names in India often already carry the dose ("Telma 40"). Appending the
 * strength again produces "Telma 40 40 mg", which reads like a bug in a demo.
 */
function brandLabel(m: Medicine): string {
  if (!m.strength) return m.brand;
  const digits = m.strength.replace(/[^0-9.]/g, '');
  if (digits && m.brand.includes(digits)) return m.brand;
  return `${m.brand} ${m.strength}`;
}

function labEvidence(code: LabCode, value: number, date: string): Evidence {
  const def = LAB_DEFS[code];
  const flag = flagFor(code, value);
  return {
    kind: 'lab',
    label: `${def.display} (${date})`,
    value: `${formatLab(code, value)} ${def.unit}${
      flag === 'normal' ? '' : ` · ${flag.toUpperCase()}`
    }`,
  };
}

function trendEvidence(code: LabCode, ctx: RuleContext): Evidence | null {
  const t = ctx.trend(code);
  if (!t) return null;
  const def = LAB_DEFS[code];
  return {
    kind: 'trend',
    label: `${def.display} trend`,
    value: `${formatLab(code, t.from.value)} → ${formatLab(code, t.to.value)} ${
      def.unit
    } (${pct(t.pct)} over ${Math.max(1, Math.round(t.weeks))} weeks)`,
  };
}

function symptomEvidence(s: Symptom): Evidence {
  return {
    kind: 'symptom',
    label: symptomLabel(s.code),
    value: `since ${s.since}${s.note ? ` · ${s.note}` : ''}`,
  };
}

function projectionEvidence(ctx: RuleContext, threshold: number): Evidence | null {
  const proj = projectThreshold(ctx.series('egfr'), threshold, ctx.today);
  if (!proj) return null;
  const months = Math.max(0, proj.months);
  const when =
    months < 1
      ? 'within the month'
      : months < 2
        ? 'in about a month'
        : `in about ${Math.round(months)} months`;
  return {
    kind: 'trend',
    label: 'At this rate',
    value: `eGFR is projected to reach ${threshold} ${when} (around ${formatMonthYear(
      proj.date
    )}), if nothing changes`,
  };
}

const CITE = {
  duplicate: {
    source: 'WHO High 5s / ISMP',
    ref: 'Medication reconciliation — therapeutic duplication is a top-3 preventable harm',
    url: 'https://www.ismp.org/recommendations/medication-reconciliation',
  },
  renal: {
    source: 'KDIGO 2024 CKD Guideline',
    ref: 'Avoid nephrotoxins; NSAIDs accelerate eGFR loss in CKD',
    url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
  },
  egfr: {
    source: 'KDIGO 2024 CKD Guideline',
    ref: 'eGFR decline >5 mL/min/1.73m²/yr prompts review of cause',
    url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
  },
  potassium: {
    source: 'KDIGO / ESC',
    ref: 'RAAS blockade with K⁺ >5.5 mmol/L requires dose review',
    url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
  },
  metformin: {
    source: 'ADA Standards of Care 2025',
    ref: 'Metformin lowers B12; periodic measurement advised on long-term use',
    url: 'https://diabetesjournals.org/care/issue/48/Supplement_1',
  },
  metforminRenal: {
    source: 'US FDA label / ADA 2025',
    ref: 'Metformin contraindicated at eGFR <30; reduce at 30–45',
    url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2017/020357s031,021202s021lbl.pdf',
  },
  levo: {
    source: 'ATA / British National Formulary',
    ref: 'Levothyroxine absorbs poorly with iron and calcium; separate by 4 hours',
    url: 'https://www.thyroid.org/thyroid-hormone-treatment/',
  },
  thyroid: {
    source: 'American Thyroid Association',
    ref: 'TSH above range on treatment implies under-replacement or poor adherence',
    url: 'https://www.thyroid.org/thyroid-hormone-treatment/',
  },
  anemia: {
    source: 'WHO anaemia thresholds / NICE NG24',
    ref: 'Low haemoglobin requires an iron-study-driven cause, not empirical iron',
    url: 'https://www.nice.org.uk/guidance/ng24',
  },
  bleed: {
    source: 'BNF / ACC-AHA',
    ref: 'Warfarin + NSAID markedly raises GI bleeding risk',
    url: 'https://www.nice.org.uk/guidance/ng158',
  },
  bleed2: {
    source: 'ACC/AHA',
    ref: 'Triple antithrombotic therapy raises bleeding; review indication and duration',
    url: 'https://www.acc.org/latest-in-cardiology',
  },
  lipids: {
    source: 'ADA Standards of Care 2025 / ACC-AHA',
    ref: 'LDL target <70 mg/dL in established diabetes with additional risk',
    url: 'https://diabetesjournals.org/care/issue/48/Supplement_1',
  },
  poly: {
    source: 'WHO / STOPP-START',
    ref: '≥5 regular medicines warrants a structured deprescribing review',
    url: 'https://www.who.int/publications/i/item/9789241564706',
  },
  raas: {
    source: 'KDIGO / NICE NG203',
    ref: 'Combined ACE inhibitor + ARB (dual RAAS blockade) is not recommended',
    url: 'https://www.nice.org.uk/guidance/ng203',
  },
  monitoring: {
    source: 'ADA Standards of Care 2025 / KDIGO',
    ref: 'HbA1c every 3–6 months; renal panel and potassium every 6–12 months on RAAS therapy',
    url: 'https://diabetesjournals.org/care/issue/48/Supplement_1',
  },
  orthostatic: {
    source: 'NICE / ESC hypertension guidance',
    ref: 'Postural dizziness on antihypertensives: check lying and standing blood pressure',
    url: 'https://www.nice.org.uk/guidance/ng136',
  },
  giBleed: {
    source: 'NICE CG141 / ACG',
    ref: 'Black stools on anticoagulant or NSAID therapy is a suspected GI bleed — same-day assessment',
    url: 'https://www.nice.org.uk/guidance/cg141',
  },
  statinMuscle: {
    source: 'AHA/ACC cholesterol guideline',
    ref: 'Muscle symptoms on a statin warrant a CK level and a review of dose or molecule',
    url: 'https://www.acc.org/latest-in-cardiology',
  },
  ccbEdema: {
    source: 'BNF / ESC',
    ref: 'Dihydropyridine calcium-channel blockers commonly cause dose-dependent ankle oedema',
    url: 'https://www.nice.org.uk/guidance/ng136',
  },
  palpitations: {
    source: 'KDIGO / ESC',
    ref: 'Hyperkalaemia can cause palpitations and arrhythmia; K⁺ >5.5 needs urgent review',
    url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
  },
} as const;

export const CLINICAL_RULES: Rule[] = [
  // 1 ---------------------------------------------------------------------
  {
    id: 'duplicate-molecule',
    name: 'Therapeutic duplication',
    category: 'duplication',
    rationale:
      'Two or more brands dispense the same molecule, so the patient is double-dosing without knowing it.',
    evaluate: (ctx) => {
      const groups = new Map<string, Medicine[]>();
      for (const m of ctx.meds) {
        const key = m.molecule.toLowerCase().replace(/\s+/g, ' ').trim();
        groups.set(key, [...(groups.get(key) ?? []), m]);
      }
      const drafts: RuleDraft[] = [];
      for (const [, meds] of groups) {
        const labels = [...new Set(meds.map(brandLabel))];
        if (labels.length < 2) continue;
        const display = meds[0].molecule;
        drafts.push({
          title: 'Same medicine under two brand names',
          insight: `You are taking ${display} twice — as ${labels
            .slice(0, -1)
            .join(', ')} and as ${labels[labels.length - 1]}. That is a double dose.`,
          question: `Two of my prescriptions are the same medicine (${labels.join(
            ', '
          )}). Should one of them be stopped?`,
          severity: 'critical',
          confidence: 0.98,
          evidence: meds.map(medEvidence),
          citation: CITE.duplicate,
          discriminator: display.toLowerCase().replace(/\s+/g, '-'),
        });
      }
      return drafts.length ? drafts : null;
    },
  },

  // 2 ---------------------------------------------------------------------
  {
    id: 'duplicate-class',
    name: 'Same drug class, two molecules',
    category: 'duplication',
    rationale:
      'Two different molecules from the same class are additive, e.g. two NSAIDs or two statins.',
    evaluate: (ctx) => {
      // Supplements and simple analgesics are legitimately combined; exclude
      // them so the card stays credible.
      const exclude: DrugClass[] = ['supplement', 'analgesic', 'other'];
      const byClass = new Map<DrugClass, Medicine[]>();
      for (const m of ctx.meds) {
        if (exclude.includes(m.drugClass)) continue;
        byClass.set(m.drugClass, [...(byClass.get(m.drugClass) ?? []), m]);
      }
      const drafts: RuleDraft[] = [];
      for (const [cls, meds] of byClass) {
        const molecules = [...new Set(meds.map((m) => m.molecule.toLowerCase()))];
        if (molecules.length < 2) continue;
        drafts.push({
          title: `Two ${cls} medicines at once`,
          insight: `You are on two different ${cls} drugs (${meds
            .map((m) => m.brand)
            .join(', ')}). Their effects add up.`,
          question: `I am on ${meds
            .map((m) => `${m.brand} (${m.molecule})`)
            .join(' and ')} — both are ${cls} drugs. Is one of them redundant?`,
          severity: 'warning',
          confidence: 0.9,
          evidence: meds.map(medEvidence),
          citation: CITE.duplicate,
          discriminator: cls,
        });
      }
      return drafts.length ? drafts : null;
    },
  },

  // 3 ---------------------------------------------------------------------
  {
    id: 'dual-raas-blockade',
    name: 'ACE inhibitor + ARB together',
    category: 'interaction',
    rationale:
      'Dual RAAS blockade adds hyperkalaemia and AKI risk without outcome benefit.',
    evaluate: (ctx) => {
      const acei = ctx.byClass('acei');
      const arb = ctx.byClass('arb');
      if (!acei.length || !arb.length) return null;
      return {
        title: 'Two blood-pressure drugs from the same family',
        insight: `You are on an ACE inhibitor (${acei
          .map((m) => m.brand)
          .join(', ')}) and an ARB (${arb.map((m) => m.brand).join(', ')}). Guidelines advise against using both together.`,
        question:
          'I take both an ACE inhibitor and an ARB. Is that intentional, and can we simplify to one?',
        severity: 'critical',
        confidence: 0.95,
        evidence: [...acei, ...arb].map(medEvidence),
        citation: CITE.raas,
      };
    },
  },

  // 4 ---------------------------------------------------------------------
  {
    id: 'nsaid-egfr-decline',
    name: 'NSAID started, kidney function fell',
    category: 'interaction',
    rationale:
      'A temporal link between starting an NSAID and an eGFR fall points to drug-induced nephrotoxicity.',
    evaluate: (ctx) => {
      const nsaids = ctx.byClass('nsaid');
      if (!nsaids.length) return null;
      const t = ctx.trend('egfr');
      if (!t) return null;
      const declining = t.pct <= -10;
      const lowNow = t.to.value < 60;
      if (!declining && !lowNow) return null;

      const started = [...nsaids].sort((a, b) => a.startedOn.localeCompare(b.startedOn))[0];
      const severity = t.pct <= -15 || t.to.value < 45 ? 'critical' : 'warning';
      const ev: Evidence[] = [];
      const te = trendEvidence('egfr', ctx);
      if (te) ev.push(te);
      ev.push(labEvidence('creatinine', ctx.value('creatinine') ?? 0, t.to.date));
      ev.push(...nsaids.map(medEvidence));
      const proj = projectionEvidence(ctx, 45);
      if (proj) ev.push(proj);

      return {
        title: 'Kidney function dropped after starting a painkiller',
        insight: `Your kidney function fell ${Math.abs(t.pct).toFixed(
          0
        )}% between ${t.from.date} and ${t.to.date}, and you started ${started.brand} (${
          started.molecule
        }) on ${started.startedOn}. This class of painkiller stresses the kidney.`,
        question: `My eGFR went from ${Math.round(t.from.value)} to ${Math.round(
          t.to.value
        )} after I started ${started.brand}. Should I stop it, and should we recheck my kidneys?`,
        severity,
        confidence: 0.88,
        evidence: ev,
        citation: CITE.renal,
      };
    },
  },

  // 5 ---------------------------------------------------------------------
  {
    id: 'egfr-declining',
    name: 'eGFR falling over time',
    category: 'trend',
    rationale: 'A >10% fall, or a rapid annualised fall, in eGFR needs a cause.',
    evaluate: (ctx) => {
      const t = ctx.trend('egfr');
      if (!t) return null;
      if (t.pct > -10 && t.annualisedPct > -10) return null;
      const evidence: Evidence[] = [];
      const te = trendEvidence('egfr', ctx);
      if (te) evidence.push(te);
      const proj = projectionEvidence(ctx, 45);
      if (proj) evidence.push(proj);
      return {
        title: 'Kidney function is trending down',
        insight: `Your eGFR moved from ${Math.round(t.from.value)} to ${Math.round(
          t.to.value
        )} between ${t.from.date} and ${t.to.date}.`,
        question: `My eGFR is falling (${Math.round(t.from.value)} → ${Math.round(
          t.to.value
        )}). What is causing it, and what should we monitor next?`,
        severity: t.pct <= -20 ? 'warning' : 'info',
        confidence: 0.9,
        evidence,
        citation: CITE.egfr,
      };
    },
  },

  // 6 ---------------------------------------------------------------------
  {
    id: 'egfr-low',
    name: 'Reduced kidney function',
    category: 'monitoring',
    rationale: 'eGFR <45 (G3b) changes drug dosing and needs dietary review.',
    evaluate: (ctx) => {
      const e = ctx.latest('egfr');
      if (!e || e.value >= 45) return null;
      return {
        title: 'Kidney function is in the reduced range',
        insight: `Your latest eGFR is ${Math.round(
          e.value
        )} mL/min/1.73m² (${e.date}). Several common medicines need dose adjustment below 45.`,
        question: `My eGFR is ${Math.round(
          e.value
        )}. Do any of my current medicine doses need adjusting for my kidneys?`,
        severity: 'info',
        confidence: 0.92,
        evidence: [labEvidence('egfr', e.value, e.date)],
        citation: CITE.egfr,
      };
    },
  },

  // 7 ---------------------------------------------------------------------
  {
    id: 'acei-arb-hyperkalemia',
    name: 'High potassium on a RAAS drug',
    category: 'dose-safety',
    rationale: 'ACEi/ARB raise potassium; K⁺ >5.5 with these drugs is actionable.',
    evaluate: (ctx) => {
      const k = ctx.latest('potassium');
      if (!k || k.value <= 5.5) return null;
      const raas = [...ctx.byClass('acei'), ...ctx.byClass('arb')];
      if (!raas.length) return null;
      return {
        title: 'Potassium is high while on a kidney-affecting BP drug',
        insight: `Your potassium is ${formatLab('potassium', k.value)} mmol/L (${
          k.date
        }) and you take ${raas.map((m) => m.brand).join(', ')}. These drugs raise potassium, and high potassium can affect the heart rhythm.`,
        question: `My potassium is ${formatLab(
          'potassium',
          k.value
        )} while I take ${raas[0].brand}. Should we adjust it or check an ECG?`,
        severity: 'critical',
        confidence: 0.95,
        evidence: [labEvidence('potassium', k.value, k.date), ...raas.map(medEvidence)],
        citation: CITE.potassium,
      };
    },
  },

  // 8 ---------------------------------------------------------------------
  {
    id: 'metformin-b12',
    name: 'Long-term metformin and low B12',
    category: 'monitoring',
    rationale:
      'Metformin reduces B12 absorption; low B12 causes neuropathy that gets misread as diabetic nerve damage.',
    evaluate: (ctx) => {
      const met = ctx.byClass('biguanide');
      if (!met.length) return null;
      const b12 = ctx.latest('b12');
      if (!b12) return null;
      const def = LAB_DEFS.b12;
      if (b12.value >= def.refLow) return null;
      return {
        title: 'Vitamin B12 is low while you take metformin',
        insight: `Your vitamin B12 is ${formatLab('b12', b12.value)} pg/mL (${
          b12.date
        }), below the reference range. Metformin, which you take, is a known cause — and low B12 can mimic diabetic nerve symptoms.`,
        question: `My B12 is ${formatLab(
          'b12',
          b12.value
        )} on metformin. Should I be supplemented, and should we recheck in a few months?`,
        severity: 'warning',
        confidence: 0.93,
        evidence: [labEvidence('b12', b12.value, b12.date), ...met.map(medEvidence)],
        citation: CITE.metformin,
      };
    },
  },

  // 9 ---------------------------------------------------------------------
  {
    id: 'metformin-egfr',
    name: 'Metformin dose vs kidney function',
    category: 'dose-safety',
    rationale: 'Metformin accumulates below eGFR 45 and is contraindicated below 30.',
    evaluate: (ctx) => {
      const met = ctx.byClass('biguanide');
      if (!met.length) return null;
      const e = ctx.latest('egfr');
      if (!e || e.value >= 45) return null;
      return {
        title: 'Metformin needs a kidney check',
        insight: `Your eGFR is ${Math.round(e.value)} (${
          e.date
        }). Metformin should be reduced below 45 and stopped below 30.`,
        question: `My eGFR is ${Math.round(
          e.value
        )} and I take ${met[0].brand}. Is my metformin dose still safe?`,
        severity: e.value < 30 ? 'critical' : 'warning',
        confidence: 0.94,
        evidence: [labEvidence('egfr', e.value, e.date), ...met.map(medEvidence)],
        citation: CITE.metforminRenal,
      };
    },
  },

  // 10 --------------------------------------------------------------------
  {
    id: 'levothyroxine-mineral-timing',
    name: 'Thyroid tablet taken with iron or calcium',
    category: 'interaction',
    rationale:
      'Iron and calcium bind levothyroxine in the gut; a 4-hour gap restores absorption.',
    evaluate: (ctx) => {
      const levo = ctx.byClass('thyroid');
      if (!levo.length) return null;
      const minerals = ctx.meds.filter((m) => {
        const mol = m.molecule.toLowerCase();
        return mol.includes('ferrous') || mol.includes('iron') || mol.includes('calcium');
      });
      if (!minerals.length) return null;
      return {
        title: 'Your thyroid tablet and your mineral tablets cancel each other',
        insight: `${levo[0].brand} (levothyroxine) binds to iron and calcium in the gut. Taken close together, part of the thyroid dose is wasted.`,
        question: `I take ${levo[0].brand} with ${minerals
          .map((m) => m.brand)
          .join(' and ')}. Can we move them at least 4 hours apart?`,
        severity: 'warning',
        confidence: 0.96,
        evidence: [...levo, ...minerals].map(medEvidence),
        citation: CITE.levo,
      };
    },
  },

  // 11 --------------------------------------------------------------------
  {
    id: 'thyroid-tsh-high-on-levo',
    name: 'TSH still high on treatment',
    category: 'monitoring',
    rationale: 'TSH above range on levothyroxine means under-replacement, poor adherence, or interference.',
    evaluate: (ctx) => {
      const levo = ctx.byClass('thyroid');
      if (!levo.length) return null;
      const tsh = ctx.latest('tsh');
      if (!tsh) return null;
      const def = LAB_DEFS.tsh;
      if (tsh.value <= def.refHigh) return null;
      return {
        title: 'Your thyroid is still under-treated',
        insight: `Your TSH is ${formatLab('tsh', tsh.value)} mIU/L (${
          tsh.date
        }) — above range despite ${levo[0].brand}. That usually means the dose is too low, or absorption is being blocked.`,
        question: `My TSH is still ${formatLab(
          'tsh',
          tsh.value
        )} on ${levo[0].brand}. Should the dose go up, and could anything I take with it be blocking absorption?`,
        severity: 'warning',
        confidence: 0.91,
        evidence: [labEvidence('tsh', tsh.value, tsh.date), ...levo.map(medEvidence)],
        citation: CITE.thyroid,
      };
    },
  },

  // 12 --------------------------------------------------------------------
  {
    id: 'anemia-low-hb',
    name: 'Low haemoglobin',
    category: 'monitoring',
    rationale: 'Anaemia needs a cause (iron, B12, blood loss, CKD), not just iron tablets.',
    evaluate: (ctx) => {
      const hb = ctx.latest('hemoglobin');
      if (!hb) return null;
      const cut = ctx.sex === 'F' ? 12 : 13;
      if (hb.value >= cut) return null;
      const onIron = ctx.meds.some((m) => /ferrous|iron/i.test(m.molecule));
      return {
        title: onIron ? 'Haemoglobin is still low despite iron' : 'Haemoglobin is low',
        insight: `Your haemoglobin is ${formatLab('hemoglobin', hb.value)} g/dL (${
          hb.date
        }), below the ${cut} g/dL threshold for your sex.${
          onIron ? ' You are already on iron, so the cause needs a second look.' : ''
        }`,
        question: onIron
          ? `My haemoglobin is still ${formatLab(
              'hemoglobin',
              hb.value
            )} even though I take iron. Should we check ferritin, B12 and look for blood loss?`
          : `My haemoglobin is ${formatLab(
              'hemoglobin',
              hb.value
            )}. Should we check iron studies before starting iron tablets?`,
        severity: 'warning',
        confidence: 0.9,
        evidence: [
          labEvidence('hemoglobin', hb.value, hb.date),
          ...ctx.meds.filter((m) => /ferrous|iron/i.test(m.molecule)).map(medEvidence),
        ],
        citation: CITE.anemia,
      };
    },
  },

  // 13 --------------------------------------------------------------------
  {
    id: 'warfarin-nsaid',
    name: 'Blood thinner plus a painkiller',
    category: 'interaction',
    rationale: 'Warfarin with an NSAID multiplies GI bleeding risk.',
    evaluate: (ctx) => {
      const ac = ctx.byClass('anticoagulant');
      const nsaids = ctx.byClass('nsaid');
      if (!ac.length || !nsaids.length) return null;
      return {
        title: 'A blood thinner and a painkiller together',
        insight: `You take ${ac[0].brand} (a blood thinner) and ${nsaids
          .map((m) => m.brand)
          .join(', ')} (a painkiller). Together they sharply raise the risk of stomach bleeding.`,
        question: `I take ${ac[0].brand} and ${nsaids[0].brand} together. Is there a safer painkiller for me?`,
        severity: 'critical',
        confidence: 0.96,
        evidence: [...ac, ...nsaids].map(medEvidence),
        citation: CITE.bleed,
      };
    },
  },

  // 14 --------------------------------------------------------------------
  {
    id: 'warfarin-antiplatelet',
    name: 'Two anticlotting drugs together',
    category: 'interaction',
    rationale: 'Anticoagulant + antiplatelet is sometimes correct, but always needs an explicit indication.',
    evaluate: (ctx) => {
      const ac = ctx.byClass('anticoagulant');
      const ap = ctx.byClass('antiplatelet');
      if (!ac.length || !ap.length) return null;
      return {
        title: 'Two different anticlotting medicines',
        insight: `You take ${ac[0].brand} and ${ap[0].brand} — two anticlotting drugs with different mechanisms.`,
        question: `I take both ${ac[0].brand} and ${ap[0].brand}. Is that combination still needed, and for how long?`,
        severity: 'warning',
        confidence: 0.9,
        evidence: [...ac, ...ap].map(medEvidence),
        citation: CITE.bleed2,
      };
    },
  },

  // 15 --------------------------------------------------------------------
  {
    id: 'ldl-above-target-dm',
    name: 'LDL above the diabetes target',
    category: 'monitoring',
    rationale: 'In diabetes with added risk, LDL should be under 70 mg/dL.',
    evaluate: (ctx) => {
      if (!ctx.hasCondition('t2dm')) return null;
      const ldl = ctx.latest('ldl');
      if (!ldl || ldl.value <= 70) return null;
      return {
        title: 'Cholesterol is above your target',
        insight: `Your LDL is ${formatLab('ldl', ldl.value)} mg/dL (${
          ldl.date
        }). With diabetes the usual target is below 70 mg/dL.`,
        question: `My LDL is ${formatLab(
          'ldl',
          ldl.value
        )} with diabetes. Am I on the right cholesterol dose to get below 70?`,
        severity: 'warning',
        confidence: 0.88,
        evidence: [labEvidence('ldl', ldl.value, ldl.date)],
        citation: CITE.lipids,
      };
    },
  },

  // 16 --------------------------------------------------------------------
  {
    id: 'polypharmacy',
    name: 'Five or more regular medicines',
    category: 'access',
    rationale: 'Each added medicine raises interaction and adherence risk; a review is worthwhile.',
    evaluate: (ctx) => {
      if (ctx.meds.length < 5) return null;
      const classes = [...new Set(ctx.meds.map((m) => m.drugClass))];
      return {
        title: 'Your medicine list is long enough to deserve a review',
        insight: `You take ${ctx.meds.length} regular medicines across ${classes.length} drug classes. That is the point where a structured review prevents the most harm.`,
        question: `I take ${ctx.meds.length} regular medicines. Can we do a full review and see what can be safely stopped?`,
        severity: 'info',
        confidence: 0.99,
        evidence: ctx.meds.map(medEvidence),
        citation: CITE.poly,
      };
    },
  },

  // 17 --------------------------------------------------------------------
  {
    id: 'ckd-high-potassium',
    name: 'Reduced kidneys plus high potassium',
    category: 'dose-safety',
    rationale: 'In CKD, potassium clearance falls first; diet and drugs must adapt.',
    evaluate: (ctx) => {
      const e = ctx.latest('egfr');
      const k = ctx.latest('potassium');
      if (!e || !k) return null;
      if (e.value >= 60 || k.value <= 5.0) return null;
      return {
        title: 'Potassium is rising as kidney function falls',
        insight: `Your eGFR is ${Math.round(e.value)} and your potassium is ${formatLab(
          'potassium',
          k.value
        )} mmol/L. With reduced kidney function, potassium builds up and the diet has to change.`,
        question: `My potassium is ${formatLab(
          'potassium',
          k.value
        )} with an eGFR of ${Math.round(
          e.value
        )}. Should we review my diet and my medicines for potassium?`,
        severity: 'warning',
        confidence: 0.92,
        evidence: [
          labEvidence('egfr', e.value, e.date),
          labEvidence('potassium', k.value, k.date),
        ],
        citation: CITE.potassium,
      };
    },
  },

  // 18 --------------------------------------------------------------------
  {
    id: 'overdue-monitoring',
    name: 'Monitoring intervals have lapsed',
    category: 'care-gap',
    rationale:
      'Between visits, the thing that silently fails is the surveillance schedule, not the prescription.',
    evaluate: (ctx) => {
      const checks: { code: LabCode; months: number; label: string }[] = [];
      const diabetes = ctx.hasCondition('t2dm');
      const onMetformin = ctx.byClass('biguanide').length > 0;
      const onRaas = ctx.byClass('acei').length + ctx.byClass('arb').length > 0;
      const onLevo = ctx.byClass('thyroid').length > 0;
      const onStatin = ctx.byClass('statin').length > 0;
      const egfr = ctx.value('egfr');
      const ckd = ctx.hasCondition('ckd') || (egfr !== null && egfr < 60);

      if (diabetes) checks.push({ code: 'hba1c', months: 6, label: 'HbA1c' });
      if (ckd || onRaas || onMetformin) {
        checks.push({ code: 'egfr', months: 6, label: 'Kidney function (eGFR)' });
      }
      if (onRaas) checks.push({ code: 'potassium', months: 6, label: 'Potassium' });
      if (onLevo) checks.push({ code: 'tsh', months: 6, label: 'TSH' });
      if (diabetes || onStatin) {
        checks.push({ code: 'ldl', months: 12, label: 'Cholesterol (LDL)' });
      }
      if (onMetformin) checks.push({ code: 'b12', months: 12, label: 'Vitamin B12' });

      const overdue = checks
        .map((c) => ({ ...c, age: ctx.monthsSinceLab(c.code) }))
        .filter((c) => c.age === null || c.age >= c.months);

      if (!overdue.length) return null;

      const describe = (m: number | null): string =>
        m === null
          ? 'never recorded'
          : m < 1
            ? 'done within the month'
            : `last done ${Math.round(m)} months ago`;

      return {
        title:
          overdue.length > 1
            ? `${overdue.length} routine checks are overdue`
            : 'A routine check is overdue',
        insight: `${overdue
          .map((c) => `${c.label} — ${describe(c.age)}`)
          .join('; ')}. These are the tests that catch a slow drift while it is still reversible.`,
        question:
          overdue.length === 1
            ? `My ${overdue[0].label} check is overdue. When should I repeat it, and when is the next one due after that?`
            : `My ${overdue
                .map((c) => c.label)
                .join(', ')} checks are overdue. Which should I repeat now, and when is the next one due after that?`,
        severity: overdue.length >= 2 ? 'warning' : 'info',
        confidence: 0.86,
        evidence: overdue.map<Evidence>((c) => ({
          kind: 'lab',
          label: c.label,
          value: `${describe(c.age)} · target every ${c.months} months`,
        })),
        citation: CITE.monitoring,
      };
    },
  },

  // 19 --------------------------------------------------------------------
  {
    id: 'symptom-dizziness-bp-drug',
    name: 'Dizziness on a blood-pressure medicine',
    category: 'symptom',
    rationale:
      'Postural dizziness after starting an antihypertensive suggests over-treatment. Check lying and standing BP.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('dizziness');
      if (!s) return null;
      const bp = [
        ...ctx.byClass('acei'),
        ...ctx.byClass('arb'),
        ...ctx.byClass('diuretic'),
        ...ctx.byClass('beta-blocker'),
        ...ctx.byClass('ccb'),
      ];
      if (!bp.length) return null;
      return {
        title: 'Dizziness while on blood-pressure medicines',
        insight: `You noted dizziness from ${s.since}, and you take ${bp
          .map((b) => b.brand)
          .join(', ')}. Light-headedness on standing can mean the dose is dropping your pressure too far.`,
        question: `I have been dizzy since ${s.since} on ${bp[0].brand}. Can we check my blood pressure lying and standing, and review the dose?`,
        severity: 'warning',
        confidence: 0.85,
        evidence: [symptomEvidence(s), ...bp.map(medEvidence)],
        citation: CITE.orthostatic,
      };
    },
  },

  // 20 --------------------------------------------------------------------
  {
    id: 'symptom-black-stool-bleeding',
    name: 'Black stools on an anticlotting or painkiller drug',
    category: 'symptom',
    rationale:
      'Melena is digested blood. With an NSAID, anticoagulant or antiplatelet on board it is a suspected GI bleed.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('black-stool');
      if (!s) return null;
      const bleeders = [
        ...ctx.byClass('nsaid'),
        ...ctx.byClass('anticoagulant'),
        ...ctx.byClass('antiplatelet'),
      ];
      if (!bleeders.length) return null;
      return {
        title: 'Black stools are not something to wait on',
        insight: `You have had black, tarry stools since ${s.since} while taking ${bleeders
          .map((b) => b.brand)
          .join(', ')}. That is digested blood until proven otherwise.`,
        question: `I have had black stools since ${s.since} and I take ${bleeders[0].brand}. Should I be seen today and have my haemoglobin checked?`,
        severity: 'critical',
        confidence: 0.94,
        evidence: [symptomEvidence(s), ...bleeders.map(medEvidence)],
        citation: CITE.giBleed,
      };
    },
  },

  // 21 --------------------------------------------------------------------
  {
    id: 'symptom-fatigue-anemia',
    name: 'Tiredness with low haemoglobin',
    category: 'symptom',
    rationale: 'Fatigue plus a low haemoglobin is one syndrome with one cause to find.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('fatigue');
      const hb = ctx.latest('hemoglobin');
      if (!s || !hb) return null;
      const cut = ctx.sex === 'F' ? 12 : 13;
      if (hb.value >= cut) return null;
      return {
        title: 'The tiredness and the low haemoglobin are the same story',
        insight: `You reported tiredness since ${s.since}, and your haemoglobin is ${formatLab(
          'hemoglobin',
          hb.value
        )} g/dL (${hb.date}). That is anaemia, and anaemia is a symptom with a cause, not a diagnosis.`,
        question: `I am tired all the time and my haemoglobin is ${formatLab(
          'hemoglobin',
          hb.value
        )}. What is causing the anaemia, and what should we test first?`,
        severity: 'warning',
        confidence: 0.89,
        evidence: [symptomEvidence(s), labEvidence('hemoglobin', hb.value, hb.date)],
        citation: CITE.anemia,
      };
    },
  },

  // 22 --------------------------------------------------------------------
  {
    id: 'symptom-muscle-pain-statin',
    name: 'Muscle aches on a statin',
    category: 'symptom',
    rationale:
      'Statin-associated muscle symptoms are common and reversible; a CK level distinguishes the benign from the dangerous.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('muscle-pain');
      if (!s) return null;
      const statins = ctx.byClass('statin');
      if (!statins.length) return null;
      return {
        title: 'Muscle aches that started on a statin',
        insight: `You noted muscle aches from ${s.since}, and you take ${statins
          .map((m) => m.brand)
          .join(', ')}. Most statin aches are harmless and reversible — but they should be checked, not endured.`,
        question: `I have had muscle aches since ${s.since} on ${statins[0].brand}. Should we check my CK level or try a different statin?`,
        severity: 'warning',
        confidence: 0.84,
        evidence: [symptomEvidence(s), ...statins.map(medEvidence)],
        citation: CITE.statinMuscle,
      };
    },
  },

  // 23 --------------------------------------------------------------------
  {
    id: 'symptom-swelling-ccb',
    name: 'Ankle swelling on a calcium-channel blocker',
    category: 'symptom',
    rationale:
      'Dihydropyridine CCBs cause dose-dependent peripheral oedema; it is a side effect, not heart failure.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('swelling');
      if (!s) return null;
      const ccb = ctx.byClass('ccb');
      if (!ccb.length) return null;
      return {
        title: 'Ankle swelling is a known effect of this BP tablet',
        insight: `You noted ankle swelling from ${s.since}, and you take ${ccb
          .map((m) => m.brand)
          .join(', ')}. This class commonly causes fluid to pool at the ankles.`,
        question: `My ankles have been swelling since ${s.since} on ${ccb[0].brand}. Is this the tablet, and can we adjust it rather than add a water tablet?`,
        severity: 'warning',
        confidence: 0.86,
        evidence: [symptomEvidence(s), ...ccb.map(medEvidence)],
        citation: CITE.ccbEdema,
      };
    },
  },

  // 24 --------------------------------------------------------------------
  {
    id: 'symptom-palpitations-hyperkalemia',
    name: 'Palpitations with high potassium',
    category: 'symptom',
    rationale:
      'Hyperkalaemia is arrhythmogenic. Palpitations plus K⁺ >5.5 is a same-day ECG question.',
    evaluate: (ctx) => {
      const s = ctx.hasSymptom('palpitations');
      const k = ctx.latest('potassium');
      if (!s || !k || k.value <= 5.5) return null;
      return {
        title: 'Palpitations with a high potassium',
        insight: `You reported palpitations since ${s.since}, and your potassium is ${formatLab(
          'potassium',
          k.value
        )} mmol/L. High potassium can disturb the heart rhythm, and it is one of the few things worth checking the same day.`,
        question: `I have had palpitations since ${s.since} and my potassium is ${formatLab(
          'potassium',
          k.value
        )}. Should I have an ECG today?`,
        severity: 'critical',
        confidence: 0.92,
        evidence: [symptomEvidence(s), labEvidence('potassium', k.value, k.date)],
        citation: CITE.palpitations,
      };
    },
  },
];
