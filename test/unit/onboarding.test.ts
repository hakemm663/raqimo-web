/**
 * Business setup wizard model (src/features/onboarding/onboardingModel.ts).
 * Backend literals are copied from raqimo-backend workspace.presets.ts.
 */
import { describe, it, expect } from 'vitest';
import {
  MODULE_ORDER, STEP_TARGET, modulesToSave, optionalOn, stepTarget,
} from '../../src/features/onboarding/onboardingModel';
import { ALL_SECTIONS } from '../../src/features/verticals/sections';

const BACKEND_MODULES = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'proposals', 'crm', 'orders', 'pos', 'inventory', 'deliveries', 'projects', 'tasks', 'team', 'attendance', 'reports', 'ai', 'social', 'settings'];
const BACKEND_STEP_KEYS = ['business_profile', 'first_product', 'first_customer', 'first_invoice', 'first_proposal', 'first_project', 'first_order', 'invite_team', 'connect_channel', 'configure_stock', 'first_payment', 'first_delivery'];
const CORE = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'reports', 'ai', 'team', 'settings'];
const FREELANCER = [...CORE, 'proposals', 'crm', 'projects', 'tasks'];
const PHARMACY = [...CORE, 'orders', 'pos', 'inventory', 'deliveries', 'attendance', 'tasks'];

describe('modulesToSave', () => {
  it('matches the backend module list and order', () => {
    expect([...MODULE_ORDER]).toEqual(BACKEND_MODULES);
  });

  it('keeps a preset unchanged when the owner changes nothing', () => {
    const saved = modulesToSave(PHARMACY, optionalOn(PHARMACY));
    expect(new Set(saved)).toEqual(new Set([...PHARMACY, 'attendance']));
  });

  it('applies the owner\'s switches and keeps modules the screen does not show', () => {
    const saved = modulesToSave(FREELANCER, ['crm', 'tasks', 'orders']); // projects off, orders on
    expect(saved).toContain('orders');
    expect(saved).not.toContain('projects');
    expect(saved).toContain('proposals'); // not shown → kept from the preset
    for (const m of CORE) expect(saved).toContain(m);
  });

  it('never sends unknown or duplicate modules', () => {
    const saved = modulesToSave(['crm', 'crm', 'bogus'], ['crm']);
    expect(saved).not.toContain('bogus');
    expect(new Set(saved).size).toBe(saved.length);
    expect(saved.every((m) => BACKEND_MODULES.includes(m))).toBe(true);
  });
});

describe('first-steps targets', () => {
  it('covers every backend step key', () => {
    expect(Object.keys(STEP_TARGET).sort()).toEqual([...BACKEND_STEP_KEYS].sort());
  });

  it('only links to routed sections', () => {
    for (const target of Object.values(STEP_TARGET)) if (target) expect(ALL_SECTIONS).toContain(target);
  });

  it('sends store steps to the API-backed orders, stock and delivery pages', () => {
    expect(stepTarget('first_order')).toBe('ops-orders');
    expect(stepTarget('configure_stock')).toBe('ops-inventory');
    expect(stepTarget('first_delivery')).toBe('ops-deliveries');
    expect(stepTarget('unknown_step')).toBeNull();
  });
});
