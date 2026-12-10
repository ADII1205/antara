import type {
  Citation,
  Condition,
  DrugClass,
  Evidence,
  LabCode,
  LabEntry,
  Medicine,
  Patient,
  RiskCard,
  Severity,
  Sex,
  Symptom,
  Urgency,
} from '../types';
import { computeTrend, type Trend } from '../units';
import { DEMO_TODAY, monthsSince } from '../clock';

// ---------------------------------------------------------------------------
// A tiny, typed rule engine.
//
// A rule is a pure function from (patient + derived context) to zero or more
// findings. It has no side effects, no I/O, no model call. That is why we can
// unit-test it, show its reasoning, and let a clinician audit it line by line.
//
// This is the part of the product that is actually defensible. The OCR, the
// camera, the chart are commodity. An auditable clinical reasoning layer with
// provenance is not.
// ---------------------------------------------------------------------------

export type RuleCategory =
  | 'duplication'
  | 'interaction'
  | 'trend'
  | 'dose-safety'
  | 'monitoring'
  | 'symptom'
  | 'care-gap'
  | 'access';

export type RuleDraft = {
  title: string;
  insight: string;
  question: string;
  severity: Severity;
  confidence: number;
  evidence: Evidence[];
  citation: Citation;
  /** Distinguishes multiple cards from the same rule (e.g. per molecule). */
  discriminator?: string;
};

export type RuleContext = {
  patient: Patient;
  age: number;
  sex: Sex;
  meds: Medicine[];
  classes: DrugClass[];
  symptoms: Symptom[];
  /** The pinned "today" that interval rules are measured against. */
  today: string;
  /** Ascending by date. Always returns a new array. */
  series: (code: LabCode) => LabEntry[];
  latest: (code: LabCode) => LabEntry | null;
  value: (code: LabCode) => number | null;
  trend: (code: LabCode) => Trend | null;
  /** Months since the most recent reading, or null if never measured. */
  monthsSinceLab: (code: LabCode) => number | null;
  byClass: (c: DrugClass) => Medicine[];
  hasCondition: (c: Condition) => boolean;
  hasSymptom: (code: Symptom['code']) => Symptom | null;
};

export type Rule = {
  id: string;
  name: string;
  category: RuleCategory;
  /** One line a clinician would recognise. Shown in the eval scorecard. */
  rationale: string;
  evaluate: (ctx: RuleContext) => RuleDraft | RuleDraft[] | null;
};

const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 100,
  warning: 60,
  info: 25,
};

/** Severity is clinical; urgency is what the person should actually do. */
export function urgencyFor(severity: Severity): Urgency {
  if (severity === 'critical') return 'now';
  if (severity === 'warning') return 'soon';
  return 'routine';
}

export function buildContext(patient: Patient): RuleContext {
  const sortedSeries = (code: LabCode): LabEntry[] => {
    const s = patient.labs.find((l) => l.code === code);
    if (!s) return [];
    return [...s.entries].sort((a, b) => a.date.localeCompare(b.date));
  };

  const latest = (code: LabCode): LabEntry | null => {
    const s = sortedSeries(code);
    return s.length ? s[s.length - 1] : null;
  };

  return {
    patient,
    age: patient.age,
    sex: patient.sex,
    meds: patient.medicines,
    classes: patient.medicines.map((m) => m.drugClass),
    symptoms: patient.symptoms,
    today: DEMO_TODAY,
    series: sortedSeries,
    latest,
    value: (code) => latest(code)?.value ?? null,
    trend: (code) => computeTrend(sortedSeries(code)),
    monthsSinceLab: (code) => {
      const e = latest(code);
      return e ? monthsSince(e.date) : null;
    },
    byClass: (c) => patient.medicines.filter((m) => m.drugClass === c),
    hasCondition: (c) => patient.conditions.includes(c),
    hasSymptom: (code) => patient.symptoms.find((s) => s.code === code) ?? null,
  };
}

export type RuleRun = {
  cards: RiskCard[];
  rulesRun: number;
  fired: number;
  ms: number;
  /** Every rule that ran, in order, with whether it fired. Powers /eval. */
  trace: { ruleId: string; name: string; category: RuleCategory; fired: boolean }[];
};

export function runRules(patient: Patient, rules: Rule[]): RuleRun {
  const t0 = Date.now();
  const ctx = buildContext(patient);

  const cards: RiskCard[] = [];
  const trace: RuleRun['trace'] = [];

  for (const rule of rules) {
    let out: RuleDraft | RuleDraft[] | null = null;
    try {
      out = rule.evaluate(ctx);
    } catch (err) {
      // A broken rule must never take down the whole panel. In a hackathon
      // this is the difference between "one card is missing" and "demo over".
      console.error(`[antara] rule ${rule.id} threw`, err);
      out = null;
    }
    const drafts = out ? (Array.isArray(out) ? out : [out]) : [];
    trace.push({
      ruleId: rule.id,
      name: rule.name,
      category: rule.category,
      fired: drafts.length > 0,
    });
    for (const draft of drafts) {
      cards.push({
        ...draft,
        ruleId: rule.id,
        id: `${rule.id}:${draft.discriminator ?? 'default'}`,
        urgency: urgencyFor(draft.severity),
        score: SEVERITY_WEIGHT[draft.severity] * draft.confidence,
      });
    }
  }

  // Deduplicate on card id (a rule that returns the same discriminator twice).
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });

  unique.sort((a, b) => b.score - a.score);

  return {
    cards: unique,
    rulesRun: rules.length,
    fired: unique.length,
    ms: Date.now() - t0,
    trace,
  };
}
