'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(String(data.error ?? 'That did not work.'));
  return data;
}

export function ForgotForm() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="auth-card">
      <div className="auth-card-head">
        <div className="eyebrow">password reset</div>
        <h1>Get a reset link.</h1>
        <p>Enter the email on the account. If it exists, a 30-minute link is sent.</p>
      </div>
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          setMessage(null);
          try {
            const data = await post('/api/auth/forgot', { email });
            setMessage(String(data.message ?? 'Check your email.'));
            setPreview(typeof data.resetUrl === 'string' ? data.resetUrl : null);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'That did not work.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        {message && <div className="auth-banner">{message}</div>}
        {preview && (
          <div className="auth-hint">
            <strong>Development mailbox.</strong> <a href={preview}>{preview}</a>
          </div>
        )}
        {error && <div className="auth-error">{error}</div>}
        <button type="submit" className="btn btn-solid full" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch">
        <Link href="/login">← Back to sign in</Link>
      </p>
    </div>
  );
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="auth-card">
      <div className="auth-card-head">
        <div className="eyebrow">new password</div>
        <h1>Choose a new password.</h1>
        <p>All existing sessions are signed out when the password changes.</p>
      </div>
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (password !== confirm) {
            setError('Those passwords do not match.');
            return;
          }
          setBusy(true);
          setError(null);
          try {
            const data = await post('/api/auth/reset', { token, password });
            router.push(String(data.redirect ?? '/login?reset=1'));
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'That did not work.');
          } finally {
            setBusy(false);
          }
        }}
      >
        {!token && <div className="auth-error">This link is missing its token.</div>}
        <label className="field">
          <span>New password</span>
          <input
            className="input"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        <label className="field">
          <span>Repeat password</span>
          <input
            className="input"
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        {error && <div className="auth-error">{error}</div>}
        <button type="submit" className="btn btn-solid full" disabled={busy || !token}>
          {busy ? 'Saving…' : 'Set new password'}
        </button>
      </form>
    </div>
  );
}

export function VerifyForm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="auth-card">
      <div className="auth-card-head">
        <div className="eyebrow">email verification</div>
        <h1>Confirm this address.</h1>
        <p>The link can only be used once. It expires 24 hours after it was sent.</p>
      </div>
      {message ? (
        <div className="auth-banner">{message}</div>
      ) : (
        <button
          type="button"
          className="btn btn-solid full"
          disabled={busy || !token}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const data = await post('/api/auth/verify', { token });
              setMessage(`Verified ${String(data.email ?? '')}.`);
              router.refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'That link did not work.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Confirming…' : 'Confirm email'}
        </button>
      )}
      {error && <div className="auth-error">{error}</div>}
      <p className="auth-switch">
        <Link href="/account">Go to account →</Link>
        <Link href="/login">Sign in</Link>
      </p>
    </div>
  );
}
