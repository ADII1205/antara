'use client';

import { useState } from 'react';
import type { LabCode, LabEntry } from '@/lib/types';
import { LAB_DEFS, flagFor, formatLab } from '@/lib/units';
import { explain } from '@/lib/glossary';

// ---------------------------------------------------------------------------
// The timeline panel.
//
// Not a chart for the sake of a chart. Each row answers one question: is this
// number moving, and in which direction. The delta chip is the point; the
// sparkline is decoration that makes it legible at a glance.
//
// The glossary toggle is the plain-language layer. Telling someone their eGFR
// fell is useless if they do not know what an eGFR is — and the audience for
// this app is not going to open a second tab to find out.
// ---------------------------------------------------------------------------

type Row = {
  code: LabCode;
  entries: LabEntry[];
};

function Spark({ entries }: { entries: LabEntry[] }) {
  const w = 132;
  const h = 34;
  const pad = 4;
  const values = entries.map((e) => e.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const points = entries.map((e, i) => {
    const x =
      entries.length === 1
        ? w / 2
        : pad + (i / (entries.length - 1)) * (w - pad * 2);
    const y = h - pad - ((e.value - min) / span) * (h - pad * 2);
    return { x, y };
  });

  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-hidden>
      {entries.length > 1 && (
        <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {points.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={i === points.length - 1 ? 3.4 : 2.2}
          className={i === points.length - 1 ? 'spark-last' : 'spark-dot'}
        />
      ))}
    </svg>
  );
}

export function Timeline({ labs }: { labs: Row[] }) {
  const [explained, setExplained] = useState<LabCode | null>(null);
  const rows = labs.filter((l) => l.entries.length > 0);

  return (
    <section className="panel" id="timeline">
      <div className="panel-head">
        <div>
          <h2>Timeline</h2>
          <p className="panel-sub">
            {rows.length} markers tracked across {rows.reduce((s, r) => s + r.entries.length, 0)}{' '}
            readings. Direction matters more than any single value — tap{' '}
            <span className="glossary-inline">?</span> if a name means nothing to you.
          </p>
        </div>
      </div>

      <div className="timeline">
        {rows.map((row) => {
          const def = LAB_DEFS[row.code];
          const sorted = [...row.entries].sort((a, b) => a.date.localeCompare(b.date));
          const last = sorted[sorted.length - 1];
          const first = sorted[0];
          const delta = sorted.length > 1 ? ((last.value - first.value) / (first.value || 1)) * 100 : null;
          const flag = flagFor(row.code, last.value);
          const open = explained === row.code;
          const gloss = explain(row.code);

          return (
            <div className={`tl-item ${open ? 'tl-open' : ''}`} key={row.code}>
              <div className="tl-row">
                <div className="tl-name">
                  <span className="tl-label">
                    {def.display}
                    <button
                      type="button"
                      className="glossary-btn"
                      aria-expanded={open}
                      aria-label={`What is ${def.display}?`}
                      onClick={() => setExplained(open ? null : row.code)}
                    >
                      ?
                    </button>
                  </span>
                  <span className="tl-dates">
                    {first.date}
                    {sorted.length > 1 ? ` → ${last.date}` : ''}
                  </span>
                </div>

                <Spark entries={sorted} />

                <div className="tl-values">
                  <span className={`tl-now flag-${flag}`}>
                    {formatLab(row.code, last.value)}
                    <small>{def.unit}</small>
                  </span>
                  {delta !== null && (
                    <span className={`delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}`}>
                      {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta).toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

              {open && (
                <div className="glossary">
                  <p>
                    <span className="glossary-tag">What it is</span>
                    {gloss.what}
                  </p>
                  <p>
                    <span className="glossary-tag">Why it matters</span>
                    {gloss.why}
                  </p>
                  <p>
                    <span className="glossary-tag">What moves it</span>
                    {gloss.moves}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
