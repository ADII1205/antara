'use client';

import Link from 'next/link';
import type { PatientBundle } from '@/lib/bundle';
import { RiskPanel } from './RiskPanel';
import { QuestionsSheet } from './QuestionsSheet';

// ---------------------------------------------------------------------------
// The caregiver view.
//
// The most common real use of this app is not the patient opening it. It is a
// son or daughter in another city who wants the summary. This is "caregiver
// mode" reduced to its smallest possible form: a read-only link, no mutation,
// the same cards and the same printable question sheet.
// ---------------------------------------------------------------------------

const CONDITION_LABEL: Record<string, string> = {
  t2dm: 'Type 2 diabetes',
  htn: 'Hypertension',
  ckd: 'Chronic kidney disease',
  hypothyroid: 'Hypothyroidism',
  anemia: 'Anaemia',
  afib: 'Atrial fibrillation',
  oa: 'Osteoarthritis',
  cad: 'Coronary disease',
};

export function SharedView({ bundle }: { bundle: PatientBundle }) {
  const p = bundle.patient;

  return (
    <div className="shell share-shell">
      <header className="topbar no-print">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav className="topnav">
          <span className="chip chip-quiet">read-only summary</span>
        </nav>
      </header>

      <section className="story no-print">
        <div className="story-main">
          <div className="story-kicker">shared with family</div>
          <h1>
            {p.name}
            <span className="story-vitals">
              {p.age} / {p.sex}
            </span>
          </h1>
          <div className="cond-chips">
            {p.conditions.map((c) => (
              <span className="chip chip-solid" key={c}>
                {CONDITION_LABEL[c] ?? c}
              </span>
            ))}
          </div>
          <p className="story-narrative">{p.narrative}</p>
        </div>
      </section>

      <p className="share-note no-print">
        This link is a snapshot. It cannot change the record, add a medicine, or record a symptom —
        it is here so someone else can read the same questions. Ask for a fresh link if the
        medicines change.
      </p>

      <main className="share-stage no-print">
        <RiskPanel patient={p} cards={bundle.cards} onPrint={() => window.print()} />
      </main>

      <QuestionsSheet patient={p} cards={bundle.cards} />
    </div>
  );
}
