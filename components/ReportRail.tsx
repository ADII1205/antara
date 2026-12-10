'use client';

import { useState } from 'react';
import { REPORT_SAMPLES } from '@/data/demo/reportSamples';
import type { LabCode } from '@/lib/types';
import { LAB_DEFS, formatLab } from '@/lib/units';

type Parsed = {
  code: LabCode;
  value: number;
  unit: string;
  date: string;
  raw: string;
  warning?: string;
};

type ParseResponse = {
  labs: Parsed[];
  detectedDate: string | null;
  warnings: string[];
  count: number;
};

export function ReportRail({
  busy,
  onMerge,
}: {
  busy: boolean;
  onMerge: (text: string) => void;
}) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function useSample(id: string) {
    const sample = REPORT_SAMPLES.find((s) => s.id === id);
    if (!sample) return;
    setText(sample.text);
    setParsed(null);
    setError(null);
  }

  async function parse() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/reports/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as ParseResponse & { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Could not parse that report.');
        setParsed(null);
      } else {
        setParsed(data);
      }
    } catch {
      setError('Parse request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel rail-panel">
      <div className="panel-head">
        <h2>Reports</h2>
      </div>

      <div className="sample-row">
        {REPORT_SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="sample"
            onClick={() => useSample(s.id)}
            title={s.label}
          >
            {s.label.split('—')[0].trim()}
          </button>
        ))}
      </div>

      <textarea
        className="textarea"
        rows={7}
        placeholder={'Paste report text, e.g.\nHbA1c 7.8 %\nSerum Creatinine 1.3 mg/dL\nPotassium 4.6 mmol/L'}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setParsed(null);
        }}
      />

      <div className="row-actions">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={parse}
          disabled={loading || !text.trim()}
        >
          {loading ? 'Parsing…' : 'Parse'}
        </button>
        <button
          type="button"
          className="btn btn-solid btn-sm"
          onClick={() => onMerge(text)}
          disabled={busy || !parsed || parsed.labs.length === 0}
        >
          File into timeline
        </button>
      </div>

      {error && <p className="hint hint-warn">{error}</p>}

      {parsed && (
        <div className="parse-result">
          <div className="match-head">
            {parsed.count} value{parsed.count === 1 ? '' : 's'} recognised
            {parsed.detectedDate ? ` · dated ${parsed.detectedDate}` : ' · no date found'}
          </div>
          <ul className="parsed-list">
            {parsed.labs.map((l, i) => (
              <li key={`${l.code}-${i}`}>
                <span className="parsed-name">{LAB_DEFS[l.code].display}</span>
                <span className="parsed-value">
                  {formatLab(l.code, l.value)} <small>{l.unit}</small>
                </span>
              </li>
            ))}
          </ul>
          {parsed.warnings.length > 0 && (
            <ul className="warnings">
              {parsed.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
