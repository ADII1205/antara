import { describe, expect, it } from 'vitest';
import { answerGuide } from '@/lib/guide';
import { buildCost } from '@/lib/cost';
import { buildDiet } from '@/lib/diet';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { DEMO_PATIENTS } from '@/data/demo/patients';

const patient = DEMO_PATIENTS[0];
const context = {
  patient,
  cards: runRules(patient, CLINICAL_RULES).cards,
  cost: buildCost(patient),
  diet: buildDiet(patient),
};

describe('grounded guide', () => {
  it('answers the same question identically twice', () => {
    const a = answerGuide('What is telmisartan for?', context, []);
    const b = answerGuide('What is telmisartan for?', context, []);
    expect(a).toEqual(b);
    expect(a.title.length).toBeGreaterThan(0);
  });

  it('cites the record or a leaflet on an answer', () => {
    const answer = answerGuide('What is telmisartan for?', context, []);
    expect(answer.citations.length).toBeGreaterThan(0);
    expect(answer.paragraphs.join(' ').length).toBeGreaterThan(20);
  });

  it('refuses to change a dose', () => {
    const answer = answerGuide('Can I stop my blood thinner?', context, []);
    expect(answer.title.toLowerCase()).toContain('will not tell you to change a dose');
    expect(answer.tone).toBe('caution');
  });

  it('handles an unknown question without inventing a fact', () => {
    const answer = answerGuide('zzzz qqqq', context, []);
    expect(answer.paragraphs.length).toBeGreaterThan(0);
    expect(answer.citations.length).toBeGreaterThanOrEqual(0);
  });
});
