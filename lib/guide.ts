import type {
  LabCode,
  Medicine,
  Patient,
  RiskCard,
  SymptomCode,
  Urgency,
} from './types';
import type { CostPlan } from './cost';
import type { DietPlan } from './diet';
import {
  CLASS_INFO,
  PATIENT_LEAFLET_SOURCE,
  drugInfoByAlias,
  drugInfoFor,
  type DrugInfo,
} from '../data/drugInfo';
import { matchMedicines, normalizeName } from './medicines';
import { GLOSSARY } from './glossary';
import { computeTrend, formatLab, formatLabWithUnit, LAB_DEFS } from './units';

// ---------------------------------------------------------------------------
// The guide.
//
// This is the "AI agent" surface, with one deliberate constraint: it is a
// retrieval-and-template engine over the patient's own record. It does not
// decide anything clinical, it cannot prescribe, and it refuses dose changes.
// Every answer points back to a rule, a lab entry, or a drug leaflet.
//
// That is not a limitation to apologise for. It is the reason a patient can
// trust the sentence on screen: the same question gets the same answer, and
// the answer can be checked.
// ---------------------------------------------------------------------------

export type GuideCitation = { label: string; detail: string };

export type GuideTone = 'info' | 'caution' | 'urgent';

export type GuideAnswer = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  citations: GuideCitation[];
  chips: string[];
  tone?: GuideTone;
};

export type GuideTurn = { role: 'user' | 'assistant'; text: string };

export type GuideContext = {
  patient: Patient;
  cards: RiskCard[];
  cost: CostPlan;
  diet?: DietPlan;
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

function key(s: string): string {
  return normalizeName(s);
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((t) => text.includes(t));
}

const URGENCY_WORD: Record<Urgency, string> = {
  now: 'today',
  soon: 'this week',
  routine: 'at the next visit',
};

function citeRule(card: RiskCard): GuideCitation {
  return {
    label: card.citation.source,
    detail: `${card.citation.ref} — ${card.title}`,
  };
}

function citeLeaflet(): GuideCitation {
  return { label: PATIENT_LEAFLET_SOURCE, detail: 'Read the leaflet in the box for the full list.' };
}

function cardsForMolecule(cards: RiskCard[], med: Medicine): RiskCard[] {
  const mol = key(med.molecule);
  return cards.filter((c) =>
    c.evidence.some(
      (e) =>
        e.kind === 'med' &&
        (key(e.label) === key(med.brand) || key(e.value).includes(mol) || key(e.label).includes(mol))
    )
  );
}

function duplicateMeds(patient: Patient): { molecule: string; meds: Medicine[] }[] {
  const groups = new Map<string, Medicine[]>();
  for (const med of patient.medicines) {
    const mol = key(med.molecule);
    groups.set(mol, [...(groups.get(mol) ?? []), med]);
  }
  return [...groups.values()]
    .filter((meds) => meds.length > 1)
    .map((meds) => ({ molecule: meds[0].molecule, meds }));
}

const CLASS_PHRASES: { terms: string[]; classes: Medicine['drugClass'][] }[] = [
  { terms: ['blood pressure', 'bp tablet', 'hypertension'], classes: ['arb', 'acei', 'ccb', 'beta-blocker', 'diuretic'] },
  { terms: ['sugar tablet', 'diabetes tablet', 'diabetic', 'sugar medicine'], classes: ['biguanide', 'sulfonylurea', 'dpp4', 'sglt2', 'insulin'] },
  { terms: ['cholesterol', 'statin', 'lipid'], classes: ['statin'] },
  { terms: ['painkiller', 'pain tablet', 'pain medicine'], classes: ['nsaid', 'analgesic'] },
  { terms: ['blood thinner', 'thinner'], classes: ['anticoagulant', 'antiplatelet'] },
  { terms: ['thyroid', 'thyroxine'], classes: ['thyroid'] },
  { terms: ['water tablet', 'diuretic'], classes: ['diuretic'] },
  { terms: ['iron tablet', 'iron supplement'], classes: ['supplement'] },
  { terms: ['acidity', 'reflux', 'stomach tablet'], classes: ['ppi'] },
];

function classMeds(patient: Patient, text: string): Medicine[] {
  const q = norm(text);
  const classes = new Set<Medicine['drugClass']>();
  for (const row of CLASS_PHRASES) {
    if (includesAny(q, row.terms)) row.classes.forEach((c) => classes.add(c));
  }
  if (!classes.size) return [];
  return patient.medicines.filter((m) => classes.has(m.drugClass));
}

function medsInText(patient: Patient, text: string): Medicine[] {
  const q = key(text);
  const hits: Medicine[] = [];
  for (const med of patient.medicines) {
    const aliases = [
      med.brand.split(/\s+/)[0],
      med.molecule.split(/[+\s]+/)[0],
      ...med.molecule.split('+'),
    ];
    if (aliases.some((a) => a.length >= 4 && q.includes(key(a)))) hits.push(med);
  }

  const unique = new Map<string, Medicine>();
  for (const med of hits) unique.set(key(med.molecule), med);
  return [...unique.values()];
}

function lastMedFromHistory(
  patient: Patient,
  history: GuideTurn[]
): Medicine | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== 'user') continue;
    const meds = medsInText(patient, history[i].text);
    if (meds.length) return meds[0];
  }
  return null;
}

