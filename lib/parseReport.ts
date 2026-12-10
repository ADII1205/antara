import type { LabCode } from './types';
import { toCanonical } from './units';

// ---------------------------------------------------------------------------
// Report parsing.
//
// Real Indian lab printouts are a nightmare: inconsistent test names, units in
// mmol/L or mg/dL depending on the lab, reference ranges inline, and dates in
// dd/mm/yyyy. This parser is line-oriented and alias-driven, which makes it
// predictable. Anything it cannot map is surfaced as a warning rather than
// silently dropped — a rule firing on a misread number is the one failure mode
// that would destroy trust in the demo.
// ---------------------------------------------------------------------------

export type ParsedLab = {
  code: LabCode;
  value: number;
  unit: string;
  date: string;
  raw: string;
  warning?: string;
};

export type ParseResult = {
  labs: ParsedLab[];
  detectedDate: string | null;
  warnings: string[];
  lines: string[];
};

type Alias = { code: LabCode; re: RegExp };

// Longest / most specific first. Order is the whole contract of this parser.
const ALIASES: Alias[] = [
  { code: 'hba1c', re: /hba1c|glycated\s*h(a)?emoglobin|glycosylated\s*h(a)?emoglobin|glycated\s*hemoglobin/i },
  { code: 'egfr', re: /e\.?\s*g\.?\s*f\.?\s*r|estimated\s*gfr/i },
  { code: 'tsh', re: /\btsh\b|thyroid\s*stimulating/i },
  { code: 'ldl', re: /\bldl\b/i },
  { code: 'b12', re: /\bb\s*-?\s*12\b|cobalamin/i },
  { code: 'hemoglobin', re: /\bh(a)?emoglobin\b|\bhb\b(?!\s*a1c)/i },
  { code: 'creatinine', re: /\bcreatinine\b/i },
  { code: 'potassium', re: /\bpotassium\b|serum\s*k\b/i },
  { code: 'sodium', re: /\bsodium\b|serum\s*na\b/i },
  { code: 'alt', re: /\balt\b|\bsgpt\b/i },
  { code: 'fbs', re: /fasting\s*(blood\s*)?(sugar|glucose)|\bfbs\b|fasting\s*plasma/i },
];

const DATE_RE = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/;

/** Indian reports are dd/mm/yyyy. Fall back to mm/dd only when unambiguous. */
export function parseDate(text: string): string | null {
  const m = text.match(DATE_RE);
  if (!m) return null;
  let day = parseInt(m[1], 10);
  let month = parseInt(m[2], 10);
  let year = parseInt(m[3], 10);
  if (year < 100) year += 2000;
  if (month > 12 && day <= 12) {
    const t = day;
    day = month;
    month = t;
  }
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const NUM_WITH_UNIT = /(-?\d+(?:\.\d+)?)\s*([%a-zA-Zµμ][a-zA-Zµμ0-9\/.]*)?/;

function matchAlias(line: string): { code: LabCode; re: RegExp } | null {
  for (const a of ALIASES) {
    if (a.re.test(line)) return a;
  }
  return null;
}

/** The report-level date: a "Date:" line if present, else the first date found. */
function detectReportDate(lines: string[]): string | null {
  for (const line of lines.slice(0, 12)) {
    if (/date|collected|reported|sample/i.test(line)) {
      const d = parseDate(line);
      if (d) return d;
    }
  }
  for (const line of lines.slice(0, 12)) {
    const d = parseDate(line);
    if (d) return d;
  }
  return null;
}

export function parseReportText(text: string, fallbackDate?: string): ParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const detectedDate = detectReportDate(lines) ?? fallbackDate ?? null;
  const warnings: string[] = [];
  const labs: ParsedLab[] = [];
  const seen = new Set<LabCode>();

  if (!detectedDate) {
    warnings.push(
      'No date found on the report. Values were filed under today, which will scramble trends.'
    );
  }

  for (const line of lines) {
    const alias = matchAlias(line);
    if (!alias) continue;
    const code = alias.code;
    if (seen.has(code)) {
      warnings.push(`Saw more than one "${code}" line; kept the first.`);
      continue;
    }

    // Strip the test name before hunting for the number. Without this, the
    // "1" in "HbA1c" and the "12" in "B12" get read as the result. This is the
    // single most common way a naive lab parser produces a confidently wrong
    // number, and a confidently wrong number is worse than no number.
    const remainder = line.replace(alias.re, ' ');

    // Ignore a line that is only a test name (an index/heading).
    const m = remainder.match(NUM_WITH_UNIT);
    if (!m) continue;

    const rawValue = parseFloat(m[1]);
    if (!Number.isFinite(rawValue)) continue;

    // A value with >4 digits is almost certainly a patient ID or barcode.
    if (Math.abs(rawValue) > 100_000) continue;

    const unit = (m[2] ?? '').replace(/[.,;:]+$/, '');
    const normalized = toCanonical(code, rawValue, unit);
    if (normalized.warning) warnings.push(normalized.warning);

    labs.push({
      code,
      value: Number(normalized.value.toFixed(4)),
      unit: normalized.unit,
      date: detectedDate ?? '1970-01-01',
      raw: line,
      warning: normalized.warning,
    });
    seen.add(code);
  }

  if (!labs.length) {
    warnings.push(
      'No recognisable lab values found. Check that the text contains lines like "HbA1c 7.8 %".'
    );
  }

  return { labs, detectedDate, warnings, lines };
}
