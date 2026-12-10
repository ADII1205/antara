import Link from 'next/link';
import { listPatients } from '@/lib/store';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';
import type { Severity } from '@/lib/types';

export const dynamic = 'force-dynamic';

const CONDITION_LABEL: Record<string, string> = {
  t2dm: 'Type 2 diabetes',
  htn: 'Hypertension',
  ckd: 'CKD',
  hypothyroid: 'Hypothyroid',
  anemia: 'Anaemia',
  afib: 'AFib',
  oa: 'Osteoarthritis',
  cad: 'CAD',
};

const STORIES: Record<string, string> = {
  meera: 'Three doctors, one medicine drawer, and a kidney quietly failing since February.',
  ravi: 'A blood thinner, a chemists painkiller, and potassium at 5.9. Nobody compared the lists.',
  asha: 'Three tablets taken at breakfast that cancel each other out. No test was wrong.',
};

export default function Home() {
  const patients = listPatients().map((p) => {
    const run = runRules(p, CLINICAL_RULES);
    const counts: Record<Severity, number> = { critical: 0, warning: 0, info: 0 };
    for (const c of run.cards) counts[c.severity] += 1;
    return { patient: p, counts };
  });

  return (
    <div className="shell">
      <header className="topbar">
        <span className="wordmark">
          <span className="logo-dot" />
          Antara
        </span>
        <nav className="topnav">
          <Link href="/eval">Eval scorecard</Link>
          <Link href="/demo/meera" className="nav-on">
            Open demo
          </Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">the between-visit copilot</div>
        <h1>
          A diagnosis is a snapshot.
          <br />
          <em>Health is a timeline.</em>
        </h1>
        <p className="hero-lede">
          The dangerous moments in care happen <strong>between</strong> appointments — a second
          doctor prescribes the same molecule again, a kidney value drifts down, a painkiller
          started in February quietly removes the safety margin. Nobody is watching the whole
          picture.
        </p>
        <p className="hero-lede">
          Antara reads what you already have — medicine strips, lab reports, an old chest film —
          and turns it into <strong>risk cards</strong>: what changed, the evidence for it, and the
          exact question to ask your doctor.
        </p>
        <div className="hero-actions">
          <Link href="/demo/meera" className="btn btn-solid">
            Open Meera&apos;s case →
          </Link>
          <Link href="/eval" className="btn btn-ghost">
            See the eval scorecard
          </Link>
        </div>
      </section>

      <section className="insight-strip">
        <div className="insight">
          <span className="num">01</span>
          <h3>Input: things you already own</h3>
          <p>
            A camera scan of a strip, a photo of a report, a pasted lab line. No new test, no
            wearable, no clinic integration.
          </p>
        </div>
        <div className="insight">
          <span className="num">02</span>
          <h3>Output: a plan, not a diagnosis</h3>
          <p>
            Every card ends in something to ask a clinician, with the guideline that generated it —
            sorted into what to do today, this week, or at the next visit. Printable, so it actually
            reaches the consultation.
          </p>
        </div>
        <div className="insight">
          <span className="num">03</span>
          <h3>Engine: deterministic and auditable</h3>
          <p>
            24 typed clinical rules with provenance. A language model may phrase things later — it
            never decides a clinical claim.
          </p>
        </div>
        <div className="insight">
          <span className="num">04</span>
          <h3>Symptoms are data, not a note</h3>
          <p>
            &ldquo;Dizzy since July, started on a new BP tablet&rdquo; is a question. A typed
            symptom list lets a rule join the complaint to the medicine and the lab trend.
          </p>
        </div>
        <div className="insight">
          <span className="num">05</span>
          <h3>The same molecule, priced</h3>
          <p>
            Generic substitution and duplicate spend, shown as a monthly number. The brand on the
            strip is often the only difference between two patients&apos; bills.
          </p>
        </div>
      </section>

      <div className="section-title">
        <h2>Three cases, fully worked</h2>
        <span className="chip chip-quiet">synthetic patients · real guidelines</span>
      </div>

      <div className="patient-grid">
        {patients.map(({ patient, counts }) => (
          <Link key={patient.id} href={`/demo/${patient.id}`} className="patient-card">
            <h3>
              {patient.name}
              <span className="age">
                {patient.age} / {patient.sex}
              </span>
            </h3>
            <div className="cond-chips">
              {patient.conditions.map((c) => (
                <span className="chip chip-solid" key={c}>
                  {CONDITION_LABEL[c] ?? c}
                </span>
              ))}
            </div>
            <p className="one-liner">{STORIES[patient.id]}</p>
            <div className="counts">
              {counts.critical > 0 && (
                <span className="chip chip-alert">{counts.critical} critical</span>
              )}
              {counts.warning > 0 && <span className="chip chip-quiet">{counts.warning} to raise</span>}
              <span className="chip chip-quiet">{patient.medicines.length} medicines</span>
            </div>
          </Link>
        ))}
      </div>

      <p className="footnote">
        Antara does not diagnose and does not replace a clinician. It prepares the agenda for a
        visit. All clinical rules are deterministic and every card cites the guideline it encodes —
        open the <Link href="/eval">eval scorecard</Link> to see precision and recall against
        declared expectations.
      </p>
    </div>
  );
}