const SYMPTOM_META: Record<
  SymptomCode,
  { label: string; terms: string[]; explain: string; ruleHint: string }
> = {
  dizziness: {
    label: 'Dizziness',
    terms: ['dizzy', 'dizziness', 'light headed', 'lightheaded', 'giddy'],
    explain:
      'Dizziness on standing is often a blood-pressure medicine working a little too well, especially after a dose change or in hot weather.',
    ruleHint: 'symptom-dizziness',
  },
  swelling: {
    label: 'Ankle swelling',
    terms: ['ankle swell', 'swollen ankle', 'swelling', 'swollen feet', 'puffy'],
    explain:
      'Ankle swelling is a common effect of calcium channel blockers such as amlodipine, and can also be a sign the heart or kidneys are under strain.',
    ruleHint: 'symptom-swelling',
  },
  'muscle-pain': {
    label: 'Muscle aches',
    terms: ['muscle pain', 'muscle ache', 'muscle ache', 'body ache', 'aching legs'],
    explain:
      'Muscle aches on a statin are usually harmless, but the combination of severe pain, weakness and dark urine needs a same-day call.',
    ruleHint: 'symptom-muscle',
  },
  'black-stool': {
    label: 'Black stools',
    terms: ['black stool', 'black stools', 'tarry', 'dark stool', 'blood in stool'],
    explain:
      'Black, tarry stools usually mean digested blood from the upper gut. On a blood thinner or painkiller, that is a same-day problem, not a wait-and-see one.',
    ruleHint: 'symptom-black-stool',
  },
  bruising: {
    label: 'Easy bruising',
    terms: ['bruise', 'bruising', 'purple patch'],
    explain:
      'Bruising is expected on blood thinners, but large spontaneous bruises or bleeding gums deserve a call.',
    ruleHint: 'symptom-bruising',
  },
  fatigue: {
    label: 'Tiredness',
    terms: ['tired', 'fatigue', 'exhausted', 'no energy', 'weak'],
    explain:
      'Tiredness is vague on purpose. When it appears next to a low haemoglobin or a low B12, the lab makes it specific.',
    ruleHint: 'symptom-fatigue',
  },
  palpitations: {
    label: 'Palpitations',
    terms: ['palpitation', 'heart racing', 'racing heart', 'fluttering'],
    explain:
      'Palpitations with a high potassium or a thyroid problem are worth checking; palpitations with chest pain or fainting are urgent.',
    ruleHint: 'symptom-palpitation',
  },
};

const LAB_TERMS: { code: LabCode; terms: string[] }[] = [
  { code: 'egfr', terms: ['egfr', 'gfr', 'kidney function', 'filtering', 'kidney number'] },
  { code: 'creatinine', terms: ['creatinine'] },
  { code: 'hba1c', terms: ['hba1c', 'a1c', 'sugar average', 'three month sugar'] },
  { code: 'fbs', terms: ['fasting sugar', 'fbs', 'blood sugar', 'sugar level'] },
  { code: 'ldl', terms: ['ldl', 'cholesterol'] },
  { code: 'potassium', terms: ['potassium'] },
  { code: 'b12', terms: ['b12', 'vitamin b12'] },
  { code: 'tsh', terms: ['tsh', 'thyroid test', 'thyroid level'] },
  { code: 'hemoglobin', terms: ['haemoglobin', 'hemoglobin', 'anaemia', 'anemia', 'hb'] },
  { code: 'sodium', terms: ['sodium', 'salt level'] },
  { code: 'alt', terms: ['liver', 'alt '] },
];

