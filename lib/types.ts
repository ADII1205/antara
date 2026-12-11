// ---------------------------------------------------------------------------
// Domain model.
//
// Deliberate design choice: every clinical claim in this app is produced by a
// typed rule over these structs, never by a language model. The LLM (if you
// wire one) only ever rewrites text we already computed. That is the whole
// safety story, and it is worth keeping in the code, not just the pitch.
// ---------------------------------------------------------------------------

export type Sex = 'F' | 'M' | 'O';

/** Who is holding the phone. Drives navigation and the default landing page. */
export type Role = 'patient' | 'caregiver' | 'clinician';

// ---------------------------------------------------------------------------
// SaaS layer.
//
// Every user and every patient belongs to exactly one tenant. A tenant is the
// billing and isolation boundary: a family, or a clinic. Access checks are done
// against tenantId plus an explicit patient link, never against a global list.
// ---------------------------------------------------------------------------

export type PlanId = 'free' | 'care' | 'clinic';

export type PlanStatus = 'demo' | 'trialing' | 'active' | 'past_due' | 'canceled';

export type Tenant = {
  id: string;
  name: string;
  plan: PlanId;
  planStatus: PlanStatus;
  trialEndsAt?: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  createdAt: string;
};

export type User = {
  id: string;
  /** Isolation + billing boundary. */
  tenantId: string;
  name: string;
  email: string;
  role: Role;
  /** The record this account opens by default. */
  patientId?: string | null;
  /** Whether the three-step welcome flow has been completed. */
  onboarded: boolean;
  emailVerified: boolean;
  createdAt: string;
  disabledAt?: string | null;
};

/** Stored separately from User so a password hash can never reach a client. */
export type Credential = {
  userId: string;
  passwordHash: string;
  updatedAt: string;
};

export type Session = {
  id: string;
  userId: string;
  /** SHA-256 of the raw cookie token, never the token itself. */
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  ip?: string;
  userAgent?: string;
};

export type AuthToken = {
  tokenHash: string;
  userId: string;
  purpose: 'verify' | 'reset';
  createdAt: string;
  expiresAt: string;
  usedAt?: string | null;
};

export type AuditEntry = {
  id: string;
  at: string;
  tenantId: string;
  actorId: string;
  action: string;
  patientId?: string | null;
  meta?: Record<string, unknown>;
};

export type LabCode =
  | 'hba1c'
  | 'fbs'
  | 'creatinine'
  | 'egfr'
  | 'hemoglobin'
  | 'tsh'
  | 'ldl'
  | 'b12'
  | 'potassium'
  | 'sodium'
  | 'alt';

/** A single measurement. `value` is always stored in the canonical unit. */
export type LabEntry = {
  /** ISO date, yyyy-mm-dd. Sorts lexicographically == chronologically. */
  date: string;
  value: number;
  unit: string;
  source: 'report' | 'manual';
  /** Raw text line this was extracted from, kept for the provenance panel. */
  raw?: string;
};

export type LabSeries = {
  code: LabCode;
  entries: LabEntry[];
};

export type DrugClass =
  | 'arb'
  | 'acei'
  | 'statin'
  | 'nsaid'
  | 'ppi'
  | 'biguanide'
  | 'sulfonylurea'
  | 'dpp4'
  | 'sglt2'
  | 'beta-blocker'
  | 'ccb'
  | 'diuretic'
  | 'thyroid'
  | 'anticoagulant'
  | 'antiplatelet'
  | 'analgesic'
  | 'supplement'
  | 'insulin'
  | 'other';

export type Medicine = {
  id: string;
  brand: string;
  molecule: string;
  strength: string;
  form: string;
  drugClass: DrugClass;
  /** ISO date the patient started it, if known. */
  startedOn: string;
  prescriber?: string;
  source: 'scan' | 'manual' | 'demo';
};

export type Condition =
  | 't2dm'
  | 'htn'
  | 'ckd'
  | 'hypothyroid'
  | 'anemia'
  | 'afib'
  | 'oa'
  | 'cad';

// ---------------------------------------------------------------------------
// Symptoms are a first-class input, not a free-text note.
//
// The whole thesis of the product is temporal correlation: "this started after
// that". A structured symptom with a start date lets a rule join a complaint to
// a drug that was started three weeks earlier. Free text would need an LLM, and
// we deliberately do not want an LLM in the clinical path.
// ---------------------------------------------------------------------------

export type SymptomCode =
  | 'dizziness'
  | 'swelling'
  | 'muscle-pain'
  | 'black-stool'
  | 'bruising'
  | 'fatigue'
  | 'palpitations';

export type Symptom = {
  id: string;
  code: SymptomCode;
  /** ISO date the patient first noticed it. */
  since: string;
  note?: string;
};

export type ImagingFinding = {
  label: string;
  /** Bounding box as percentages of the image: [x, y, w, h]. */
  box: [number, number, number, number];
  confidence: number;
  /** True when this finding was not present on the prior film. */
  isNew: boolean;
  note?: string;
};

export type ImagingStudy = {
  id: string;
  modality: string;
  region: string;
  date: string;
  priorDate?: string;
  /** Optional real image. Falls back to a synthetic film renderer. */
  imageUrl?: string;
  findings: ImagingFinding[];
  quality: 'good' | 'limited';
};

export type Patient = {
  id: string;
  /** Tenant that may see this record. */
  tenantId: string;
  /** The account that created it (patient, caregiver or clinician). */
  ownerId: string;
  /** Accounts explicitly invited to this record, beyond the owner/linked patient. */
  careTeamIds: string[];
  name: string;
  age: number;
  sex: Sex;
  conditions: Condition[];
  allergies: string[];
  medicines: Medicine[];
  labs: LabSeries[];
  imaging: ImagingStudy[];
  symptoms: Symptom[];
  /** One paragraph the presenter can read aloud while the demo loads. */
  narrative: string;
  /** Free-text prep note written by the clinician before a visit. */
  clinicianNotes?: string;
  /** ISO timestamp of the last "visit reviewed" action. */
  lastReviewedAt?: string;
  /** ISO timestamp the record was created in-product (as opposed to a fixture). */
  createdAt?: string;
};

export type ShareRecord = {
  /** SHA-256 of the token in the link. The raw token is never stored. */
  tokenHash: string;
  patientId: string;
  tenantId: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
};

// ---------------------------------------------------------------------------
// Risk cards — the single output format of the whole product.
// ---------------------------------------------------------------------------

export type Severity = 'critical' | 'warning' | 'info';

/**
 * What the patient should actually do, in time terms. Derived from severity so
 * it can never drift out of sync, but phrased as a plan rather than a colour.
 */
export type Urgency = 'now' | 'soon' | 'routine';

export type EvidenceKind =
  | 'lab'
  | 'med'
  | 'condition'
  | 'trend'
  | 'symptom'
  | 'demographic';

export type Evidence = {
  kind: EvidenceKind;
  label: string;
  value: string;
};

export type Citation = {
  source: string;
  ref: string;
  url?: string;
};

export type RiskCard = {
  /** Stable instance id, `${ruleId}:${discriminator}`. */
  id: string;
  ruleId: string;
  title: string;
  /** One sentence. This is what the patient reads. */
  insight: string;
  /** What to actually ask the doctor. This is the deliverable. */
  question: string;
  severity: Severity;
  urgency: Urgency;
  confidence: number;
  evidence: Evidence[];
  citation: Citation;
  /** Higher sorts first. Computed from severity + confidence. */
  score: number;
};

export type Condition_ = Condition;
