'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PlanId, PlanStatus } from '@/lib/types';

const PLAN_COPY: Record<PlanId, { name: string; price: string; blurb: string }> = {
  free: { name: 'Free', price: '₹0', blurb: 'One record, all 24 rules.' },
  care: { name: 'Care', price: '₹499/mo', blurb: 'Six records for a family.' },
  clinic: { name: 'Clinic', price: '₹2,499/mo', blurb: 'Visit queue for a practice.' },
};

const STATUS_LABEL: Record<PlanStatus, string> = {
  demo: 'Demo billing',
  trialing: 'Trial',
  active: 'Active',
  past_due: 'Past due',
  canceled: 'Canceled',
};

export function BillingPanel({
  plan,
  planStatus,
  recordCount,
  recordLimit,
  guidePerDay,
  billingMode,
}: {
  plan: PlanId;
  planStatus: PlanStatus;
  recordCount: number;
  recordLimit: number;
  guidePerDay: number;
  billingMode: 'stripe' | 'demo';
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(next: PlanId) {
    if (next === plan) return;
    setBusy(next);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: next }),
      });
      const data = (await res.json()) as {
        mode?: 'stripe' | 'demo';
        url?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Could not change the plan.');
        return;
      }
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setMessage(
        data.mode === 'demo'
          ? `Plan switched to ${PLAN_COPY[next].name}. Demo billing is on — no card was charged.`
          : 'Plan updated.'
      );
      router.refresh();
    } catch {
      setError('Network error — is the server running?');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel account-card account-wide">
      <div className="account-card-head">
        <div>
          <h2>Plan &amp; billing</h2>
          <p className="panel-sub">
            {recordCount} of {recordLimit} records used · {guidePerDay} guide questions a day
          </p>
        </div>
        <span className={`chip ${planStatus === 'active' || planStatus === 'demo' ? 'chip-solid' : 'chip-alert'}`}>
          {STATUS_LABEL[planStatus]}
        </span>
      </div>

      <div className="plan-row">
        {(['free', 'care', 'clinic'] as PlanId[]).map((id) => (
          <div key={id} className={`plan-tile ${id === plan ? 'plan-tile-on' : ''}`}>
            <div className="plan-tile-top">
              <strong>{PLAN_COPY[id].name}</strong>
              <span>{PLAN_COPY[id].price}</span>
            </div>
            <p>{PLAN_COPY[id].blurb}</p>
            <button
              type="button"
              className={id === plan ? 'btn btn-ghost btn-sm' : 'btn btn-solid btn-sm'}
              disabled={id === plan || busy !== null}
              onClick={() => choose(id)}
            >
              {id === plan ? 'Current plan' : busy === id ? 'Switching…' : `Choose ${PLAN_COPY[id].name}`}
            </button>
          </div>
        ))}
      </div>

      <p className="account-muted">
        {billingMode === 'demo'
          ? 'Stripe keys are not configured, so plan changes apply immediately as demo billing. Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and the price ids to take real payments.'
          : 'Payments are handled by Stripe. The webhook at /api/billing/webhook updates the plan after checkout.'}
      </p>

      {message && <p className="account-ok">{message}</p>}
      {error && <p className="account-err">{error}</p>}
    </section>
  );
}
