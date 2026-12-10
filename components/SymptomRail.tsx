'use client';

import { useState } from 'react';
import type { Patient, SymptomCode } from '@/lib/types';
import { DEMO_TODAY } from '@/lib/clock';
import { SYMPTOMS } from '@/lib/symptoms';

// ---------------------------------------------------------------------------
// The symptom rail.
//
// Why this exists at all: a lab report describes the body, not the person. The
// complaints between visits — dizzy on standing, black stools, aching thighs —
// are what turn a collection of numbers into a specific question.
//
// The vocabulary is fixed on purpose. Seven codes, each mapping to at least one
// rule. That keeps the reasoning deterministic and the demo honest.
// ---------------------------------------------------------------------------

export function SymptomRail({
  patient,
  busy,
  onAdd,
  onRemove,
}: {
  patient: Patient;
  busy: boolean;
  onAdd: (code: SymptomCode, since: string) => void;
  onRemove: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [since, setSince] = useState(DEMO_TODAY);
  const [error, setError] = useState<string | null>(null);

  const active = new Set(patient.symptoms.map((s) => s.code));

  return (
    <section className="panel rail-panel">
      <div className="panel-head">
        <h2>Symptoms</h2>
        <span className="count">{patient.symptoms.length}</span>
      </div>

      <p className="rail-lede">
        What the patient reports between visits. Each note is checked against the medicines and the
        lab trends — a complaint plus a drug is a question; a complaint alone is a guess.
      </p>

      {patient.symptoms.length === 0 ? (
        <p className="hint">Nothing recorded. Tap below if there is a complaint worth carrying into
          the visit.</p>
      ) : (
        <ul className="symptom-list">
          {patient.symptoms.map((s) => {
            const def = SYMPTOMS.find((d) => d.code === s.code);
            return (
              <li key={s.id} className="symptom-item">
                <div className="symptom-item-main">
                  <span className="symptom-item-name">{def?.label ?? s.code}</span>
                  <span className="symptom-item-since">
                    since {s.since}
                    {s.note ? ` · ${s.note}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="med-x"
                  title="Remove"
                  aria-label={`Remove ${def?.label ?? s.code}`}
                  onClick={() => onRemove(s.id)}
                  disabled={busy}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        className="btn btn-ghost btn-sm full"
        onClick={() => setAdding((v) => !v)}
      >
        {adding ? 'Close' : '+ Record a symptom'}
      </button>

      {adding && (
        <div className="symptom-add">
          <label className="field-label" htmlFor="symptom-since">
            First noticed
          </label>
          <input
            id="symptom-since"
            type="date"
            className="input"
            value={since}
            max={DEMO_TODAY}
            onChange={(e) => {
              setError(null);
              setSince(e.target.value || DEMO_TODAY);
            }}
          />

          {error && <p className="hint hint-warn">{error}</p>}

          <div className="symptom-grid">
            {SYMPTOMS.map((s) => {
              const on = active.has(s.code);
              return (
                <button
                  key={s.code}
                  type="button"
                  className={`symptom-option ${on ? 'symptom-on' : ''}`}
                  disabled={busy || on}
                  title={on ? 'Already recorded' : s.hint}
                  onClick={() => {
                    if (!since) {
                      setError('Pick the date it started — the rule needs it to line up with a medicine.');
                      return;
                    }
                    onAdd(s.code, since);
                    setAdding(false);
                  }}
                >
                  <span className="symptom-name">{s.label}</span>
                  <span className="symptom-hint">{on ? 'already recorded' : s.hint}</span>
                </button>
              );
            })}
          </div>

          <p className="hint">
            The start date matters. A cough that began three weeks after a new tablet is a side
            effect; the same cough with no medicine change is a different problem.
          </p>
        </div>
      )}
    </section>
  );
}