function cardTokens(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 4);
}

/** Find the risk card a free-text question is most likely about. */
function cardForText(text: string, cards: RiskCard[]): RiskCard | null {
  const words = new Set(cardTokens(text));
  let best: { card: RiskCard; score: number } | null = null;

  for (const card of cards) {
    const target = new Set(cardTokens(`${card.title} ${card.insight} ${card.ruleId}`));
    let score = 0;
    for (const w of words) if (target.has(w)) score += 1;
    if (!best || score > best.score) best = { card, score };
  }

  return best && best.score >= 3 ? best.card : null;
}

function cardForSymptom(cards: RiskCard[], hint: string): RiskCard | null {
  return cards.find((c) => c.ruleId.includes(hint)) ?? null;
}

const RED_FLAGS = [
  'black stool',
  'black stools',
  'tarry',
  'blood in stool',
  'vomiting blood',
  'vomit blood',
  'bleeding',
  'chest pain',
  'breathless',
  'cannot breathe',
  "can't breathe",
  'fainted',
  'passed out',
  'confusion',
  'slurred',
];

const DOSE_WORDS = [
  'stop',
  'skip',
  'double',
  'missed',
  'extra dose',
  'increase',
  'decrease',
  'reduce',
  'change my dose',
  'two tablets',
  'take two',
  'half tablet',
];

function emergencyAnswer(ctx: GuideContext, q: string): GuideAnswer {
  const matchingCard =
    ctx.cards.find((c) => c.urgency === 'now') ??
    cardForText(q, ctx.cards) ??
    ctx.cards.find((c) => c.severity === 'critical') ??
    null;

  const bullets = matchingCard
    ? [
        `Antara already flags: ${matchingCard.title}.`,
        `The question to use: “${matchingCard.question}”`,
        'Do not drive yourself if you feel faint or are bleeding.',
      ]
    : [
        'If this is happening now, contact your clinic or emergency number rather than waiting for an app.',
        'Take the medicine list on this screen with you — it is the fastest way to avoid a duplicate or an interaction.',
      ];

  return {
    title: 'If this is happening now, treat it as urgent',
    tone: 'urgent',
    paragraphs: [
      'I am not able to decide how serious a symptom is from text alone. Blood in the stool, vomiting blood, chest pain, fainting or sudden breathlessness are the kind of thing that should be seen today, not researched.',
      'What I can do is put the relevant part of the record in front of the person who examines you.',
    ],
    bullets,
    citations: matchingCard ? [citeRule(matchingCard), citeLeaflet()] : [citeLeaflet()],
    chips: ['What should I ask at the clinic?', 'Which medicine is most likely involved?', 'Show me my medicine list'],
  };
}

function doseAnswer(ctx: GuideContext, med: Medicine | null): GuideAnswer {
  const name = med ? `${med.brand} (${med.molecule})` : 'this medicine';
  return {
    title: 'I will not tell you to change a dose',
    tone: 'caution',
    paragraphs: [
      `Antara deliberately does not adjust, stop or double ${name}. That decision belongs to the prescriber who knows your kidneys, your other medicines and what the medicine is treating.`,
      'A safe next step is to ask a specific question rather than make a change and hope. Use the line below at a call or visit.',
    ],
    bullets: [
      'Do not stop a blood thinner, blood-pressure tablet, thyroid tablet, steroid or insulin suddenly — some of these rebound badly.',
      'If you have already missed a dose, do not take two to catch up. Ask a pharmacist what to do with the next scheduled dose.',
      'Severe bleeding, black stools, chest pain or fainting after a missed or extra dose need a same-day call.',
    ],
    citations: [citeLeaflet()],
    chips: [
      med ? `What is ${med.molecule} for?` : 'What is my main risk?',
      'What should I ask my doctor?',
      'Which of my tablets interact?',
    ],
  };
}

/** "Telma 40" already carries the dose; appending strength gives "Telma 40 40 mg". */
function medLabel(med: Medicine): string {
  if (!med.strength) return med.brand;
  const digits = med.strength.replace(/[^0-9.]/g, '');
  if (digits && med.brand.includes(digits)) return med.brand;
  return `${med.brand} ${med.strength}`;
}

