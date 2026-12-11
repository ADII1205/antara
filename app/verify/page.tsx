import Link from 'next/link';
import type { Metadata } from 'next';
import { VerifyForm } from '@/components/PasswordForms';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Confirm email' };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <Link href="/" className="wordmark auth-wordmark">
          <span className="logo-dot" />
          Antara
        </Link>
        <div className="auth-art-body">
          <div className="eyebrow">email verification</div>
          <h2>
            One address.
            <br />
            One owner.
          </h2>
          <p>
            Verifying the address matters when a clinician shares a record or when a password needs
            to be reset.
          </p>
        </div>
      </aside>
      <main className="auth-main">
        <VerifyForm token={token ?? ''} />
      </main>
    </div>
  );
}
