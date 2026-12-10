import type { DrugClass } from '../lib/types';
import { normalizeName } from '../lib/medicines';

// ---------------------------------------------------------------------------
// Patient-leaflet-grade drug information.
//
// This is what the guide is allowed to know about a tablet. It is deliberately
// shallow: what the medicine is for, what people commonly notice, what should
// make someone call a clinician, and how it fits around food and other meds.
// No doses, no "you should stop", no diagnosis.
//
// Every entry is a paraphrase of the kind of information printed in a
// CDSCO-approved patient information leaflet, which is the citation the UI
// shows. It is not a substitute for the leaflet in the box.
// ---------------------------------------------------------------------------

export type DrugInfo = {
  molecule: string;
  aliases?: string[];
  className: string;
  usedFor: string;
  how: string;
  common: string[];
  watch: string[];
  timing: string;
  avoid: string;
};

export type ClassInfo = {
  label: string;
  usedFor: string;
  common: string[];
  watch: string[];
};

export const CLASS_INFO: Record<DrugClass, ClassInfo> = {
  arb: {
    label: 'ARB (angiotensin receptor blocker)',
    usedFor: 'High blood pressure, and kidney protection in diabetes.',
    common: ['Dizziness when standing up quickly', 'Tiredness', 'Mild headache'],
    watch: ['Swelling of the lips or face', 'Fainting', 'Very little urine'],
  },
  acei: {
    label: 'ACE inhibitor',
    usedFor: 'High blood pressure, heart failure, and kidney protection in diabetes.',
    common: ['A dry cough', 'Dizziness when standing', 'Tiredness'],
    watch: ['Lips or tongue swelling', 'Fainting', 'Very little urine'],
  },
  statin: {
    label: 'statin',
    usedFor: 'Lowering LDL cholesterol and reducing the risk of heart attack and stroke.',
    common: ['Muscle aches', 'Headache', 'Mild stomach upset'],
    watch: ['Severe muscle pain with dark urine', 'Yellow eyes or skin'],
  },
  nsaid: {
    label: 'NSAID painkiller',
    usedFor: 'Pain and inflammation — joints, back, period pain, dental pain.',
    common: ['Stomach irritation', 'Heartburn', 'Fluid retention'],
    watch: ['Black tarry stools', 'Vomiting blood', 'A sharp drop in urine output'],
  },
  ppi: {
    label: 'acid-suppressing tablet',
    usedFor: 'Acidity, reflux, and protecting the stomach when other medicines irritate it.',
    common: ['Headache', 'Loose stools', 'Wind'],
    watch: ['Difficulty swallowing', 'Unintentional weight loss', 'Vomiting blood'],
  },
  biguanide: {
    label: 'biguanide (metformin-type)',
    usedFor: 'Lowering blood sugar in type 2 diabetes.',
    common: ['Loose stools at the start', 'Nausea', 'Metallic taste'],
    watch: ['Deep tiredness with vomiting or diarrhoea', 'Fast breathing', 'Confusion'],
  },
  sulfonylurea: {
    label: 'sulfonylurea',
    usedFor: 'Lowering blood sugar by prompting the pancreas to release insulin.',
    common: ['Low sugar episodes (shakiness, sweating)', 'Weight gain', 'Hunger'],
    watch: ['Confusion or fainting from low sugar', 'Persistent sweating'],
  },
  dpp4: {
    label: 'DPP-4 inhibitor',
    usedFor: 'Lowering blood sugar after meals.',
    common: ['Headache', 'Stuffy nose', 'Mild stomach upset'],
    watch: ['Severe joint pain', 'Swelling of the lips or face'],
  },
  sglt2: {
    label: 'SGLT2 inhibitor',
    usedFor: 'Lowering blood sugar and protecting the heart and kidneys in type 2 diabetes.',
    common: ['Passing more urine', 'Thirst', 'Genital yeast infections'],
    watch: ['Dizziness or fainting', 'Vomiting with abdominal pain', 'Difficulty breathing'],
  },
  'beta-blocker': {
    label: 'beta blocker',
    usedFor: 'Slowing the heart, lowering blood pressure, and controlling rhythm.',
    common: ['Tiredness', 'Cold hands and feet', 'Slow pulse'],
    watch: ['Fainting', 'Breathlessness', 'A pulse under 50 at rest'],
  },
  ccb: {
    label: 'calcium channel blocker',
    usedFor: 'Lowering blood pressure and relieving angina.',
    common: ['Ankle swelling', 'Flushing', 'Headache'],
    watch: ['Marked ankle swelling', 'Fainting', 'Chest pain that is new or worse'],
  },
  diuretic: {
    label: 'water tablet (diuretic)',
    usedFor: 'Removing extra fluid in high blood pressure, heart failure, and swelling.',
    common: ['Passing more urine', 'Thirst', 'Dizziness when standing'],
    watch: ['Muscle cramps with weakness', 'Confusion', 'Very little urine'],
  },
  thyroid: {
    label: 'thyroid replacement',
    usedFor: 'Replacing thyroid hormone when the gland is underactive.',
    common: ['Palpitations if the dose is too high', 'Trouble sleeping', 'Weight change'],
    watch: ['Chest pain', 'A racing pulse', 'Severe shakiness'],
  },
  anticoagulant: {
    label: 'blood thinner (anticoagulant)',
    usedFor: 'Preventing clots in atrial fibrillation and after some heart or clot events.',
    common: ['Easy bruising', 'Nose bleeds', 'Bleeding gums'],
    watch: ['Black tarry stools', 'Blood in urine', 'A fall with a head knock'],
  },
  antiplatelet: {
    label: 'antiplatelet',
    usedFor: 'Preventing clots in the arteries after a heart attack or stroke.',
    common: ['Easy bruising', 'Nose bleeds', 'Stomach irritation'],
    watch: ['Black tarry stools', 'Vomiting blood', 'Sudden severe headache'],
  },
  analgesic: {
    label: 'pain and fever reliever',
    usedFor: 'Pain and fever.',
    common: ['Usually well tolerated at the labelled dose'],
    watch: ['Yellow eyes or skin', 'Severe stomach pain', 'A rash with swelling'],
  },
  supplement: {
    label: 'supplement',
    usedFor: 'Correcting a deficiency such as iron, vitamin B12, calcium or vitamin D.',
    common: ['Constipation or loose stools', 'Stomach upset', 'Dark stools with iron'],
    watch: ['Severe constipation', 'A rash', 'Difficulty swallowing'],
  },
  insulin: {
    label: 'insulin',
    usedFor: 'Lowering blood sugar when tablets are not enough.',
    common: ['Low sugar episodes', 'Injection-site lumps', 'Weight gain'],
    watch: ['Sweating, shaking or confusion from low sugar', 'Persistent vomiting'],
  },
  other: {
    label: 'prescription medicine',
    usedFor: 'A specific condition your prescriber is treating.',
    common: ['Ask your pharmacist about the common effects for this one'],
    watch: ['Any new severe symptom after starting it'],
  },
};