function medAnswer(ctx: GuideContext, med: Medicine, info: DrugInfo | null): GuideAnswer {
  const leafletInfo = info ?? drugInfoFor(med.molecule);
  const treated = leafletInfo?.usedFor ?? CLASS_INFO[med.drugClass].usedFor;
  const how = leafletInfo?.how ?? `It works as a ${CLASS_INFO[med.drugClass].label}.`;
  const common = leafletInfo?.common ?? CLASS_INFO[med.drugClass].common;
  const watch = leafletInfo?.watch ?? CLASS_INFO[med.drugClass].watch;
  const timing = leafletInfo?.timing ?? 'Take it at the same time each day, as your prescriber advised.';
  const avoid = leafletInfo?.avoid;

  const related = cardsForMolecule(ctx.cards, med);
  const duplicates = duplicateMeds(ctx.patient).find((g) => key(g.molecule) === key(med.molecule));
  const onRecord = med.id !== 'external';
  const firstName = ctx.patient.name.split(' ')[0];

  const paragraphs = [
    `${leafletInfo?.molecule ?? med.molecule} is ${articleFor(leafletInfo?.className ?? CLASS_INFO[med.drugClass].label)}. ${treated}`,
    onRecord
      ? `${how} You have it as ${medLabel(med)}, a ${med.form}, started ${fmtDate(med.startedOn)}${
          med.prescriber ? ` and prescribed by ${med.prescriber}` : ''
        }.`
      : `${how} It is not on ${firstName}'s current medicine list, so this is from the patient leaflet rather than the record.`,
  ];

  if (duplicates) {
    paragraphs.push(
      `You are taking this molecule under more than one name: ${duplicates.meds
        .map((m) => m.brand)
        .join(' and ')}. That is the same active ingredient, so it is worth asking whether both are intended.`
    );
  }

  const bullets = [
    `Common: ${common.join('; ')}.`,
    `Watch for: ${watch.join('; ')}.`,
    `Timing: ${timing}`,
  ];
  if (avoid) bullets.push(`Worth knowing: ${avoid}`);

  for (const card of related) {
    bullets.push(`Antara already connects it to: ${card.title.toLowerCase()}.`);
  }

  return {
    title: `${med.molecule} — what it is for`,
    paragraphs,
    bullets,
    citations: [
      citeLeaflet(),
      ...related.map(citeRule),
    ],
    chips: [
      duplicateMeds(ctx.patient).length ? 'Why am I on the same medicine twice?' : 'Which of my tablets interact?',
      `Does ${med.molecule} cause side effects?`,
      'What should I ask at my next visit?',
    ],
    tone: related.some((c) => c.severity === 'critical') ? 'caution' : 'info',
  };
}

function articleFor(phrase: string): string {
  const firstToken = phrase.trim().split(/\s+/)[0] ?? '';
  // Acronyms are pronounced letter by letter, so the article follows the sound
  // of the first letter: an ARB, an NSAID, an SGLT2 inhibitor, a DPP-4 inhibitor.
  const isAcronym = /^[A-Z][A-Z0-9-]{0,5}$/.test(firstToken);
  if (isAcronym) {
    const vowelSound = /^[AEFHILMNORSX]$/i.test(firstToken[0]);
    return `${vowelSound ? 'an' : 'a'} ${phrase}`;
  }
  return /^[aeiou]/i.test(phrase) ? `an ${phrase}` : `a ${phrase}`;
}

function classAnswer(ctx: GuideContext, meds: Medicine[], question: string): GuideAnswer {
  const labels = [...new Set(meds.map((m) => CLASS_INFO[m.drugClass].label))];
  const bullets = meds.map((m) => `${m.brand} — ${m.molecule} ${m.strength}, ${CLASS_INFO[m.drugClass].usedFor}`);
  const related = [...new Map(meds.flatMap((m) => cardsForMolecule(ctx.cards, m)).map((c) => [c.id, c])).values()];

  return {
    title: `${labels.join(' and ')} — what this group does`,
    paragraphs: [
      `Your record has ${meds.length} medicine${meds.length === 1 ? '' : 's'} in this group. They are not interchangeable even when the job sounds similar.`,
      `You asked about “${question.trim()}”. Here is what each one is for, from the leaflet information Antara holds.`,
    ],
    bullets,
    citations: [citeLeaflet(), ...related.map(citeRule)],
    chips: meds.length > 1 ? ['Why am I on two blood-pressure tablets?', 'Which of my tablets interact?'] : ['What should I ask my doctor?'],
    tone: related.some((c) => c.severity === 'critical') ? 'caution' : 'info',
  };
}

