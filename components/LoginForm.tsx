'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Demo = { id: string; label: string; detail: string; role: string };

const DEMO_ACCOUNTS: Demo[] = [
  { id: 'meera', label: 'Meera Sharma', detail: 'Patient · 58, diabetes and CKD', role: 'Patient' },
  { id: 'ravi', label: 'Ravi Menon', detail: 'Patient · 71, AFib and a blood thinner', role: 'Patient' },
  { id: 'asha', label: 'Asha Pillai', detail: 'Patient · 34, thyroid and anaemia', role: 'Patient' },
  { id: 'family', label: 'Ananya Sharma', detail: 'Caregiver · Meera’s daughter', role: 'Caregiver' },
  { id: 'clinician', label: 'Dr. Nair', detail: 'Clinician · opens the visit queue', role: 'Clinician' },
];

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [role, setRole] = useState<'patient' | 'caregiver' | 'clinician'>('patient');

  async function go(url: string, body: unknown) {
    setBusy(url);
    setError(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { redirect?: string; error?: string };
      if (!res.ok || !data.redirect) {
        setError(data.error ?? 'Could not sign in.');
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

  return (
    <div className="auth-card">
      <div className="auth-card-head">
        <h1>Sign in to Antara</h1>
        <p>One record, every medicine, the questions that matter at the next visit.</p>
      </div>

      <div className="auth-demo-head">
        <span>One-tap demo accounts</span>
        <span className="auth-demo-note">no password</span>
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
            <span className="auth-demo-go">{busy === '/api/auth/demo' ? 'Opening…' : 'Open →'}</span>
          </button>
        ))}
      </div>

      <div className="auth-divider">
        <span>or use your own email</span>
      </div>

      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          void go('/api/auth/login', { email, name, passcode, role });
        }}
      >
        <div className="auth-row">
          <label className="field">
            <span>Name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ananya Sharma"
              autoComplete="name"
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
          <span>Passcode</span>
          <input
            className="input"
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="antara"
            autoComplete="current-password"
          />
        </label>

        <div className="auth-hint">
          <strong>Demo passcode: antara.</strong> Authentication is demo-grade on purpose — no
          email is sent and no password is stored. A new email creates an account and starts the
          three-step welcome.
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-solid full" disabled={busy !== null}>
          {busy === '/api/auth/login' ? 'Signing in…' : 'Continue'}
        </button>
      </form>

      <p className="auth-foot">
        By continuing you agree that Antara is a demo and does not diagnose, prescribe or replace a
        clinician.
      </p>
    </div>
  );
}
