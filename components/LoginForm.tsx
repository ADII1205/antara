'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type Demo = { id: string; label: string; detail: string; role: string };

const DEMO_ACCOUNTS: Demo[] = [
  { id: 'meera', label: 'Meera Sharma', detail: 'Patient · 58, diabetes and CKD', role: 'Patient' },
  { id: 'ravi', label: 'Ravi Menon', detail: 'Patient · 71, AFib and a blood thinner', role: 'Patient' },
  { id: 'asha', label: 'Asha Pillai', detail: 'Patient · 34, thyroid and anaemia', role: 'Patient' },
  { id: 'family', label: 'Ananya Sharma', detail: 'Caregiver · Meera’s daughter', role: 'Caregiver' },
  { id: 'clinician', label: 'Dr. Nair', detail: 'Clinician · opens the visit queue', role: 'Clinician' },
];

export function LoginForm({ next, initialMode = 'signin' }: { next?: string; initialMode?: 'signin' | 'signup' }) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [consent, setConsent] = useState(false);
  const [role, setRole] = useState<'patient' | 'caregiver' | 'clinician'>('patient');
  const [signedUp, setSignedUp] = useState<{ redirect: string; verifyUrl?: string } | null>(null);

  async function go(url: string, body: unknown) {
    setBusy(url);
    setError(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        redirect?: string;
        error?: string;
        verifyUrl?: string;
      };
      if (!res.ok || !data.redirect) {
        setError(data.error ?? 'Could not sign in.');
        return;
      }
      if (url === '/api/auth/signup') {
        setSignedUp({ redirect: data.redirect, verifyUrl: data.verifyUrl });
        return;
      }
      router.push(next && data.redirect !== '/welcome' ? next : data.redirect);
      router.refresh();
    } catch {
      setError('Network error — is the server running?');
    } finally {
      setBusy(null);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'signin') {
      void go('/api/auth/login', { email, password });
    } else {
      void go('/api/auth/signup', { name, email, password, role, organisation, consent });
    }
  }

  if (signedUp) {
    return (
      <div className="auth-card">
        <div className="auth-card-head">
          <div className="eyebrow">account created</div>
          <h1>One last step.</h1>
          <p>
            Your workspace is ready. Confirm your email address when convenient — it is not required
            to finish setup.
          </p>
        </div>
        {signedUp.verifyUrl && (
          <div className="auth-hint">
            <strong>Development mailbox.</strong> No email provider is configured, so use this link
            to verify: <a href={signedUp.verifyUrl}>{signedUp.verifyUrl}</a>
          </div>
        )}
        <button
          type="button"
          className="btn btn-solid full"
          onClick={() => {
            router.push(next ?? signedUp.redirect);
            router.refresh();
          }}
        >
          Continue to setup →
        </button>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <div className="auth-card-head">
        <h1>{mode === 'signin' ? 'Sign in to Antara' : 'Create your Antara account'}</h1>
        <p>
          {mode === 'signin'
            ? 'One record, every medicine, the questions that matter at the next visit.'
            : 'A private workspace for a family record or a clinic queue.'}
        </p>
      </div>

      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          className={mode === 'signin' ? 'auth-tab auth-tab-on' : 'auth-tab'}
          onClick={() => {
            setMode('signin');
            setError(null);
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={mode === 'signup' ? 'auth-tab auth-tab-on' : 'auth-tab'}
          onClick={() => {
            setMode('signup');
            setError(null);
          }}
        >
          Create account
        </button>
      </div>

      {mode === 'signin' ? (
        <>
          <div className="auth-demo-head">
            <span>One-tap demo accounts</span>
            <span className="auth-demo-note">synthetic records</span>
          </div>
          <div className="auth-demo-grid">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className="auth-demo"
                onClick={() => go('/api/auth/demo', { account: a.id })}
                disabled={busy !== null}
              >
                <span className="auth-demo-role">{a.role}</span>
                <strong>{a.label}</strong>
                <span className="auth-demo-detail">{a.detail}</span>
                <span className="auth-demo-go">
                  {busy === '/api/auth/demo' ? 'Opening…' : 'Open →'}
                </span>
              </button>
            ))}
          </div>

          <div className="auth-divider">
            <span>or use your account</span>
          </div>

          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>Email</span>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                autoComplete="current-password"
              />
            </label>

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-solid full" disabled={busy !== null}>
              {busy === '/api/auth/login' ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            <Link href="/forgot">Forgot your password?</Link>
            <span>
              Demo password: <code>antara</code>
            </span>
          </p>
        </>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-row">
            <label className="field">
              <span>Your name</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ananya Sharma"
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>I am a</span>
              <select
                className="input"
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
              >
                <option value="patient">Patient</option>
                <option value="caregiver">Family caregiver</option>
                <option value="clinician">Clinician</option>
              </select>
            </label>
          </div>

          {role === 'clinician' && (
            <label className="field">
              <span>Clinic name</span>
              <input
                className="input"
                value={organisation}
                onChange={(e) => setOrganisation(e.target.value)}
                placeholder="Nair Family Clinic"
                autoComplete="organization"
              />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
          </label>

          <label className="auth-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              required
            />
            <span>
              I agree to the <Link href="/terms">terms</Link> and have read the{' '}
              <Link href="/privacy">privacy notice</Link>. Antara does not diagnose or prescribe.
            </span>
          </label>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-solid full" disabled={busy !== null || !consent}>
            {busy === '/api/auth/signup' ? 'Creating account…' : 'Create account'}
          </button>

          <p className="auth-switch">
            <span>Already have an account?</span>
            <button type="button" className="auth-link" onClick={() => setMode('signin')}>
              Sign in
            </button>
          </p>
        </form>
      )}

      <p className="auth-foot">
        Antara is a between-visit record. It does not diagnose, prescribe or replace a clinician.
      </p>
    </div>
  );
}