function duplicateAnswer(ctx: GuideContext): GuideAnswer {
  const groups = duplicateMeds(ctx.patient);
  if (!groups.length) {
    return {
      title: 'No duplicate molecule found',
      paragraphs: [
        'I checked every medicine on the record for the same active ingredient under two brand names. Nothing is duplicated right now.',
        'That check uses the molecule, not the brand, so it also catches cases like Telma 40 and plain telmisartan.',
      ],
      citations: [{ label: 'Antara medicine matcher', detail: 'Brand → molecule resolution over the curated Indian brand table.' }],
      chips: ['Which of my tablets interact?', 'What does each tablet do?', 'What should I ask my doctor?'],
    };
  }

  const group = groups[0];
  const related = ctx.cards.filter((c) => c.ruleId === 'duplicate-molecule');

  return {
    title: 'Same molecule, two boxes',
    paragraphs: [
      `You are taking ${group.meds.map((m) => m.brand).join(' and ')} — both are ${group.molecule}. That is one active ingredient supplied twice.`,
      `One was started ${fmtDate(group.meds[0].startedOn)}${
        group.meds[1] ? ` and the other ${fmtDate(group.meds[1].startedOn)}` : ''
      }. Two prescribers who never compared lists is the usual reason.`,
    ],
    bullets: [
      'This is not automatically dangerous, but it is the kind of thing a pharmacist can resolve in one phone call.',
      'Do not drop one box on your own — confirm which prescription is meant to continue.',
      'The cost panel already prices the duplicated spend separately.',
    ],
    citations: related.length ? [citeRule(related[0])] : [{ label: 'Antara duplicate-molecule check', detail: 'Compares normalised molecule names across the list.' }],
    chips: ['What should I ask my doctor?', 'How much would a generic save?', 'What is telmisartan for?'],
    tone: 'caution',
  };
}

function labAnswer(ctx: GuideContext, code: LabCode): GuideAnswer {
  const series = ctx.patient.labs.find((l) => l.code === code);
  const def = LAB_DEFS[code];
  const glossary = GLOSSARY[code];

  if (!series || !series.entries.length) {
    return {
      title: `${def.display} — no value on record`,
      paragraphs: [
        `There is no ${def.display} result filed for ${ctx.patient.name} yet.`,
        'Paste a report into the workspace and the timeline will pick this value up without a new test.',
      ],
      citations: [{ label: 'Antara lab store', detail: 'Only values filed from a report or entered manually.' }],
      chips: ['What should I ask my doctor?', 'How do I add a report?', 'What is my main risk?'],
    };
  }

  const latest = [...series.entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-1)[0];
  const trend = computeTrend(series.entries);
  const related = ctx.cards.filter((c) =>
    c.evidence.some((e) => e.kind === 'lab' && key(e.label).includes(key(def.display)))
  );

  const paragraphs = [
    glossary.what,
    `Your latest ${def.display} is ${formatLabWithUnit(code, latest.value)} on ${fmtDate(latest.date)}. ${glossary.why}`,
  ];

  const bullets: string[] = [`What moves it: ${glossary.moves}`];
  if (trend) {
    const direction = trend.abs < 0 ? 'fallen' : 'risen';
    bullets.push(
      `It has ${direction} from ${formatLabWithUnit(code, trend.from.value)} on ${fmtDate(
        trend.from.date
      )} to ${formatLabWithUnit(code, trend.to.value)} on ${fmtDate(trend.to.date)}.`
    );
  }
  for (const card of related.slice(0, 2)) {
    bullets.push(`Antara flags: ${card.title} — ${card.insight}`);
  }

  return {
    title: `${def.display} — ${formatLabWithUnit(code, latest.value)}`,
    paragraphs,
    bullets,
    citations: [
      { label: 'Your record', detail: `${def.display} report dated ${latest.date}.` },
      ...related.slice(0, 2).map(citeRule),
      { label: 'Lab reference range', detail: `${def.refLow}–${def.refHigh} ${def.unit}.` },
    ],
    chips: ['Why is this number changing?', 'What should I ask my doctor?', 'Show me the timeline'],
    tone: related.some((c) => c.severity === 'critical') ? 'caution' : 'info',
  };
}

