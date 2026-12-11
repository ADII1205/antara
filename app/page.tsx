import Link from 'next/link';
import { DEMO_PATIENTS } from '@/data/demo/patients';
import { runRules } from '@/lib/rules/engine';
import { CLINICAL_RULES } from '@/lib/rules';
import type { Severity } from '@/lib/types';
import { ProductPreview } from '@/components/ProductPreview';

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
  ravi: 'A blood thinner, a chemist’s painkiller, and potassium at 5.9. Nobody compared the lists.',
  asha: 'Three tablets taken at breakfast that cancel each other out. No test was wrong.',
};

const FEATURES = [
  {
    icon: '◉',
    title: 'Risk cards, not a dashboard',
    body: 'Every finding is one sentence of what changed, the evidence behind it, and the exact question to ask. Sorted into today, this week, and next visit.',
  },
  {
    icon: '▤',
    title: 'A medicine drawer that deduplicates',
    body: 'Scan a strip or type a brand. Antara resolves it to the molecule, so Telma 40 and plain telmisartan cannot hide from each other.',
  },
  {
    icon: '↘',
    title: 'Labs as a timeline',
    body: 'Reports become trends. A kidney value that fell after a painkiller started is a correlation the card engine can actually see.',
  },
  {
    icon: '✚',
    title: 'A clinician view that respects the clock',
    body: 'A visit queue sorted by what needs a call today, plus a printable prep sheet with the agenda and a note field.',
  },
  {
    icon: '✦',
    title: 'A grounded guide',
    body: 'Ask what a tablet is for or what a number means. It reads your record and the leaflet, shows its source, and refuses dose changes.',
  },
  {
    icon: '◫',
    title: 'Read-only family links',
    body: 'Send the same questions to the daughter in another city. The link cannot change a record, add a medicine, or pretend to be a clinician.',
  },
];

