import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PlanId, Tenant } from './types';
import { PLANS, planFor } from './plans';
import { getTenant, updateTenant } from './store';

// ---------------------------------------------------------------------------
// Billing.
//
// Stripe is called over its REST API, so there is no SDK to bundle. When no key
// is configured the app runs in "demo billing" mode: choosing a plan upgrades
// the tenant immediately and records an audit row. That keeps the product
// demoable end to end without pretending a payment happened.
// ---------------------------------------------------------------------------

export type CheckoutResult =
  | { mode: 'stripe'; url: string }
  | { mode: 'demo'; plan: PlanId }
  | { mode: 'error'; error: string };

function stripeKey(): string | null {
  return process.env.STRIPE_SECRET_KEY ?? null;
}

export function billingMode(): 'stripe' | 'demo' {
  return stripeKey() ? 'stripe' : 'demo';
}

export async function createCheckout(
  tenant: Tenant,
  planId: PlanId,
  origin: string,
  userEmail: string
): Promise<CheckoutResult> {
  const plan = planFor(planId);
  if (plan.id === 'free') {
    await updateTenant(tenant.id, { plan: 'free', planStatus: 'demo' });
    return { mode: 'demo', plan: 'free' };
  }

  const key = stripeKey();
  if (!key) {
    // Demo billing: no card, no charge. Clearly labelled in the UI.
    await updateTenant(tenant.id, {
      plan: planId,
      planStatus: 'demo',
      trialEndsAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    });
    return { mode: 'demo', plan: planId };
  }

  const price = plan.stripePriceId;
  if (!price) {
    return { mode: 'error', error: `Stripe price id is not configured for the ${plan.name} plan.` };
  }

  const body = new URLSearchParams();
  body.set('mode', 'subscription');
  body.set('success_url', `${origin}/account?billing=success`);
  body.set('cancel_url', `${origin}/pricing?billing=cancelled`);
  body.set('line_items[0][price]', price);
  body.set('line_items[0][quantity]', '1');
  body.set('customer_email', userEmail);
  body.set('client_reference_id', tenant.id);
  body.set('metadata[tenantId]', tenant.id);
  body.set('metadata[plan]', planId);
  body.set('subscription_data[metadata][tenantId]', tenant.id);
  body.set('subscription_data[metadata][plan]', planId);
  if (!tenant.stripeCustomerId) body.set('customer_creation', 'always');

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    const data = (await res.json()) as { url?: string; error?: { message?: string } };
    if (!res.ok || !data.url) {
      return { mode: 'error', error: data.error?.message ?? 'Stripe could not create a checkout.' };
    }
    return { mode: 'stripe', url: data.url };
  } catch {
    return { mode: 'error', error: 'Could not reach Stripe.' };
  }
}

/** Verify and parse a Stripe webhook. Returns null when the signature is bad. */
export function verifyStripeWebhook(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): { type: string; data: { object: Record<string, unknown> } } | null {
  if (!signatureHeader) return null;
  const parts = signatureHeader.split(',').reduce<Record<string, string>>((acc, part) => {
    const [k, v] = part.split('=');
    if (k && v) acc[k.trim()] = v.trim();
    return acc;
  }, {});
  const timestamp = Number(parts.t);
  const signature = parts.v1;
  if (!Number.isFinite(timestamp) || !signature) return null;
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return null;

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(rawBody) as { type: string; data: { object: Record<string, unknown> } };
  } catch {
    return null;
  }
}

const PLAN_STATUS: Record<string, Tenant['planStatus']> = {
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  canceled: 'canceled',
  unpaid: 'past_due',
  incomplete_expired: 'canceled',
};

export async function applySubscriptionUpdate(
  tenantId: string,
  subscription: Record<string, unknown>
): Promise<void> {
  const tenant = await getTenant(tenantId);
  if (!tenant) return;
  const status = PLAN_STATUS[String(subscription.status ?? '')] ?? 'past_due';
  const metadata = (subscription.metadata as Record<string, string> | undefined) ?? {};
  const pricePlan = metadata.plan as PlanId | undefined;
  const plan = pricePlan && PLANS[pricePlan] ? pricePlan : tenant.plan;
  await updateTenant(tenantId, {
    plan,
    planStatus: status,
    stripeCustomerId: (subscription.customer as string | undefined) ?? tenant.stripeCustomerId,
    stripeSubscriptionId: (subscription.id as string | undefined) ?? tenant.stripeSubscriptionId,
  });
}
