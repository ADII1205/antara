'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Condition, Role } from '@/lib/types';

export type PersonSummary = {
  id: string;
  name: string;
  age: number;
  sex: string;
  conditions: string[];
  medicines: number;
  cards: number;
};

const CONDITION_LABEL: Record<string, string> = {
  t2dm: 'Type 2 diabetes',
  htn: 'High blood pressure',
  ckd: 'Kidney disease',
  hypothyroid: 'Underactive thyroid',
  anemia: 'Anaemia',
  afib: 'Atrial fibrillation',
  oa: 'Osteoarthritis',
  cad: 'Coronary disease',
};

const ALL_CONDITIONS: Condition[] = ['t2dm', 'htn', 'ckd', 'hypothyroid', 'anemia', 'afib', 'oa', 'cad'];

const ROLES: { id: Role; title: string; detail: string; icon: string }[] = [
  { id: 'patient', title: 'This is my record', detail: 'I am managing my own medicines and reports.', icon: '◑' },
  { id: 'caregiver', title: 'I look after someone', detail: 'A parent, partner or relative — I hold the folder.', icon: '◧' },
  { id: 'clinician', title: 'I am a clinician', detail: 'I want the visit queue and a prep sheet per patient.', icon: '✚' },
];

export function Onboarding({
  userName,
  initialRole,
  people,
}: {
  userName: string;
  initialRole: Role;
  people: PersonSummary[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role>(initialRole);
  const [mode, setMode] = useState<'existing' | 'new' | 'clinic'>(
    people.length ? 'existing' : 'new'
  );
  const [patientId, setPatientId] = useState(people[0]?.id ?? '');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'F' | 'M' | 'O'>('F');
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chosen = people.find((p) => p.id === patientId) ?? null;
  const newValid = mode !== 'new' || (name.trim().length >= 2 && Number(age) >= 1 && Number(age) <= 120);
  const canContinue = step === 0 ? true : step === 1 ? newValid && (mode !== 'existing' || !!patientId) : true;

  function toggleCondition(c: Condition) {
    setConditions((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          patientId: mode === 'clinic' ? null : patientId || null,
          newPatient:
            mode === 'new'
              ? { name, age: Number(age), sex, conditions }
              : null,
        }),
      });
      const data = (await res.json()) as { redirect?: string; error?: string };
      if (!res.ok || !data.redirect) {
        setError(data.error ?? 'Could not finish setup.');
        return;
      }
      router.push(data.redirect);
      router.refresh();
    } catch {
      setError('Network error — is the server running?');
    } finally {
      setBusy(false);
    }
  }

  const targetName =
    mode === 'new' ? name.trim() || 'the new record' : mode === 'clinic' ? 'the clinic queue' : chosen?.name;

  return (
    <div className="onb-shell">
      <header className="onb-top">
        <span className="wordmark">
          <span className="logo-dot" />
          Antara
        </span>
        <div className="onb-progress" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`onb-dot ${i <= step ? 'onb-dot-on' : ''}`} />
          ))}
        </div>
        <span className="onb-step-label">Step {step + 1} of 3</span>
      </header>

      <main className="onb-card">
        {step === 0 && (
          <>
            <div className="eyebrow">welcome, {userName.split(' ')[0]}</div>
            <h1>Who is this record for?</h1>
            <p className="onb-lede">
              This changes what opens first. It does not change the clinical rules — those run the
              same for everyone.
            </p>
            <div className="onb-roles">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`onb-role ${role === r.id ? 'onb-role-on' : ''}`}
                  onClick={() => {
                    setRole(r.id);
                    if (r.id === 'clinician') setMode('clinic');
                    else if (mode === 'clinic') setMode('existing');
                  }}
                  aria-pressed={role === r.id}
                >
                  <span className="onb-icon">{r.icon}</span>
                  <strong>{r.title}</strong>
                  <span>{r.detail}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="eyebrow">step two</div>
            <h1>{role === 'clinician' ? 'Which list should open?' : 'Who are we looking after?'}</h1>
            <p className="onb-lede">
              {role === 'clinician'
                ? 'The queue shows everyone with their most time-sensitive question attached.'
                : 'Start from a worked demo record, or create your own and add medicines later.'}
            </p>

            <div className="onb-people">
              {role === 'clinician' && (
                <button
                  type="button"
                  className={`onb-person onb-person-clinic ${mode === 'clinic' ? 'onb-person-on' : ''}`}
                  onClick={() => setMode('clinic')}
                  aria-pressed={mode === 'clinic'}
                >
                  <span className="onb-avatar">✚</span>
                  <span className="onb-person-body">
                    <strong>Clinic queue</strong>
                    <span>All records, sorted by what needs a call today.</span>
                  </span>
                  <span className="onb-check">{mode === 'clinic' ? '✓' : ''}</span>
                </button>
              )}

              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`onb-person ${mode === 'existing' && patientId === p.id ? 'onb-person-on' : ''}`}
                  onClick={() => {
                    setMode('existing');
                    setPatientId(p.id);
                  }}
                  aria-pressed={mode === 'existing' && patientId === p.id}
                >
                  <span className="onb-avatar">{p.name.slice(0, 1)}</span>
                  <span className="onb-person-body">
                    <strong>
                      {p.name} <em>{p.age} / {p.sex}</em>
                    </strong>
                    <span>
                      {p.medicines} medicines · {p.cards} flags ·{' '}
                      {p.conditions.map((c) => CONDITION_LABEL[c] ?? c).join(', ') || 'no conditions'}
                    </span>
                  </span>
                  <span className="onb-check">
                    {mode === 'existing' && patientId === p.id ? '✓' : ''}
                  </span>
                </button>
              ))}

              <button
                type="button"
                className={`onb-person ${mode === 'new' ? 'onb-person-on' : ''}`}
                onClick={() => setMode('new')}
                aria-pressed={mode === 'new'}
              >
                <span className="onb-avatar">+</span>
                <span className="onb-person-body">
                  <strong>Someone new</strong>
                  <span>Create a record from scratch — no demo data.</span>
                </span>
                <span className="onb-check">{mode === 'new' ? '✓' : ''}</span>
              </button>
            </div>

            {mode === 'new' && (
              <div className="onb-new">
                <div className="auth-row">
                  <label className="field">
                    <span>Name</span>
                    <input
                      className="input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                    />
                  </label>
                  <div className="auth-row auth-row-tight">
                    <label className="field">
                      <span>Age</span>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        max={120}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="58"
                      />
                    </label>
                    <label className="field">
                      <span>Sex</span>
                      <select
                        className="input"
                        value={sex}
                        onChange={(e) => setSex(e.target.value as typeof sex)}
                      >
                        <option value="F">Female</option>
                        <option value="M">Male</option>
                        <option value="O">Other</option>
                      </select>
                    </label>
                  </div>
                </div>
                <div className="field">
                  <span>Known conditions (optional)</span>
                  <div className="onb-conds">
                    {ALL_CONDITIONS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`chip onb-cond ${conditions.includes(c) ? 'chip-solid' : 'chip-quiet'}`}
                        onClick={() => toggleCondition(c)}
                        aria-pressed={conditions.includes(c)}
                      >
                        {CONDITION_LABEL[c]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div className="eyebrow">ready</div>
            <h1>{targetName} is set up.</h1>
            <p className="onb-lede">
              Here is what happens in the first minute. You can change all of it later — nothing
              here is locked.
            </p>
            <ol className="onb-plan">
              <li>
                <strong>Open the record.</strong> Medicines, lab reports, symptoms and films in one
                timeline.
              </li>
              <li>
                <strong>Run the rules.</strong> 24 deterministic checks produce cards grouped into
                today, this week, and next visit.
              </li>
              <li>
                <strong>Ask the guide.</strong> A grounded assistant explains a tablet or a lab
                number — it will not change a dose.
              </li>
              {role === 'clinician' && (
                <li>
                  <strong>Work the queue.</strong> Each patient opens a printable prep sheet with a
                  note field for the visit.
                </li>
              )}
            </ol>
            <div className="onb-summary">
              <span className="chip chip-solid">{ROLES.find((r) => r.id === role)?.title}</span>
              <span className="chip chip-quiet">
                {mode === 'clinic' ? 'Clinic queue' : mode === 'new' ? 'New record' : 'Demo record'}
              </span>
              {/* Only the seeded fixtures are demo data; a record you just created starts empty. */}
              <span className="chip chip-quiet">
                {mode === 'new' ? 'starts empty' : 'demo data, resettable'}
              </span>
            </div>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}
          </>
        )}

        <div className="onb-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || busy}
          >
            Back
          </button>
          {step < 2 ? (
            <button
              type="button"
              className="btn btn-solid"
              disabled={!canContinue}
              onClick={() => setStep((s) => Math.min(2, s + 1))}
            >
              Continue →
            </button>
          ) : (
            <button type="button" className="btn btn-solid" onClick={finish} disabled={busy}>
              {busy ? 'Opening…' : 'Open Antara →'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
