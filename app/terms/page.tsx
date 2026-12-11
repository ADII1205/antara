import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <div className="legal-shell">
      <header className="legal-nav">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav>
          <Link href="/privacy">Privacy</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>
      <main className="legal-main">
        <div className="eyebrow">terms of use · beta</div>
        <h1>Use it as a record, not as a doctor.</h1>
        <p className="legal-lede">
          These terms cover the Antara beta. They are deliberately plain. If you need a signed
          enterprise agreement, contact us before entering patient data.
        </p>

        <section>
          <h2>1. What Antara is</h2>
          <p>
            Antara organises medicines, lab values, symptoms and imaging findings, runs deterministic
            clinical rules over them, and produces questions to discuss with a clinician. It is an
            information tool, not a medical device, and it does not diagnose, prescribe, triage
            emergencies or replace professional judgement.
          </p>
        </section>

        <section>
          <h2>2. Emergencies</h2>
          <p>
            Do not use Antara for an emergency. If someone has chest pain, severe breathlessness,
            black stools with dizziness, or another urgent symptom, contact emergency services or a
            clinician now.
          </p>
        </section>

        <section>
          <h2>3. Your account</h2>
          <p>
            Keep your password private and your email current. You are responsible for activity under
            your account. Demo accounts are shared, contain synthetic data, and must not be used for
            real health information. Do not upload another person&apos;s record without their
            permission.
          </p>
        </section>

        <section>
          <h2>4. Clinical content</h2>
          <p>
            Risk cards cite the guideline behind each rule, and the guide retrieves from your record
            and curated leaflets. Both can be incomplete or wrong for your situation. A clinician must
            confirm every change to a medicine, including stopping or adjusting a dose.
          </p>
        </section>

        <section>
          <h2>5. Plans and payment</h2>
          <p>
            Paid plans renew monthly until cancelled. When Stripe is configured, Stripe processes the
            card and the plan is activated by webhook. When it is not configured, plan changes run in
            labelled demo billing and no money is taken. Cancel any time; access falls back to free
            limits rather than deleting your records.
          </p>
        </section>

        <section>
          <h2>6. Availability and liability</h2>
          <p>
            The beta is provided as-is, without a service-level agreement. To the extent permitted by
            law, Antara is not liable for indirect or consequential loss arising from use of the beta.
            Nothing here excludes liability that cannot lawfully be excluded.
          </p>
        </section>

        <section>
          <h2>7. Your data</h2>
          <p>
            The privacy notice explains what is collected, who can see a record, and how to export or
            delete it. Deleting your account removes the records you own.
          </p>
        </section>

        <p className="legal-meta">Last updated 11 December 2026 · questions: hello@antara.health</p>
        <div className="legal-foot">
          <Link href="/">Home</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/pricing">Pricing</Link>
        </div>
      </main>
    </div>
  );
}
