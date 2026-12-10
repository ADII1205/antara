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

No environment variables are required to run the demo. See `.env.example` for the optional ones:
a session secret, a data directory, a secure-cookie flag, and the X-ray sidecar URL.

**Demo sign-in.** Open `/login`. The printed passcode is `antara`, and five one-tap accounts are
seeded: Meera, Ravi, Asha, a family caregiver, and a clinician. A brand-new email creates an account
and runs the three-step onboarding.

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
| `lib/share.ts` | Read-only caregiver links, persisted with the record. |
| `lib/imaging.ts` | Imaging adapter: demo cache, or a live model via `XRAY_SERVICE_URL`. |
| `lib/eval.ts` | Precision/recall harness against declared expectations. |
| `lib/db.ts` | Single JSON document under `.data/`; atomic writes, memory fallback on read-only hosts. |
| `lib/store.ts` | Patient/user mutations and lab merging over `lib/db.ts` — the obvious Prisma seam. |
| `lib/auth.ts` | HMAC-signed httpOnly session cookie, `requireUser`, role-aware landing. |
| `lib/clinic.ts` | Visit-queue derivation from the same urgency the patient sees. |
| `lib/guide.ts` | Deterministic retrieval/template guide over one record + curated leaflet data. |
| `data/drugInfo.ts` | Patient-leaflet-grade tablet information the guide is allowed to use. |
| `data/demo/users.ts` | Five seeded demo accounts (`u_meera`, `u_ravi`, `u_asha`, `u_family`, `u_nair`). |
| `components/` | Workspace UI plus onboarding, portal chrome, clinic queue, prep notes, guide drawer. |
| `app/(portal)/` | Authenticated product routes: `/p/[id]`, `/clinic`, `/clinic/[id]`, `/account`. |
| `app/login/page.tsx`, `app/welcome/page.tsx` | One-tap demo sign-in and the three-step onboarding. |
| `app/api/guide/route.ts` | Grounded guide endpoint — refuses dose changes, cites every answer. |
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

## The product layer

The clinical engine is the point, but it is wrapped in the things that make a demo feel like a
product rather than a page of cards.

### Routes

| Route | Who it is for | Auth |
| --- | --- | --- |
| `/` | Landing page and worked cases | public |
| `/demo/[id]` | The original judge-friendly workspace | public |
| `/login` | One-tap demo accounts and email/passcode sign-in | public |
| `/welcome` | Three-step onboarding: role → person → summary | session |
| `/p/[id]` | The patient/caregiver workspace | session |
| `/clinic` | Visit queue sorted by today's calls | session |
| `/clinic/[id]` | Printable visit prep sheet with persisted notes | session |
| `/account` | Profile, linked record, sign-out | session |
| `/share/[token]` | Read-only family summary | token |
| `/eval` | Rule precision/recall scorecard | public |

### Demo accounts

Authentication is deliberately demo-grade, and it says so on the sign-in screen. The cookie is a
signed, httpOnly `antara_session`; the passcode is printed in the UI (`antara`); no email is sent.

| Account | Role | Opens |
| --- | --- | --- |
| Meera Sharma | Patient | `/p/meera` |
| Ravi Menon | Patient | `/p/ravi` |
| Asha Pillai | Patient | `/p/asha` |
| Ananya Sharma | Caregiver | Meera's record |
| Dr. Nair | Clinician | `/clinic` |

Any other email plus `antara` creates a new account and starts onboarding. You can create a fresh
record from scratch — name, age, sex, conditions — with no demo data attached.

### Persistence

Records, users, clinician notes, review marks and share links live in one JSON document at
`.data/antara.json` (override with `ANTARA_DATA_DIR`). Writes are atomic; a read-only host falls back
to memory instead of crashing. `.data/` is gitignored, and deleting the file restores the three demo
people on the next boot. `lib/db.ts` is the only file that touches the filesystem, so swapping it for
Postgres or Supabase does not move the routes.

### The clinician side

`/clinic` is not a patient list. It is an ordered answer to *"who needs a phone call before the end
of the day, and why"*. Rows are sorted by cards marked **today**, then by critical and warning flags.
Each row opens `/clinic/[id]`, a printable prep sheet with:

