import { NextResponse } from 'next/server';
import { applySubscriptionUpdate, verifyStripeWebhook } from '@/lib/billing';
import { getTenant, updateTenant } from '@/lib/store';
import { recordAudit } from '@/lib/audit';
import type { PlanId } from '@/lib/types';
import { PLANS } from '@/lib/plans';

export const dynamic = 'force-dynamic';

/**
 * Stripe webhook.
 *
 * Configure the endpoint in Stripe as /api/billing/webhook and set
 * STRIPE_WEBHOOK_SECRET. The signature is verified against the raw body.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  }

  const raw = await req.text();
  const event = verifyStripeWebhook(raw, req.headers.get('stripe-signature'), secret);
  if (!event) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  const object = event.data.object;
  const metadata = (object.metadata as Record<string, string> | undefined) ?? {};
  const tenantId = metadata.tenantId ?? (object.client_reference_id as string | undefined);

  try {
    if (event.type === 'checkout.session.completed' && tenantId) {
      const tenant = await getTenant(tenantId);
      if (tenant) {
        const plan = (metadata.plan as PlanId | undefined) ?? tenant.plan;
        await updateTenant(tenantId, {
          plan: PLANS[plan] ? plan : tenant.plan,
          planStatus: 'active',
          stripeCustomerId: (object.customer as string | undefined) ?? tenant.stripeCustomerId,
          stripeSubscriptionId:
            (object.subscription as string | undefined) ?? tenant.stripeSubscriptionId,
        });
        await recordAudit({
          tenantId,
          actorId: 'stripe',
          action: 'billing.activated',
          meta: { plan },
        });
      }
    } else if (
      tenantId &&
      (event.type === 'customer.subscription.created' ||
        event.type === 'customer.subscription.updated')
    ) {
      await applySubscriptionUpdate(tenantId, object);
      await recordAudit({
        tenantId,
        actorId: 'stripe',
        action: 'billing.subscription_updated',
        meta: { status: object.status },
      });
    } else if (tenantId && event.type === 'customer.subscription.deleted') {
      await updateTenant(tenantId, { planStatus: 'canceled' });
      await recordAudit({ tenantId, actorId: 'stripe', action: 'billing.canceled' });
    }
  } catch (err) {
    console.error('[antara] stripe webhook handler failed', err);
    return NextResponse.json({ error: 'Handler failed.' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