export const DRUG_INFO: DrugInfo[] = [
  {
    molecule: 'Metformin',
    className: 'biguanide (metformin-type)',
    usedFor: 'Lowering blood sugar in type 2 diabetes. It also helps the body respond better to its own insulin.',
    how: 'It reduces the amount of sugar the liver releases and helps muscles take sugar out of the blood.',
    common: ['Loose stools or nausea in the first couple of weeks', 'A metallic taste', 'Reduced appetite'],
    watch: ['Deep tiredness with vomiting or diarrhoea', 'Fast breathing', 'Confusion — these can be signs of a rare build-up of acid'],
    timing: 'Take with or just after food to reduce stomach upset. The slow-release version is usually taken once with the evening meal.',
    avoid: 'Tell any clinician you are on it before a scan with contrast dye, and during severe dehydration.',
  },
  {
    molecule: 'Telmisartan',
    aliases: ['telma', 'telsartan', 'telmikind'],
    className: 'ARB (angiotensin receptor blocker)',
    usedFor: 'High blood pressure, and protecting the kidneys in people with diabetes.',
    how: 'It blocks a hormone that tightens blood vessels, so the heart has less resistance to push against.',
    common: ['Dizziness, especially when standing up quickly', 'Tiredness', 'Mild headache'],
    watch: ['Swelling of the lips, tongue or face', 'Fainting', 'Very little urine'],
    timing: 'Same time each day, with or without food.',
    avoid: 'NSAID painkillers and potassium supplements can raise potassium and strain the kidneys when combined with it.',
  },
  {
    molecule: 'Losartan',
    aliases: ['losar'],
    className: 'ARB (angiotensin receptor blocker)',
    usedFor: 'High blood pressure, kidney protection in diabetes, and sometimes heart strain.',
    how: 'It blocks angiotensin, relaxing blood vessels so blood pressure falls.',
    common: ['Dizziness when standing', 'Tiredness', 'Headache'],
    watch: ['Face or lip swelling', 'Fainting', 'Very little urine'],
    timing: 'Same time each day, with or without food.',
    avoid: 'NSAIDs and potassium supplements can raise potassium and reduce kidney function.',
  },
  {
    molecule: 'Ramipril',
    aliases: ['cardace', 'ramic'],
    className: 'ACE inhibitor',
    usedFor: 'High blood pressure, heart failure, and kidney protection.',
    how: 'It stops the body making angiotensin, so blood vessels relax and the kidneys hold on to less sodium.',
    common: ['A dry tickly cough', 'Dizziness when standing', 'Tiredness'],
    watch: ['Swelling of the lips or tongue', 'Fainting', 'Very little urine'],
    timing: 'Same time each day; can be taken with or without food.',
    avoid: 'NSAIDs, potassium supplements and salt substitutes can raise potassium.',
  },
  {
    molecule: 'Atorvastatin',
    aliases: ['atorva', 'storvas', 'lipitor'],
    className: 'statin',
    usedFor: 'Lowering LDL cholesterol and reducing the risk of heart attack and stroke.',
    how: 'It slows the liver enzyme that makes cholesterol.',
    common: ['Muscle aches', 'Headache', 'Mild stomach upset'],
    watch: ['Severe muscle pain with dark urine', 'Yellow eyes or skin', 'Unexplained bruising'],
    timing: 'Usually once a day in the evening, with or without food.',
    avoid: 'Large amounts of grapefruit can raise the level. Tell your prescriber about any other cholesterol medicine.',
  },
  {
    molecule: 'Aceclofenac',
    aliases: ['zerodol'],
    className: 'NSAID painkiller',
    usedFor: 'Pain and inflammation in joints, back, teeth and soft tissue.',
    how: 'It blocks the enzymes that make inflammatory prostaglandins.',
    common: ['Stomach irritation', 'Heartburn', 'Fluid retention'],
    watch: ['Black tarry stools', 'Vomiting blood', 'A sharp drop in urine output', 'New ankle swelling'],
    timing: 'Usually after food to reduce stomach irritation.',
    avoid: 'Avoid with kidney disease, heart failure, a history of ulcers, or with blood thinners unless a clinician has explicitly balanced the risk.',
  },
  {
    molecule: 'Ibuprofen',
    aliases: ['brufen'],
    className: 'NSAID painkiller',
    usedFor: 'Pain, fever and inflammation.',
    how: 'It blocks prostaglandins, the chemicals that drive pain and inflammation.',
    common: ['Stomach upset', 'Heartburn', 'Fluid retention'],
    watch: ['Black stools', 'Vomiting blood', 'Reduced urine', 'Confusion in older adults'],
    timing: 'After food. Use the lowest dose for the shortest time.',
    avoid: 'Kidney disease, heart failure, ulcers, and blood thinners all make it riskier.',
  },
  {
    molecule: 'Aspirin',
    aliases: ['ecosprin'],
    className: 'antiplatelet',
    usedFor: 'Preventing clots after a heart attack or stroke, at low dose.',
    how: 'It makes platelets less sticky, so they are less likely to clump into a clot.',
    common: ['Easy bruising', 'Nose bleeds', 'Stomach irritation'],
    watch: ['Black tarry stools', 'Vomiting blood', 'Sudden severe headache'],
    timing: 'Usually once a day after food.',
    avoid: 'Other NSAIDs and anticoagulants sharply increase bleeding risk. Tell any dentist before a procedure.',
  },
  {
    molecule: 'Warfarin',
    aliases: ['warf'],
    className: 'blood thinner (anticoagulant)',
    usedFor: 'Preventing clots in atrial fibrillation and after some clot or valve events.',
    how: 'It blocks vitamin K, which the liver needs to make clotting factors.',
    common: ['Easy bruising', 'Nose bleeds', 'Bleeding gums'],
    watch: ['Black tarry stools', 'Blood in urine', 'A fall with a head knock', 'Unusually heavy periods'],
    timing: 'Same time each evening; the dose is adjusted by blood tests (INR), never by how you feel.',
    avoid: 'NSAIDs, aspirin and many antibiotics change the effect. Always tell the prescriber every other medicine, including herbal ones.',
  },
  {
    molecule: 'Metoprolol',
    aliases: ['metolar'],
    className: 'beta blocker',
    usedFor: 'Slowing the heart, lowering blood pressure, and controlling an irregular rhythm.',
    how: 'It blocks adrenaline signals to the heart, so it beats more slowly and with less force.',
    common: ['Tiredness', 'Cold hands and feet', 'A slower pulse'],
    watch: ['Fainting', 'Breathlessness', 'A resting pulse under 50'],
    timing: 'Usually with or just after food, at the same time each day.',
    avoid: 'Do not stop suddenly — that can trigger a fast rhythm or chest pain. A clinician should taper it.',
  },
  {
    molecule: 'Pantoprazole',
    aliases: ['pan', 'pantop'],
    className: 'acid-suppressing tablet',
    usedFor: 'Acidity, reflux, and protecting the stomach when other medicines irritate it.',
    how: 'It reduces the amount of acid the stomach makes.',
    common: ['Headache', 'Loose stools', 'Wind'],
    watch: ['Difficulty swallowing', 'Unintentional weight loss', 'Vomiting blood'],
    timing: 'Usually 30–60 minutes before breakfast for the best effect.',
    avoid: 'Long courses can lower B12 and magnesium; ask whether it is still needed at review.',
  },
  {
    molecule: 'Levothyroxine',
    aliases: ['thyronorm', 'eltroxin'],
    className: 'thyroid replacement',
    usedFor: 'Replacing thyroid hormone when the thyroid is underactive.',
    how: 'It is the same hormone the thyroid would make, so the body can regulate energy and metabolism again.',
    common: ['Palpitations if the dose is too high', 'Trouble sleeping', 'Weight change'],
    watch: ['Chest pain', 'A racing pulse', 'Severe shakiness'],
    timing: 'On an empty stomach, 30–60 minutes before breakfast, with water only.',
    avoid: 'Iron, calcium and antacids block absorption. Leave at least 4 hours between them and this tablet.',
  },
  {
    molecule: 'Ferrous ascorbate',
    aliases: ['orofer', 'autrin'],
    className: 'iron supplement',
    usedFor: 'Correcting iron-deficiency anaemia.',
    how: 'It supplies iron, which the body needs to make haemoglobin.',
    common: ['Dark or black stools', 'Constipation', 'Stomach upset'],
    watch: ['Severe constipation', 'A rash', 'Difficulty swallowing'],
    timing: 'Best on an empty stomach, but take with food if it upsets you. Vitamin C helps absorption.',
    avoid: 'Tea, coffee, calcium and antacids reduce absorption. Keep 4 hours away from levothyroxine.',
  },
  {
    molecule: 'Calcium carbonate + Vitamin D3',
    aliases: ['shelcal', 'calcimax'],
    className: 'calcium and vitamin D supplement',
    usedFor: 'Bone health and correcting low calcium or vitamin D.',
    how: 'Calcium is the mineral bones are built from; vitamin D helps the gut absorb it.',
    common: ['Constipation', 'Wind', 'Stomach upset'],
    watch: ['Severe constipation', 'Confusion with very high calcium', 'A rash'],
    timing: 'With food. Keep at least 4 hours away from levothyroxine and iron.',
    avoid: 'It blocks thyroid tablet absorption; do not take them together.',
  },
  {
    molecule: 'Paracetamol',
    aliases: ['dolo', 'crocin'],
    className: 'pain and fever reliever',
    usedFor: 'Pain and fever.',
    how: 'It reduces pain signals and fever, without the stomach effects of NSAIDs.',
    common: ['Usually well tolerated at the labelled dose'],
    watch: ['Yellow eyes or skin', 'Severe stomach pain', 'A rash with swelling'],
    timing: 'Follow the pack. Do not take two products that both contain paracetamol.',
    avoid: 'Alcohol and other paracetamol-containing cold remedies increase the liver risk.',
  },
  {
    molecule: 'Amlodipine',
    aliases: ['amlopres', 'stamlo'],
    className: 'calcium channel blocker',
    usedFor: 'High blood pressure and angina.',
    how: 'It relaxes the muscles in artery walls, widening them and lowering pressure.',
    common: ['Ankle swelling', 'Flushing', 'Headache'],
    watch: ['Marked ankle swelling', 'Fainting', 'New or worse chest pain'],
    timing: 'Same time each day, with or without food.',
    avoid: 'Large amounts of grapefruit can raise the level.',
  },
  {
    molecule: 'Clopidogrel',
    aliases: ['clopilet'],
    className: 'antiplatelet',
    usedFor: 'Preventing clots after a heart attack, stroke or stent.',
    how: 'It stops platelets clumping together.',
    common: ['Easy bruising', 'Nose bleeds', 'Stomach upset'],
    watch: ['Black stools', 'Vomiting blood', 'Sudden severe headache'],
    timing: 'Once a day, with or without food.',
    avoid: 'Combining with aspirin, NSAIDs or anticoagulants raises bleeding risk. Tell your dentist.',
  },
  {
    molecule: 'Glimepiride',
    aliases: ['amaryl', 'glimy'],
    className: 'sulfonylurea',
    usedFor: 'Lowering blood sugar in type 2 diabetes.',
    how: 'It prompts the pancreas to release more insulin.',
    common: ['Low sugar episodes', 'Hunger', 'Weight gain'],
    watch: ['Sweating, shaking or confusion from low sugar', 'Fainting'],
    timing: 'Usually with the first meal of the day.',
    avoid: 'Missing meals or drinking alcohol raises the risk of low sugar.',
  },
  {
    molecule: 'Dapagliflozin',
    aliases: ['forxiga', 'dapa'],
    className: 'SGLT2 inhibitor',
    usedFor: 'Lowering blood sugar and protecting the heart and kidneys in type 2 diabetes.',
    how: 'It makes the kidneys pass more sugar out in urine.',
    common: ['Passing more urine', 'Thirst', 'Genital yeast infections'],
    watch: ['Dizziness or fainting', 'Vomiting with abdominal pain', 'Difficulty breathing'],
    timing: 'Usually once in the morning.',
    avoid: 'Dehydration and prolonged fasting raise the risk of a rare acid build-up.',
  },
  {
    molecule: 'Sitagliptin',
    aliases: ['januvia'],
    className: 'DPP-4 inhibitor',
    usedFor: 'Lowering blood sugar after meals.',
    how: 'It prolongs the effect of a gut hormone that triggers insulin after eating.',
    common: ['Headache', 'Stuffy nose', 'Mild stomach upset'],
    watch: ['Severe joint pain', 'Swelling of the lips or face'],
    timing: 'Once a day, with or without food.',
    avoid: 'Tell your prescriber if you also take a sulfonylurea — low sugar is more likely.',
  },
  {
    molecule: 'Hydrochlorothiazide',
    aliases: ['aquazide'],
    className: 'water tablet (diuretic)',
    usedFor: 'High blood pressure and fluid retention.',
    how: 'It makes the kidneys pass more salt and water.',
    common: ['Passing more urine', 'Thirst', 'Dizziness when standing'],
    watch: ['Muscle cramps with weakness', 'Confusion', 'Very little urine'],
    timing: 'Morning, so you are not waking up to pass urine.',
    avoid: 'NSAIDs reduce its effect; it can raise potassium loss and blood sugar.',
  },
  {
    molecule: 'Insulin glargine',
    aliases: ['lantus', 'basalog'],
    className: 'insulin',
    usedFor: 'Lowering blood sugar when tablets are not enough.',
    how: 'It replaces the long-acting insulin the body normally makes.',
    common: ['Low sugar episodes', 'Injection-site lumps', 'Weight gain'],
    watch: ['Sweating, shaking or confusion from low sugar', 'Persistent vomiting'],
    timing: 'Usually once a day at the same time; rotate injection sites.',
    avoid: 'Never change the dose without the prescriber. Carry fast sugar for low-sugar episodes.',
  },
];

const BY_MOLECULE = new Map(
  DRUG_INFO.map((d) => [
    normalizeName(d.molecule),
    d,
  ])
);

const BY_ALIAS = new Map<string, DrugInfo>();
for (const d of DRUG_INFO) {
  for (const alias of [d.molecule, ...(d.aliases ?? [])]) {
    BY_ALIAS.set(normalizeName(alias), d);
  }
}

export function drugInfoFor(molecule: string): DrugInfo | null {
  const key = normalizeName(molecule);
  const direct = BY_MOLECULE.get(key);
  if (direct) return direct;

  // "Telmisartan + Hydrochlorothiazide" → telmisartan
  for (const [name, info] of BY_MOLECULE) {
    if (key.includes(name) || name.includes(key)) return info;
  }
  return null;
}

export function drugInfoByAlias(text: string): DrugInfo | null {
  const key = normalizeName(text);
  for (const [alias, info] of BY_ALIAS) {
    if (alias.length >= 4 && key.includes(alias)) return info;
  }
  return null;
}

export const PATIENT_LEAFLET_SOURCE = 'CDSCO-approved patient information leaflet (paraphrased)';
