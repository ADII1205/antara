import Link from 'next/link';
import { runEval } from '@/lib/eval';
import { RULE_LABELS } from '@/data/demo/expected';
import { CLINICAL_RULES } from '@/lib/rules';

export const metadata = { title: 'Eval scorecard' };

const pct = (n: number) => `${(n * 100).toFixed(0)}%`;

export default function EvalPage() {
  const s = runEval();

  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav className="topnav">
          <Link href="/demo/meera">Open demo</Link>
          <Link href="/eval" className="nav-on">
            Eval scorecard
          </Link>
        </nav>
      </header>

      <section className="eval-hero">
        <div className="eyebrow">eval harness</div>
        <h1>Does the engine fire on exactly what we said it would?</h1>
        <p>
          Before the demo, each patient&apos;s expected findings were written down in{' '}
          <code>data/demo/expected.ts</code>. This page runs the real rule engine and compares.
          Precision counts cards we raised that we did not expect; recall counts expected cards we
          missed. A new rule that starts firing where it should not turns this red immediately.
        </p>
      </section>

      <div className="metrics">
        <div className={`metric ${s.macroPrecision >= 1 ? 'ok' : 'bad'}`}>
          <div className="label">Precision</div>
          <div className="value">{pct(s.macroPrecision)}</div>
        </div>
        <div className={`metric ${s.macroRecall >= 1 ? 'ok' : 'bad'}`}>
          <div className="label">Recall</div>
          <div className="value">{pct(s.macroRecall)}</div>
        </div>
        <div className={`metric ${s.macroF1 >= 1 ? 'ok' : 'bad'}`}>
          <div className="label">F1</div>
          <div className="value">{s.macroF1.toFixed(2)}</div>
        </div>
        <div className="metric">
          <div className="label">Rules in engine</div>
          <div className="value">{s.ruleCount}</div>
        </div>
        <div className="metric">
          <div className="label">Cards raised</div>
          <div className="value">{s.totalActual}</div>
        </div>
        <div className={`metric ${s.passed ? 'ok' : 'bad'}`}>
          <div className="label">Verdict</div>
          <div className="value">{s.passed ? 'green' : 'drift'}</div>
        </div>
      </div>

      <table className="eval-table">
        <thead>
          <tr>
            <th style={{ width: '18%' }}>Patient</th>
            <th>Expected</th>
            <th>Raised</th>
            <th style={{ width: '12%' }}>Result</th>
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r) => (
            <tr key={r.patientId}>
              <td>
                <strong>{r.name}</strong>
                <br />
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-3)' }}>{r.ms}ms</span>
              </td>
              <td>
                {r.expected.map((id) => (
                  <span className="rule-pill" key={id}>
                    {RULE_LABELS[id] ?? id}
                  </span>
                ))}
              </td>
              <td>
                {r.actual.map((id) => (
                  <span
                    className={`rule-pill ${r.falsePositives.includes(id) ? 'bad' : ''}`}
                    key={id}
                  >
                    {RULE_LABELS[id] ?? id}
                  </span>
                ))}
                {r.falseNegatives.map((id) => (
                  <span className="rule-pill miss" key={id}>
                    missed: {RULE_LABELS[id] ?? id}
                  </span>
                ))}
              </td>
              <td>
                {r.falsePositives.length === 0 && r.falseNegatives.length === 0 ? (
                  <span className="status-ok">exact</span>
                ) : (
                  <span className="status-bad">
                    +{r.falsePositives.length} / −{r.falseNegatives.length}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="section-title" style={{ marginTop: 34 }}>
        <h2>Rule catalogue</h2>
        <span className="chip chip-quiet">{CLINICAL_RULES.length} deterministic rules</span>
      </div>

      <table className="eval-table">
        <thead>
          <tr>
            <th style={{ width: '24%' }}>Rule</th>
            <th style={{ width: '14%' }}>Category</th>
            <th>What it encodes</th>
          </tr>
        </thead>
        <tbody>
          {CLINICAL_RULES.map((r) => (
            <tr key={r.id}>
              <td>
                <code>{r.id}</code>
                <br />
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-2)' }}>{r.name}</span>
              </td>
              <td>
                <span className="chip chip-quiet">{r.category}</span>
              </td>
              <td style={{ color: 'var(--ink-2)' }}>{r.rationale}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="footnote">
        The rule engine is pure TypeScript with no network calls and no model inference, so this
        page is the ground truth for clinical behaviour. Add a patient to{' '}
        <code>data/demo/patients.ts</code>, add your expectations, and the scorecard extends
        itself.
      </p>
    </div>
  );
}
