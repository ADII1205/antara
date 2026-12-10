import type { DrugClass } from './types';

// ---------------------------------------------------------------------------
// A deliberately small, hand-curated Indian brand table.
//
// Why hand-curated and not an API: the single most impactful thing this app
// does is recognise that "Telma 40" and "Telmisartan 40" are the same molecule
// from two different prescriptions. Public drug databases are good at
// molecules and bad at the Indian brand layer, so we curate the ~50 brands
// that actually show up in an Indian medicine drawer. Swap this for
// RxNav/openFDA in production and keep the same interface.
//
// In the pitch this is a strength: "we found the clinical signal, not the
// biggest dataset."
// ---------------------------------------------------------------------------

export type MedRow = {
  brand: string;
  molecule: string;
  strength: string;
  form: string;
  drugClass: DrugClass;
};

export const MEDICINE_DB: MedRow[] = [
  // --- ARBs ---------------------------------------------------------------
  { brand: 'Telma', molecule: 'Telmisartan', strength: '40 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Telmisartan', molecule: 'Telmisartan', strength: '40 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Telsartan', molecule: 'Telmisartan', strength: '40 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Telmikind', molecule: 'Telmisartan', strength: '40 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Losar', molecule: 'Losartan', strength: '50 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Olmesar', molecule: 'Olmesartan', strength: '20 mg', form: 'tablet', drugClass: 'arb' },
  { brand: 'Telma-H', molecule: 'Telmisartan + Hydrochlorothiazide', strength: '40/12.5 mg', form: 'tablet', drugClass: 'arb' },

  // --- ACE inhibitors -----------------------------------------------------
  { brand: 'Cardace', molecule: 'Ramipril', strength: '5 mg', form: 'tablet', drugClass: 'acei' },
  { brand: 'Ramic', molecule: 'Ramipril', strength: '5 mg', form: 'tablet', drugClass: 'acei' },
  { brand: 'Envas', molecule: 'Enalapril', strength: '5 mg', form: 'tablet', drugClass: 'acei' },

  // --- Calcium channel blockers ------------------------------------------
  { brand: 'Amlopres', molecule: 'Amlodipine', strength: '5 mg', form: 'tablet', drugClass: 'ccb' },
  { brand: 'Stamlo', molecule: 'Amlodipine', strength: '5 mg', form: 'tablet', drugClass: 'ccb' },
  { brand: 'Cilacar', molecule: 'Cilnidipine', strength: '10 mg', form: 'tablet', drugClass: 'ccb' },

  // --- Beta blockers ------------------------------------------------------
  { brand: 'Metolar', molecule: 'Metoprolol', strength: '25 mg', form: 'tablet', drugClass: 'beta-blocker' },
  { brand: 'Aten', molecule: 'Atenolol', strength: '50 mg', form: 'tablet', drugClass: 'beta-blocker' },

  // --- Diuretics ----------------------------------------------------------
  { brand: 'Aquazide', molecule: 'Hydrochlorothiazide', strength: '12.5 mg', form: 'tablet', drugClass: 'diuretic' },
  { brand: 'Lasix', molecule: 'Furosemide', strength: '40 mg', form: 'tablet', drugClass: 'diuretic' },
  { brand: 'Dytor', molecule: 'Torsemide', strength: '10 mg', form: 'tablet', drugClass: 'diuretic' },

  // --- Diabetes -----------------------------------------------------------
  { brand: 'Glycomet', molecule: 'Metformin', strength: '500 mg', form: 'tablet', drugClass: 'biguanide' },
  { brand: 'Gluconorm', molecule: 'Metformin', strength: '500 mg', form: 'tablet', drugClass: 'biguanide' },
  { brand: 'Obimet', molecule: 'Metformin', strength: '500 mg', form: 'tablet', drugClass: 'biguanide' },
  { brand: 'Carbophage', molecule: 'Metformin', strength: '500 mg', form: 'tablet', drugClass: 'biguanide' },
  { brand: 'Amaryl', molecule: 'Glimepiride', strength: '1 mg', form: 'tablet', drugClass: 'sulfonylurea' },
  { brand: 'Glimy', molecule: 'Glimepiride', strength: '1 mg', form: 'tablet', drugClass: 'sulfonylurea' },
  { brand: 'Glycomet GP', molecule: 'Glimepiride + Metformin', strength: '1/500 mg', form: 'tablet', drugClass: 'sulfonylurea' },
  { brand: 'Januvia', molecule: 'Sitagliptin', strength: '100 mg', form: 'tablet', drugClass: 'dpp4' },
  { brand: 'Tenelia', molecule: 'Teneligliptin', strength: '20 mg', form: 'tablet', drugClass: 'dpp4' },
  { brand: 'Forxiga', molecule: 'Dapagliflozin', strength: '10 mg', form: 'tablet', drugClass: 'sglt2' },
  { brand: 'Dapa', molecule: 'Dapagliflozin', strength: '10 mg', form: 'tablet', drugClass: 'sglt2' },
  { brand: 'Jardiance', molecule: 'Empagliflozin', strength: '10 mg', form: 'tablet', drugClass: 'sglt2' },
  { brand: 'Lantus', molecule: 'Insulin glargine', strength: '100 IU/mL', form: 'injection', drugClass: 'insulin' },
  { brand: 'Basalog', molecule: 'Insulin glargine', strength: '100 IU/mL', form: 'injection', drugClass: 'insulin' },

  // --- Lipids -------------------------------------------------------------
  { brand: 'Atorva', molecule: 'Atorvastatin', strength: '10 mg', form: 'tablet', drugClass: 'statin' },
  { brand: 'Storvas', molecule: 'Atorvastatin', strength: '10 mg', form: 'tablet', drugClass: 'statin' },
  { brand: 'Lipitor', molecule: 'Atorvastatin', strength: '10 mg', form: 'tablet', drugClass: 'statin' },
  { brand: 'Rosuvas', molecule: 'Rosuvastatin', strength: '10 mg', form: 'tablet', drugClass: 'statin' },
  { brand: 'Crestor', molecule: 'Rosuvastatin', strength: '10 mg', form: 'tablet', drugClass: 'statin' },

  // --- Pain / inflammation ------------------------------------------------
  { brand: 'Zerodol', molecule: 'Aceclofenac', strength: '100 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Brufen', molecule: 'Ibuprofen', strength: '400 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Voveran', molecule: 'Diclofenac', strength: '50 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Dynapar', molecule: 'Diclofenac', strength: '50 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Naprosyn', molecule: 'Naproxen', strength: '250 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Combiflam', molecule: 'Ibuprofen + Paracetamol', strength: '400/325 mg', form: 'tablet', drugClass: 'nsaid' },
  { brand: 'Dolo', molecule: 'Paracetamol', strength: '650 mg', form: 'tablet', drugClass: 'analgesic' },
  { brand: 'Crocin', molecule: 'Paracetamol', strength: '500 mg', form: 'tablet', drugClass: 'analgesic' },

  // --- Gut ----------------------------------------------------------------
  { brand: 'Pan', molecule: 'Pantoprazole', strength: '40 mg', form: 'tablet', drugClass: 'ppi' },
  { brand: 'Pantop', molecule: 'Pantoprazole', strength: '40 mg', form: 'tablet', drugClass: 'ppi' },
  { brand: 'Omez', molecule: 'Omeprazole', strength: '20 mg', form: 'capsule', drugClass: 'ppi' },
  { brand: 'Razo', molecule: 'Rabeprazole', strength: '20 mg', form: 'tablet', drugClass: 'ppi' },

  // --- Clotting -----------------------------------------------------------
  { brand: 'Ecosprin', molecule: 'Aspirin', strength: '75 mg', form: 'tablet', drugClass: 'antiplatelet' },
  { brand: 'Clopilet', molecule: 'Clopidogrel', strength: '75 mg', form: 'tablet', drugClass: 'antiplatelet' },
  { brand: 'Warf', molecule: 'Warfarin', strength: '5 mg', form: 'tablet', drugClass: 'anticoagulant' },
  { brand: 'Acitrom', molecule: 'Acenocoumarol', strength: '2 mg', form: 'tablet', drugClass: 'anticoagulant' },

  // --- Thyroid ------------------------------------------------------------
  { brand: 'Thyronorm', molecule: 'Levothyroxine', strength: '50 mcg', form: 'tablet', drugClass: 'thyroid' },
  { brand: 'Eltroxin', molecule: 'Levothyroxine', strength: '50 mcg', form: 'tablet', drugClass: 'thyroid' },

  // --- Supplements --------------------------------------------------------
  { brand: 'Orofer XT', molecule: 'Ferrous ascorbate', strength: '100 mg', form: 'tablet', drugClass: 'supplement' },
  { brand: 'Autrin', molecule: 'Ferrous ascorbate', strength: '100 mg', form: 'tablet', drugClass: 'supplement' },
  { brand: 'Shelcal', molecule: 'Calcium carbonate + Vitamin D3', strength: '500 mg', form: 'tablet', drugClass: 'supplement' },
  { brand: 'Calcimax', molecule: 'Calcium carbonate + Vitamin D3', strength: '500 mg', form: 'tablet', drugClass: 'supplement' },
  { brand: 'Nurokind', molecule: 'Methylcobalamin', strength: '500 mcg', form: 'tablet', drugClass: 'supplement' },
  { brand: 'Uprise D3', molecule: 'Cholecalciferol', strength: '60000 IU', form: 'sachet', drugClass: 'supplement' },

  // --- Cardiac ------------------------------------------------------------
  { brand: 'Sorbitrate', molecule: 'Nitroglycerin', strength: '0.5 mg', form: 'tablet', drugClass: 'other' },
];

