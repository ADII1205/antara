import type { Patient, RiskCard } from './types';
import { runRules } from './rules/engine';
import { CLINICAL_RULES } from './rules';
import { buildDiet, type DietPlan } from './diet';
import { analyzePatientImaging, type ImagingResult } from './imaging';
import { buildCost, type CostPlan } from './cost';

export const RULES_VERSION = 'antara-rules-v2';

export type PatientBundle = {
  patient: Patient;
  cards: RiskCard[];
  diet: DietPlan;
  imaging: ImagingResult[];
  cost: CostPlan;
  meta: {
    rulesRun: number;
    fired: number;
    ms: number;
    version: string;
    trace: { ruleId: string; name: string; category: string; fired: boolean }[];
  };
};

export async function buildBundle(patient: Patient): Promise<PatientBundle> {
  const run = runRules(patient, CLINICAL_RULES);
  const imaging = await analyzePatientImaging(patient.imaging);
  const diet = buildDiet(patient);
  const cost = buildCost(patient);

  return {
    patient,
    cards: run.cards,
    diet,
    imaging,
    cost,
    meta: {
      rulesRun: run.rulesRun,
      fired: run.fired,
      ms: run.ms,
      version: RULES_VERSION,
      trace: run.trace,
    },
  };
}
