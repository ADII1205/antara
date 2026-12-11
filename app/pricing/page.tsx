import Link from 'next/link';
import type { Metadata } from 'next';
import { getSessionUser, landingFor } from '@/lib/auth';
import { PLANS, monthlyPrice } from '@/lib/plans';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Antara plans for a family or a clinic.',
};

export default async function PricingPage() {
  const user = await getSessionUser();
  const cta = user ? landingFor(user) : '/login?mode=signup';

  return (
    <div className="legal-shell">
      <header className="legal-nav">
        <Link href="/" className="wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <nav>
          <Link href="/">Home</Link>
          <Link href="/eval">Eval</Link>
          {user ? <Link href={cta}>Workspace</Link> : <Link href="/login">Sign in</Link>}
        </nav>
      </header>

      <main className="legal-main pricing-main">
        <div className="eyebrow">pricing</div>
        <h1>Pay for the record, not for a chatbot.</h1>
        <p className="legal-lede">
          Every plan runs the same 24 deterministic rules with guideline citations. Plans differ in
          how many people you can hold and how many clinician seats you need.
        </p>

        <div className="pricing-grid">
          {Object.values(PLANS).map((plan) => (
            <section key={plan.id} className={`pricing-card ${plan.id === 'care' ? 'pricing-card-on' : ''}`}>
              {plan.id === 'care' && <span className="pricing-badge">Most chosen</span>}
              <h2>{plan.name}</h2>
              <p className="pricing-tag">{plan.tagline}</p>
              <div className="pricing-price">
                {monthlyPrice(plan)}
                <span>{plan.priceInr === 0 ? 'forever' : 'per month'}</span>
              </div>
              <ul>
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <Link href={user ? '/account' : cta} className={`btn ${plan.id === 'care' ? 'btn-solid' : 'btn-ghost'} full`}>
                {plan.id === 'free' ? 'Start free' : user ? 'Choose in account' : `Start with ${plan.name}`}
              </Link>
            </section>
          ))}
        </div>

        <p className="pricing-note">
          Prices in INR. Stripe handles cards when configured; otherwise the app runs in clearly
          labelled demo billing so the product can be evaluated end to end. Cancel any time.
        </p>

        <div className="legal-foot">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/login">Sign in</Link>
        </div>
      </main>
    </div>
  );
}
