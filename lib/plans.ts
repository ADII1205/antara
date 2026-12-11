import type { PlanId, Tenant } from './types';

// ---------------------------------------------------------------------------
// Plans and entitlements.
//
// One source of truth for what a tenant may do. The same function is used by
// the onboarding API (record limit), the guide route (daily questions) and the
// pricing page, so the marketing copy cannot drift from enforcement.
// ---------------------------------------------------------------------------

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  priceInr: number;
  interval: 'month';
  recordLimit: number;
  clinicianSeats: number;
  guidePerDay: number;
  features: string[];
  stripePriceId?: string;
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'One record, the full rule engine.',
    priceInr: 0,
    interval: 'month',
    recordLimit: 1,
    clinicianSeats: 0,
    guidePerDay: 10,
    features: [
      '1 patient record',
      'All 24 clinical rules',
      'Risk cards with guideline citations',
      '10 guide questions per day',
      'Read-only family links',
    ],
  },
  care: {
    id: 'care',
    name: 'Care',
    tagline: 'For a family managing several records.',
    priceInr: 499,
    interval: 'month',
    recordLimit: 6,
    clinicianSeats: 0,
    guidePerDay: 100,
    stripePriceId: process.env.STRIPE_PRICE_CARE,
    features: [
      'Up to 6 patient records',
      'Unlimited medicines and reports',
      '100 guide questions per day',
      'Share links with expiry',
      'Email support',
    ],
  },
  clinic: {
    id: 'clinic',
    name: 'Clinic',
    tagline: 'A visit queue for the whole practice.',
    priceInr: 2499,
    interval: 'month',
    recordLimit: 250,
    clinicianSeats: 5,
    guidePerDay: 2000,
    stripePriceId: process.env.STRIPE_PRICE_CLINIC,
    features: [
      'Up to 250 patient records',
      'Visit queue and printable prep sheets',
      'Prep notes and review marks',
      'Audit log and data export',
      'Priority support',
    ],
  },
};

export type Entitlements = {
  plan: Plan;
  status: Tenant['planStatus'];
  active: boolean;
  recordLimit: number;
  guidePerDay: number;
  clinicianSeats: number;
};

export function planFor(id: string | undefined | null): Plan {
  if (id === 'care' || id === 'clinic') return PLANS[id];
  return PLANS.free;
}

export function entitlements(tenant: Pick<Tenant, 'plan' | 'planStatus'>): Entitlements {
  const plan = planFor(tenant.plan);
  const active =
    tenant.planStatus === 'active' ||
    tenant.planStatus === 'trialing' ||
    tenant.planStatus === 'demo';
  return {
    plan,
    status: tenant.planStatus,
    active,
    // A canceled or past-due tenant falls back to free limits rather than
    // losing access to the records they already entered.
    recordLimit: active ? plan.recordLimit : PLANS.free.recordLimit,
    guidePerDay: active ? plan.guidePerDay : PLANS.free.guidePerDay,
    clinicianSeats: active ? plan.clinicianSeats : 0,
  };
}

export function canAddRecord(tenant: Tenant, currentCount: number): { ok: boolean; reason?: string } {
  const ent = entitlements(tenant);
  if (ent.active && currentCount < ent.recordLimit) return { ok: true };
  return {
    ok: false,
    reason:
      ent.active
        ? `The ${ent.plan.name} plan includes ${ent.recordLimit} record${
            ent.recordLimit === 1 ? '' : 's'
          }. Upgrade to add another person.`
        : 'This subscription is not active. Update billing to add records.',
  };
}

export function planLabel(tenant: Pick<Tenant, 'plan'>): string {
  return planFor(tenant.plan).name;
}

export function monthlyPrice(plan: Plan): string {
  return plan.priceInr === 0 ? '₹0' : `₹${plan.priceInr.toLocaleString('en-IN')}`;
}
