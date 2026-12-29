/**
 * Vertical registry + vertical-aware navigation (src/features/verticals).
 * Backend literals below are copied from raqimo-backend
 * src/modules/workspace/workspace.presets.ts — update both together.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BUSINESS_TYPES, GENERIC_NAV, SHARED_TAIL, STARTER_NAV, VERTICALS, VERTICAL_LIST, verticalFor, type NavEntry,
} from '../../src/features/verticals/registry';
import { ALL_SECTIONS, OFF_SIDEBAR_SECTIONS } from '../../src/features/verticals/sections';
import { buildNav, visibleSections } from '../../src/features/verticals/nav';

const BACKEND_BUSINESS_TYPES = ['freelancer', 'agency', 'services', 'retail', 'pharmacy', 'furniture', 'restaurant', 'ecommerce', 'other'];
const ALL_MODULES = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'proposals', 'crm', 'orders', 'pos', 'inventory', 'deliveries', 'projects', 'tasks', 'team', 'attendance', 'reports', 'ai', 'social', 'settings', 'purchasing', 'workflows'];
const CORE = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'reports', 'ai', 'team', 'settings'];
// TYPE_PRESETS + the 'attendance' module /workspace/context always adds.
const PRESET: Record<string, string[]> = {
  freelancer: [...CORE, 'proposals', 'crm', 'projects', 'tasks', 'attendance'],
  pharmacy: [...CORE, 'orders', 'pos', 'inventory', 'deliveries', 'attendance', 'tasks'],
  retail: [...CORE, 'orders', 'pos', 'inventory', 'deliveries', 'attendance', 'tasks'],
};

const idOf = (e: NavEntry) => (typeof e === 'string' ? e : e.id);
const sidebarSections = ALL_SECTIONS.filter((s) => !OFF_SIDEBAR_SECTIONS.has(s));
/** The kitchen screen is only for a restaurant. */
const pagesOf = (type: string) => sidebarSections.filter((s) => s !== 'kitchen' || type === 'restaurant').sort();

describe('vertical registry', () => {
  it('uses exactly the business types the backend accepts', () => {
    expect([...BUSINESS_TYPES]).toEqual(BACKEND_BUSINESS_TYPES);
    expect(Object.keys(VERTICALS).sort()).toEqual([...BACKEND_BUSINESS_TYPES].sort());
  });

  it('only links to routed sections, each once per vertical', () => {
    for (const v of VERTICAL_LIST) {
      const ids = [...v.nav, ...(v.id === 'other' ? [] : SHARED_TAIL)].flatMap((g) => g.items.map(idOf));
      for (const id of ids) expect(ALL_SECTIONS, `${v.id} → ${id}`).toContain(id);
      expect(new Set(ids).size, `${v.id} has a duplicate nav entry`).toBe(ids.length);
    }
    for (const id of [...GENERIC_NAV, ...STARTER_NAV].flatMap((g) => g.items.map(idOf))) expect(ALL_SECTIONS).toContain(id);
  });

  it('has English and Arabic copy for every vertical', () => {
    for (const v of VERTICAL_LIST) {
      expect(v.name.en && v.name.ar && v.description.en && v.description.ar, v.id).toBeTruthy();
      for (const g of v.nav) expect(g.en && g.ar, `${v.id}/${g.id}`).toBeTruthy();
    }
  });

  it('routes every page the shell renders, so deep links and reloads work (F-15)', () => {
    const shell = readFileSync('src/os/OsApp.tsx', 'utf8');
    const rendered = [...new Set([...shell.matchAll(/case "([a-z0-9-]+)":/g)].map((m) => m[1]))];
    for (const id of rendered) expect(ALL_SECTIONS, id).toContain(id);
  });

  it('maps unknown or missing types to no vertical', () => {
    expect(verticalFor(null)).toBeNull();
    expect(verticalFor('technology')).toBeNull();
    expect(verticalFor('pharmacy')?.id).toBe('pharmacy');
  });
});

