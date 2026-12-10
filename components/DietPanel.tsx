'use client';

import { useState } from 'react';
import type { DietPlan } from '@/lib/diet';
import { tagLabel } from '@/lib/diet';

// ---------------------------------------------------------------------------
// The diet panel is the argument for the whole product in one screen: it is
// not a diet chart, it is a set of consequences. Every meal shows what was
// removed and which lab value removed it.
// ---------------------------------------------------------------------------

export function DietPanel({ diet }: { diet: DietPlan }) {
  const [openMeal, setOpenMeal] = useState<string | null>(null);

  return (
    <section className="panel" id="diet">
      <div className="panel-head">
        <div>
          <h2>Food, derived from your numbers</h2>
          <p className="panel-sub">
            {diet.constraints.length} restriction{diet.constraints.length === 1 ? '' : 's'} applied
            from {diet.evidence.length} data point{diet.evidence.length === 1 ? '' : 's'}. Nothing
            here is a generic template.
          </p>
        </div>
      </div>

      {diet.constraints.length > 0 && (
        <div className="constraints">
          {diet.constraints.map((c) => (
            <div className="constraint" key={c.id}>
              <div className="constraint-top">
                <span className="constraint-label">{c.label}</span>
                {c.ban.map((t) => (
                  <span key={t} className="chip chip-alert">
                    − {tagLabel(t)}
                  </span>
                ))}
              </div>
              <p>{c.reason}</p>
              <small>{c.source}</small>
            </div>
          ))}
        </div>
      )}

      {diet.encouraged.length > 0 && (
        <div className="encouraged">
          {diet.encouraged.map((e) => (
            <div key={e.tag} className="encouraged-item">
              <span className="chip chip-good">+ {tagLabel(e.tag)}</span>
              <span>{e.reason}</span>
            </div>
          ))}
        </div>
      )}

      {diet.conflicts.length > 0 && (
        <div className="conflict-note">
          <strong>The engine had to choose.</strong>{' '}
          {diet.conflicts.map((c) => c.name).join(', ')} would have helped one goal and broken
          another, so {diet.conflicts.length === 1 ? 'it was' : 'they were'} left out — the reason
          is listed under the meal.
        </div>
      )}

      <div className="meals">
        {diet.meals.map((meal) => (
          <div className="meal" key={meal.slot}>
            <div className="meal-head">
              <h3>{meal.slot}</h3>
              <span className="meal-time">{meal.time}</span>
            </div>
            <ul className="meal-items">
              {meal.items.map((f) => (
                <li key={f.name}>
                  <span>{f.name}</span>
                  <small>{f.portion}</small>
                </li>
              ))}
            </ul>
            {meal.excluded.length > 0 && (
              <>
                <button
                  type="button"
                  className="risk-toggle"
                  onClick={() => setOpenMeal(openMeal === meal.slot ? null : meal.slot)}
                >
                  {meal.excluded.length} removed — why?
                </button>
                {openMeal === meal.slot && (
                  <ul className="excluded">
                    {meal.excluded.map((x) => (
                      <li key={x.name} className={x.conflict ? 'exc-conflict' : ''}>
                        <span className="exc-name">{x.name}</span>
                        <span className="exc-tag">{tagLabel(x.tag)}</span>
                        <span className="exc-why">{x.because}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {diet.timing.length > 0 && (
        <div className="timing">
          <h3>Timing that no chart will tell you</h3>
          {diet.timing.map((t) => (
            <div className="timing-item" key={t.title}>
              <span className="timing-title">{t.title}</span>
              <span className="timing-detail">{t.detail}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
