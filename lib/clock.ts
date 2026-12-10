// ---------------------------------------------------------------------------
// A pinned "today".
//
// Every care-gap and interval rule is relative to a date. If we used the real
// clock, the demo would slowly rot: in six months every patient would be
// catastrophically overdue and the screenshots would stop matching the README.
//
// Pin it, document it, and move it deliberately.
// ---------------------------------------------------------------------------

export const DEMO_TODAY = '2026-12-10';

const MS_PER_DAY = 86_400_000;

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(toISO) - Date.parse(fromISO)) / MS_PER_DAY);
}

export function daysSince(iso: string, today: string = DEMO_TODAY): number {
  return daysBetween(iso, today);
}

/** Average-length month (30.4375 days). Good enough for "is this overdue?" */
export function monthsSince(iso: string, today: string = DEMO_TODAY): number {
  return daysSince(iso, today) / 30.4375;
}

export function monthsBetween(fromISO: string, toISO: string): number {
  return daysBetween(fromISO, toISO) / 30.4375;
}

/** Shift an ISO date forward by n months, keeping it a date string. */
export function addMonths(iso: string, n: number): string {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
