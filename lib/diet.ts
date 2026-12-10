import type { Patient } from './types';
import { formatLab } from './units';
import { buildContext } from './rules/engine';

// ---------------------------------------------------------------------------
// The diet engine is not a diet planner. It is a constraint solver over the
// patient's own numbers.
//
// "Here is a diabetic diet" is a Google result. "Here is why we removed the
// banana from your breakfast" is a product. Every exclusion carries the lab
// value that caused it, and every conflict (an iron-rich food that is also
// potassium-rich, for a patient who needs both) is resolved and explained.
// ---------------------------------------------------------------------------

export type FoodTag =
  | 'high-potassium'
  | 'high-gi'
  | 'high-sodium'
  | 'high-phosphorus'
  | 'iron-rich'
  | 'calcium-rich'
  | 'protein-rich'
  | 'fiber-rich'
  | 'b12-rich';

export type Food = { name: string; portion: string; tags: FoodTag[] };

export type DietConstraint = {
  id: string;
  label: string;
  reason: string;
  ban: FoodTag[];
  source: string;
};

export type Excluded = {
  name: string;
  portion: string;
  tag: FoodTag;
  constraintId: string;
  because: string;
  /** True when the food was also something we wanted to encourage. */
  conflict: boolean;
};

export type Meal = {
  slot: string;
  time: string;
  items: Food[];
  excluded: Excluded[];
};

export type TimingNote = { title: string; detail: string };

export type DietPlan = {
  constraints: DietConstraint[];
  encouraged: { tag: FoodTag; reason: string }[];
  meals: Meal[];
  timing: TimingNote[];
  conflicts: Excluded[];
  /** The exact numbers this plan was derived from. */
  evidence: string[];
};

const TAGS: Record<FoodTag, string> = {
  'high-potassium': 'high potassium',
  'high-gi': 'high glycaemic index',
  'high-sodium': 'high salt',
  'high-phosphorus': 'high phosphorus',
  'iron-rich': 'iron-rich',
  'calcium-rich': 'calcium-rich',
  'protein-rich': 'protein-rich',
  'fiber-rich': 'high fibre',
  'b12-rich': 'B12-rich',
};

export const tagLabel = (t: FoodTag) => TAGS[t];

// --- A small, real Indian food table ---------------------------------------
// Tags drive both exclusions and encouragement. Swap in a bigger table later;
// the solver does not change.
const BREAKFAST: Food[] = [
  { name: 'Poha with peanuts and lemon', portion: '1 bowl', tags: ['fiber-rich'] },
  { name: 'Vegetable upma', portion: '1 bowl', tags: ['fiber-rich'] },
  { name: 'Idli with sambar', portion: '2 pieces', tags: ['high-gi'] },
  { name: 'Oats with milk', portion: '1 bowl', tags: ['high-phosphorus', 'calcium-rich'] },
  { name: 'Besan chilla', portion: '2 pieces', tags: ['protein-rich', 'fiber-rich'] },
  { name: 'Boiled egg', portion: '1', tags: ['protein-rich'] },
  { name: 'Milk', portion: '1 glass', tags: ['calcium-rich', 'high-phosphorus'] },
  { name: 'Sprout chaat with lemon', portion: '1 bowl', tags: ['iron-rich', 'protein-rich', 'fiber-rich'] },
];

const LUNCH: Food[] = [
  { name: 'Whole-wheat roti with lauki sabzi', portion: '2 rotis', tags: ['fiber-rich'] },
  { name: 'Brown rice with moong dal', portion: '1 bowl', tags: ['fiber-rich'] },
  { name: 'Rajma', portion: '1 small bowl', tags: ['high-potassium', 'protein-rich'] },
  { name: 'Palak paneer with roti', portion: '1 bowl', tags: ['high-potassium', 'iron-rich', 'calcium-rich'] },
  { name: 'Grilled fish with salad', portion: '1 plate', tags: ['protein-rich'] },
  { name: 'Curd rice', portion: '1 bowl', tags: ['calcium-rich', 'high-phosphorus'] },
  { name: 'Chole', portion: '1 small bowl', tags: ['high-potassium', 'protein-rich', 'fiber-rich'] },
  { name: 'Mixed dal with cucumber salad', portion: '1 bowl', tags: ['protein-rich', 'fiber-rich'] },
];