export default function Home() {
  const patients = DEMO_PATIENTS.map((p) => {
    const run = runRules(p, CLINICAL_RULES);
    const counts: Record<Severity, number> = { critical: 0, warning: 0, info: 0 };
    for (const c of run.cards) counts[c.severity] += 1;
    return { patient: p, counts };
  });

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav className="landing-links" aria-label="Sections">
          <a href="#product">Product</a>
          <a href="#how">How it works</a>
          <a href="#safety">Safety</a>
          <Link href="/pricing">Pricing</Link>
          <Link href="/eval">Eval</Link>
        </nav>
        <div className="landing-actions">
          <Link href="/login" className="btn btn-ghost btn-sm">
            Sign in
          </Link>
          <Link href="/login" className="btn btn-solid btn-sm">
            Start free
          </Link>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="eyebrow">the between-visit copilot</div>
          <h1>
            A diagnosis is a snapshot.
            <br />
            <em>Health is a timeline.</em>
          </h1>
          <p className="hero-lede">
            The dangerous moments happen <strong>between</strong> appointments — a second doctor
            prescribes the same molecule again, a kidney value drifts down, a painkiller quietly
            removes the safety margin. Nobody is watching the whole picture.
          </p>
          <p className="hero-lede">
            Antara reads what you already have and turns it into <strong>risk cards</strong>: what
            changed, the evidence, and the exact question to ask your doctor.
          </p>
          <div className="hero-actions">
            <Link href="/login" className="btn btn-solid">
              Create your record →
            </Link>
            <Link href="/demo/meera" className="btn btn-ghost">
              Explore a worked case
            </Link>
          </div>
          <p className="hero-note">
            Demo passcode <code>antara</code> · no email is sent · every clinical claim is
            deterministic
          </p>
          <div className="hero-trust">
            <span>24 typed rules</span>
            <span>guideline citations</span>
            <span>read-only sharing</span>
            <span>works offline</span>
          </div>
        </div>
        <div className="landing-hero-art">
          <ProductPreview />
        </div>
      </section>

      <section className="gap-band" aria-label="The gap Antara closes">
        <div className="gap-copy">
          <div className="eyebrow">the gap</div>
          <h2>Four people touch the record. None of them see all of it.</h2>
        </div>
        <div className="gap-grid">
          <div>
            <span>01</span>
            <strong>The prescriber</strong>
            <p>Sees today&apos;s complaint and the medicines in front of them.</p>
          </div>
          <div>
            <span>02</span>
            <strong>The pharmacist</strong>
            <p>Sees the strip and the bill, not the lab trend behind it.</p>
          </div>
          <div>
            <span>03</span>
            <strong>The lab</strong>
            <p>Prints a value and a range. It does not know what changed since March.</p>
          </div>
          <div>
            <span>04</span>
            <strong>The family</strong>
            <p>Holds the folder, misses the appointment, and gets the summary second-hand.</p>
          </div>
        </div>
      </section>

      <section className="landing-section" id="product">
        <div className="section-title">
          <span className="eyebrow">the product</span>
          <h2>One coherent spine: record → cards → questions</h2>
          <p>
            Not a feature salad. Every surface feeds the same output — a shorter, better
            consultation.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article className="feature-card" key={f.title}>
              <span className="feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section how" id="how">
        <div className="section-title">
          <span className="eyebrow">how it works</span>
          <h2>Ten minutes now, a better twelve minutes later</h2>
        </div>
        <div className="how-grid">
          <div className="how-step">
            <span className="how-n">01</span>
            <h3>Add what you already own</h3>
            <p>
              Photograph a strip, paste a lab report, or record a symptom with the date it started.
              No new test, wearable or clinic integration.
            </p>
          </div>
          <div className="how-step">
            <span className="how-n">02</span>
            <h3>Let the rules join the dots</h3>
            <p>
              24 typed clinical rules check interactions, duplicates, trends, monitoring gaps and
              symptoms against the same record. Each card names its guideline.
            </p>
          </div>
          <div className="how-step">
            <span className="how-n">03</span>
            <h3>Leave with the right questions</h3>
            <p>
              Print the question sheet, share a read-only link with family, or open the clinician
              prep sheet with the agenda already ordered.
            </p>
          </div>
        </div>
      </section>

      <div className="section-title cases-title">
        <span className="eyebrow">worked cases</span>
        <h2>Three records, fully worked</h2>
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
              <span className="patient-go">Open →</span>
            </div>
          </Link>
        ))}
      </div>

      <section className="safety" id="safety">
        <div className="safety-main">
          <span className="eyebrow">the safety argument</span>
          <h2>No language model decides a clinical claim.</h2>
          <p>
            The rules are typed, deterministic and auditable. The same record produces the same
            cards every time, with the same citation. Run the scorecard and check it yourself.
          </p>
          <div className="safety-actions">
            <Link href="/eval" className="btn btn-solid">
              Open the eval scorecard
            </Link>
            <Link href="/demo/meera" className="btn btn-ghost">
              See a record
            </Link>
          </div>
        </div>
        <div className="safety-side">
          <div className="flow">
            <span>report</span>
            <i>→</i>
            <span>parser</span>
            <i>→</i>
            <span>typed record</span>
            <i>→</i>
            <span className="flow-accent">24 rules</span>
            <i>→</i>
            <span>risk card</span>
          </div>
          <ul className="safety-list">
            <li>
              <strong>The guide explains; it never decides.</strong> It retrieves from the record and
              a patient leaflet, cites both, and refuses dose changes.
            </li>
            <li>
              <strong>Abstain is a valid answer.</strong> Imaging findings below the confidence
              threshold stay uncalled.
            </li>
            <li>
              <strong>Every card ends in a question</strong> — never an instruction to start or stop
              a medicine.
            </li>
          </ul>
        </div>
      </section>

      <section className="landing-cta">
        <div>
          <span className="eyebrow">ready when you are</span>
          <h2>Bring the whole record to the next visit.</h2>
          <p>Start with a demo person, or create a record from scratch. Nothing is sent anywhere.</p>
        </div>
        <div className="landing-cta-actions">
          <Link href="/login" className="btn btn-solid">
            Create your record →
          </Link>
          <Link href="/eval" className="btn btn-ghost">
            See the scorecard
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-brand">
          <span className="wordmark">
            <span className="logo-dot" />
            Antara
          </span>
          <p>
            A between-visit copilot. It does not diagnose, prescribe or replace a clinician. Demo
            data is synthetic.
          </p>
        </div>
        <div className="landing-footer-links">
          <Link href="/login">Sign in</Link>
          <Link href="/demo/meera">Demo record</Link>
          <Link href="/clinic">Clinician queue</Link>
          <Link href="/eval">Eval</Link>
          <Link href="/account">Account</Link>
        </div>
      </footer>
    </div>
  );
}
