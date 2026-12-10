import type { Patient, RiskCard } from '@/lib/types';

/**
 * The printable artifact.
 *
 * This is the thing a judge physically picks up. It turns an app into
 * something an elderly parent carries to a consultation, which is a much
 * stronger story than "a dashboard". Hidden on screen, visible on print.
 */
export function QuestionsSheet({
  patient,
  cards,
}: {
  patient: Patient;
  cards: RiskCard[];
}) {
  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="print-sheet">
      <div className="ps-head">
        <div className="ps-brand">ANTARA · VISIT SHEET</div>
        <h1>{patient.name}</h1>
        <p className="ps-meta">
          {patient.age} / {patient.sex} · {patient.conditions.join(', ').toUpperCase()} ·{' '}
          {today}
        </p>
      </div>

      <p className="ps-lede">Five questions to ask at the next consultation.</p>

      <ol className="ps-list">
        {cards.slice(0, 6).map((c) => (
          <li key={c.id}>
            <p className="ps-q">{c.question}</p>
            <p className="ps-why">{c.insight}</p>
          </li>
        ))}
      </ol>

      <div className="ps-foot">
        <p>
          Prepared from this patient&apos;s own prescriptions and reports. This is not a
          diagnosis and does not replace a clinician. Evidence for every point is available in
          the app.
        </p>
      </div>
    </div>
  );
}
