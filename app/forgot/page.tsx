import Link from 'next/link';
import type { Metadata } from 'next';
import { ForgotForm } from '@/components/PasswordForms';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reset password' };

export default function ForgotPage() {
  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <Link href="/" className="wordmark auth-wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <div className="auth-art-body">
          <div className="eyebrow">account recovery</div>
          <h2>
            Your record stays
            <br />
            where you left it.
          </h2>
          <p>
            A reset link is single-use, expires in thirty minutes, and signs out every other
            session when the password changes.
          </p>
        </div>
        <div className="auth-art-foot">
          <Link href="/demo/meera">Look around without signing in →</Link>
        </div>
      </aside>
      <main className="auth-main">
        <ForgotForm />
      </main>
    </div>
  );
}
