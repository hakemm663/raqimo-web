import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { roleDataAccess } from '../../src/lib/roleData';

describe('roleDataAccess — employees never load owner-only lists (C7: one 403 on every employee page)', () => {
  it('owner, admin, accountant, viewer and a fresh owner business (null) load everything', () => {
    for (const r of ['owner', 'admin', 'accountant', 'viewer', null]) {
      expect(roleDataAccess(r)).toEqual({ customers: true, invoices: true, expenses: true, home: true });
    }
  });
  it('sales: customers + invoices (read) only; staff: customers only; cashier/courier/unknown: nothing', () => {
    expect(roleDataAccess('sales')).toEqual({ customers: true, invoices: true, expenses: false, home: false });
    expect(roleDataAccess('staff')).toEqual({ customers: true, invoices: false, expenses: false, home: false });
    for (const r of ['cashier', 'courier', 'something-new']) {
      expect(Object.values(roleDataAccess(r)).some(Boolean)).toBe(false);
    }
  });
  it('AppContext gates every owner-dashboard list on the role', () => {
    const src = readFileSync('src/context/AppContext.tsx', 'utf8');
    expect(src).toMatch(/access\.customers \? fetchAllPages/);
    expect(src).toMatch(/access\.invoices \? fetchAllPages/);
    expect(src).toMatch(/access\.expenses \? fetchAllPages/);
    expect(src).toMatch(/roleDataAccess\(roleRef\.current\)\.home/);
  });
});

import { canSee } from '../../src/features/verticals/nav';
import { SECTION_DEFS } from '../../src/features/verticals/sections';

describe('"New invoice" is shown only to invoice writers (QA nit: sales saw it with read-only invoices)', () => {
  const def = SECTION_DEFS.find((d) => d.id === 'new-invoice')!;
  const see = (role: string | null) => canSee(def, { role, modules: ['invoices'], businessType: 'agency' } as any);
  it('owner/admin/accountant see it; sales, staff and an unknown role do not', () => {
    expect([see('owner'), see('admin'), see('accountant')]).toEqual([true, true, true]);
    expect([see('sales'), see('staff'), see(null)]).toEqual([false, false, false]);
  });
});
