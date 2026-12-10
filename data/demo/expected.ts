// ---------------------------------------------------------------------------
// Declared expectations, one line of truth per patient.
//
// The eval page compares this against what the engine actually fires. If you
// add a rule and it starts firing on a patient it should not, this file does
// not change and the scorecard turns a row red. That asymmetry is the point.
// ---------------------------------------------------------------------------

export const EXPECTED_BY_PATIENT: Record<string, string[]> = {
  meera: [
    'duplicate-molecule',
    'nsaid-egfr-decline',
    'egfr-declining',
    'metformin-b12',
    'ldl-above-target-dm',
    'polypharmacy',
    'overdue-monitoring',
    'symptom-dizziness-bp-drug',
  ],
  ravi: [
    'dual-raas-blockade',
    'acei-arb-hyperkalemia',
    'egfr-low',
    'anemia-low-hb',
    'warfarin-nsaid',
    'warfarin-antiplatelet',
    'polypharmacy',
    'ckd-high-potassium',
    'overdue-monitoring',
    'symptom-black-stool-bleeding',
  ],
  asha: [
    'levothyroxine-mineral-timing',
    'thyroid-tsh-high-on-levo',
    'anemia-low-hb',
    'overdue-monitoring',
    'symptom-fatigue-anemia',
  ],
};

/** Human-readable names, used on the scorecard so judges do not read rule ids. */
export const RULE_LABELS: Record<string, string> = {
  'duplicate-molecule': 'Therapeutic duplication',
  'duplicate-class': 'Same class, two molecules',
  'dual-raas-blockade': 'ACE inhibitor + ARB',
  'nsaid-egfr-decline': 'NSAID + falling eGFR',
  'egfr-declining': 'eGFR trending down',
  'egfr-low': 'Reduced kidney function',
  'acei-arb-hyperkalemia': 'High potassium on RAAS drug',
  'metformin-b12': 'Metformin + low B12',
  'metformin-egfr': 'Metformin vs kidney function',
  'levothyroxine-mineral-timing': 'Thyroid vs iron/calcium timing',
  'thyroid-tsh-high-on-levo': 'TSH high on treatment',
  'anemia-low-hb': 'Low haemoglobin',
  'warfarin-nsaid': 'Blood thinner + painkiller',
  'warfarin-antiplatelet': 'Two anticlotting drugs',
  'ldl-above-target-dm': 'LDL above diabetes target',
  polypharmacy: 'Five or more medicines',
  'ckd-high-potassium': 'CKD + high potassium',
  'overdue-monitoring': 'Overdue monitoring',
  'symptom-dizziness-bp-drug': 'Dizziness on BP drug',
  'symptom-black-stool-bleeding': 'Black stools on thinner/NSAID',
  'symptom-fatigue-anemia': 'Tiredness + low haemoglobin',
  'symptom-muscle-pain-statin': 'Muscle aches on statin',
  'symptom-swelling-ccb': 'Ankle swelling on CCB',
  'symptom-palpitations-hyperkalemia': 'Palpitations + high potassium',
};
