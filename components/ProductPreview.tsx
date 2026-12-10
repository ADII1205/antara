export function ProductPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-frame">
        <div className="preview-bar">
          <span className="preview-dot" />
          <span className="preview-dot" />
          <span className="preview-dot" />
          <span className="preview-url">antara.health / p / meera</span>
          <span className="preview-live">deterministic</span>
        </div>

        <div className="preview-body">
          <div className="preview-head">
            <div>
              <span className="preview-kicker">your record</span>
              <strong>Meera Sharma</strong>
              <span className="preview-vitals">58 / F · 6 medicines</span>
            </div>
            <span className="preview-avatar">MS</span>
          </div>

          <div className="preview-triage">
            <div className="preview-triage-cell preview-today">
              <span>2</span>
              <strong>Today</strong>
              <em>call the clinic</em>
            </div>
            <div className="preview-triage-cell">
              <span>5</span>
              <strong>This week</strong>
              <em>raise at the visit</em>
            </div>
            <div className="preview-triage-cell">
              <span>1</span>
              <strong>Next visit</strong>
              <em>context</em>
            </div>
          </div>

          <div className="preview-card preview-card-crit">
            <div className="preview-card-top">
              <span className="preview-pill">Act on this</span>
              <span className="preview-conf">86% match</span>
            </div>
            <strong>Kidney function dropped after starting a painkiller</strong>
            <p>eGFR fell from 78 to 61 after aceclofenac started in February.</p>
            <div className="preview-question">
              <span>Ask your doctor</span>
              <p>
                “My kidney function fell after I started aceclofenac. Should I stop it, and what
                should I take for pain instead?”
              </p>
            </div>
          </div>

          <div className="preview-card">
            <div className="preview-card-top">
              <span className="preview-pill preview-pill-warn">Worth raising</span>
              <span className="preview-conf">99% match</span>
            </div>
            <strong>Same medicine under two brand names</strong>
            <p>Telma 40 and Telmisartan 40 are the same molecule from two prescribers.</p>
          </div>

          <div className="preview-guide">
            <span className="preview-guide-mark">✦</span>
            <div>
              <strong>What is telmisartan for?</strong>
              <p>
                An ARB for blood pressure and kidney protection. You have it twice — worth one
                question.
              </p>
              <span className="preview-cite">shown with source · no dose advice</span>
            </div>
          </div>
        </div>
      </div>

      <div className="preview-stamp">
        <span>24 rules</span>
        <span>100% eval</span>
        <span>no LLM in path</span>
      </div>
    </div>
  );
}
