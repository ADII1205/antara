import Link from 'next/link';
import type { Metadata } from 'next';
import { ResetForm } from '@/components/PasswordForms';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Choose a new password' };

export default async function ResetPage({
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
          <div className="eyebrow">account recovery</div>
          <h2>
            A new password
            <br />
            closes the old doors.
          </h2>
          <p>
            Sessions are opaque tokens stored as hashes. Changing the password revokes every one of
            them, on every device.
          </p>
        </div>
      </aside>
      <main className="auth-main">
        <ResetForm token={token ?? ''} />
      </main>
    </div>
  );
}
