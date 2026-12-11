import Link from 'next/link';
import { requireUser, listSessions } from '@/lib/auth';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import {
  countPatients,
  findUserById,
  getPatient,
  getTenant,
  patientsForUser,
} from '@/lib/store';
import { entitlements, planFor } from '@/lib/plans';
import { billingMode } from '@/lib/billing';
import { recentAudit } from '@/lib/audit';
import { DEMO_TENANT_ID } from '@/lib/access';
import { PortalChrome } from '@/components/PortalChrome';
import { SignOutButton } from '@/components/SignOutButton';
import { BillingPanel } from '@/components/BillingPanel';
import { SecurityPanel } from '@/components/SecurityPanel';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Account' };

const ROLE_LABEL: Record<string, string> = {
  patient: 'Patient',
  caregiver: 'Family caregiver',
  clinician: 'Clinician',
};

const ACTION_LABEL: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.demo_login': 'Demo sign-in',
  'auth.login_failed': 'Failed sign-in',
  'auth.signup': 'Account created',
  'auth.password_reset': 'Password reset',
  'auth.email_verified': 'Email verified',
  'auth.sessions_revoked': 'All sessions signed out',
  'auth.session_revoked': 'Session signed out',
  'auth.verification_sent': 'Verification email sent',
  'onboarding.completed': 'Setup completed',
  'share.created': 'Share link created',
  'guide.question': 'Guide question',
  'billing.checkout': 'Plan changed',
  'billing.activated': 'Payment activated',
  'billing.subscription_updated': 'Subscription updated',
  'billing.canceled': 'Subscription canceled',
  'account.exported': 'Data exported',
  'account.deleted': 'Account deleted',
};

function actionLabel(action: string): string {
  if (ACTION_LABEL[action]) return ACTION_LABEL[action];
  if (action.startsWith('patient.add-medicine')) return 'Medicine added';
  if (action.startsWith('patient.remove-medicine')) return 'Medicine removed';
  if (action.startsWith('patient.merge-report')) return 'Report filed';
  if (action.startsWith('patient.add-symptom')) return 'Symptom added';
  if (action.startsWith('patient.remove-symptom')) return 'Symptom removed';
  if (action.startsWith('patient.save-note')) return 'Prep note saved';
  if (action.startsWith('patient.mark-reviewed')) return 'Visit marked reviewed';
  if (action.startsWith('patient.reset')) return 'Demo record reset';
  return action;
}

export default async function AccountPage() {
  const sessionUser = await requireUser('/account');
  const fresh = (await findUserById(sessionUser.id)) ?? sessionUser;
  const tenant = await getTenant(fresh.tenantId);
  const ent = tenant
    ? entitlements(tenant)
    : { plan: planFor('free'), recordLimit: 1, guidePerDay: 10, status: 'demo' as const };
  const recordCount = tenant ? await countPatients(tenant.id) : 0;
  const linked = fresh.patientId ? await getPatient(fresh.patientId) : null;
  const people = (await patientsForUser(fresh)).map((p) => ({
    id: p.id,
    name: p.name,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));
  const audit = await recentAudit(fresh.tenantId, 12);
  const activeSessions = (await listSessions(fresh.id)).filter(
    (s) => !s.revokedAt && Date.parse(s.expiresAt) > Date.now()
  );

  return (
    <PortalChrome user={fresh} people={people} currentPatientId={fresh.patientId ?? undefined}>
      <div className="page account-page">
        <header className="page-head">
          <div>
            <div className="eyebrow">account</div>
            <h1>{fresh.name}</h1>
            <p>Workspace, plan, sessions and the audit trail for this account.</p>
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
                <dt>Workspace</dt>
                <dd>{tenant?.name ?? 'Not set'}</dd>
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
                No single record is linked. Open the <Link href="/clinic">visit queue</Link> to pick
                one, or replay onboarding to choose a person.
              </p>
            )}
          </section>

          <BillingPanel
            plan={ent.plan.id}
            planStatus={tenant?.planStatus ?? 'demo'}
            recordCount={recordCount}
            recordLimit={ent.recordLimit}
            guidePerDay={ent.guidePerDay}
            billingMode={billingMode()}
          />

          <SecurityPanel
            email={fresh.email}
            emailVerified={fresh.emailVerified}
            sessions={activeSessions.map((s) => ({
              id: s.id,
              createdAt: s.createdAt,
              expiresAt: s.expiresAt,
              ip: s.ip ?? null,
              userAgent: s.userAgent ?? null,
            }))}
            canDelete={fresh.tenantId !== DEMO_TENANT_ID}
          />

          <section className="panel account-card account-wide">
            <h2>Recent activity</h2>
            <p className="panel-sub">
              Identity, billing and record changes for this workspace. Metadata only — notes stay on
              the record.
            </p>
            <ul className="audit-list">
              {audit.length === 0 && <li className="account-muted">No activity yet.</li>}
              {audit.map((entry) => (
                <li key={entry.id}>
                  <span className="audit-when">
                    {new Date(entry.at).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <strong>{actionLabel(entry.action)}</strong>
                  <span className="audit-actor">
                    {entry.patientId ? entry.patientId : entry.actorId === 'stripe' ? 'Stripe' : 'You'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel account-card account-wide">
            <h2>Clinical boundary</h2>
            <p className="account-muted">
              Antara does not diagnose or prescribe. Every card is produced by one of 24 typed rules
              over the record you can export above, and cites the guideline behind it. The guide
              retrieves from the record and curated leaflets; it refuses dose changes.
            </p>
            <ul className="account-points">
              <li>Share links are read-only, expire after 7 days, and can be revoked.</li>
              <li>Every write is scoped to this workspace and written to the audit log.</li>
              <li>Sessions are opaque tokens stored as hashes, and can be revoked above.</li>
            </ul>
            <div className="account-actions">
              <Link href="/privacy" className="btn btn-ghost btn-sm">
                Privacy notice
              </Link>
              <Link href="/terms" className="btn btn-ghost btn-sm">
                Terms
              </Link>
            </div>
          </section>
        </div>
      </div>
    </PortalChrome>
  );
}
