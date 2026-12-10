import type { LabCode } from './types';

// ---------------------------------------------------------------------------
// "What is this number?"
//
// The timeline tells a patient their eGFR fell. It does not tell them what an
// eGFR is. One tap closes that gap without leaving the page, which matters
// enormously for the audience this is built for.
//
// Written to be readable at a Class 8 level, not to impress a clinician.
// ---------------------------------------------------------------------------

export type GlossaryEntry = {
  what: string;
  why: string;
  moves: string;
};

export const GLOSSARY: Record<LabCode, GlossaryEntry> = {
  hba1c: {
    what: 'Your average blood sugar over the last three months, packed into one number.',
    why: 'It is the scorecard for diabetes control. Under 7% is the usual target for most adults.',
    moves: 'Food choices, activity, and medicine all move it — but slowly, so it is checked every 3–6 months.',
  },
  fbs: {
    what: 'Blood sugar after not eating for 8 hours.',
    why: 'A snapshot of your baseline. Over 126 mg/dL on two occasions usually means diabetes.',
    moves: 'Moves within hours of a meal or a missed dose — far more jumpy than HbA1c.',
  },
  creatinine: {
    what: 'A waste product your muscles make, cleared by your kidneys.',
    why: 'When the kidneys slow down, creatinine rises. It is the raw material for eGFR.',
    moves: 'Rises with dehydration, heavy exercise, and some medicines — including common painkillers.',
  },
  egfr: {
    what: 'An estimate of how much filtering your kidneys do each minute, as a percentage of normal.',
    why: 'Below 60 for three months is chronic kidney disease. Below 45 changes which medicine doses are safe.',
    moves: 'Falls with dehydration, high blood pressure, and drugs like NSAIDs. It is the number to watch over time.',
  },
  hemoglobin: {
    what: 'The red pigment that carries oxygen in your blood.',
    why: 'Low haemoglobin is anaemia — the reason for tiredness, breathlessness and looking pale.',
    moves: 'Low with iron deficiency, B12 deficiency, blood loss, or kidney disease.',
  },
  tsh: {
    what: 'The signal your brain sends to your thyroid gland.',
    why: 'A high TSH means your brain is shouting because the thyroid is under-delivering.',
    moves: 'Dose changes take 6–8 weeks to show. Iron and calcium taken close to the tablet block absorption.',
  },
  ldl: {
    what: 'The "bad" cholesterol that builds up inside artery walls.',
    why: 'With diabetes the usual target is below 70 mg/dL, not the 100 on the report.',
    moves: 'Statins lower it. Diet helps, but rarely enough on its own when you already have risk factors.',
  },
  b12: {
    what: 'A vitamin your nerves and blood cells need.',
    why: 'Low B12 causes numbness and tingling that gets mistaken for diabetic nerve damage.',
    moves: 'Long-term metformin is a common cause. It is cheap and easy to correct once found.',
  },
  potassium: {
    what: 'A mineral that keeps your heart beating in a regular rhythm.',
    why: 'Both too high and too low can disturb the heartbeat. Over 5.5 needs attention.',
    moves: 'Rises with kidney disease, ACE inhibitors, ARBs, and salt substitutes. Falls with some water tablets.',
  },
  sodium: {
    what: 'Salt balance in your blood.',
    why: 'It reflects hydration and how well your body handles water.',
    moves: 'Falls with too much water or diuretics; rises with dehydration.',
  },
  alt: {
    what: 'An enzyme that leaks out of liver cells when they are irritated.',
    why: 'A useful early signal of liver strain from medicines or fatty liver.',
    moves: 'Rises with alcohol, some antibiotics, and statins — usually mildly, and usually reversible.',
  },
};

export function explain(code: LabCode): GlossaryEntry {
  return GLOSSARY[code];
}
