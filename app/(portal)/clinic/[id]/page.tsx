import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, getSessionUser } from '@/lib/auth';
import { canAccessPatient } from '@/lib/access';
import { buildBundle } from '@/lib/bundle';
import { shortDate } from '@/lib/clinic';
import { DEMO_TODAY } from '@/lib/clock';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';
import { symptomLabel } from '@/lib/symptoms';
import { getPatient, patientsForUser } from '@/lib/store';
import { LAB_DEFS, flagFor, formatLab } from '@/lib/units';
import type { RiskCard, Severity, Urgency } from '@/lib/types';
import { PortalChrome } from '@/components/PortalChrome';
import { ClinicNotes } from '@/components/ClinicNotes';
import { PrintButton } from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return { title: 'Visit prep' };
  const patient = await getPatient(id);
  if (!patient || !canAccessPatient(user, patient)) return { title: 'Visit prep' };
  return { title: `${patient.name} — visit prep` };
}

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

const SEV_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  warning: 'To raise',
  info: 'Context',
};

const URGENCY_LABEL: Record<Urgency, string> = {
  now: 'Today',
  soon: 'This week',
  routine: 'Next visit',
};

export default async function ClinicPatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/clinic/${id}`);
  const patient = await getPatient(id);
  if (!patient || !canAccessPatient(user, patient)) notFound();

  const bundle = await buildBundle(patient);
  const people = (await patientsForUser(user)).map((p) => ({
    id: p.id,
    name: p.name,
    cards: runRules(p, CLINICAL_RULES).cards.length,
  }));

  const order: Record<Urgency, number> = { now: 0, soon: 1, routine: 2 };
  const agenda: RiskCard[] = [...bundle.cards]
    .sort((a, b) => order[a.urgency] - order[b.urgency] || b.score - a.score)
    .slice(0, 6);

  const labRows = patient.labs
    .flatMap((series) =>
      series.entries.map((e) => ({
        code: series.code,
        date: e.date,
        value: e.value,
        unit: e.unit,
        flag: flagFor(series.code, e.value),
      }))
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  const recentMeds = [...patient.medicines].sort((a, b) => b.startedOn.localeCompare(a.startedOn));
  const nowCount = bundle.cards.filter((c) => c.urgency === 'now').length;
  const criticalCount = bundle.cards.filter((c) => c.severity === 'critical').length;

  return (
    <PortalChrome user={user} people={people} currentPatientId={id}>
      <div className="page prep">
        <div className="prep-top no-print">
          <Link href="/clinic" className="prep-back">
            ← Visit queue
          </Link>
          <div className="prep-actions">
            <PrintButton />
            <Link href={`/p/${id}`} className="btn btn-solid btn-sm">
              Open patient workspace
            </Link>
          </div>
        </div>

        <header className="prep-head">
          <div>
            <div className="eyebrow">visit prep · {shortDate(DEMO_TODAY)}</div>
            <h1>
              {patient.name}
              <span className="story-vitals">
                {patient.age} / {patient.sex}
              </span>
            </h1>
            <div className="cond-chips">
              {patient.conditions.map((c) => (
                <span className="chip chip-solid" key={c}>
                  {CONDITION_LABEL[c] ?? c}
                </span>
              ))}
              {patient.allergies.length > 0 && (
                <span className="chip chip-alert">Allergy: {patient.allergies.join(', ')}</span>
              )}
              {patient.symptoms.length > 0 && (
                <span className="chip chip-quiet">
                  {patient.symptoms.map((s) => symptomLabel(s.code)).join(' · ')}
                </span>
              )}
            </div>
          </div>
          <div className="prep-badge">
            <span className={nowCount > 0 ? 'prep-badge-n alert' : 'prep-badge-n'}>{nowCount}</span>
            <span>today</span>
            <span className="prep-badge-sub">
              {criticalCount} critical · {bundle.cards.length} flags
            </span>
          </div>
        </header>

        <div className="prep-grid">
          <div className="prep-col">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Agenda</h2>
                  <p className="panel-sub">
                    Ordered by action, not alarm. Each line is already phrased as something to ask.
                  </p>
                </div>
              </div>

              {agenda.length === 0 ? (
                <p className="empty">No rule is firing on this record. Ask what to check next.</p>
              ) : (
                <ol className="prep-agenda">
                  {agenda.map((card, i) => (
                    <li key={card.id} className={`prep-card prep-card-${card.severity}`}>
                      <div className="prep-card-top">
                        <span className="prep-num">{String(i + 1).padStart(2, '0')}</span>
                        <span className="chip chip-quiet">{URGENCY_LABEL[card.urgency]}</span>
                        <span className={`sev-chip sev-${card.severity}`}>{SEV_LABEL[card.severity]}</span>
                      </div>
                      <h3>{card.title}</h3>
                      <p className="prep-card-q">“{card.question}”</p>
                      <p className="prep-card-why">{card.insight}</p>
                      <div className="prep-card-foot">
                        <code>{card.ruleId}</code>
                        <span>
                          {card.citation.source} — {card.citation.ref}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Recent labs</h2>
                  <p className="panel-sub">Newest first. Values outside the reference range are marked.</p>
                </div>
              </div>
              <div className="prep-table-wrap">
                <table className="prep-table">
                  <thead>
                    <tr>
                      <th>Test</th>
                      <th>Value</th>
                      <th>Date</th>
                      <th>Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labRows.map((row) => {
                      const def = LAB_DEFS[row.code];
                      return (
                        <tr key={`${row.code}-${row.date}`}>
                          <td>{def.display}</td>
                          <td className="prep-mono">
                            {formatLab(row.code, row.value)} {row.unit}
                          </td>
                          <td>{shortDate(row.date)}</td>
                          <td>
                            <span className={`lab-flag lab-${row.flag}`}>{row.flag}</span>
                          </td>
                        </tr>
                      );
                    })}
                    {labRows.length === 0 && (
                      <tr>
                        <td colSpan={4}>No lab values on the record.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {user.role === 'clinician' && (
              <ClinicNotes
                patientId={id}
                initialNote={patient.clinicianNotes ?? ''}
                lastReviewedAt={patient.lastReviewedAt ?? null}
              />
            )}
          </div>

          <div className="prep-col">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Medicines</h2>
                  <p className="panel-sub">
                    Newest first. {patient.medicines.length} active, {recentMeds.filter((m) => m.startedOn >= '2026-06-01').length} started in the last six months.
                  </p>
                </div>
              </div>
              <div className="prep-table-wrap">
                <table className="prep-table">
                  <thead>
                    <tr>
                      <th>Brand</th>
                      <th>Molecule</th>
                      <th>Since</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMeds.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.brand}</strong>
                          <span className="prep-table-sub">
                            {m.strength} · {m.form}
                          </span>
                        </td>
                        <td>{m.molecule}</td>
                        <td>{shortDate(m.startedOn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Since the last visit</h2>
                  <p className="panel-sub">The record delta a clinician would otherwise rebuild by hand.</p>
                </div>
              </div>
              <ul className="prep-changes">
                {patient.symptoms.map((s) => (
                  <li key={s.id}>
                    <span className="prep-change-kind">symptom</span>
                    <strong>{symptomLabel(s.code)}</strong>
                    <span>
                      since {shortDate(s.since)}
                      {s.note ? ` — ${s.note}` : ''}
                    </span>
                  </li>
                ))}
                {recentMeds
                  .filter((m) => m.startedOn >= '2026-06-01')
                  .slice(0, 4)
                  .map((m) => (
                    <li key={`med-${m.id}`}>
                      <span className="prep-change-kind">medicine</span>
                      <strong>{m.brand}</strong>
                      <span>
                        started {shortDate(m.startedOn)}
                        {m.prescriber ? ` · ${m.prescriber}` : ''}
                      </span>
                    </li>
                  ))}
                {labRows.slice(0, 4).map((row) => (
                  <li key={`lab-${row.code}-${row.date}`}>
                    <span className="prep-change-kind">lab</span>
                    <strong>{LAB_DEFS[row.code].display}</strong>
                    <span>
                      {formatLab(row.code, row.value)} {row.unit} on {shortDate(row.date)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Record summary</h2>
                  <p className="panel-sub">What the patient-facing card engine saw, verbatim.</p>
                </div>
              </div>
              <div className="prep-summary">
                <div>
                  <span className="prep-summary-n">{bundle.meta.rulesRun}</span>
                  <span>rules run</span>
                </div>
                <div>
                  <span className="prep-summary-n">{bundle.cards.length}</span>
                  <span>cards fired</span>
                </div>
                <div>
                  <span className="prep-summary-n">{bundle.meta.ms}ms</span>
                  <span>deterministic runtime</span>
                </div>
              </div>
              <p className="prep-version">
                {bundle.meta.version} · no language model in the clinical path
              </p>
            </section>
          </div>
        </div>
      </div>
    </PortalChrome>
  );
}
