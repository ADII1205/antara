import type { LabCode, LabEntry, Sex } from './types';

export type LabDef = {
  code: LabCode;
  display: string;
  unit: string;
  refLow: number;
  refHigh: number;
  decimals: number;
  loinc: string;
  /** factor to convert a value given in this unit INTO the canonical unit */
  conversions: Record<string, number>;
};

/**
 * Canonical table. Reference ranges are adult, sex-agnostic defaults; rules that
 * care about sex (haemoglobin) re-derive their own cut-off.
 *
 * `conversions` keys are lowercased and whitespace-stripped, e.g. "mmol/l".
 */
export const LAB_DEFS: Record<LabCode, LabDef> = {
  hba1c: {
    code: 'hba1c',
    display: 'HbA1c',
    unit: '%',
    refLow: 4,
    refHigh: 5.6,
    decimals: 1,
    loinc: '4548-4',
    conversions: { '%': 1 },
  },
  fbs: {
    code: 'fbs',
    display: 'Fasting glucose',
    unit: 'mg/dL',
    refLow: 70,
    refHigh: 100,
    decimals: 0,
    loinc: '1558-6',
    conversions: { 'mg/dl': 1, 'mmol/l': 18.0182 },
  },
  creatinine: {
    code: 'creatinine',
    display: 'Creatinine',
    unit: 'mg/dL',
    refLow: 0.6,
    refHigh: 1.2,
    decimals: 2,
    loinc: '2160-0',
    conversions: { 'mg/dl': 1, 'µmol/l': 0.0113, 'umol/l': 0.0113 },
  },
  egfr: {
    code: 'egfr',
    display: 'eGFR',
    unit: 'mL/min/1.73m²',
    refLow: 90,
    refHigh: 120,
    decimals: 0,
    loinc: '33914-3',
    conversions: {
      'ml/min/1.73m2': 1,
      'ml/min/1.73m²': 1,
      'ml/min/1.73m': 1,
      'ml/min': 1,
      'ml/min/1.73': 1,
    },
  },
  hemoglobin: {
    code: 'hemoglobin',
    display: 'Haemoglobin',
    unit: 'g/dL',
    refLow: 12,
    refHigh: 15,
    decimals: 1,
    loinc: '718-7',
    conversions: { 'g/dl': 1, 'g/l': 0.1 },
  },
  tsh: {
    code: 'tsh',
    display: 'TSH',
    unit: 'mIU/L',
    refLow: 0.4,
    refHigh: 4,
    decimals: 2,
    loinc: '3016-3',
    conversions: { 'miu/l': 1, 'µiu/ml': 1, 'uiu/ml': 1 },
  },
  ldl: {
    code: 'ldl',
    display: 'LDL cholesterol',
    unit: 'mg/dL',
    refLow: 0,
    refHigh: 100,
    decimals: 0,
    loinc: '13457-7',
    conversions: { 'mg/dl': 1, 'mmol/l': 38.67 },
  },
  b12: {
    code: 'b12',
    display: 'Vitamin B12',
    unit: 'pg/mL',
    refLow: 211,
    refHigh: 911,
    decimals: 0,
    loinc: '2132-9',
    conversions: { 'pg/ml': 1, 'pmol/l': 0.738 },
  },
  potassium: {
    code: 'potassium',
    display: 'Potassium',
    unit: 'mmol/L',
    refLow: 3.5,
    refHigh: 5.1,
    decimals: 2,
    loinc: '2823-3',
    conversions: { 'mmol/l': 1, 'meq/l': 1 },
  },
  sodium: {
    code: 'sodium',
    display: 'Sodium',
    unit: 'mmol/L',
    refLow: 135,
    refHigh: 145,
    decimals: 0,
    loinc: '2951-2',
    conversions: { 'mmol/l': 1, 'meq/l': 1 },
  },
  alt: {
    code: 'alt',
    display: 'ALT (SGPT)',
    unit: 'U/L',
    refLow: 7,
    refHigh: 35,
    decimals: 0,
    loinc: '1742-6',
    conversions: { 'u/l': 1 },
  },
};

function unitKey(unit: string): string {
  return unit
    .toLowerCase()
    .replace(/[μ\u00b5]/g, 'µ')
    .replace(/\s+/g, '');
}

/** Guard against a unit we don't recognise silently becoming a wrong number. */
export type Normalized = {
  value: number;
  unit: string;
  converted: boolean;
  warning?: string;
};

export function toCanonical(code: LabCode, value: number, unitText: string): Normalized {
  const def = LAB_DEFS[code];
  if (!unitText) return { value, unit: def.unit, converted: false };
  const key = unitKey(unitText);
  const factor = def.conversions[key];
  if (factor !== undefined) {
    return { value: value * factor, unit: def.unit, converted: factor !== 1 };
  }
  // Unknown unit. Keep the number but flag it loudly so it never silently
  // poisons a trend or a threshold check.
  return {
    value,
    unit: def.unit,
    converted: false,
    warning: `Unrecognised unit "${unitText}" for ${def.display}; assumed ${def.unit}`,
  };
}

