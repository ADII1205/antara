import type { Patient } from './types';
import { normalizeName } from './medicines';

// ---------------------------------------------------------------------------
// Generic substitution, priced.
//
// This is the most Indian feature in the product. Two patients on the same
// molecule can pay 4–8x different amounts depending only on the brand printed
// on the strip. Showing that number, next to the clinical cards, is what makes
// the app feel like it is on the patient's side rather than the pharmacy's.
//
// All figures are indicative monthly retail estimates, rounded, and labelled
// as such in the UI. Do not present these as quotes.
// ---------------------------------------------------------------------------

export type CostRow = {
  molecule: string;
  /** What a typical branded pack costs per month. */
  brandMonthly: number;
  /** The Jan Aushadhi / generic equivalent label. */
  genericLabel: string;
  genericMonthly: number;
  note?: string;
};

export const COST_ROWS: CostRow[] = [
  { molecule: 'Telmisartan', brandMonthly: 190, genericLabel: 'Telmisartan 40 (generic)', genericMonthly: 45 },
  { molecule: 'Metformin', brandMonthly: 95, genericLabel: 'Metformin 500 (generic)', genericMonthly: 25 },
  { molecule: 'Atorvastatin', brandMonthly: 145, genericLabel: 'Atorvastatin 10 (generic)', genericMonthly: 30 },
  { molecule: 'Aceclofenac', brandMonthly: 180, genericLabel: 'Aceclofenac 100 (generic)', genericMonthly: 60 },
  { molecule: 'Pantoprazole', brandMonthly: 130, genericLabel: 'Pantoprazole 40 (generic)', genericMonthly: 35 },
  { molecule: 'Losartan', brandMonthly: 165, genericLabel: 'Losartan 50 (generic)', genericMonthly: 40 },
  { molecule: 'Ramipril', brandMonthly: 140, genericLabel: 'Ramipril 5 (generic)', genericMonthly: 45 },
  { molecule: 'Warfarin', brandMonthly: 120, genericLabel: 'Warfarin 5 (generic)', genericMonthly: 50 },
  { molecule: 'Aspirin', brandMonthly: 35, genericLabel: 'Aspirin 75 (generic)', genericMonthly: 12 },
  { molecule: 'Metoprolol', brandMonthly: 110, genericLabel: 'Metoprolol 25 (generic)', genericMonthly: 30 },
  { molecule: 'Levothyroxine', brandMonthly: 105, genericLabel: 'Levothyroxine 50 mcg (generic)', genericMonthly: 25 },
  { molecule: 'Ferrous ascorbate', brandMonthly: 190, genericLabel: 'Ferrous ascorbate (generic)', genericMonthly: 70 },
  {
    molecule: 'Calcium carbonate + Vitamin D3',
    brandMonthly: 210,
    genericLabel: 'Calcium + vitamin D3 (generic)',
    genericMonthly: 80,
  },
  { molecule: 'Paracetamol', brandMonthly: 40, genericLabel: 'Paracetamol 650 (generic)', genericMonthly: 15 },
  { molecule: 'Glimepiride', brandMonthly: 90, genericLabel: 'Glimepiride 1 (generic)', genericMonthly: 25 },
  { molecule: 'Dapagliflozin', brandMonthly: 780, genericLabel: 'Dapagliflozin 10 (generic)', genericMonthly: 260, note: 'Patent-protected; savings are smaller than for older molecules.' },
  { molecule: 'Sitagliptin', brandMonthly: 640, genericLabel: 'Sitagliptin 100 (generic)', genericMonthly: 210, note: 'Patent-protected; savings are smaller than for older molecules.' },
];

const BY_MOLECULE = new Map(COST_ROWS.map((r) => [normalizeName(r.molecule), r]));

export type CostLine = {
  brand: string;
  molecule: string;
  brandMonthly: number;
  genericLabel: string;
  genericMonthly: number;
  note?: string;
};

export type CostPlan = {
  lines: CostLine[];
  totalBrand: number;
  totalGeneric: number;
  savings: number;
  savingsPct: number;
  /** Monthly spend that is pure duplication, e.g. the same molecule twice. */
  duplicateWaste: number;
  duplicateMolecules: string[];
  unpriced: string[];
  disclaimer: string;
};

export function buildCost(patient: Patient): CostPlan {
  const lines: CostLine[] = [];
  const unpriced: string[] = [];
  const counts = new Map<string, { molecule: string; monthly: number; n: number }>();

  for (const med of patient.medicines) {
    const row = BY_MOLECULE.get(normalizeName(med.molecule));
    if (!row) {
      unpriced.push(med.brand);
      continue;
    }
    lines.push({
      brand: med.brand,
      molecule: med.molecule,
      brandMonthly: row.brandMonthly,
      genericLabel: row.genericLabel,
      genericMonthly: row.genericMonthly,
      note: row.note,
    });
    const key = normalizeName(med.molecule);
    const prior = counts.get(key);
    counts.set(key, {
      molecule: med.molecule,
      monthly: row.brandMonthly,
      n: (prior?.n ?? 0) + 1,
    });
  }

  const totalBrand = lines.reduce((s, l) => s + l.brandMonthly, 0);
  const totalGeneric = lines.reduce((s, l) => s + l.genericMonthly, 0);

  let duplicateWaste = 0;
  const duplicateMolecules: string[] = [];
  for (const [, v] of counts) {
    if (v.n > 1) {
      duplicateWaste += v.monthly * (v.n - 1);
      duplicateMolecules.push(v.molecule);
    }
  }

  const savings = totalBrand - totalGeneric;

  return {
    lines,
    totalBrand,
    totalGeneric,
    savings,
    savingsPct: totalBrand === 0 ? 0 : (savings / totalBrand) * 100,
    duplicateWaste,
    duplicateMolecules,
    unpriced,
    disclaimer:
      'Indicative monthly retail estimates, rounded. Ask a pharmacist for the actual generic substitution — and never switch a narrow-therapeutic-index drug (warfarin, levothyroxine, antiepileptics) without your doctor agreeing.',
  };
}
