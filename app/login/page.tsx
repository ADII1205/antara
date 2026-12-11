import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, landingFor } from '@/lib/auth';
import { LoginForm } from '@/components/LoginForm';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string; reset?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect(landingFor(user));

  const { next, mode, reset } = await searchParams;
  const initialMode = mode === 'signup' ? 'signup' : 'signin';

  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <Link href="/" className="wordmark auth-wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <div className="auth-art-body">
          <div className="eyebrow">the between-visit copilot</div>
          <h2>
            The appointment is
            <br />
            twelve minutes.
            <br />
            <em>The record is the rest.</em>
          </h2>
          <p>
            Antara keeps the medicines, reports and symptoms in one place, checks them against
            deterministic clinical rules, and hands you the questions that are worth the twelve
            minutes.
          </p>
          <ul className="auth-points">
            <li>
              <span>01</span> No language model decides a clinical claim.
            </li>
            <li>
              <span>02</span> Every card cites the guideline behind it.
            </li>
            <li>
              <span>03</span> A read-only link for the family member who worries.
            </li>
          </ul>
        </div>
        <div className="auth-art-foot">
          <Link href="/demo/meera">Look around without signing in →</Link>
        </div>
      </aside>

      <main className="auth-main">
        {reset === '1' && (
          <div className="auth-banner" role="status">
            Password updated. Sign in with the new password.
          </div>
        )}
        <LoginForm next={next} initialMode={initialMode} />
      </main>
    </div>
  );
}
