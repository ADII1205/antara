import type { SymptomCode } from './types';

// ---------------------------------------------------------------------------
// A controlled symptom vocabulary.
//
// Free text would need a language model to interpret, and the whole safety
// argument is that there isn't one in the clinical path. Seven codes cover the
// complaints that actually change a medication decision, and every one of them
// maps to at least one rule.
// ---------------------------------------------------------------------------

export type SymptomDef = {
  code: SymptomCode;
  label: string;
  hint: string;
};

export const SYMPTOMS: SymptomDef[] = [
  { code: 'dizziness', label: 'Dizziness', hint: 'Light-headed, especially on standing' },
  { code: 'swelling', label: 'Ankle swelling', hint: 'Socks leave marks, shoes feel tight' },
  { code: 'muscle-pain', label: 'Muscle aches', hint: 'Thighs or shoulders, like flu without the fever' },
  { code: 'black-stool', label: 'Black stools', hint: 'Tarry, dark, sticky' },
  { code: 'bruising', label: 'Easy bruising', hint: 'Bruises without remembering a knock' },
  { code: 'fatigue', label: 'Tiredness', hint: 'Exhausted by ordinary activity' },
  { code: 'palpitations', label: 'Palpitations', hint: 'Heart fluttering or racing' },
];

export const SYMPTOM_LABEL: Record<SymptomCode, string> = SYMPTOMS.reduce(
  (acc, s) => {
    acc[s.code] = s.label;
    return acc;
  },
  {} as Record<SymptomCode, string>
);

export function symptomLabel(code: SymptomCode): string {
  return SYMPTOM_LABEL[code] ?? code;
}
