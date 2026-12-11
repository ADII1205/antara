import { requireUser } from '@/lib/auth';
import { buildClinicRows, shortDate } from '@/lib/clinic';
import { DEMO_TODAY } from '@/lib/clock';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { patientsForUser } from '@/lib/store';
import { PortalChrome } from '@/components/PortalChrome';
import { ClinicQueue } from '@/components/ClinicQueue';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Visit queue' };

export default async function ClinicPage() {
  const user = await requireUser('/clinic');
  const patients = await patientsForUser(user);
  const rows = buildClinicRows(patients);
  const people = patients.map((p) => ({
    id: p.id,
    name: p.name,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));

  const calls = rows.reduce((s, r) => s + r.now, 0);
  const unreviewed = rows.filter((r) => !r.lastReviewedAt).length;
  const critical = rows.reduce((s, r) => s + r.critical, 0);

  return (
    <PortalChrome user={user} people={people}>
      <div className="page">
        <header className="page-head">
          <div>
            <div className="eyebrow">clinician workspace</div>
            <h1>Visit queue</h1>
            <p>
              Sorted by today&apos;s calls first, then by clinical weight. Every question comes from
              the same deterministic engine the patient sees.
            </p>
          </div>
          <div className="page-head-meta">
            <span className="chip chip-quiet">{shortDate(DEMO_TODAY)}</span>
            <span className="chip chip-solid">
              {user.role === 'clinician' ? 'your clinic' : 'your records'}
            </span>
          </div>
        </header>

        {rows.length === 0 ? (
          <section className="panel">
            <h2>No records yet</h2>
            <p className="panel-sub">
              {user.role === 'clinician'
                ? 'Patients added to this workspace will appear here, ordered by what needs a call today.'
                : 'Add a person from the sidebar to start building a record.'}
            </p>
          </section>
        ) : (
          <>
            <div className="stats">
              <div className="stat">
                <span className="stat-n">{calls}</span>
                <span className="stat-label">cards marked today</span>
                <span className="stat-sub">
                  across {rows.filter((r) => r.now > 0).length} records
                </span>
              </div>
              <div className={`stat ${critical > 0 ? 'stat-alert' : ''}`}>
                <span className="stat-n">{critical}</span>
                <span className="stat-label">critical flags</span>
                <span className="stat-sub">all time-sensitive checks</span>
              </div>
              <div className="stat">
                <span className="stat-n">{rows.length}</span>
                <span className="stat-label">records on the list</span>
                <span className="stat-sub">visible to this account</span>
              </div>
              <div className={`stat ${unreviewed > 0 ? 'stat-warn' : ''}`}>
                <span className="stat-n">{unreviewed}</span>
                <span className="stat-label">not yet reviewed</span>
                <span className="stat-sub">no prep note or review mark</span>
              </div>
            </div>

            <ClinicQueue rows={rows} />
          </>
        )}
      </div>
    </PortalChrome>
  );
}