describe('buildNav', () => {
  it('gives a business with no type a short starter menu, not the 52-item workspace (F-07)', () => {
    const groups = buildNav({ businessType: null, role: 'owner', modules: ALL_MODULES });
    const ids = groups.flatMap((g) => g.items).map((i) => i.id);
    expect(ids.length).toBeLessThanOrEqual(12);
    expect(groups.find((g) => g.id === 'more')).toBeUndefined();
    expect(ids).toEqual(expect.arrayContaining(['home', 'invoices', 'new-invoice', 'settings-plan']));
    expect(ids).not.toContain('crm-leads');
  });

  it('keeps the full generic workspace for a business that chose "other"', () => {
    const ids = visibleSections({ businessType: 'other', role: 'owner', modules: ALL_MODULES }).map((i) => i.id);
    expect(ids.sort()).toEqual(pagesOf('other'));
  });

  it('never lists a section twice and reaches every page when all modules are on', () => {
    for (const type of BUSINESS_TYPES) {
      const ids = visibleSections({ businessType: type, role: 'owner', modules: ALL_MODULES }).map((i) => i.id);
      expect(new Set(ids).size, type).toBe(ids.length);
      expect(ids.sort(), type).toEqual(pagesOf(type));
    }
  });

  it('shapes a pharmacy: its own words, no CRM pages, channels still available', () => {
    const groups = buildNav({ businessType: 'pharmacy', role: 'owner', modules: PRESET.pharmacy });
    const items = groups.flatMap((g) => g.items);
    const ids = items.map((i) => i.id);
    expect(groups[0].id).toBe('pharmacy');
    expect(items.find((i) => i.id === 'products')?.en).toBe('Medicines & items');
    expect(ids).not.toContain('crm-leads');
    expect(ids).not.toContain('tasks-projects');
    expect(ids).toContain('social-inbox');
    expect(ids).toContain('settings-profile');
  });

  it('puts enabled pages the vertical does not place under "More tools"', () => {
    const groups = buildNav({ businessType: 'freelancer', role: 'owner', modules: [...PRESET.freelancer, 'orders'] });
    const more = groups.find((g) => g.id === 'more');
    expect(more?.items.map((i) => i.id)).toEqual(expect.arrayContaining(['ops-orders', 'ops-fulfillment']));
    expect(groups.flatMap((g) => g.items).map((i) => i.id)).not.toContain('ops-inventory');
  });

  it('limits employees to their role and uses self-service labels', () => {
    const items = visibleSections({ businessType: 'retail', role: 'courier', modules: ['deliveries', 'tasks', 'attendance'] });
    const ids = items.map((i) => i.id);
    expect(ids).toContain('ops-deliveries');
    expect(ids).not.toContain('invoices');
    expect(ids).not.toContain('social-inbox'); // no CRM access → no channels
    expect(ids).not.toContain('hr-approvals'); // managers only
    expect(items.find((i) => i.id === 'hr-overview')?.en).toBe('My HR');
  });

  it('gives approvals to the people who can answer, and the engine and suppliers to the right roles', () => {
    const ids = (role: string, businessType = 'retail') => visibleSections({ businessType, role, modules: ALL_MODULES }).map((i) => i.id);
    for (const r of ['owner', 'admin', 'sales', 'accountant', 'staff']) expect(ids(r), r).toContain('approvals');
    for (const r of ['courier', 'cashier', 'viewer']) expect(ids(r), r).not.toContain('approvals');
    expect(ids('sales')).not.toContain('workflows');
    expect(ids('sales')).not.toContain('ops-purchasing');
    expect(ids('staff')).toContain('ops-purchasing');
    expect(ids('staff', 'restaurant')).toContain('kitchen');
  });

  it('shows badges only when there is something to count', () => {
    const items = visibleSections({ businessType: 'retail', role: 'owner', modules: PRESET.retail, badges: { invoices: 3, 'ops-orders': 0 } });
    expect(items.find((i) => i.id === 'invoices')?.badge).toBe(3);
    expect(items.find((i) => i.id === 'ops-orders')?.badge).toBeUndefined();
  });
});
