'use client';

import type { ImagingResult } from '@/lib/imaging';

// ---------------------------------------------------------------------------
// Imaging panel.
//
// Positioning: change detection, not diagnosis. "New since the prior film" is
// the clinically useful sentence, and a low-confidence box is shown as
// "below our threshold" instead of being hidden or over-claimed.
// ---------------------------------------------------------------------------

function Film({ result }: { result: ImagingResult }) {
  return (
    <div className="film" aria-label={`${result.region} ${result.modality}`}>
      <div className="film-lungs" />
      <div className="film-spine" />
      {result.findings.map((f, i) => (
        <div
          key={i}
          className={`bbox ${f.isNew ? 'bbox-new' : ''} ${
            f.confidence < 0.5 ? 'bbox-weak' : ''
          }`}
          style={{
            left: `${f.box[0]}%`,
            top: `${f.box[1]}%`,
            width: `${f.box[2]}%`,
            height: `${f.box[3]}%`,
          }}
          title={`${f.label} · ${Math.round(f.confidence * 100)}%`}
        />
      ))}
      <div className="film-tag">{result.modality}</div>
    </div>
  );
}

export function ImagingPanel({ results }: { results: ImagingResult[] }) {
  if (results.length === 0) {
    return (
      <section className="panel" id="imaging">
        <div className="panel-head">
          <div>
            <h2>Imaging</h2>
            <p className="panel-sub">No films on file for this patient yet.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="panel" id="imaging">
      <div className="panel-head">
        <div>
          <h2>Imaging</h2>
          <p className="panel-sub">
            Change against the prior study, not a diagnosis. Engine:{' '}
            <code>{results[0].engine}</code>
          </p>
        </div>
      </div>

      {results.map((r) => (
        <div className="study" key={r.studyId}>
          <div className="study-head">
            <div>
              <h3>{r.title}</h3>
              <span className="study-meta">
                {r.date}
                {r.priorDate ? ` · prior ${r.priorDate}` : ' · no prior for comparison'} ·{' '}
                {r.ms}ms
              </span>
            </div>
            {r.newFindings.length > 0 ? (
              <span className="chip chip-alert">{r.newFindings.length} new since prior</span>
            ) : (
              <span className="chip chip-quiet">no new finding</span>
            )}
          </div>

          <div className="study-body">
            <Film result={r} />

            <div className="findings">
              {r.findings.map((f, i) => (
                <div className={`finding ${f.isNew ? 'finding-new' : ''}`} key={i}>
                  <div className="finding-top">
                    <span className="finding-label">{f.label}</span>
                    {f.isNew && <span className="chip chip-alert">new</span>}
                  </div>
                  <div className="conf-bar">
                    <div
                      className={`conf-fill ${f.confidence < 0.5 ? 'conf-weak' : ''}`}
                      style={{ width: `${Math.round(f.confidence * 100)}%` }}
                    />
                    <span>{Math.round(f.confidence * 100)}%</span>
                  </div>
                  {f.note && <p className="finding-note">{f.note}</p>}
                  {f.confidence < 0.5 && (
                    <p className="finding-note finding-weak">
                      Below our reporting threshold — surfaced, not called.
                    </p>
                  )}
                </div>
              ))}

              <p className="disclaimer">{r.disclaimer}</p>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