export type MedMatch = {
  row: MedRow;
  confidence: number;
  matchedOn: 'brand' | 'molecule' | 'fuzzy';
};

export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Resolve a noisy OCR string ("TELMA -40 TAB", "telmlsartan 40") to a brand row.
 * Ordered from most to least certain so an exact brand never loses to a fuzzy
 * hit on a different drug.
 */
export function matchMedicines(query: string, limit = 4): MedMatch[] {
  const q = normalizeName(query);
  if (q.length < 3) return [];

  const scored: MedMatch[] = [];

  for (const row of MEDICINE_DB) {
    const brand = normalizeName(row.brand);
    const molecule = normalizeName(row.molecule);

    if (brand === q) {
      scored.push({ row, confidence: 0.99, matchedOn: 'brand' });
      continue;
    }
    if (q.includes(brand) && brand.length >= 4) {
      scored.push({ row, confidence: 0.94, matchedOn: 'brand' });
      continue;
    }
    if (brand.length >= 4 && brand.includes(q)) {
      scored.push({ row, confidence: 0.86, matchedOn: 'brand' });
      continue;
    }
    if (molecule === q) {
      scored.push({ row, confidence: 0.95, matchedOn: 'molecule' });
      continue;
    }
    if (q.includes(molecule) && molecule.length >= 4) {
      scored.push({ row, confidence: 0.9, matchedOn: 'molecule' });
      continue;
    }

    const d = levenshtein(q, brand);
    if (d <= 2 && brand.length >= 5) {
      scored.push({ row, confidence: 0.72, matchedOn: 'fuzzy' });
      continue;
    }
    const dm = levenshtein(q, molecule);
    if (dm <= 2 && molecule.length >= 6) {
      scored.push({ row, confidence: 0.7, matchedOn: 'fuzzy' });
    }
  }

  // Deduplicate by brand, keep the best confidence per brand.
  const byBrand = new Map<string, MedMatch>();
  for (const m of scored) {
    const key = normalizeName(m.row.brand);
    const existing = byBrand.get(key);
    if (!existing || existing.confidence < m.confidence) byBrand.set(key, m);
  }

  return [...byBrand.values()]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}

/** Convenience for rules that just want "is any medicine of this class here". */
export function isClass(rowClass: DrugClass, classes: DrugClass[]): boolean {
  return classes.includes(rowClass);
}