export type LabFlag = 'low' | 'normal' | 'high';

export function flagFor(code: LabCode, value: number): LabFlag {
  const def = LAB_DEFS[code];
  if (value < def.refLow) return 'low';
  if (value > def.refHigh) return 'high';
  return 'normal';
}

export function formatLab(code: LabCode, value: number): string {
  const def = LAB_DEFS[code];
  const n = value.toFixed(def.decimals);
  // Avoid "1.10" style noise on whole numbers.
  return def.decimals === 0 ? String(Math.round(value)) : n;
}

export function formatLabWithUnit(code: LabCode, value: number): string {
  return `${formatLab(code, value)} ${LAB_DEFS[code].unit}`;
}

/**
 * CKD-EPI 2021 (race-free) creatinine equation.
 * Ref: Inker LA et al., NEJM 2021;385:1737-49.
 *
 * We compute this ourselves when a report gives creatinine but no eGFR, which
 * is extremely common on Indian lab printouts.
 */
export function ckdEpi2021(scrMgDl: number, age: number, sex: Sex): number {
  const female = sex === 'F';
  const k = female ? 0.7 : 0.9;
  const a = female ? -0.241 : -0.302;
  const r = scrMgDl / k;
  const egfr =
    142 *
    Math.pow(Math.min(r, 1), a) *
    Math.pow(Math.max(r, 1), -1.2) *
    Math.pow(0.9938, age) *
    (female ? 1.012 : 1);
  return Math.round(egfr);
}

export function ckdStage(egfr: number): string {
  if (egfr >= 90) return 'G1';
  if (egfr >= 60) return 'G2';
  if (egfr >= 45) return 'G3a';
  if (egfr >= 30) return 'G3b';
  if (egfr >= 15) return 'G4';
  return 'G5';
}

export type Trend = {
  from: LabEntry;
  to: LabEntry;
  abs: number;
  pct: number;
  weeks: number;
  /** Percent change normalised to a year, for slow drifts. */
  annualisedPct: number;
};

export function computeTrend(entries: LabEntry[]): Trend | null {
  if (entries.length < 2) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const from = sorted[0];
  const to = sorted[sorted.length - 1];
  if (from.value === 0) return null;
  const abs = to.value - from.value;
  const pct = (abs / from.value) * 100;
  const days = Math.max(
    1,
    (Date.parse(to.date) - Date.parse(from.date)) / 86_400_000
  );
  const weeks = days / 7;
  const annualisedPct = pct * (365 / days);
  return { from, to, abs, pct, weeks, annualisedPct };
}

/** Nearest-in-time entry to a given ISO date. Used for "was this started then?" */
export function valueOnOrBefore(entries: LabEntry[], isoDate: string): LabEntry | null {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  let found: LabEntry | null = null;
  for (const e of sorted) {
    if (e.date <= isoDate) found = e;
  }
  return found;
}

export type Projection = {
  /** ISO date the value is projected to reach the threshold. */
  date: string;
  /** Months from the pinned "today" to that date. */
  months: number;
  slopePerMonth: number;
};

/**
 * Least-squares projection of when a falling value reaches a threshold.
 *
 * Deliberately conservative:
 *  - needs at least 3 readings (a line through 2 points is not a trend, it is
 *    arithmetic dressed up as a prognosis);
 *  - only projects downward movement;
 *  - refuses if the threshold is more than 5 years away, because that is not a
 *    forecast, it is a guess.
 *
 * Used as an extra evidence line, never as a card on its own.
 */
export function projectThreshold(
  entries: LabEntry[],
  threshold: number,
  today: string
): Projection | null {
  if (entries.length < 3) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted[sorted.length - 1];
  if (last.value <= threshold) return null;

  const t0 = Date.parse(sorted[0].date);
  const pts = sorted.map((e) => ({
    x: (Date.parse(e.date) - t0) / 86_400_000,
    y: e.value,
  }));
  const n = pts.length;
  const meanX = pts.reduce((s, p) => s + p.x, 0) / n;
  const meanY = pts.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) ** 2;
  }
  if (den === 0) return null;
  const slopePerDay = num / den;
  if (slopePerDay >= 0) return null;

  const daysToCross = (threshold - last.value) / slopePerDay;
  if (!Number.isFinite(daysToCross) || daysToCross <= 0) return null;
  if (daysToCross > 365 * 5) return null;

  const date = new Date(Date.parse(last.date) + daysToCross * 86_400_000)
    .toISOString()
    .slice(0, 10);

  // A projection that points into the past is a modelling artefact, not news.
  // A projection that lands exactly on the pinned "today" is still worth
  // showing: it is the difference between "someday" and "this month".
  if (date < today) return null;

  return {
    date,
    months: (Date.parse(date) - Date.parse(today)) / (30.4375 * 86_400_000),
    slopePerMonth: slopePerDay * 30.4375,
  };
}
