'use client';

import { useMemo, useRef, useState } from 'react';
import type { DrugClass, Patient } from '@/lib/types';

type Match = {
  brand: string;
  molecule: string;
  strength: string;
  form: string;
  drugClass: DrugClass;
  confidence: number;
  matchedOn: 'brand' | 'molecule' | 'fuzzy';
};

// Tesseract is loaded from a CDN at runtime, not bundled. Two reasons:
// it keeps the build trivial, and a failed OCR never breaks the app — it just
// falls back to typing, which is what you want in a live demo.
function loadTesseract(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    if (w.Tesseract) return resolve(w.Tesseract);
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    script.async = true;
    script.onload = () => resolve((window as unknown as Record<string, unknown>).Tesseract);
    script.onerror = () => reject(new Error('OCR engine could not load'));
    document.head.appendChild(script);
  });
}

async function ocrImage(file: File): Promise<string> {
  const T = (await loadTesseract()) as {
    recognize: (f: File, lang: string) => Promise<{ data: { text: string } }>;
  };
  const { data } = await T.recognize(file, 'eng');
  return String(data.text ?? '');
}

export function MedicineRail({
  patient,
  busy,
  onAdd,
  onRemove,
}: {
  patient: Patient;
  busy: boolean;
  onAdd: (m: {
    brand: string;
    molecule: string;
    strength: string;
    form: string;
    drugClass: DrugClass;
  }) => void;
  onRemove: (id: string) => void;
}) {
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [status, setStatus] = useState<'idle' | 'ocr' | 'search'>('idle');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const duplicateMolecules = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of patient.medicines) {
      const k = m.molecule.toLowerCase();
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [patient.medicines]);

  async function search(value: string) {
    const q = value.trim();
    if (!q) return;
    setStatus('search');
    setError(null);
    try {
      const res = await fetch('/api/medicines/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: q }),
      });
      const data = (await res.json()) as { matches: Match[] };
      setMatches(data.matches ?? []);
    } catch {
      setError('Lookup failed. Add it manually below.');
      setMatches([]);
    } finally {
      setStatus('idle');
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setStatus('ocr');
    setError(null);
    try {
      const recognized = await ocrImage(file);
      const cleaned = recognized.replace(/\s+/g, ' ').trim();
      setText(cleaned);
      await search(cleaned);
    } catch {
      setError(
        'Could not read that label (no network for the OCR engine?). Type the brand name — it is faster anyway.'
      );
    } finally {
      setStatus('idle');
    }
  }

  function addRow(m: Match) {
    onAdd({
      brand: m.brand,
      molecule: m.molecule,
      strength: m.strength,
      form: m.form,
      drugClass: m.drugClass,
    });
    setMatches([]);
    setText('');
  }

  function addAsTyped() {
    const name = text.trim();
    if (!name) return;
    onAdd({
      brand: name,
      molecule: name,
      strength: '',
      form: 'tablet',
      drugClass: 'other',
    });
    setMatches([]);
    setText('');
  }

  return (
    <section className="panel rail-panel">
      <div className="panel-head">
        <h2>Medicine drawer</h2>
        <span className="count">{patient.medicines.length}</span>
      </div>

      <ul className="med-list">
        {patient.medicines.map((m) => {
          const dup = duplicateMolecules.has(m.molecule.toLowerCase());
          return (
            <li key={m.id} className={`med ${dup ? 'med-dup' : ''}`}>
              <div className="med-main">
                <span className="med-brand">{m.brand}</span>
                <span className="med-mol">{m.molecule}</span>
              </div>
              <div className="med-meta">
                <span className="chip chip-quiet">{m.drugClass}</span>
                {m.strength && <span className="chip chip-quiet">{m.strength}</span>}
                {dup && <span className="chip chip-alert">duplicate</span>}
              </div>
              <button
                type="button"
                className="med-x"
                title="Remove"
                aria-label={`Remove ${m.brand}`}
                onClick={() => onRemove(m.id)}
                disabled={busy}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>

      <div className="scanner">
        <div className="scanner-label">Scan a strip or box</div>
        <div className="scanner-row">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => fileRef.current?.click()}
            disabled={status !== 'idle'}
          >
            {status === 'ocr' ? 'Reading photo…' : 'Use camera'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <span className="scanner-or">or type</span>
        </div>

        <div className="scanner-row">
          <input
            className="input"
            placeholder="e.g. Telma 40, Zerodol, Thyronorm"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') search(text);
            }}
          />
          <button
            type="button"
            className="btn btn-solid btn-sm"
            onClick={() => search(text)}
            disabled={busy || status !== 'idle' || !text.trim()}
          >
            {status === 'search' ? '…' : 'Match'}
          </button>
        </div>

        {error && <p className="hint hint-warn">{error}</p>}

        {matches.length > 0 && (
          <div className="match-box">
            <div className="match-head">
              {matches[0].confidence >= 0.85
                ? 'Best matches'
                : 'Not confident — pick one or add as typed'}
            </div>
            {matches.map((m) => (
              <button
                key={`${m.brand}-${m.strength}`}
                type="button"
                className="match"
                onClick={() => addRow(m)}
                disabled={busy}
              >
                <span className="match-brand">{m.brand}</span>
                <span className="match-mol">
                  {m.molecule} {m.strength} · {m.drugClass}
                </span>
                <span className="match-conf">{Math.round(m.confidence * 100)}%</span>
              </button>
            ))}
            <button type="button" className="btn btn-ghost btn-sm full" onClick={addAsTyped}>
              Add “{text}” exactly as typed
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
