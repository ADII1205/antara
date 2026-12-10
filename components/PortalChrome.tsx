'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Role } from '@/lib/types';

export type ChromePerson = { id: string; name: string; cards: number };

const ROLE_LABEL: Record<Role, string> = {
  patient: 'Patient',
  caregiver: 'Caregiver',
  clinician: 'Clinician',
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function PortalChrome({
  user,
  people,
  currentPatientId,
  children,
}: {
  user: { name: string; email: string; role: Role };
  people: ChromePerson[];
  currentPatientId?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const current = people.find((p) => p.id === currentPatientId);

  return (
    <div className="portal">
      <aside className="portal-side no-print">
        <Link href="/p" className="wordmark portal-wordmark">
          <span className="logo-dot" />
          Antara
        </Link>

        <div className="portal-label">Care</div>
        <nav className="portal-nav" aria-label="People">
          {people.map((p) => {
            const href = `/p/${p.id}`;
            const active = pathname === href;
            return (
              <Link key={p.id} href={href} className={`portal-link ${active ? 'portal-link-on' : ''}`}>
                <span className={`portal-avatar ${p.cards > 0 ? 'portal-avatar-alert' : ''}`}>
                  {initials(p.name)}
                </span>
                <span className="portal-link-body">
                  <strong>{p.name}</strong>
                  <span>{p.cards > 0 ? `${p.cards} flags` : 'clear'}</span>
                </span>
              </Link>
            );
          })}
          <Link
            href="/welcome?replay=1"
            className="portal-link portal-link-quiet"
          >
            <span className="portal-avatar portal-avatar-quiet">+</span>
            <span className="portal-link-body">
              <strong>Add a person</strong>
              <span>new record</span>
            </span>
          </Link>
        </nav>

        <div className="portal-label">Clinic</div>
        <nav className="portal-nav" aria-label="Clinic">
          <Link
            href="/clinic"
            className={`portal-link ${pathname.startsWith('/clinic') ? 'portal-link-on' : ''}`}
          >
            <span className="portal-avatar portal-avatar-quiet">✚</span>
            <span className="portal-link-body">
              <strong>Visit queue</strong>
              <span>prep sheets</span>
            </span>
          </Link>
          <Link href="/eval" className="portal-link">
            <span className="portal-avatar portal-avatar-quiet">◎</span>
            <span className="portal-link-body">
              <strong>Eval scorecard</strong>
              <span>precision · recall</span>
            </span>
          </Link>
        </nav>

        <div className="portal-side-foot">
          <Link href="/account" className="portal-user">
            <span className="portal-avatar portal-avatar-user">{initials(user.name)}</span>
            <span className="portal-link-body">
              <strong>{user.name}</strong>
              <span>{ROLE_LABEL[user.role]}</span>
            </span>
          </Link>
          <button type="button" className="portal-signout" onClick={signOut} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-mobile no-print">
          <Link href="/p" className="wordmark">
            <span className="logo-dot" />
            Antara
          </Link>
          <select
            className="input portal-select"
            value={currentPatientId ?? ''}
            onChange={(e) => {
              if (e.target.value) router.push(`/p/${e.target.value}`);
            }}
            aria-label="Switch person"
          >
            {!currentPatientId && <option value="">Clinic</option>}
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Link href="/account" className="portal-avatar portal-avatar-user" aria-label="Account">
            {initials(user.name)}
          </Link>
        </header>

        {children}

        <footer className="portal-foot no-print">
          <span>
            Antara is a demo. It does not diagnose, prescribe or replace a clinician.
          </span>
          <span className="portal-foot-links">
            <Link href="/eval">Eval</Link>
            <Link href="/account">Account</Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
