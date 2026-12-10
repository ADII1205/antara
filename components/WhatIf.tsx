'use client';

import { useMemo, useState } from 'react';
import type { Patient, RiskCard } from '@/lib/types';
import { CLINICAL_RULES } from '@/lib/rules';
import { runRules } from '@/lib/rules/engine';

// ---------------------------------------------------------------------------
// The counterfactual panel.
//
// "What would clear if we stopped this one?" is the question every patient
// actually asks, and almost no app answers. We can, because the rule engine is
// a pure function: clone the patient with one medicine removed, re-run all 24
// rules, and diff the cards.
//
// It is a simulation, not advice. The caution line below is not decoration —
// never ship a feature that looks like it is telling someone to stop a drug.
// ---------------------------------------------------------------------------

type Scenario = {
  medicineId: string;
  brand: string;
  molecule: string;
  drugClass: string;
  resolved: RiskCard[];
};

export function WhatIf({ patient, cards }: { patient: Patient; cards: RiskCard[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  const scenarios = useMemo<Scenario[]>(() => {
    const current = new Set(cards.map((c) => c.id));
    const out: Scenario[] = [];

    for (const med of patient.medicines) {
      const clone: Patient = {
        ...patient,
        medicines: patient.medicines.filter((m) => m.id !== med.id),
      };
      const run = runRules(clone, CLINICAL_RULES);
      const next = new Set(run.cards.map((c) => c.id));
      const clearedIds = [...current].filter((id) => !next.has(id));
      if (clearedIds.length === 0) continue;

      out.push({
        medicineId: med.id,
        brand: med.brand,
        molecule: med.molecule,
        drugClass: med.drugClass,
        resolved: cards.filter((c) => clearedIds.includes(c.id)),
      });
    }

    out.sort((a, b) => b.resolved.length - a.resolved.length || a.brand.localeCompare(b.brand));
    return out;
  }, [patient, cards]);

  return (
    <section className="panel no-print" id="whatif">
      <div className="panel-head">
        <div>
          <h2>What if we stopped one?</h2>
          <p className="panel-sub">
            A counterfactual, computed live: each row re-runs all {CLINICAL_RULES.length} rules with
            that one medicine removed. It shows what a drug is contributing to the risk list — not a
            recommendation to stop it.
          </p>
        </div>
      </div>

      {scenarios.length === 0 ? (
        <p className="empty">
          Removing any single medicine would not clear a card. The problems here are structural, not
          one stray prescription.
        </p>
      ) : (
        <ul className="whatif-list">
          {scenarios.map((s) => {
            const open = openId === s.medicineId;
            return (
              <li key={s.medicineId} className={`whatif-row ${open ? 'whatif-open' : ''}`}>
                <button
                  type="button"
                  className="whatif-head"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : s.medicineId)}
                >
                  <span className="whatif-brand">{s.brand}</span>
                  <span className="whatif-mol">
                    {s.molecule} · {s.drugClass}
                  </span>
                  <span className="whatif-count">
                    {s.resolved.length} card{s.resolved.length > 1 ? 's' : ''} would clear
                  </span>
                  <span className="whatif-caret" aria-hidden>
                    {open ? '−' : '+'}
                  </span>
                </button>

                {open && (
                  <ul className="whatif-resolved">
                    {s.resolved.map((c) => (
                      <li key={c.id}>
                        <span className={`dot dot-${c.severity}`} />
                        <span>{c.title}</span>
                        <code>{c.ruleId}</code>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="whatif-caution">
        Never stop or change a medicine because of this panel. It exists so you can ask a better
        question: <em>is this one still earning its place?</em>
      </p>
    </section>
  );
}
