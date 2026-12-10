'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PatientBundle } from '@/lib/bundle';
import type { DrugClass, SymptomCode } from '@/lib/types';
import { RiskPanel } from './RiskPanel';
import { Timeline } from './Timeline';
import { MedicineRail } from './MedicineRail';
import { SymptomRail } from './SymptomRail';
import { ReportRail } from './ReportRail';
import { DietPanel } from './DietPanel';
import { ImagingPanel } from './ImagingPanel';
import { WhatIf } from './WhatIf';
import { CostPanel } from './CostPanel';
import { QuestionsSheet } from './QuestionsSheet';

const DEMO_LINKS = [
  { id: 'meera', label: 'Meera' },
  { id: 'ravi', label: 'Ravi' },
  { id: 'asha', label: 'Asha' },
];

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

type Action =
  | {
      type: 'add-medicine';
      medicine: {
        brand: string;
        molecule: string;
        strength: string;
        form: string;
        drugClass: DrugClass;
      };
    }
  | { type: 'remove-medicine'; medicineId: string }
  | { type: 'merge-report'; text: string }
  | { type: 'add-symptom'; code: SymptomCode; since: string }
  | { type: 'remove-symptom'; symptomId: string }
  | { type: 'reset' };

export function Workspace({ initial }: { initial: PatientBundle }) {
  const [bundle, setBundle] = useState<PatientBundle>(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState<{ path: string; copied: boolean } | null>(null);
  const [sharing, setSharing] = useState(false);

  const patientId = bundle.patient.id;

  async function act(body: Action) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/patients/${patientId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as PatientBundle & { error?: string; notice?: string };
      if (!res.ok) {
        setError(data.error ?? 'That action failed.');
        return;
      }
      setBundle(data);
      setNotice(data.notice ?? null);
      window.setTimeout(() => setNotice(null), 4200);
    } catch {
      setError('Network error — is the dev server still running?');
    } finally {
      setBusy(false);
    }
  }

  async function makeShare() {
    setSharing(true);
    setError(null);
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId }),
      });
      const data = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setError(data.error ?? 'Could not create a share link.');
        return;
      }
      const url = new URL(data.path, window.location.origin).toString();
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = false;
      }
      setShare({ path: data.path, copied });
      setNotice(
        copied
          ? 'Read-only link copied — send it to a family member.'
          : 'Read-only link created. Copy it from the panel.'
      );
      window.setTimeout(() => setNotice(null), 4200);
    } catch {
      setError('Network error — is the dev server still running?');
    } finally {
      setSharing(false);
    }
  }

  const p = bundle.patient;

  return (
    <div className="shell">
      <header className="topbar no-print">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav className="topnav">
          {DEMO_LINKS.map((d) => (
            <Link
              key={d.id}
              href={`/demo/${d.id}`}
              className={d.id === patientId ? 'nav-on' : ''}
            >
              {d.label}
            </Link>
          ))}
          <Link href="/eval" className="nav-eval">
            Eval scorecard
          </Link>
        </nav>
      </header>

      <section className="story no-print">
        <div className="story-main">
          <div className="story-kicker">between-visit copilot</div>
          <h1>
            {p.name}
            <span className="story-vitals">
              {p.age} / {p.sex}
            </span>
          </h1>
          <div className="cond-chips">
            {p.conditions.map((c) => (
              <span className="chip chip-solid" key={c}>
                {CONDITION_LABEL[c] ?? c}
              </span>
            ))}
            {p.allergies.length > 0 && (
              <span className="chip chip-alert">Allergy: {p.allergies.join(', ')}</span>
            )}
          </div>
          <p className="story-narrative">{p.narrative}</p>
        </div>
        <div className="story-side">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={makeShare}
            disabled={sharing}
          >
            {sharing ? 'Creating link…' : share ? 'Copy link again' : 'Share with family'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => act({ type: 'reset' })}
            disabled={busy}
          >
            Reset patient
          </button>

          {share && (
            <div className="share-box">
              <span className={`share-label ${share.copied ? 'share-ok' : ''}`}>
                {share.copied ? '✓ Link copied' : 'Read-only link'}
              </span>
              <Link href={share.path} className="share-link">
                Open summary →
              </Link>
              {!share.copied && (
                <input
                  className="input share-input"
                  readOnly
                  value={`${window.location.origin}${share.path}`}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Read-only share link"
                />
              )}
            </div>
          )}
        </div>
      </section>

      {(notice || error) && (
        <div className={`toast no-print ${error ? 'toast-err' : ''}`} role="status">
          {error ?? notice}
        </div>
      )}

      <main className="grid no-print">
        <aside className="rail">
          <MedicineRail
            patient={p}
            busy={busy}
            onAdd={(medicine) => act({ type: 'add-medicine', medicine })}
            onRemove={(medicineId) => act({ type: 'remove-medicine', medicineId })}
          />
          <SymptomRail
            patient={p}
            busy={busy}
            onAdd={(code, since) => act({ type: 'add-symptom', code, since })}
            onRemove={(symptomId) => act({ type: 'remove-symptom', symptomId })}
          />
          <ReportRail busy={busy} onMerge={(text) => act({ type: 'merge-report', text })} />
        </aside>

        <div className="stage">
          <RiskPanel patient={p} cards={bundle.cards} onPrint={() => window.print()} />
          <WhatIf patient={p} cards={bundle.cards} />
          <Timeline labs={p.labs} />
          <DietPanel diet={bundle.diet} />
          <CostPanel cost={bundle.cost} />
          <ImagingPanel results={bundle.imaging} />

          <footer className="engine-foot">
            <span>
              {bundle.meta.rulesRun} rules evaluated · {bundle.meta.fired} cards ·{' '}
              {bundle.meta.ms}ms
            </span>
            <span className="engine-version">{bundle.meta.version}</span>
          </footer>
        </div>
      </main>

      <QuestionsSheet patient={p} cards={bundle.cards} />
    </div>
  );
}
