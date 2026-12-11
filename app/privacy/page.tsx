import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy notice' };

export default function PrivacyPage() {
  return (
    <div className="legal-shell">
      <header className="legal-nav">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav>
          <Link href="/terms">Terms</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>
      <main className="legal-main">
        <div className="eyebrow">privacy notice · beta</div>
        <h1>What Antara holds, and why.</h1>
        <p className="legal-lede">
          Antara is a between-visit record. This notice describes the beta build honestly, including
          what is still missing before a regulated clinical deployment.
        </p>

        <section>
          <h2>What we collect</h2>
          <ul>
            <li>Account details: name, email, role, workspace and hashed password.</li>
            <li>
              Health information you enter: medicines, lab values, symptoms, imaging findings,
              clinician prep notes, and the questions the rule engine generates.
            </li>
            <li>
              Technical data needed to run the service: session metadata (IP address, user agent,
              timestamps), audit events, and plan/usage counts.
            </li>
          </ul>
          <p>
            We do not run advertising trackers. There is no language model in the clinical decision
            path, and we do not sell personal data.
          </p>
        </section>

        <section>
          <h2>Why we hold it</h2>
          <p>
            To run the rules you asked for, show your record to the people you choose, keep sessions
            secure, operate billing, and meet our own audit obligations. The legal basis in the beta
            is your consent, given when you create an account or add a record.
          </p>
        </section>

        <section>
          <h2>Who can see a record</h2>
          <p>
            Records are isolated by workspace. A patient or caregiver sees a record only when it is
            linked to their account, they own it, or they were added to its care team. A clinician
            sees records in their own clinic workspace. Read-only share links expire after seven
            days and can be revoked at any time by creating a new link.
          </p>
        </section>

        <section>
          <h2>Where it is stored</h2>
          <p>
            In local deployments the record is a JSON document on the server that runs Antara. In
            production with <code>DATABASE_URL</code> set, it is stored in the configured Postgres
            database. Payments are processed by Stripe when Stripe keys are configured; transactional
            email is sent through Resend when configured. Those providers receive only what is needed
            to perform their function.
          </p>
        </section>

        <section>
          <h2>Your controls</h2>
          <ul>
            <li>Download every record you can access as JSON from Account → Security &amp; data.</li>
            <li>Delete your account and the records you own from the same panel.</li>
            <li>Sign out every session, or revoke one device.</li>
            <li>Create a fresh read-only link, which revokes the previous one.</li>
          </ul>
        </section>

        <section>
          <h2>Retention and security</h2>
          <p>
            Session tokens are random and stored only as hashes; passwords use scrypt. Audit events
            are retained to support security review. Account deletion removes the account, credentials,
            sessions and owned records; records owned by someone else remain, with your access
            removed. Deployments should configure backups and a retention schedule before handling
            real patient data at scale.
          </p>
        </section>

        <section>
          <h2>What this beta is not</h2>
          <p>
            Antara does not diagnose or prescribe, is not a medical device, and is not yet certified
            under DPDP, GDPR or HIPAA. Do not use it as the only copy of a medical record. For a
            clinical deployment, a data-processing agreement, a security review, regional hosting and
            a clinical safety case are required.
          </p>
        </section>

        <p className="legal-meta">Last updated 11 December 2026 · questions: privacy@antara.health</p>
        <div className="legal-foot">
          <Link href="/">Home</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/account">Account controls</Link>
        </div>
      </main>
    </div>
  );
}
