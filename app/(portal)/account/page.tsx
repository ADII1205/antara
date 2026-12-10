import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { findUserById, getPatient, listPatients } from '@/lib/store';
import { PortalChrome } from '@/components/PortalChrome';
import { SignOutButton } from '@/components/SignOutButton';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Account — Antara' };

const ROLE_LABEL: Record<string, string> = {
  patient: 'Patient',
  caregiver: 'Family caregiver',
  clinician: 'Clinician',
};

export default async function AccountPage() {
  const user = await requireUser('/account');
  const fresh = findUserById(user.id) ?? user;
  const patients = listPatients();
  const linked = fresh.patientId ? getPatient(fresh.patientId) : null;
  const people = patients.map((p) => ({
    id: p.id,
    name: p.name,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));

  return (
    <PortalChrome user={fresh} people={people} currentPatientId={fresh.patientId ?? undefined}>
      <div className="page account-page">
        <header className="page-head">
          <div>
            <div className="eyebrow">account</div>
            <h1>{fresh.name}</h1>
            <p>Session settings, the linked record, and the demo controls.</p>
          </div>
          <span className="chip chip-solid">{ROLE_LABEL[fresh.role] ?? fresh.role}</span>
        </header>

        <div className="account-grid">
          <section className="panel account-card">
            <h2>Profile</h2>
            <dl className="account-dl">
              <div>
                <dt>Name</dt>
                <dd>{fresh.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{fresh.email}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{ROLE_LABEL[fresh.role] ?? fresh.role}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{fresh.createdAt.slice(0, 10)}</dd>
              </div>
            </dl>
            <div className="account-actions">
              <SignOutButton />
              <Link href="/welcome?replay=1" className="btn btn-ghost">
                Change role or person
              </Link>
            </div>
          </section>

          <section className="panel account-card">
            <h2>Linked record</h2>
            {linked ? (
              <>
                <div className="account-person">
                  <span className="portal-avatar portal-avatar-user">
                    {linked.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')}
                  </span>
                  <div>
                    <strong>{linked.name}</strong>
                    <span>
                      {linked.age} / {linked.sex} · {linked.medicines.length} medicines ·{' '}
                      {runRules(linked, CLINICAL_RULES).cards.length} flags
                    </span>
                  </div>
                </div>
                <div className="account-actions">
                  <Link href={`/p/${linked.id}`} className="btn btn-solid">
                    Open workspace
                  </Link>
                  <Link href={`/clinic/${linked.id}`} className="btn btn-ghost">
                    Visit prep sheet
                  </Link>
                </div>
              </>
            ) : (
              <p className="account-muted">
                No single record is linked. Open the{' '}
                <Link href="/clinic">visit queue</Link> to pick one, or replay onboarding to choose a
                person.
              </p>
            )}
          </section>

          <section className="panel account-card account-wide">
            <h2>Data &amp; privacy</h2>
            <p className="account-muted">
              This build keeps records in a JSON document on the machine running the server, so
              edits survive a restart. There is no cloud account, no email is sent, and the demo
              passcode is printed on the sign-in page. Clearing <code>.data/antara.json</code>{' '}
              restores the three demo people.
            </p>
            <ul className="account-points">
              <li>Clinical claims are produced by 24 typed rules, never by a language model.</li>
              <li>Share links are read-only and cannot change a record.</li>
              <li>The guide reads one record and refuses dose changes.</li>
            </ul>
          </section>
        </div>
      </div>
    </PortalChrome>
  );
}
