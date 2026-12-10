# Antara

[![CI](https://github.com/ADII1205/antara/actions/workflows/ci.yml/badge.svg)](https://github.com/ADII1205/antara/actions/workflows/ci.yml)

**The between-visit copilot.**

A diagnosis is a snapshot. Health is a timeline. The dangerous moments happen *between*
appointments: a second doctor prescribes the same molecule again, a kidney value drifts down for
four months, a painkiller bought at a chemist quietly removes the safety margin of a blood thinner.

Antara reads what a patient already owns — medicine strips, lab reports, an old chest film — and
turns it into **risk cards**: what changed, the evidence for it, and the exact question to ask a
doctor. One tap prints a visit sheet with those questions.

It does not diagnose. It prepares the agenda for a consultation.

---

## Quickstart

```bash
cd antara
npm install
npm run dev
```

Open http://localhost:3000

> **Windows note.** If `npm` fails with *"running scripts is disabled on this system"*, PowerShell's
> execution policy is blocking `npm.ps1`. Either run `npm.cmd install` instead of `npm install`, or
> once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

> **OneDrive note.** This project lives inside OneDrive. `node_modules` syncing can be slow and can
> lock files. If installs behave oddly, move the folder out of OneDrive (e.g. `C:\dev\antara`) or
> exclude `node_modules` from sync. If `next build` fails with `EINVAL: invalid argument, readlink`
> under `.next`, delete the `.next` folder and rebuild — OneDrive has turned a build artifact into a
> reparse point.

Production build:

```bash
npm run build && npm start
```

No environment variables are required. See `.env.example` for the two optional ones.

---

## What is actually in the box

| Path | What it does |
| --- | --- |
| `lib/rules/engine.ts` | The typed rule engine. Pure functions, no I/O, no model calls. |
| `lib/rules/rules.ts` | **24 clinical rules**, each with a guideline citation. |
| `lib/units.ts` | Unit normalisation, reference ranges, CKD-EPI 2021 eGFR, trend maths, threshold projection. |
| `lib/parseReport.ts` | Line-oriented lab report parser (dd/mm/yyyy, mmol/L vs mg/dL). |
| `lib/medicines.ts` | ~65 curated Indian brand → molecule → class mappings + fuzzy matcher. |
| `lib/symptoms.ts` | Seven-code controlled symptom vocabulary; each maps to at least one rule. |
| `lib/diet.ts` | Constraint solver: bans derived from labs, conflicts resolved and explained. |
| `lib/cost.ts` | Branded vs generic monthly estimates, duplicate spend, substitution caveats. |
| `lib/glossary.ts` | Plain-language explanation for every tracked lab marker. |
| `lib/clock.ts` | Pinned demo date; months-since and interval maths for care gaps. |
| `lib/share.ts` | Read-only caregiver links (in-memory, like the store). |
| `lib/imaging.ts` | Imaging adapter: demo cache, or a live model via `XRAY_SERVICE_URL`. |
| `lib/eval.ts` | Precision/recall harness against declared expectations. |
| `components/` | Workspace UI: triage, cards, timeline, scanner, symptoms, what-if, diet, cost, film, print. |
| `data/demo/patients.ts` | Three fully worked synthetic patients. |
| `data/demo/expected.ts` | The declared truth each patient should produce. |
| `app/eval/page.tsx` | The live scorecard. Open this in front of judges. |
| `app/share/[token]/page.tsx` | Read-only summary for a family member. |
| `ml/xray_service.py` | Optional TorchXRayVision sidecar (the only Python here). |

---

## The three demo patients

**Meera Sharma, 58 — diabetes, hypertension, CKD.**
Six medicines from three doctors. `Telma 40` and `Telmisartan 40` are the *same molecule*
prescribed twice. Her eGFR fell 78 → 61 after she started an NSAID in February.
*The card that only exists because medicines and labs are in the same system.*

**Ravi Menon, 71 — AFib, hypertension, osteoarthritis, CKD.**
On warfarin, aspirin, an ACE inhibitor **and** an ARB, plus ibuprofen from the chemist.
Potassium 5.9. Every prescription was individually reasonable. The combination is not.

**Asha Pillai, 34 — hypothyroidism, anaemia.**
Levothyroxine, iron and calcium all taken at breakfast. No test is wrong; the timing is.
This is the case that proves the diet panel is a reasoning engine, not a chart.

Open `/eval` to see all three scored automatically.

---

## The tools around the cards

The product is not one screen. It is a set of small tools that all pull on the same
"between visits" spine:

1. **Triage strip.** Every card is sorted into *Today / This week / Next visit*. Severity is the
   clinical weight; urgency is what the person actually does about it.
2. **Symptom rail.** Seven typed complaints with a start date. *"Dizzy since July, on a new BP
   tablet"* becomes a card. Free text would need a language model, which we deliberately keep out
   of the clinical path.
3. **What-if panel.** Clone the patient, remove one medicine, re-run all 24 rules, diff the cards.
   It answers *"what is this drug contributing?"* without ever saying *"stop it"*.
4. **Care gaps.** HbA1c, eGFR, potassium, TSH, LDL and B12 intervals measured against the pinned
   demo date. The silent failure between visits is surveillance, not prescribing.
5. **Cost panel.** Branded vs generic monthly estimates, plus pure-duplication spend. Two patients
   on the same molecule can pay 4–8x differently for the name on the strip.
6. **Share link.** A read-only token for a family member in another city. No mutation, the same
   cards, the same printable sheet.

Smaller things that matter: the **glossary toggle** on every lab row, the **threshold projection**
inside the eGFR card (*"at this rate, eGFR reaches 45 around …"*), and the symptom rules that move
black stools on a thinner or palpitations on potassium 5.9 to the top of the page.

---

## The 3-minute demo (rehearse this exactly)

1. **Landing page (10s).** "A diagnosis is a snapshot. Health is a timeline." Click Meera.
2. **The drawer (25s).** Point at the two red rows. *"Telma 40 and Telmisartan 40 — same molecule,
   two doctors, double dose."* Do not explain the app yet. Let them read it.
3. **The cards (35s).** Scroll the risk cards. Point at the triage strip first — *"two things today,
   the rest this week or at the next visit."* Stop on *"Kidney function dropped after starting a
   painkiller."* Expand the evidence. *"The number that matters is 78 → 61, and the start date of
   the drug is February."*
4. **Scan something (30s).** Type `Zerodol` into the scanner and hit Match. Show that the card set
   changes live. If the room has wifi, use the camera on a real strip instead.
5. **File a report (30s).** Click the `Meera` sample, Parse, File into timeline. *"A new date, a
   new value, and eGFR is now 56. The timeline updates and the risk re-fires."*
6. **The diet (25s).** *"It's not a diabetic diet. It removed the banana because her potassium is
   4.4 and the coconut water because she has CKD. Every exclusion shows the number that caused
   it."*
7. **The film (20s).** *"New right lower zone opacity versus March. We are not saying pneumonia.
   We are saying something is new."*
8. **The artifact (20s).** Print questions. Hold the paper up. *"This is what her mother carries to
   the doctor."*
9. **Close (15s).** Open `/eval`. *"24 rules, 100% precision and recall against declared
   expectations, deterministic, single-digit milliseconds, no model in the clinical path."*

If you have sixty more seconds, open the **what-if** panel on Meera (*"remove the painkiller and
the kidney card clears — that is the drug's contribution, not a prescription instruction"*), then
the **cost** panel (*"₹45 generic versus ₹190 branded for the same molecule"*), then **Share with
family** and open the read-only link. None of these need new data; they are the same cards under a
different lens.

The last slide is the difference between a demo and a product. Do not skip it.

---

## Why the architecture is the argument

Three decisions do the heavy lifting. Say them out loud.

**1. The language model never makes a clinical claim.**
Every clinical statement is produced by a typed rule over structured data. If you add an LLM later,
it is only allowed to *rephrase* a claim that already exists. This is why the app cannot hallucinate
a diagnosis, and why it can run in under 10ms offline.

**2. Every card is a question, not an instruction.**
`Should I stop one of these?` not `Stop one of these.` That is what makes it shippable and what makes
the printed sheet useful instead of dangerous.

**3. The rules are testable, so we test them.**
`data/demo/expected.ts` declares what each patient must produce. `/eval` runs the real engine and
reports precision and recall. Adding a rule that misfires turns the scorecard red on the next build.

### Data flow

```
medicines ─┐
reports ───┼──▶ normalise ──▶ Patient ──▶ 24 typed rules ──▶ risk cards ──▶ triage ──▶ print sheet
symptoms ──┤                    │                              ▲
imaging ───┘                    ├──▶ diet constraint solver ────┤
                                └──▶ cost + eGFR projection ───┘
```

---

## Add a rule (this is the extension model)

```ts
// lib/rules/rules.ts
{
  id: 'statin-with-raised-alt',
  name: 'Statin and a raised liver enzyme',
  category: 'dose-safety',
  rationale: 'ALT > 3x upper limit on a statin needs a cause and a dose review.',
  evaluate: (ctx) => {
    const statins = ctx.byClass('statin');
    const alt = ctx.latest('alt');
    if (!statins.length || !alt) return null;
    if (alt.value <= 35 * 3) return null;
    return {
      title: 'Liver enzyme is up on a statin',
      insight: `Your ALT is ${alt.value} U/L while you take ${statins[0].brand}.`,
      question: 'My ALT is raised on a statin — should we recheck it or change the dose?',
      severity: 'warning',
      confidence: 0.9,
      evidence: [{ kind: 'lab', label: 'ALT', value: `${alt.value} U/L` }, /* … */],
      citation: { source: 'AASLD', ref: 'Statin hepatotoxicity guidance' },
    };
  },
},
```

Then add `'statin-with-raised-alt'` to the expected list for whichever patient should trigger it.
If you did not mean it to trigger, `/eval` tells you.

## Add a patient

Add an object to `DEMO_PATIENTS` in `data/demo/patients.ts`, then add its expected rule ids to
`data/demo/expected.ts`. The landing page, the demo route, the eval table and the print sheet all
pick it up automatically.

---

## The optional X-ray model

`lib/imaging.ts` ships with curated findings so the demo cannot fail. To use real weights:

```bash
pip install fastapi uvicorn torch torchxrayvision pillow
python ml/xray_service.py
# then set XRAY_SERVICE_URL=http://127.0.0.1:8001
```

The contract is in the docstring. Deliberately, the UI shows the engine name (`demo-cache` vs
`torchxrayvision`) so you are never accidentally claiming more than you ran.

**A note on the imaging story.** "Pneumonia: 94%" is the most crowded, least impressive thing you
can build. Change detection against a prior film — *new opacity, right lower zone, not present in
March* — is what a radiologist actually needs. And showing a low-confidence box as *"below our
reporting threshold"* instead of hiding it signals maturity that a clone never has.

---

## Judge questions, and the answers

**"Isn't this medical advice? Regulatory nightmare?"**
We generate questions and evidence, not diagnoses. Every card cites the guideline that produced it
and ends in a referral. The printed sheet says so in the footer.

**"How do you stop hallucinations?"**
We removed the model from the clinical path. A pure TypeScript rule engine produces every clinical
assertion; there is no sampling anywhere in it. Open `/eval` — 24 rules, deterministic, a few
milliseconds.

**"Where is your training data?"**
We do not train. The value is in the reconciliation layer, not a bigger model. For imaging we load
pretrained public weights; the eval harness is on synthetic patients with declared expectations.

**"What is genuinely new here?"**
The union. An X-ray reader, a report summariser and a pill scanner are commodity. The card that says
*"your kidney fell 22% after you started this painkiller, and two of your prescriptions are the same
molecule"* requires all three inputs in one graph. That is the invention.

**"Who pays for this?"**
Insurers and employers pay for avoided admissions; hospital systems pay for reduced readmission;
pharmacy chains pay for adherence. Start with the insurer's care-management team, where the ROI is
a prevented hospitalisation, not a saved click.

---

## Honest limitations

- **No persistence.** State lives in memory on the server and resets on restart. Fine for a demo;
  swap `lib/store.ts` for Postgres/Supabase and the API routes are already the seam.
- **No auth, no encryption, no consent flow.** Do not put real patient data in this build.
- **The brand table is ~65 rows and curated, not exhaustive.** That is a feature for the pitch
  (it is what makes the duplicate detection possible in India), and a limitation in production.
- **OCR uses Tesseract from a CDN at runtime**, so it needs network and can be slow. That is why
  every scanning path has a typed fallback: the demo must never depend on wifi.
- **No vernacular audio yet.** Browser speech synthesis reads English in `en-IN`. Machine-translating
  a medical instruction into Hindi without a native speaker check is worse than not doing it. Do it
  properly: translate, review, cache, then speak.
- **Share tokens are in-memory.** They die on restart, which is fine for a demo and unacceptable in
  production. The seam is `lib/share.ts`: swap the Map for a table with an expiry column.
- **The eGFR projection is a straight line**, not a prognosis. It requires three readings, only
  projects downward movement, and refuses to guess beyond five years. It is one evidence line, never
  its own card.
- **Cost figures are indicative monthly retail estimates**, rounded, and the panel says so. Never
  present them as quotes, and never switch warfarin, levothyroxine or an antiepileptic on price
  alone.

---

## Suggested 48-hour split for a team

| Hours | Track A — data | Track B — engine | Track C — UI | Track D — pitch |
| --- | --- | --- | --- | --- |
| 0–6 | Report parser on 5 real printouts | Unit normalisation + 6 rules | Workspace shell, cards | Storyboard the 9 beats |
| 6–18 | Medicine table, 100+ brands | Remaining rules, citations | Timeline, diet panel | Demo script draft |
| 18–30 | OCR path, camera | Eval fixtures, fix misfires | Imaging panel, print sheet | Rehearse twice |
| 30–40 | Hardening, error states | Edge cases, performance | Responsive, polish | Q&A drill |
| 40–48 | Freeze | Freeze | Freeze | **Demo data, not features** |

The last twelve hours are for rehearsing the demo and preparing answers, not for adding a feature.
Teams lose hackathons in the Q&A, not in the code.

---

Built to be read, not just run. Everything clinical is in `lib/rules/rules.ts`, and every rule has a
citation and a test.
