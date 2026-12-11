import { describe, expect, it } from 'vitest';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { runEval } from '@/lib/eval';
import { DEMO_PATIENTS } from '@/data/demo/patients';

describe('rule engine', () => {
  it('ships exactly 24 clinical rules', () => {
    expect(CLINICAL_RULES).toHaveLength(24);
  });

  it('is deterministic for every demo record', () => {
    for (const patient of DEMO_PATIENTS) {
      const a = runRules(patient, CLINICAL_RULES);
      const b = runRules(patient, CLINICAL_RULES);
      expect(a.cards.map((c) => c.id)).toEqual(b.cards.map((c) => c.id));
      expect(a.fired).toBe(b.fired);
    }
  });

  it('every card has a question, a citation and finite evidence', () => {
    for (const patient of DEMO_PATIENTS) {
      const { cards } = runRules(patient, CLINICAL_RULES);
      for (const card of cards) {
        expect(card.question.trim().endsWith('?')).toBe(true);
        expect(card.citation.source.length).toBeGreaterThan(2);
        expect(card.citation.ref.length).toBeGreaterThan(2);
        expect(Number.isFinite(card.score)).toBe(true);
        expect(card.confidence).toBeGreaterThanOrEqual(0);
        expect(card.confidence).toBeLessThanOrEqual(1);
        expect(card.evidence.length).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the eval scorecard at full precision and recall', () => {
    const summary = runEval();
    expect(summary.macroPrecision).toBeGreaterThanOrEqual(1);
    expect(summary.macroRecall).toBeGreaterThanOrEqual(1);
  });

  it('fires the expected number of cards on the worked demo records', () => {
    const counts = DEMO_PATIENTS.map((p) => runRules(p, CLINICAL_RULES).cards.length);
    expect(counts).toEqual([8, 10, 5]);
  });
});