const DINNER: Food[] = [
  { name: 'Roti with bhindi sabzi', portion: '2 rotis', tags: ['fiber-rich'] },
  { name: 'Moong dal khichdi', portion: '1 bowl', tags: ['fiber-rich'] },
  { name: 'Clear vegetable soup with paneer', portion: '1 bowl', tags: ['calcium-rich', 'protein-rich'] },
  { name: 'Egg curry with roti', portion: '1 plate', tags: ['protein-rich'] },
  { name: 'Lauki kofta with roti', portion: '2 rotis', tags: ['fiber-rich'] },
];

const SNACKS: Food[] = [
  { name: 'Banana', portion: '1', tags: ['high-potassium', 'high-gi'] },
  { name: 'Apple', portion: '1', tags: ['fiber-rich'] },
  { name: 'Guava', portion: '1', tags: ['fiber-rich'] },
  { name: 'Roasted chana', portion: '1 handful', tags: ['protein-rich', 'fiber-rich'] },
  { name: 'Coconut water', portion: '1 glass', tags: ['high-potassium'] },
  { name: 'Packaged namkeen', portion: '1 packet', tags: ['high-sodium'] },
  { name: 'Buttermilk', portion: '1 glass', tags: ['calcium-rich'] },
  { name: 'Dates', portion: '2', tags: ['high-gi', 'iron-rich'] },
  { name: 'Almonds', portion: '10', tags: ['high-phosphorus'] },
];

const MEAL_TEMPLATE: { slot: string; time: string; foods: Food[] }[] = [
  { slot: 'Breakfast', time: '7:30–8:30 am', foods: BREAKFAST },
  { slot: 'Mid-morning', time: '11:00 am', foods: SNACKS },
  { slot: 'Lunch', time: '1:00–2:00 pm', foods: LUNCH },
  { slot: 'Evening', time: '5:00 pm', foods: SNACKS },
  { slot: 'Dinner', time: '8:00–9:00 pm', foods: DINNER },
];

