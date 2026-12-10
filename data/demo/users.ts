import type { User } from '../../lib/types';

// ---------------------------------------------------------------------------
// Seeded accounts for the public demo.
//
// Authentication is deliberately demo-grade: the passcode is printed on the
// sign-in screen. What is real here is the shape — a user, a role, a linked
// record — because that is the seam a production auth provider plugs into.
// ---------------------------------------------------------------------------

export const DEMO_PASSCODE = 'antara';

export const DEMO_USERS: User[] = [
  {
    id: 'u_meera',
    name: 'Meera Sharma',
    email: 'meera@demo.antara',
    role: 'patient',
    patientId: 'meera',
    onboarded: true,
    createdAt: '2026-01-04',
  },
  {
    id: 'u_ravi',
    name: 'Ravi Menon',
    email: 'ravi@demo.antara',
    role: 'patient',
    patientId: 'ravi',
    onboarded: true,
    createdAt: '2026-02-11',
  },
  {
    id: 'u_asha',
    name: 'Asha Pillai',
    email: 'asha@demo.antara',
    role: 'patient',
    patientId: 'asha',
    onboarded: true,
    createdAt: '2026-03-02',
  },
  {
    id: 'u_family',
    name: 'Ananya Sharma',
    email: 'family@demo.antara',
    role: 'caregiver',
    patientId: 'meera',
    onboarded: true,
    createdAt: '2026-01-06',
  },
  {
    id: 'u_nair',
    name: 'Dr. Nair',
    email: 'dr.nair@demo.antara',
    role: 'clinician',
    patientId: null,
    onboarded: true,
    createdAt: '2026-01-02',
  },
];
