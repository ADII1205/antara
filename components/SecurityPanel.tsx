'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type SessionRow = {
  id: string;
  createdAt: string;
  expiresAt: string;
  ip: string | null;
  userAgent: string | null;
};

function when(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function SecurityPanel({
  email,
  emailVerified,
  sessions,
  canDelete,
}: {
  email: string;
  emailVerified: boolean;
  sessions: SessionRow[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  async function post(url: string, body: unknown, key: string): Promise<Record<string, unknown> | null> {
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(String(data.error ?? 'That action failed.'));
        return null;
      }
      return data;
    } catch {
      setError('Network error — is the server running?');
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function sendVerification() {
    const data = await post('/api/account/verify-email', {}, 'verify');
    if (!data) return;
    if (data.alreadyVerified) {
      setMessage('This email is already verified.');
      return;
    }
    setVerifyUrl(typeof data.verifyUrl === 'string' ? data.verifyUrl : null);
    setMessage(
      data.emailSent
        ? 'Verification email sent.'
        : 'Email provider is not configured. Use the development link below.'
    );
  }

  async function signOutEverywhere() {
    const data = await post('/api/account/sessions', { action: 'revoke-all' }, 'sessions');
    if (!data) return;
    router.push('/login');
    router.refresh();
  }

  async function deleteAccount() {
    const data = await post(
      '/api/account/delete',
      { password, confirm },
      'delete'
    );
    if (!data) return;
    router.push('/');
    router.refresh();
  }

  return (
    <section className="panel account-card account-wide">
      <div className="account-card-head">
        <div>
          <h2>Security &amp; data</h2>
          <p className="panel-sub">
            {email} · {emailVerified ? 'verified' : 'not verified'}
          </p>
        </div>
        <span className={`chip ${emailVerified ? 'chip-solid' : 'chip-alert'}`}>
          {emailVerified ? 'Email verified' : 'Verify email'}
        </span>
      </div>

      {!emailVerified && (
        <div className="account-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={sendVerification} disabled={busy !== null}>
            {busy === 'verify' ? 'Sending…' : 'Send verification link'}
          </button>
        </div>
      )}

      {verifyUrl && (
        <p className="account-dev">
          Development link:{' '}
          <a href={verifyUrl}>{verifyUrl}</a>
        </p>
      )}

      <h3 className="account-subhead">Active sessions</h3>
      <ul className="session-list">
        {sessions.length === 0 && <li className="account-muted">No active sessions.</li>}
        {sessions.map((s) => (
          <li key={s.id}>
            <span className="session-dot" />
            <div>
              <strong>{s.ip ?? 'Unknown IP'}</strong>
              <span>
                Signed in {when(s.createdAt)} · expires {when(s.expiresAt)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="account-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={signOutEverywhere} disabled={busy !== null}>
          {busy === 'sessions' ? 'Signing out…' : 'Sign out everywhere'}
        </button>
        <a className="btn btn-ghost btn-sm" href="/api/account/export">
          Download my data
        </a>
        {canDelete && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setShowDelete((v) => !v)}
            disabled={busy !== null}
          >
            {showDelete ? 'Cancel deletion' : 'Delete account'}
          </button>
        )}
      </div>

      {showDelete && (
        <div className="danger-box">
          <p>
            This permanently deletes your account and every record you own. Records shared with you
            by someone else are left in place; only your access is removed. This cannot be undone.
          </p>
          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <label className="field">
            <span>Type DELETE to confirm</span>
            <input
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="DELETE"
            />
          </label>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy !== null || confirm !== 'DELETE' || !password}
            onClick={deleteAccount}
          >
            {busy === 'delete' ? 'Deleting…' : 'Permanently delete my account'}
          </button>
        </div>
      )}

      {message && <p className="account-ok">{message}</p>}
      {error && <p className="account-err">{error}</p>}
    </section>
  );
}
