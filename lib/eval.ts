import type { Patient } from './types';
import { DEMO_PATIENTS } from '../data/demo/patients';
import { EXPECTED_BY_PATIENT } from '../data/demo/expected';
import { CLINICAL_RULES } from './rules';
import { runRules } from './rules/engine';

// ---------------------------------------------------------------------------
// The eval harness.
//
// Most hackathon projects demo the happy path and hope. We ship a scorecard
// page: for every demo patient, the set of rules we EXPECT to fire is declared
// up front, and the app reports precision/recall against it on every run.
//
// This does two things for you in the judging room:
//  1. It proves the rule engine is not just "whatever the LLM said today".
//  2. When you add a rule, a false positive shows up in red immediately.
// ---------------------------------------------------------------------------

export type EvalRow = {
  patientId: string;
  name: string;
  expected: string[];
  actual: string[];
  truePositives: string[];
  falsePositives: string[];
  falseNegatives: string[];
  precision: number;
  recall: number;
  ms: number;
};

export type EvalSummary = {
  rows: EvalRow[];
  macroPrecision: number;
  macroRecall: number;
  macroF1: number;
  totalExpected: number;
  totalActual: number;
  ruleCount: number;
  passed: boolean;
};

function ratio(num: number, den: number): number {
  return den === 0 ? 1 : num / den;
}

export function runEval(patients: Patient[] = DEMO_PATIENTS): EvalSummary {
  const rows: EvalRow[] = patients.map((p) => {
    const expected = EXPECTED_BY_PATIENT[p.id] ?? [];
    const run = runRules(p, CLINICAL_RULES);
    const actual = [...new Set(run.cards.map((c) => c.ruleId))];

    const tp = actual.filter((r) => expected.includes(r));
    const fp = actual.filter((r) => !expected.includes(r));
    const fn = expected.filter((r) => !actual.includes(r));

    return {
      patientId: p.id,
      name: p.name,
      expected,
      actual,
      truePositives: tp,
      falsePositives: fp,
      falseNegatives: fn,
      precision: ratio(tp.length, tp.length + fp.length),
      recall: ratio(tp.length, tp.length + fn.length),
      ms: run.ms,
    };
  });

  const macroPrecision =
    rows.reduce((s, r) => s + r.precision, 0) / Math.max(1, rows.length);
  const macroRecall =
    rows.reduce((s, r) => s + r.recall, 0) / Math.max(1, rows.length);
  const macroF1 =
    macroPrecision + macroRecall === 0
      ? 0
      : (2 * macroPrecision * macroRecall) / (macroPrecision + macroRecall);

  return {
    rows,
    macroPrecision,
    macroRecall,
    macroF1,
    totalExpected: rows.reduce((s, r) => s + r.expected.length, 0),
    totalActual: rows.reduce((s, r) => s + r.actual.length, 0),
    ruleCount: CLINICAL_RULES.length,
    passed: rows.every((r) => r.falsePositives.length === 0 && r.falseNegatives.length === 0),
  };
}
