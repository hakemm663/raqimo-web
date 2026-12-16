/**
 * Per-vertical overview panels (src/features/verticals/dashboard.ts).
 */
import { describe, it, expect } from 'vitest';
import { GENERIC_DASHBOARD, VERTICAL_LIST, VERTICALS } from '../../src/features/verticals/registry';
import { dashboardWidgets, homeLabel, WIDGET_RULES, widgetSpan } from '../../src/features/verticals/dashboard';

const ALL = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'proposals', 'crm', 'orders', 'pos', 'inventory', 'deliveries', 'projects', 'tasks', 'team', 'attendance', 'reports', 'ai', 'social', 'settings'];
const CORE = ['dashboard', 'invoices', 'expenses', 'customers', 'products', 'reports', 'ai', 'team', 'settings', 'attendance'];

describe('overview panels', () => {
  it('every vertical lists known panels, each once', () => {
    for (const v of VERTICAL_LIST) {
      expect(v.dashboard.length, v.id).toBeGreaterThan(0);
      for (const id of v.dashboard) expect(Object.keys(WIDGET_RULES), `${v.id} → ${id}`).toContain(id);
      expect(new Set(v.dashboard).size, `${v.id} repeats a panel`).toBe(v.dashboard.length);
    }
  });

  it('an untyped business gets the generic panels', () => {
    expect(dashboardWidgets({ businessType: null, role: 'owner', modules: ALL })).toEqual(GENERIC_DASHBOARD);
  });

  it('shapes panels by vertical', () => {
    const pharmacy = dashboardWidgets({ businessType: 'pharmacy', role: 'owner', modules: [...CORE, 'orders', 'inventory', 'deliveries'] });
    expect(pharmacy[0]).toBe('stock');
    expect(pharmacy).toContain('operations');
    expect(pharmacy).not.toContain('sales');
    const freelancer = dashboardWidgets({ businessType: 'freelancer', role: 'owner', modules: [...CORE, 'crm', 'projects'] });
    expect(freelancer).toEqual(['topCustomers', 'aging', 'sales', 'topProducts', 'ai']);
  });

  it('hides panels for modules that are switched off', () => {
    const retail = dashboardWidgets({ businessType: 'retail', role: 'owner', modules: CORE });
    expect(retail).not.toContain('stock');
    expect(retail).not.toContain('operations');
    expect(retail).toContain('topProducts');
  });

  it('keeps money and team panels to the roles that may see them', () => {
    const sales = dashboardWidgets({ businessType: 'agency', role: 'sales', modules: ['crm', 'customers', 'ai'] });
    expect(sales).toEqual(['sales']);
    const accountant = dashboardWidgets({ businessType: 'agency', role: 'accountant', modules: ALL });
    expect(accountant).not.toContain('team');
    expect(accountant).toContain('aging');
    expect(dashboardWidgets({ businessType: 'ecommerce', role: 'courier', modules: ['deliveries'] })).toEqual(['operations']);
  });

  it('does not hide module panels before modules are known', () => {
    expect(dashboardWidgets({ businessType: 'retail', role: 'owner', modules: null })).toEqual(VERTICALS.retail.dashboard);
  });

  it('titles the overview with the vertical name for Home', () => {
    expect(homeLabel(VERTICALS.pharmacy).en).toBe('Pharmacy Overview');
    expect(homeLabel(VERTICALS.other).en).toBe('Business Overview');
    expect(homeLabel(null).ar).toBe('نظرة عامة على العمل');
  });

  it('stretches the last panel so the grid has no hole', () => {
    expect(widgetSpan(0, 5)).toBe('');
    expect(widgetSpan(4, 5)).toBe('md:col-span-2 xl:col-span-2');
    expect(widgetSpan(5, 6)).toBe('xl:col-span-1');
    expect(widgetSpan(3, 4)).toBe('xl:col-span-3');
    expect(widgetSpan(0, 1)).toBe('md:col-span-2 xl:col-span-3');
  });
});