export function buildDiet(patient: Patient): DietPlan {
  const ctx = buildContext(patient);
  const constraints: DietConstraint[] = [];
  const encouraged: { tag: FoodTag; reason: string }[] = [];
  const evidence: string[] = [];

  const egfr = ctx.value('egfr');
  const k = ctx.value('potassium');
  const hba1c = ctx.value('hba1c');
  const hb = ctx.value('hemoglobin');
  const b12 = ctx.value('b12');
  const isCkd = ctx.hasCondition('ckd') || (egfr !== null && egfr < 60);
  const isDiabetic =
    ctx.hasCondition('t2dm') || (hba1c !== null && hba1c > 6.5);
  const metformin = ctx.byClass('biguanide');

  if (isCkd) {
    constraints.push({
      id: 'ckd-phosphorus',
      label: 'Cut high-phosphorus foods',
      reason:
        'With reduced kidney function, phosphorus accumulates and pulls calcium out of bone.',
      ban: ['high-phosphorus'],
      source: 'KDIGO CKD-MBD guideline',
    });
    evidence.push(`eGFR ${egfr !== null ? `${Math.round(egfr)}` : 'reduced'} → CKD diet rules applied`);
  }

  if ((k !== null && k > 5.0) || (isCkd && k === null)) {
    constraints.push({
      id: 'hyperkalemia',
      label: 'Cut high-potassium foods',
      reason:
        k !== null
          ? `Potassium is ${formatLab('potassium', k)} mmol/L. Above 5.0 we reduce dietary potassium load.`
          : 'Reduced kidney function lowers potassium clearance, so we cut the biggest potassium sources by default.',
      ban: ['high-potassium'],
      source: 'KDIGO / NKF potassium guidance',
    });
    if (k !== null) evidence.push(`Potassium ${formatLab('potassium', k)} mmol/L`);
  }

  if (ctx.hasCondition('htn')) {
    constraints.push({
      id: 'hypertension-sodium',
      label: 'Cut salt to under 5 g a day',
      reason: 'Sodium raises blood pressure and blunts the effect of your BP medicines.',
      ban: ['high-sodium'],
      source: 'WHO sodium guideline (≤5 g/day)',
    });
    evidence.push('Hypertension → sodium restriction');
  }

  if (isDiabetic) {
    constraints.push({
      id: 'diabetes-gi',
      label: 'Swap high-GI foods for low-GI',
      reason:
        hba1c !== null
          ? `HbA1c is ${formatLab('hba1c', hba1c)}%. Low-GI choices flatten the post-meal spike.`
          : 'Diabetes control improves when the glycaemic load per meal is lowered.',
      ban: ['high-gi'],
      source: 'ADA Standards of Care 2025 — medical nutrition therapy',
    });
    if (hba1c !== null) evidence.push(`HbA1c ${formatLab('hba1c', hba1c)}%`);
  }

  // Encouragement (never a ban) --------------------------------------------
  if ((hb !== null && hb < (patient.sex === 'F' ? 12 : 13)) || ctx.hasCondition('anemia')) {
    encouraged.push({
      tag: 'iron-rich',
      reason: hb !== null ? `Haemoglobin ${formatLab('hemoglobin', hb)} g/dL — pair iron foods with vitamin C.` : 'Anaemia — iron-rich foods with vitamin C help absorption.',
    });
    if (hb !== null) evidence.push(`Haemoglobin ${formatLab('hemoglobin', hb)} g/dL`);
  }

  if (metformin.length || (b12 !== null && b12 < 211)) {
    encouraged.push({
      tag: 'b12-rich',
      reason: metformin.length
        ? 'Metformin lowers B12 — dairy, eggs and fish help; recheck B12 on blood work.'
        : 'B12 is low — dairy, eggs and fish are the practical sources.',
    });
  }

  // --- Solve --------------------------------------------------------------
  const bannedTags = new Map<FoodTag, DietConstraint>();
  for (const c of constraints) for (const t of c.ban) bannedTags.set(t, c);

  const encouragedTags = new Set(encouraged.map((e) => e.tag));

  const meals: Meal[] = [];
  const conflicts: Excluded[] = [];

  for (const meal of MEAL_TEMPLATE) {
    const items: Food[] = [];
    const excluded: Excluded[] = [];

    for (const food of meal.foods) {
      const banned = food.tags.find((t) => bannedTags.has(t));
      if (banned) {
        const c = bannedTags.get(banned)!;
        const conflict = food.tags.some((t) => encouragedTags.has(t));
        const entry: Excluded = {
          name: food.name,
          portion: food.portion,
          tag: banned,
          constraintId: c.id,
          because: c.reason,
          conflict,
        };
        excluded.push(entry);
        if (conflict) conflicts.push(entry);
        continue;
      }
      items.push(food);
    }

    // Prefer foods that serve an encouragement, then keep the plate small.
    items.sort((a, b) => {
      const sa = a.tags.filter((t) => encouragedTags.has(t)).length;
      const sb = b.tags.filter((t) => encouragedTags.has(t)).length;
      return sb - sa;
    });

    meals.push({
      slot: meal.slot,
      time: meal.time,
      items: items.slice(0, 3),
      excluded,
    });
  }

  // --- Timing notes (the part that actually needs a pharmacist) -----------
  const timing: TimingNote[] = [];
  const levo = ctx.byClass('thyroid');
  if (levo.length) {
    const blockers = ctx.meds.filter((m) =>
      /ferrous|iron|calcium/i.test(m.molecule)
    );
    timing.push({
      title: `${levo[0].brand} on an empty stomach`,
      detail: blockers.length
        ? `Take it 30–60 minutes before breakfast, and keep a 4-hour gap from ${blockers
            .map((m) => m.brand)
            .join(' and ')}. Those bind the tablet in the gut.`
        : 'Take it 30–60 minutes before breakfast, with water only — not tea or milk.',
    });
  }

  const met = ctx.byClass('biguanide');
  if (met.length) {
    timing.push({
      title: `${met[0].brand} with food`,
      detail: 'Take it with or right after a meal to reduce stomach upset.',
    });
  }

  if (k !== null && k > 5.0) {
    timing.push({
      title: 'Lower the potassium in vegetables',
      detail:
        'Peel, chop and soak vegetables in warm water for 10 minutes, then discard the water before cooking. Avoid coconut water and fresh fruit juice.',
    });
  }

  if (isCkd) {
    timing.push({
      title: 'No salt substitutes',
      detail:
        'Salt substitutes are potassium chloride. With reduced kidney function they are dangerous, not healthy.',
    });
  }

  return { constraints, encouraged, meals, timing, conflicts, evidence };
}
