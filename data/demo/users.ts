import type { User } from '../../lib/types';

// ---------------------------------------------------------------------------
// Seeded accounts for the public demo.
//
// Authentication is deliberately demo-grade: the passcode is printed on the
// sign-in screen. What is real here is the shape — a user, a role, a linked
// record — because that is the seam a production auth provider plugs into.
// ---------------------------------------------------------------------------

export const DEMO_PASSCODE = 'antara';

export const DEMO_TENANT_ID = 't_demo';

export const DEMO_PASSWORD = 'antara';

export const DEMO_USERS: User[] = [
  {
    id: 'u_meera',
    tenantId: DEMO_TENANT_ID,
    name: 'Meera Sharma',
    email: 'meera@demo.antara',
    role: 'patient',
    patientId: 'meera',
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-01-04',
  },
  {
    id: 'u_ravi',
    tenantId: DEMO_TENANT_ID,
    name: 'Ravi Menon',
    email: 'ravi@demo.antara',
    role: 'patient',
    patientId: 'ravi',
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-02-11',
  },
  {
    id: 'u_asha',
    tenantId: DEMO_TENANT_ID,
    name: 'Asha Pillai',
    email: 'asha@demo.antara',
    role: 'patient',
    patientId: 'asha',
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-03-02',
  },
  {
    id: 'u_family',
    tenantId: DEMO_TENANT_ID,
    name: 'Ananya Sharma',
    email: 'family@demo.antara',
    role: 'caregiver',
    patientId: 'meera',
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-01-06',
  },
  {
    id: 'u_nair',
    tenantId: DEMO_TENANT_ID,
    name: 'Dr. Nair',
    email: 'dr.nair@demo.antara',
    role: 'clinician',
    patientId: null,
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-01-02',
  },
];
