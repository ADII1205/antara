import { describe, expect, it } from 'vitest';
import {
  canAccessPatient,
  canResetPatient,
  canReviewPatient,
  canWritePatient,
  filterAccessible,
} from '@/lib/access';
import type { Patient, User } from '@/lib/types';

function user(over: Partial<User>): User {
  return {
    id: 'u_test',
    tenantId: 't_test',
    name: 'Test',
    email: 'test@example.com',
    role: 'patient',
    patientId: null,
    onboarded: true,
    emailVerified: true,
    createdAt: '2026-01-01',
    ...over,
  };
}

function patient(over: Partial<Patient>): Patient {
  return {
    id: 'p_test',
    tenantId: 't_test',
    ownerId: 'u_owner',
    careTeamIds: [],
    name: 'Test Person',
    age: 50,
    sex: 'F',
    conditions: [],
    allergies: [],
    medicines: [],
    labs: [],
    imaging: [],
    symptoms: [],
    narrative: '',
    ...over,
  };
}

describe('authorisation', () => {
  it('lets a linked patient open their own record', () => {
    const u = user({ patientId: 'p_test' });
    expect(canAccessPatient(u, patient({}))).toBe(true);
  });

  it('lets the owner and an explicit care-team member in', () => {
    expect(canAccessPatient(user({ id: 'u_owner' }), patient({}))).toBe(true);
    expect(canAccessPatient(user({ id: 'u_daughter' }), patient({ careTeamIds: ['u_daughter'] }))).toBe(
      true
    );
  });

  it('blocks a signed-in stranger', () => {
    const stranger = user({ id: 'u_stranger' });
    expect(canAccessPatient(stranger, patient({}))).toBe(false);
    expect(canWritePatient(stranger, patient({}))).toBe(false);
    expect(filterAccessible(stranger, [patient({})])).toEqual([]);
  });

  it('blocks every cross-tenant read, including clinicians', () => {
    const otherClinic = user({ role: 'clinician', tenantId: 't_other' });
    expect(canAccessPatient(otherClinic, patient({}))).toBe(false);
  });

  it('lets a clinician see records in their own clinic only', () => {
    const clinic = user({ role: 'clinician', tenantId: 't_test' });
    expect(canAccessPatient(clinic, patient({}))).toBe(true);
    expect(canAccessPatient(clinic, patient({ tenantId: 't_other' }))).toBe(false);
  });

  it('reserves review actions for clinicians', () => {
    const linked = user({ patientId: 'p_test' });
    expect(canReviewPatient(linked, patient({}))).toBe(false);
    const clinic = user({ role: 'clinician' });
    expect(canReviewPatient(clinic, patient({}))).toBe(true);
  });

  it('only resets records inside the demo tenant', () => {
    const demo = user({ tenantId: 't_demo' });
    expect(canResetPatient(demo, patient({ tenantId: 't_demo' }))).toBe(true);
    expect(canResetPatient(demo, patient({ tenantId: 't_real' }))).toBe(false);
    const real = user({ tenantId: 't_real' });
    expect(canResetPatient(real, patient({ tenantId: 't_real' }))).toBe(false);
  });
});
