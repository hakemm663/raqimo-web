/**
 * F-05: sections outside the plan are marked locked (upgrade prompt) but never hidden.
 * Target: src/features/verticals/nav.ts (isPlanLocked, buildNav). planModules come from
 * /workspace/context (raqimo-backend plan-entitlements.ts).
 */
import { describe, it, expect } from 'vitest';
import { buildNav, isPlanLocked } from '../../src/features/verticals/nav';
import { SECTION_BY_ID } from '../../src/features/verticals/sections';

const FREE = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'tasks', 'team', 'reports', 'settings', 'ai'];
const items = (planModules: string[] | null) =>
  // A typed business (an untyped one gets the short starter nav, F-07).
  buildNav({ businessType: 'freelancer', role: 'owner', modules: null, planModules }).flatMap((g) => g.items);

describe('plan lock', () => {
  it('locks a section whose module is outside the plan', () => {
    const crm = [...SECTION_BY_ID.values()].find((d) => d.module === 'crm');
    expect(crm).toBeDefined();
    expect(isPlanLocked(crm, FREE)).toBe(true);
    expect(isPlanLocked(crm, [...FREE, 'crm'])).toBe(false);
  });

  it('never locks when the plan is unknown, or for sections with no module', () => {
    const crm = [...SECTION_BY_ID.values()].find((d) => d.module === 'crm');
    expect(isPlanLocked(crm, null)).toBe(false);
    expect(isPlanLocked({}, FREE)).toBe(false);
    expect(isPlanLocked({ module: 'settings' } as any, [])).toBe(false);
  });

  it('keeps locked sections in the sidebar (records stay reachable) and flags them', () => {
    const all = items(null);
    const free = items(FREE);
    expect(free.map((i) => i.id)).toEqual(all.map((i) => i.id));
    const locked = free.filter((i) => i.locked).map((i) => SECTION_BY_ID.get(i.id)?.module);
    expect(locked.length).toBeGreaterThan(0);
    expect(locked.every((m) => m && !FREE.includes(m))).toBe(true);
    expect(free.find((i) => SECTION_BY_ID.get(i.id)?.module === 'invoices')?.locked).toBeUndefined();
  });
});
