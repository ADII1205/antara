'use client';

import { useEffect, useRef, useState } from 'react';
import type { GuideAnswer } from '@/lib/guide';

type Msg =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; answer: GuideAnswer; ms?: number };

const DEFAULT_CHIPS = [
  'What is my main risk?',
  'What should I ask my doctor?',
  'What does my kidney number mean?',
  'How much would generics save?',
];

let counter = 0;
function nextId(): string {
  counter += 1;
  return `m${counter}`;
}

export function GuidePanel({
  patientId,
  patientName,
  suggestions = [],
}: {
  patientId: string;
  patientName: string;
  suggestions?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      answer: {
        title: `Hi — I have ${patientName.split(' ')[0]}'s record open`,
        paragraphs: [
          'Ask me about any tablet in the list, a lab number, a symptom, or what to raise at the next appointment.',
          'I read this one record and the patient leaflet for each medicine. I do not diagnose, and I will not change a dose.',
        ],
        bullets: ['Try a brand name, a molecule, or a number from the timeline.'],
        citations: [
          {
            label: 'Antara guide',
            detail: 'Deterministic retrieval over the current record — no model decides a clinical claim.',
          },
        ],
        chips: suggestions.length
          ? suggestions.slice(0, 3).map((t) => `Why is “${t}” flagged?`)
          : DEFAULT_CHIPS.slice(0, 3),
      },
    },
  ]);

  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sendRef = useRef<(q: string) => void>(() => {});

  useEffect(() => {
    if (!open) return;
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy, open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onAsk(e: Event) {
      const question = (e as CustomEvent<{ question?: string }>).detail?.question;
      setOpen(true);
      if (question) sendRef.current(question);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('antara:ask', onAsk);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('antara:ask', onAsk);
    };
  }, []);

  async function send(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setError(null);
    setBusy(true);

    const history = msgs
      .filter((m) => m.id !== 'welcome')
      .map((m) =>
        m.role === 'user'
          ? { role: 'user' as const, text: m.text }
          : {
              role: 'assistant' as const,
              text: [m.answer.title, ...m.answer.paragraphs].join(' '),
            }
      );

    setMsgs((prev) => [...prev, { id: nextId(), role: 'user', text }]);
    setInput('');

    try {
      const res = await fetch('/api/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, question: text, history }),
      });
      const data = (await res.json()) as {
        answer?: GuideAnswer;
        meta?: { ms?: number };
        error?: string;
      };
      if (!res.ok || !data.answer) {
        setError(data.error ?? 'The guide could not answer that.');
        return;
      }
      setMsgs((prev) => [
        ...prev,
        { id: nextId(), role: 'assistant', answer: data.answer!, ms: data.meta?.ms },
      ]);
    } catch {
      setError('Network error — is the server running?');
    } finally {
      setBusy(false);
    }
  }

  sendRef.current = send;

  const latest = [...msgs].reverse().find((m) => m.role === 'assistant');

  return (
    <>
      <button
        type="button"
        className={`guide-fab no-print ${open ? 'guide-fab-hidden' : ''}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <span className="guide-fab-mark">✦</span>
        Ask Antara
      </button>

      {open && (
        <>
          <div className="guide-backdrop no-print" onClick={() => setOpen(false)} />
          <aside
            className="guide-drawer no-print"
            role="dialog"
            aria-modal="true"
            aria-label="Ask Antara"
          >
            <header className="guide-head">
              <div>
                <span className="guide-kicker">grounded guide</span>
                <h2>Ask Antara</h2>
              </div>
              <button
                type="button"
                className="guide-close"
                onClick={() => setOpen(false)}
                aria-label="Close guide"
              >
                ×
              </button>
            </header>

            <div className="guide-scope">
              Reads {patientName}&apos;s record only · shows its source · never changes a dose
            </div>

            <div className="guide-log" ref={logRef} aria-live="polite">
              {msgs.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="guide-msg guide-user">
                    <p>{m.text}</p>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`guide-msg guide-bot ${m.answer.tone ? `guide-tone-${m.answer.tone}` : ''}`}
                  >
                    <h3>{m.answer.title}</h3>
                    {m.answer.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    {m.answer.bullets && m.answer.bullets.length > 0 && (
                      <ul>
                        {m.answer.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                    {m.answer.citations.length > 0 && (
                      <details className="guide-cites">
                        <summary>
                          Where this came from ({m.answer.citations.length})
                        </summary>
                        <ul>
                          {m.answer.citations.map((c, i) => (
                            <li key={i}>
                              <strong>{c.label}</strong>
                              <span>{c.detail}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {m.answer.chips.length > 0 && (
                      <div className="guide-chips">
                        {m.answer.chips.slice(0, 4).map((c) => (
                          <button key={c} type="button" onClick={() => send(c)} disabled={busy}>
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}

              {busy && (
                <div className="guide-msg guide-bot guide-typing">
                  <span />
                  <span />
                  <span />
                </div>
              )}

              {error && (
                <div className="guide-msg guide-error" role="alert">
                  {error}
                </div>
              )}
            </div>

            <form
              className="guide-form"
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
            >
              <input
                ref={inputRef}
                className="input guide-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about a tablet, a lab number, a symptom…"
                aria-label="Ask the guide"
              />
              <button
                type="submit"
                className="btn btn-solid guide-send"
                disabled={busy || !input.trim()}
              >
                Send
              </button>
            </form>

            <div className="guide-foot">
              <span>
                {latest && latest.role === 'assistant' && latest.ms
                  ? `answered in ${latest.ms}ms`
                  : 'no model in the clinical path'}
              </span>
              <span>not medical advice</span>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