- an agenda ordered by urgency, each line already phrased as a question;
- recent labs with reference-range flags;
- medicines and a "since the last visit" delta;
- a persisted prep note and a **mark visit reviewed** action.

The patient workspace and the clinician sheet run the same rule engine, so the two views cannot
disagree about what is urgent.

### The grounded guide

The **Ask Antara** drawer is the "AI agent" surface, built with a deliberate constraint: it is
deterministic retrieval and templating over *one* record plus curated patient-leaflet data. It is not
a general chatbot, it never decides a clinical claim, and it refuses dose changes.

- Answers cover a named tablet (brand or molecule), a drug class, a lab number, a symptom, the
  duplicate-molecule check, cost, diet, imaging, and appointment prep.
- Every answer carries citations: the rule that fired, the lab entry, or the patient leaflet.
- Red-flag language (black stools, chest pain, fainting, bleeding) returns an urgent answer instead
  of research.
- "Should I stop / double / skip…" returns a refusal plus safe questions to ask.
- A tablet that is *not* on the record is still explainable, but the answer says it is from the
  leaflet rather than the record.

The guide lives at `app/api/guide/route.ts`; its vocabulary is `lib/guide.ts` and `data/drugInfo.ts`.

### Mobile

Below 1080px the portal switches to a top bar, and the workspace becomes four tabs — **Today**,
**Medicines**, **Reports**, **More** — instead of the two-column desktop layout. The guide becomes a
full-width drawer, and tap targets are raised to a comfortable size below 760px.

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
9. **The product shell (20s).** Open `/login`, tap **Dr. Nair**. *"Same engine, clinician side."*
   Show `/clinic` sorted by today's calls, open Meera's prep sheet, save a note, mark it reviewed.
   *"This is the sheet that replaces the scrap of paper between visits."*
10. **The guide (15s).** Back on Meera, open **Ask Antara**, ask *"What is telmisartan for?"* Expand
    **Where this came from**. Then ask *"Should I stop it?"* and show the refusal. *"A grounded
    assistant, not a chatbot — it reads this record, cites the leaflet, and will not change a dose."*
11. **Close (15s).** Open `/eval`. *"24 rules, 100% precision and recall against declared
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
milliseconds. The guide is deterministic retrieval too: same question, same answer, same citation.

**"So the AI agent is just if-statements?"**
It is a retrieval-and-template engine over one record, and that is the feature. It cannot invent a
dose, it refuses stop/change questions, and it shows the rule or leaflet behind every sentence. An
open-ended model would be more impressive in a demo and less defensible in a clinic.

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

- **Persistence is one JSON file.** Records survive a restart, but `.data/antara.json` is not a
  database: no migrations, no row-level locking, no encryption at rest. `lib/db.ts` is the single
  seam for Postgres/Supabase when this stops being a demo.
- **Auth is demo-grade on purpose.** A signed httpOnly cookie and a printed passcode (`antara`), no
  email verification, no password reset, no consent flow. The shape is right — user, role, linked
  record — but do not put real patient data behind it without a real identity provider.
- **The guide is grounded, not omniscient.** It answers from one record and a curated leaflet table.
  It will say "I can answer from this record" rather than generalise, and it never changes a dose.
- **The brand table is ~65 rows and curated, not exhaustive.** That is a feature for the pitch
  (it is what makes the duplicate detection possible in India), and a limitation in production.
- **OCR uses Tesseract from a CDN at runtime**, so it needs network and can be slow. That is why
  every scanning path has a typed fallback: the demo must never depend on wifi.
- **No vernacular audio yet.** Browser speech synthesis reads English in `en-IN`. Machine-translating
  a medical instruction into Hindi without a native speaker check is worse than not doing it. Do it
  properly: translate, review, cache, then speak.
- **Share tokens have no expiry.** They persist with the record and stay read-only, but a link is
  valid until the document is reset. The seam is `lib/share.ts`: add an expiry column and a revoke
  action before this is exposed to real families.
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
