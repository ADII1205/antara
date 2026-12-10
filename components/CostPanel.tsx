import type { CostPlan } from '@/lib/cost';

// ---------------------------------------------------------------------------
// The price panel.
//
// Two patients on the same molecule can pay 4–8x different amounts depending
// only on the brand on the strip. Showing that number is the most Indian thing
// in the product, and it is the part a family member will photograph.
//
// All figures are indicative monthly retail estimates. The disclaimer is part
// of the data, not an afterthought in the UI.
// ---------------------------------------------------------------------------

function rupees(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

export function CostPanel({ cost }: { cost: CostPlan }) {
  if (cost.lines.length === 0) {
    return (
      <section className="panel no-print" id="cost">
        <div className="panel-head">
          <div>
            <h2>What this costs</h2>
            <p className="panel-sub">No priced molecule in the current list.</p>
          </div>
        </div>
      </section>
    );
  }

  const savePct = Math.round(cost.savingsPct);

  return (
    <section className="panel no-print" id="cost">
      <div className="panel-head">
        <div>
          <h2>What this costs</h2>
          <p className="panel-sub">
            Monthly retail estimates for the same molecules, branded versus generic. The gap is
            usually the brand name, not the chemistry.
          </p>
        </div>
      </div>

      <div className="cost-summary">
        <div className="cost-metric">
          <span className="cost-label">Branded</span>
          <span className="cost-value">{rupees(cost.totalBrand)}</span>
          <span className="cost-sub">per month</span>
        </div>
        <div className="cost-metric cost-good">
          <span className="cost-label">Generic</span>
          <span className="cost-value">{rupees(cost.totalGeneric)}</span>
          <span className="cost-sub">per month</span>
        </div>
        <div className="cost-metric cost-good">
          <span className="cost-label">Could save</span>
          <span className="cost-value">
            {rupees(cost.savings)}
            {cost.savings > 0 && <small> · {savePct}%</small>}
          </span>
          <span className="cost-sub">
            {rupees(cost.savings * 12)} a year
          </span>
        </div>
        {cost.duplicateWaste > 0 && (
          <div className="cost-metric cost-waste">
            <span className="cost-label">Pure duplication</span>
            <span className="cost-value">{rupees(cost.duplicateWaste)}</span>
            <span className="cost-sub">{cost.duplicateMolecules.join(', ')}</span>
          </div>
        )}
      </div>

      <div className="cost-table-wrap">
        <table className="cost-table">
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Molecule</th>
              <th className="num">Branded</th>
              <th className="num">Generic</th>
            </tr>
          </thead>
          <tbody>
            {cost.lines.map((l, i) => (
              <tr key={`${l.brand}-${i}`}>
                <td>
                  <span className="cost-brand">{l.brand}</span>
                  {l.note && <span className="cost-note">{l.note}</span>}
                </td>
                <td className="cost-mol">
                  {l.molecule}
                  <span className="cost-generic-label">{l.genericLabel}</span>
                </td>
                <td className="num">{rupees(l.brandMonthly)}</td>
                <td className="num cost-good-cell">{rupees(l.genericMonthly)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {cost.unpriced.length > 0 && (
        <p className="hint">
          Not priced: {cost.unpriced.join(', ')}. Local brands vary too widely to quote honestly.
        </p>
      )}

      <p className="disclaimer">{cost.disclaimer}</p>
    </section>
  );
}
