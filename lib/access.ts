import type { Patient, Role, User } from './types';

// ---------------------------------------------------------------------------
// Authorisation.
//
// Rules, in order of specificity:
//   1. A clinician may see records in their own tenant only.
//   2. A patient/caregiver may see a record when it is linked to their account,
//      they own it, or they were explicitly added to its care team.
//
// There is no "any signed-in user can open any id" path. Every server route and
// page calls canAccessPatient before reading a record.
// ---------------------------------------------------------------------------

export const DEMO_TENANT_ID = 't_demo';

export function isClinician(user: Pick<User, 'role'>): boolean {
  return user.role === 'clinician';
}

export function canAccessPatient(user: User, patient: Patient): boolean {
  if (!user || !patient) return false;
  if (user.tenantId !== patient.tenantId) return false;
  if (user.role === 'clinician') return true;
  if (user.patientId === patient.id) return true;
  if (patient.ownerId === user.id) return true;
  return Array.isArray(patient.careTeamIds) && patient.careTeamIds.includes(user.id);
}

/** A caregiver manages the record too; a clinician can write the prep note. */
export function canWritePatient(user: User, patient: Patient): boolean {
  return canAccessPatient(user, patient);
}

/** Prep notes and "mark reviewed" are clinical actions. */
export function canReviewPatient(user: User, patient: Patient): boolean {
  return user.role === 'clinician' && canAccessPatient(user, patient);
}

/** Resetting a demo fixture must never touch a real account's record. */
export function canResetPatient(user: User, patient: Patient): boolean {
  return patient.tenantId === DEMO_TENANT_ID && user.tenantId === DEMO_TENANT_ID;
}

export function filterAccessible(user: User, patients: Patient[]): Patient[] {
  return patients.filter((p) => canAccessPatient(user, p));
}

export function roleLabel(role: Role): string {
  return role === 'patient' ? 'Patient' : role === 'caregiver' ? 'Caregiver' : 'Clinician';
}
