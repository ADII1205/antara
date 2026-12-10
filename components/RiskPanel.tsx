'use client';

import { useState } from 'react';
import type { Patient, RiskCard, Severity, Urgency } from '@/lib/types';
import { SpeechButton } from './Speech';

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Act on this',
  warning: 'Worth raising',
  info: 'Context',
};

// Severity is the clinical weight; urgency is what the person does about it.
// A card in "Today" is not scarier than a card in "Next visit" — it is simply
// time-sensitive. Grouping by the action removes the "wall of red" problem.
const URGENCY: Record<Urgency, { heading: string; sub: string }> = {
  now: { heading: 'Today', sub: 'Call the clinic, or go in' },
  soon: { heading: 'This week', sub: 'Bring it up at the next conversation' },
  routine: { heading: 'Next visit', sub: 'Context to carry into the consultation' },
};

const URGENCY_ORDER: Urgency[] = ['now', 'soon', 'routine'];

function RiskCardItem({ card }: { card: RiskCard }) {
  const [open, setOpen] = useState(card.severity !== 'info');

  return (
    <article className={`risk risk-${card.severity}`}>
      <div className="risk-top">
        <span className="sev-chip">{SEVERITY_LABEL[card.severity]}</span>
        <span className="conf" title="How strongly the rule's conditions were met">
          {Math.round(card.confidence * 100)}% match
        </span>
      </div>

      <h3>{card.title}</h3>
      <p className="risk-insight">{card.insight}</p>

      <button
        type="button"
        className="risk-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? 'Hide' : 'Show'} the evidence ({card.evidence.length})
      </button>

      {open && (
        <ul className="evidence">
          {card.evidence.map((e, i) => (
            <li key={i} className={`ev ev-${e.kind}`}>
              <span className="ev-kind">{e.kind}</span>
              <span className="ev-label">{e.label}</span>
              <span className="ev-value">{e.value}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="ask">
        <span className="ask-label">Ask your doctor</span>
        <p>{card.question}</p>
        <SpeechButton text={card.question} label="Hear it" />
      </div>

      <div className="risk-foot">
        <a href={card.citation.url} target="_blank" rel="noreferrer">
          {card.citation.source} — {card.citation.ref}
        </a>
        <code>{card.ruleId}</code>
      </div>

      <button
        type="button"
        className="risk-ask no-print"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent('antara:ask', {
              detail: { question: `Why did this fire? ${card.title}` },
            })
          )
        }
      >
        ✦ Ask Antara about this card
      </button>
    </article>
  );
}

function Triage({ cards }: { cards: RiskCard[] }) {
  const counts = URGENCY_ORDER.map((u) => ({
    urgency: u,
    n: cards.filter((c) => c.urgency === u).length,
  }));

  return (
    <div className="triage" role="list" aria-label="Triage summary">
      {counts.map(({ urgency, n }) => (
        <div className={`triage-cell triage-${urgency} ${n === 0 ? 'triage-zero' : ''}`} key={urgency} role="listitem">
          <span className="triage-n">{n}</span>
          <div className="triage-text">
            <span className="triage-head">{URGENCY[urgency].heading}</span>
            <span className="triage-sub">{URGENCY[urgency].sub}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RiskPanel({
  patient,
  cards,
  onPrint,
}: {
  patient: Patient;
  cards: RiskCard[];
  onPrint: () => void;
}) {
  const spoken = cards
    .slice(0, 3)
    .map((c, i) => `Issue ${i + 1}. ${c.title}. ${c.insight} Ask your doctor: ${c.question}`)
    .join(' ');

  const critical = cards.filter((c) => c.severity === 'critical').length;
  const labValues = patient.labs.reduce((s, l) => s + l.entries.length, 0);

  const grouped = URGENCY_ORDER.map((urgency) => ({
    urgency,
    items: cards.filter((c) => c.urgency === urgency),
  })).filter((g) => g.items.length > 0);

  return (
    <section className="panel" id="risks">
      <div className="panel-head">
        <div>
          <h2>
            Risk cards
            {critical > 0 && <span className="critical-pip">{critical} critical</span>}
          </h2>
          <p className="panel-sub">
            Everything here is generated from {patient.medicines.length} medicines, {labValues} lab
            values and {patient.symptoms.length} symptom
            {patient.symptoms.length === 1 ? '' : 's'}. No language model decides any clinical
            claim.
          </p>
        </div>
        <div className="panel-actions">
          <SpeechButton text={spoken} />
          <button type="button" className="btn btn-solid btn-sm" onClick={onPrint}>
            Print questions
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <p className="empty">
          Nothing needs flagging from this data. That is a real result — but check that the
          patient&apos;s medicines were actually scanned in.
        </p>
      ) : (
        <>
          <Triage cards={cards} />

          <div className="cards">
            {grouped.map(({ urgency, items }) => (
              <section className={`urgent-group urgent-${urgency}`} key={urgency}>
                <header className="urgent-head">
                  <h3>{URGENCY[urgency].heading}</h3>
                  <span className="urgent-sub">
                    {URGENCY[urgency].sub} · {items.length} card{items.length > 1 ? 's' : ''}
                  </span>
                </header>
                <div className="urgent-cards">
                  {items.map((c) => (
                    <RiskCardItem key={c.id} card={c} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