function questionsAnswer(ctx: GuideContext): GuideAnswer {
  const top = [...ctx.cards]
    .sort((a, b) => {
      const order: Record<Urgency, number> = { now: 0, soon: 1, routine: 2 };
      return order[a.urgency] - order[b.urgency] || b.score - a.score;
    })
    .slice(0, 4);

  if (!top.length) {
    return {
      title: 'Nothing urgent on the record',
      paragraphs: [
        'No rule is firing right now, which is a real result. The useful question shifts from “what is wrong” to “what should we check next”.',
      ],
      bullets: [
        'Ask whether the routine checks for your conditions are up to date.',
        'Ask whether any medicine can be stopped — every list accretes.',
      ],
      citations: [{ label: 'Antara rule engine', detail: `${ctx.cards.length} cards from the current record.` }],
      chips: ['When is my next check due?', 'How much would generics save?', 'What does each tablet do?'],
    };
  }

  return {
    title: 'Questions worth carrying into the room',
    paragraphs: [
      `These are generated from the ${ctx.cards.length} cards on the record, ordered by what is time-sensitive rather than what is scary.`,
      'Read them as written. A specific question is much harder to answer with “let’s see how it goes”.',
    ],
    bullets: top.map((c) => `${URGENCY_WORD[c.urgency].replace(/^./, (m) => m.toUpperCase())}: ${c.question}`),
    citations: top.slice(0, 3).map(citeRule),
    chips: ['Why is the first one flagged?', 'What does my kidney number mean?', 'How much would generics save?'],
  };
}

function symptomAnswer(ctx: GuideContext, code: SymptomCode): GuideAnswer {
  const meta = SYMPTOM_META[code];
  const recorded = (ctx.patient.symptoms ?? []).find((s) => s.code === code);
  const card = cardForSymptom(ctx.cards, meta.ruleHint);
  const med = medsInText(ctx.patient, code.replace('-', ' '))[0] ?? null;

  const paragraphs = [
    meta.explain,
    recorded
      ? `On this record it is dated ${fmtDate(recorded.since)}${recorded.note ? ` — “${recorded.note}”` : ''}.`
      : 'It is not recorded as a symptom yet. Adding it with a start date is what lets Antara join it to a medicine or a lab value.',
  ];

  const bullets = card
    ? [
        `Antara flags: ${card.title}.`,
        `What to ask: “${card.question}”`,
      ]
    : [
        'If it started after a new tablet, note the date — timing is the strongest clue.',
        'If it is severe, sudden, or comes with chest pain or fainting, treat it as urgent.',
      ];

  if (med) bullets.push(`A medicine that can contribute: ${med.brand} (${med.molecule}).`);

  return {
    title: `${meta.label} — what it can mean here`,
    paragraphs,
    bullets,
    citations: card ? [citeRule(card), citeLeaflet()] : [citeLeaflet()],
    chips: ['What should I ask my doctor?', 'Which tablet could cause this?', 'Show me my symptoms'],
    tone: card?.severity === 'critical' ? 'urgent' : card?.severity === 'warning' ? 'caution' : 'info',
  };
}

function costAnswer(ctx: GuideContext): GuideAnswer {
  const { cost } = ctx;
  const bullets = cost.lines.slice(0, 7).map(
    (l) =>
      `${l.brand} → ${l.genericLabel}: ₹${l.brandMonthly} → ₹${l.genericMonthly} per month`
  );
  if (cost.duplicateWaste > 0) {
    bullets.push(
      `Pure duplication: ₹${cost.duplicateWaste}/month on ${cost.duplicateMolecules.join(', ')} — the same molecule more than once.`
    );
  }

  return {
    title: `Branded ₹${cost.totalBrand} vs generic ₹${cost.totalGeneric}`,
    paragraphs: [
      `On the current list, the branded versions cost about ₹${cost.totalBrand} a month. The same molecules as generics come to about ₹${cost.totalGeneric}.`,
      `That is roughly ₹${cost.savings} a month, or ₹${cost.savings * 12} a year.`,
    ],
    bullets,
    citations: [
      { label: 'Antara cost model', detail: 'Indicative Indian retail estimates, rounded, not a quote.' },
      { label: 'Safety caveat', detail: cost.disclaimer },
    ],
    chips: ['Which medicine is duplicated?', 'What should I ask my doctor?', 'What should I eat?'],
  };
}

