import { describe, expect, it } from 'vitest';
import { PLANS, canAddRecord, entitlements, planFor } from '@/lib/plans';
import type { Tenant } from '@/lib/types';

function tenant(over: Partial<Tenant> = {}): Tenant {
  return {
    id: 't_test',
    name: 'Test',
    plan: 'free',
    planStatus: 'demo',
    createdAt: '2026-01-01',
    ...over,
  };
}

describe('plans and entitlements', () => {
  it('exposes three plans with increasing limits', () => {
    expect(Object.keys(PLANS)).toEqual(['free', 'care', 'clinic']);
    expect(PLANS.free.recordLimit).toBeLessThan(PLANS.care.recordLimit);
    expect(PLANS.care.recordLimit).toBeLessThan(PLANS.clinic.recordLimit);
  });

  it('enforces the free record limit', () => {
    expect(canAddRecord(tenant(), 0).ok).toBe(true);
    expect(canAddRecord(tenant(), 1).ok).toBe(false);
  });

  it('enforces the care record limit', () => {
    const t = tenant({ plan: 'care', planStatus: 'active' });
    expect(canAddRecord(t, 5).ok).toBe(true);
    expect(canAddRecord(t, 6).ok).toBe(false);
  });

  it('falls back to free limits when a subscription is canceled', () => {
    const canceled = tenant({ plan: 'clinic', planStatus: 'canceled' });
    expect(entitlements(canceled).recordLimit).toBe(PLANS.free.recordLimit);
    expect(canAddRecord(canceled, 1).ok).toBe(false);
  });

  it('gives the demo tenant clinic entitlements', () => {
    const demo = tenant({ plan: 'clinic', planStatus: 'demo' });
    expect(entitlements(demo).recordLimit).toBe(PLANS.clinic.recordLimit);
    expect(entitlements(demo).active).toBe(true);
  });

  it('defaults unknown plan ids to free', () => {
    expect(planFor(undefined).id).toBe('free');
    expect(planFor('nonsense').id).toBe('free');
  });
});
