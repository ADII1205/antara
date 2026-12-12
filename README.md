# Antara

**The between-visit copilot.** Reads what a patient already owns — medicine strips, lab reports,
an old chest film — and turns it into **risk cards**: what changed, the evidence for it, and the
exact question to ask a doctor. Deterministic rules, guideline citations, no language model in the
clinical path.

> **Beta, synthetic data.** Antara does not diagnose or prescribe. It is not a medical device and is
> not yet certified under DPDP/GDPR/HIPAA. Use synthetic records until you have run a proper security
> review. See [`/privacy`](https://antara-vert.vercel.app/privacy) and [`/terms`](https://antara-vert.vercel.app/terms).

[![CI](https://github.com/ADII1205/antara/actions/workflows/ci.yml/badge.svg)](https://github.com/ADII1205/antara/actions/workflows/ci.yml)

A diagnosis is a snapshot. Health is a timeline. The dangerous moments happen *between*
appointments: a second doctor prescribes the same molecule again, a kidney value drifts down for
four months, a painkiller bought at a chemist quietly removes the safety margin of a blood thinner.

It does not diagnose. It prepares the agenda for a consultation.

---

## Quickstart

```bash
cd antara
npm install
npm run dev
```

Open <http://localhost:3000>. No environment variables are required for local development: it runs
on a JSON document under `.data/`, seeds the demo tenant, and falls back to a development secret.

Production build:

```bash
npm run build
npm start
```

> **Windows / OneDrive.** If `npm` fails with *"running scripts is disabled"*, run `npm.cmd` instead
> or `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. If `next build` fails with
> `EINVAL ... readlink` under `.next` while the repo is inside OneDrive, delete `.next` and rebuild.

### Demo accounts

Open `/login`. Five one-tap accounts are seeded, and the password for every seeded account is
`antara`:

| Account | Role | Opens |
| --- | --- | --- |
| Meera Sharma | Patient | `/p/meera` |
| Ravi Menon | Patient | `/p/ravi` |
| Asha Pillai | Patient | `/p/asha` |
| Ananya Sharma | Caregiver | Meera's record |
| Dr. Nair | Clinician | `/clinic` |

A brand-new email plus a password (8+ characters) creates a real account, sends/prints a
verification link, and runs the three-step onboarding. A new account gets its own tenant: zero
records, no access to the demo data.

---

## What is in the box

### Clinical engine (unchanged, deterministic)

| Path | What it does |
| --- | --- |
| `lib/rules/engine.ts` | Typed rule engine. Pure functions, no I/O, no model calls. |
| `lib/rules/rules.ts` | **24 clinical rules**, each with a guideline citation and a question. |
| `lib/units.ts` | Unit normalisation, reference ranges, CKD-EPI 2021 eGFR, trend maths. |
| `lib/parseReport.ts` | Line-oriented lab parser (dd/mm/yyyy, mmol/L vs mg/dL). |
| `lib/medicines.ts` | ~65 curated Indian brand → molecule → class mappings + fuzzy matcher. |
| `lib/symptoms.ts` | Seven-code controlled vocabulary; each maps to rules. |
| `lib/diet.ts` | Constraint solver: bans derived from labs, conflicts explained. |
| `lib/cost.ts` | Branded vs generic monthly estimates, duplicate spend. |
| `lib/glossary.ts` | Plain-language explanation for every tracked lab marker. |
| `lib/clock.ts` | Pinned demo date (`2026-12-10`); interval maths. |
| `lib/imaging.ts` | Imaging adapter: demo cache, or a live model via `XRAY_SERVICE_URL`. |
| `lib/eval.ts` | Precision/recall harness against declared expectations. |
| `lib/guide.ts` + `data/drugInfo.ts` | Deterministic retrieval/template answer engine. |

### SaaS layer

| Path | What it does |
| --- | --- |
| `lib/types.ts` | `Tenant`, `Credential`, `Session`, `AuthToken`, `AuditEntry`, plan fields. |
| `lib/repo.ts` | Storage interface. Two implementations, one domain layer. |
| `lib/repo-json.ts` | Local JSON document backend (default). |
| `lib/repo-postgres.ts` | Postgres backend, auto-created schema, JSONB patient payloads. |
| `lib/db.ts` | Backend selection: `DATABASE_URL` → Postgres, else JSON. |
| `lib/seed.ts` | Demo seed + v1→v2 migration of an older JSON document. |
| `lib/store.ts` | Async, tenant-aware domain API. |
| `lib/auth.ts` | DB-backed opaque sessions, hashed at rest, revocation and listing. |
| `lib/password.ts` | scrypt hashing with stored parameters and timing-safe verify. |
| `lib/hash.ts` | 256-bit tokens, SHA-256 at rest, `ANTARA_SECRET` pepper. |
| `lib/access.ts` | Tenant + owner + patient link + care team + clinician role checks. |
| `lib/plans.ts` | Free / Care / Clinic limits and entitlements. |
| `lib/billing.ts` | Stripe REST checkout + signed webhook; labelled demo billing otherwise. |
| `lib/audit.ts` | Append-only audit rows per tenant. |
| `lib/rate-limit.ts` | In-process limiter on auth, guide, share and write routes. |
| `lib/http.ts` | Origin check, IP, body-size guard, JSON errors, safe redirects. |
| `lib/tokens.ts` | Single-use, short-lived verify/reset tokens. |
| `lib/email.ts` | Resend when configured; console/dev mailbox otherwise. |
| `app/api/auth/*` | login, signup, demo, logout, verify, forgot, reset. |
| `app/api/account/*` | export, delete, sessions, verify-email. |
| `app/api/billing/*` | checkout and Stripe webhook. |
| `app/pricing`, `app/privacy`, `app/terms` | Marketing, privacy notice and terms. |
| `components/BillingPanel.tsx`, `SecurityPanel.tsx`, `PasswordForms.tsx` | Account UI. |
| `scripts/smoke.mjs` | End-to-end smoke test; boots its own server on a throwaway database. |
| `tests/` | 47 unit/integration tests (rules, auth, tenancy, plans, migration, HTTP guards). |

---

## Auth and security

- **Passwords** use `scrypt` (N=16384, r=8, p=1) with a random salt and stored parameters. Hash
  format is `scrypt$N$r$p$salt$hash`; comparison is timing-safe.
- **Sessions** are 256-bit random tokens in an httpOnly, SameSite=Lax cookie. Only the SHA-256 of the
  token is stored, alongside expiry, IP and user agent. Sessions are listed on `/account` and can be
  revoked individually or all at once.
- **Email verification and password reset** use single-use tokens with a 24-hour / 30-minute expiry.
  Issuing a new token invalidates the previous one. A password reset revokes every session.
- **Rate limits** apply to login (per IP and per email), signup, forgot/reset, verification, demo
  sign-in, guide questions, share creation and record writes.
- **Cross-site POSTs** are rejected when the `Origin` header does not match. Bodies are size-capped.
- **Security headers** (nosniff, frame deny, referrer policy, permissions policy, frame-ancestors) are
  set in `next.config.mjs`.
- **Audit log** records identity, billing and record events per tenant; metadata only, never clinical
  free text.
- **Data controls**: `/account` can export everything as JSON and delete the account, its owned
  records, sessions and care-team links.

> Production **requires** `ANTARA_SECRET` (≥16 chars). Without it, the JSON development secret is
> used and the app refuses to start in `NODE_ENV=production`.

---

## Multi-tenancy

Every user and every patient belongs to exactly one `tenantId`. A tenant is the billing and isolation
boundary: a family or a clinic.

Access to a record requires **both**:

1. `user.tenantId === patient.tenantId`, and
2. one of: the user is the linked patient, the owner, an explicit care-team member, or a clinician in
   that tenant.

There is no "any signed-in user can open any id" path. Pages and API routes call `canAccessPatient`
before reading, and write/review actions use narrower checks (`canWritePatient`, `canReviewPatient`).
Only demo fixtures (`t_demo`) can be reset. The public `/demo/[id]` route and the anonymous guide
path expose **only** the three synthetic fixtures.

---

## Persistence

Two backends implement one `Repo` interface.

**Local (default).** One JSON document at `.data/antara.json` (override with `ANTARA_DATA_DIR`).
Writes are atomic; a read-only host falls back to memory. Deleting the file reseeds the demo tenant.

**Postgres (production).** Set `DATABASE_URL`. Tables are created on first boot
(`antara_tenants`, `antara_users`, `antara_credentials`, `antara_patients`, `antara_shares`,
`antara_sessions`, `antara_tokens`, `antara_audit`, `antara_usage`). Patients are stored as JSONB so
the rule engine input is identical on both backends. Set `ANTARA_PGSSL=1` for hosted providers that
require TLS, and `ANTARA_SEED_DEMO=0` to skip the synthetic demo accounts on a real deployment.

```bash
DATABASE_URL=postgres://user:pass@host:5432/antara
ANTARA_PGSSL=1
ANTARA_SEED_DEMO=0
```

Serverless hosts (Vercel) have an ephemeral filesystem, so **Postgres is required** there.

An older v1 JSON document is migrated in place on first read: users and patients move into the demo
tenant, and legacy plaintext share tokens are converted to hashed, 30-day records.

---

## Plans and billing

| Plan | Price | Records | Guide/day | Notes |
| --- | --- | --- | --- | --- |
| Free | ₹0 | 1 | 10 | All 24 rules, share links |
| Care | ₹499/mo | 6 | 100 | Family records, share links |
| Clinic | ₹2,499/mo | 250 | 2,000 | Visit queue, prep notes, audit |

Entitlements live in `lib/plans.ts` and are exercised by onboarding (record limit) and the guide
(daily questions). A canceled or past-due tenant falls back to free limits rather than losing access
to existing records.

- With `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_CARE` and `STRIPE_PRICE_CLINIC`
  set, checkout calls Stripe and the webhook at `/api/billing/webhook` activates the plan.
- Without Stripe keys the app runs **demo billing**: choosing a plan applies immediately and says so.
  No card is charged. This is visible in the UI.

---

## Routes

| Route | Who | Auth |
| --- | --- | --- |
| `/` | Landing page and worked cases | public |
| `/demo/[id]` | Judge-friendly workspace for the 3 fixtures | public |
| `/login` | Demo accounts + email/password sign-in + signup | public |
| `/forgot`, `/reset`, `/verify` | Password recovery and email verification | token |
| `/pricing`, `/privacy`, `/terms` | Marketing and legal | public |
| `/welcome` | Three-step onboarding | session |
| `/p/[id]` | Patient/caregiver workspace | session + access |
| `/clinic`, `/clinic/[id]` | Visit queue and printable prep sheet | session + access |
| `/account` | Profile, plan, sessions, audit, export/delete | session |
| `/share/[token]` | Read-only family summary | unguessable token |
| `/eval` | Rule precision/recall scorecard | public |

---

## Tests and verification

```bash
npm run typecheck    # tsc --noEmit
npm test             # 47 unit/integration tests (Vitest)
npm run build        # production build
npm run smoke        # end-to-end, self-hosted on a throwaway database
```

`npm run smoke` starts its own production server on a free port with a temporary
`ANTARA_DATA_DIR`, creates a throwaway account, verifies tenancy isolation, plan
limits, sharing, reset/verify, export and account deletion, then stops the server
and deletes the database. Your `.data` is never touched. Point `SMOKE_BASE` at an
already-running deployment to smoke that instead — it will keep the test medicine
on Meera, so reseed afterwards.

CI runs `npm ci`, `npm test` and `npm run build` on every push.

---

## The three demo patients

**Meera Sharma, 58 — diabetes, hypertension, CKD.**
Six medicines from three doctors. `Telma 40` and `Telmisartan 40` are the *same molecule* prescribed
twice. Her eGFR fell 78 → 61 after she started an NSAID in February.
*The card that only exists because medicines and labs are in the same system.*

**Ravi Menon, 71 — AFib, hypertension, osteoarthritis, CKD.**
On warfarin, aspirin, an ACE inhibitor **and** an ARB, plus ibuprofen from the chemist. Potassium 5.9.
Every prescription was individually reasonable. The combination is not.

**Asha Pillai, 34 — hypothyroidism, anaemia.**
Levothyroxine, iron and calcium all taken at breakfast. No test is wrong; the timing is.

Open `/eval` to see all three scored automatically.

---

## Why the architecture is the argument

**1. The language model never makes a clinical claim.** Every clinical statement is produced by a
typed rule over structured data. If you add an LLM later, it may only *rephrase* a claim that already
exists. That is why the app cannot hallucinate a diagnosis and runs in single-digit milliseconds
offline.

**2. Every card is a question, not an instruction.** `Should I stop one of these?` not `Stop one of
these.` That is what makes the printed sheet useful instead of dangerous.

**3. The rules are testable, so we test them.** `data/demo/expected.ts` declares what each patient
must produce; `/eval` runs the real engine and reports precision and recall. Adding a rule that
misfires turns the scorecard red.

```
medicines ─┐
reports  ──┼─→ normalise → Patient → 24 typed rules → risk cards → triage → print sheet
symptoms ──┤                            │
imaging  ──┘                            ├→ diet constraint solver
                                        └→ cost + eGFR projection
```

---

## Honest limitations

- Not a medical device; no clinical validation, no regulatory certification.
- The rule engine is deterministic but the rule set is small (24 rules) and written for a demo.
- The in-process rate limiter is per instance. Multi-instance deployments should swap it for Redis.
- Stripe and Resend are optional; without them, billing and email run in clearly labelled demo modes.
- The Postgres schema is created on boot. There is no migration tool yet; use backups before upgrades.
- The v1 → v2 JSON migration is one-way.
- `npm audit` reports **0 vulnerabilities** at this revision: `postcss` is pinned to a patched 8.5.x
  via `overrides`, and Vitest is on 5.x. Next is held on 15.5.x (16 is a breaking upgrade).
- Backups, a retention policy, a DPA and a clinical safety case are required before real patient data.

---

## Add a rule (the extension model)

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
      evidence: [{ kind: 'lab', label: 'ALT', value: `${alt.value} U/L` }],
      citation: { source: 'AASLD', ref: 'Statin hepatotoxicity guidance' },
    };
  },
},
```

Then add the id to `data/demo/expected.ts` for whichever patient should trigger it. If you did not
mean it to trigger, `/eval` tells you.

---

## Environment variables

See `.env.example`. The short version:

| Variable | Required | Purpose |
| --- | --- | --- |
| `ANTARA_SECRET` | production | Peppers session/reset/share tokens |
| `DATABASE_URL` | serverless | Switches to the Postgres backend |
| `ANTARA_PGSSL` | hosted PG | `1` enables TLS |
| `ANTARA_SEED_DEMO` | — | `0` skips demo accounts on first boot |
| `ANTARA_DATA_DIR` | — | JSON backend location |
| `ANTARA_APP_URL` | — | Base URL in emails |
| `RESEND_API_KEY` | — | Real transactional email |
| `ANTARA_DEV_MAILBOX` | — | `1` returns email links to the UI (local only) |
| `STRIPE_SECRET_KEY` | — | Real checkout |
| `STRIPE_WEBHOOK_SECRET` | — | Webhook signature verification |
| `STRIPE_PRICE_CARE`, `STRIPE_PRICE_CLINIC` | — | Stripe price ids |
| `XRAY_SERVICE_URL` | — | Live imaging sidecar |

### Deploying to Vercel

Push to `main` and the Git integration builds it, but the app cannot serve
accounts until three variables exist in **Production**:

```bash
DATABASE_URL=postgres://…        # Neon, Supabase or Vercel Postgres
ANTARA_PGSSL=1                   # hosted providers require TLS
ANTARA_SECRET=…                  # openssl rand -base64 32
```

`ANTARA_APP_URL=https://your-domain` keeps verification and reset links on the
right host. Leave `ANTARA_SEED_DEMO` unset to keep the synthetic demo records,
or set it to `0` for a private clinic instance.

The public demo runs exactly this way on Vercel, with a free Neon Postgres
provisioned through the Vercel Marketplace and connected to the project.

Then check the deployment in one request:

```bash
curl -s https://your-domain/api/health | jq
# { "ok": true, "secretConfigured": true,
#   "db": { "kind": "postgres", "reachable": true, "error": null },
#   "billing": "demo", ... }
```

A blank 500 on `/login` almost always means `ANTARA_SECRET` is missing; the JSON
backend cannot be used on Vercel because the filesystem is read-only outside
`/tmp`.


---

Built to be read, not just run. Everything clinical is in `lib/rules/rules.ts`, and every rule has a
citation and a test.