function dietAnswer(ctx: GuideContext): GuideAnswer {
  const diet = ctx.diet;
  if (!diet) {
    return {
      title: 'Diet needs the full record',
      paragraphs: ['Open the food plan in the workspace and I can talk through the constraints it applied.'],
      citations: [],
      chips: ['What should I ask my doctor?'],
    };
  }

  return {
    title: 'What the food plan is solving for',
    paragraphs: [
      `The plan applies ${diet.constraints.length} constraints from your conditions and medicines, then checks each meal against them.`,
      'It is not a calorie plan and it is not a substitute for a dietitian — it is a conflict checker.',
    ],
    bullets: [
      ...diet.constraints.slice(0, 4).map((c) => `${c.label}: ${c.reason}`),
      ...diet.conflicts.slice(0, 3).map((c) => `Removed from a meal: ${c.name} — ${c.because}`),
    ],
    citations: diet.constraints.slice(0, 3).map((c) => ({ label: c.source, detail: c.label })),
    chips: ['Which foods conflict with my tablets?', 'What is my main risk?', 'What should I ask my doctor?'],
  };
}

function imagingAnswer(ctx: GuideContext): GuideAnswer {
  const study = ctx.patient.imaging[0];
  if (!study) {
    return {
      title: 'No film on this record',
      paragraphs: ['There is no imaging study filed for this record yet.'],
      citations: [],
      chips: ['What should I ask my doctor?', 'What is my main risk?'],
    };
  }

  const newFindings = study.findings.filter((f) => f.isNew);
  return {
    title: `${study.modality} — ${fmtDate(study.date)}`,
    paragraphs: [
      `${study.region}, quality ${study.quality}. ${study.findings.length} finding${
        study.findings.length === 1 ? '' : 's'
      } recorded${study.priorDate ? `, compared with the film from ${fmtDate(study.priorDate)}` : ''}.`,
      'Antara only calls a change when the finding is new relative to the prior film; low-confidence findings stay in an abstain state.',
    ],
    bullets: study.findings.map(
      (f) =>
        `${f.label} — ${Math.round(f.confidence * 100)}% confidence${f.isNew ? ', new' : ', unchanged'}${f.note ? `. ${f.note}` : ''}`
    ),
    citations: [
      { label: 'Antara imaging diff', detail: `${newFindings.length} new finding(s); abstains below the confidence threshold.` },
    ],
    chips: ['What should I ask my doctor?', 'Has anything changed since the last film?'],
    tone: newFindings.length ? 'caution' : 'info',
  };
}

function fallbackAnswer(ctx: GuideContext): GuideAnswer {
  const meds = ctx.patient.medicines.length;
  const labs = ctx.patient.labs.reduce((s, l) => s + l.entries.length, 0);

  return {
    title: 'I can answer from this record',
    paragraphs: [
      `I am a grounded guide, not a general chatbot. I can read ${meds} medicines, ${labs} lab values, ${ctx.patient.symptoms.length} symptoms and ${ctx.cards.length} risk cards for ${ctx.patient.name}.`,
      'I will not diagnose, dose, or suggest stopping a medicine. If a question is outside the record, I will say so.',
    ],
    bullets: [
      'Ask about a specific tablet by brand or molecule.',
      'Ask what a lab number means, or why it is changing.',
      'Ask what to raise at the next visit.',
    ],
    citations: [{ label: 'Antara guide', detail: 'Deterministic retrieval over the current record. No model decides a clinical claim.' }],
    chips: ['What is telmisartan for?', 'What does my kidney number mean?', 'What should I ask my doctor?'],
  };
}

function helpAnswer(ctx: GuideContext): GuideAnswer {
  return {
    title: `Hello — I have ${ctx.patient.name}'s record open`,
    paragraphs: [
      'Ask me about any tablet in the list, a lab number, a symptom, or what to raise at the next appointment.',
      'Every answer comes from this record or a patient leaflet, and I will show you where it came from.',
    ],
    bullets: [
      '“What is Telma 40 for?”',
      '“Why are there two blood-pressure tablets?”',
      '“What does eGFR 56 mean?”',
      '“What should I ask the doctor?”',
    ],
    citations: [],
    chips: ['What is my main risk?', 'What should I ask my doctor?', 'How much would generics save?'],
  };
}

export function answerGuide(
  question: string,
  ctx: GuideContext,
  history: GuideTurn[] = []
): GuideAnswer {
  const raw = question.trim();
  const q = norm(raw);

  if (!raw) return helpAnswer(ctx);

  // 1. Safety always outranks curiosity.
  if (includesAny(q, RED_FLAGS)) return emergencyAnswer(ctx, q);

  const explicitMeds = medsInText(ctx.patient, raw);
  const classed = classMeds(ctx.patient, raw);
  const pronoun = /\b(it|that|this|them|those)\b/.test(q);
  const med =
    explicitMeds[0] ??
    (pronoun ? lastMedFromHistory(ctx.patient, history) : null) ??
    null;

  // 2. Dose changes are refused even when the question names a medicine.
  if (includesAny(q, DOSE_WORDS) && !q.includes('missed period')) {
    return doseAnswer(ctx, med);
  }

  // 3. "Explain this card" from the risk panel.
  if (q.startsWith('why did this fire') || q.startsWith('explain this')) {
    const card = cardForText(raw, ctx.cards);
    if (card) {
      return {
        title: card.title,
        tone: card.severity === 'critical' ? 'caution' : 'info',
        paragraphs: [card.insight],
        bullets: [
          ...card.evidence.map((e) => `${e.label}: ${e.value}`),
          `What to ask: “${card.question}”`,
        ],
        citations: [citeRule(card), citeLeaflet()],
        chips: ['What should I ask my doctor?', 'Which medicine is involved?', 'Show me the timeline'],
      };
    }
  }

  // 4. Duplicate check has its own vocabulary.
  if (includesAny(q, ['duplicate', 'same medicine', 'same tablet', 'same molecule', 'two brand', 'twice', 'why two'])) {
    return duplicateAnswer(ctx);
  }

  // 5. Appointment prep.
  if (
    includesAny(q, ['what should i ask', 'questions for', 'ask the doctor', 'ask my doctor', 'next visit', 'appointment', 'consultation'])
  ) {
    return questionsAnswer(ctx);
  }

  // 6. A named medicine, brand alias, or a class phrase.
  if (explicitMeds.length) {
    return medAnswer(ctx, explicitMeds[0], drugInfoFor(explicitMeds[0].molecule));
  }
  if (classed.length) return classAnswer(ctx, classed, raw);

  // 7. A medicine not on this record, but present in the drug table.
  const aliasInfo = drugInfoByAlias(raw);
  if (aliasInfo) {
    return medAnswer(
      ctx,
      {
        id: 'external',
        brand: aliasInfo.molecule,
        molecule: aliasInfo.molecule,
        strength: '',
        form: 'tablet',
        drugClass: 'other',
        startedOn: '2026-01-01',
        source: 'manual',
      },
      aliasInfo
    );
  }

  const dbMatch = matchMedicines(raw, 1)[0];
  if (dbMatch && dbMatch.confidence >= 0.9) {
    const info = drugInfoFor(dbMatch.row.molecule);
    return medAnswer(
      ctx,
      {
        id: 'external',
        brand: dbMatch.row.brand,
        molecule: dbMatch.row.molecule,
        strength: dbMatch.row.strength,
        form: dbMatch.row.form,
        drugClass: dbMatch.row.drugClass,
        startedOn: '2026-01-01',
        source: 'manual',
      },
      info
    );
  }

  // 8. Lab values.
  for (const row of LAB_TERMS) {
    if (includesAny(q, row.terms)) return labAnswer(ctx, row.code);
  }

  // 9. Symptoms.
  for (const [code, meta] of Object.entries(SYMPTOM_META) as [
    SymptomCode,
    (typeof SYMPTOM_META)[SymptomCode],
  ][]) {
    if (includesAny(q, meta.terms)) return symptomAnswer(ctx, code);
  }

  // 10. Money, food, films.
  if (includesAny(q, ['cost', 'price', 'generic', 'cheap', 'save', 'money', 'afford'])) {
    return costAnswer(ctx);
  }
  if (includesAny(q, ['food', 'eat', 'diet', 'meal', 'breakfast'])) {
    return dietAnswer(ctx);
  }
  if (includesAny(q, ['x-ray', 'xray', 'scan', 'film', 'imaging', 'chest'])) {
    return imagingAnswer(ctx);
  }

  // 11. The card that is most likely on the person's mind.
  const card = cardForText(raw, ctx.cards);
  if (card) {
    return {
      title: card.title,
      tone: card.severity === 'critical' ? 'caution' : 'info',
      paragraphs: [card.insight],
      bullets: [`What to ask: “${card.question}”`],
      citations: [citeRule(card)],
      chips: ['What should I ask my doctor?', 'Which medicine is involved?', 'What does my kidney number mean?'],
    };
  }

  if (includesAny(q, ['hello', 'hi ', 'hey', 'help', 'what can you do'])) {
    return helpAnswer(ctx);
  }

  return fallbackAnswer(ctx);
}
