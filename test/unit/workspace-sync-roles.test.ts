/**
 * The workspace store shares only the settings that have no table of their own. CRM, stock, orders,
 * deliveries, HR and work have real endpoints, so a second copy must never be written.
 * It also respects the caller's role,
 * and a 403 from the server is handled quietly (no retry storm, no error surfaced).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

let stored: Record<string, unknown> = {};
const calls: { endpoint: string; method?: string }[] = [];
let answer: (endpoint: string) => { success: boolean; data?: unknown; status?: number } = () => ({ success: true, data: { version: 1 } });

vi.mock('../../src/lib/api', () => ({
  apiRequest: vi.fn(async (endpoint: string, options: RequestInit = {}) => {
    calls.push({ endpoint, method: options.method });
    if (endpoint === '/workspace/state') return { success: true, data: { collections: stored } };
    return answer(endpoint);
  }),
}));

import { canSaveCollection, workspaceSync } from '../../src/os/services/workspaceRepository';

const snapshot = (over: Record<string, unknown> = {}) => ({
  version: 3, businessProfile: { name: 'X' }, team: [{ id: 'me', email: 'a@b.c' }], leads: [{ id: 'l1' }], catalog: [{ id: 'c1' }],
  deliveries: [{ id: 'd1' }], employees: [{ id: 'e1' }], auditEvents: [{ id: 'a1' }], invoices: [], expenses: [], tasks: [], ...over,
}) as any;

const puts = () => calls.filter((c) => c.method === 'PUT').map((c) => decodeURIComponent(c.endpoint.replace('/workspace/state/', ''))).sort();

beforeEach(() => { calls.length = 0; stored = {}; answer = () => ({ success: true, data: { version: 1 } }); });

describe('canSaveCollection', () => {
  it('only the owner and admins save shared settings; an unknown role saves nothing', () => {
    expect(canSaveCollection('owner')).toBe(true);
    expect(canSaveCollection('admin')).toBe(true);
    for (const role of ['sales', 'staff', 'cashier', 'courier', 'viewer', 'accountant', null]) expect(canSaveCollection(role)).toBe(false);
  });
});

describe('workspaceSync.push', () => {
  it('employees never write shared settings', async () => {
    await workspaceSync.pull('biz-sales');
    await workspaceSync.push('biz-sales', snapshot(), 'sales');
    expect(puts()).toEqual([]);
  });

  it('nothing is sent before the role is known', async () => {
    await workspaceSync.pull('biz-null');
    await workspaceSync.push('biz-null', snapshot(), null);
    expect(puts()).toEqual([]);
  });

  it('the owner saves the profile and never a second copy of CRM, stock or HR records', async () => {
    await workspaceSync.pull('biz-owner');
    await workspaceSync.push('biz-owner', snapshot(), 'owner');
    expect(puts()).toEqual(['businessProfile']);
  });

  it('a 403 is quiet: no conflict pull, and that collection is not retried', async () => {
    await workspaceSync.pull('biz-403');
    calls.length = 0;
    answer = (endpoint) => (endpoint.endsWith('/businessProfile') ? { success: false, status: 403 } : { success: true, data: { version: 1 } });
    await expect(workspaceSync.push('biz-403', snapshot(), 'owner')).resolves.toBeNull();
    expect(calls.some((c) => c.endpoint === '/workspace/state')).toBe(false);
    calls.length = 0;
    await workspaceSync.push('biz-403', snapshot({ businessProfile: { name: 'Y' } }), 'owner');
    expect(puts()).toEqual([]);
  });
});

describe('workspaceSync.pull then push', () => {
  it('the same settings in another key order are not saved again; a real change is', async () => {
    stored = { businessProfile: { version: 4, data: { a: 1, name: 'X', more: { y: 2, z: 3 } } } };
    await workspaceSync.pull('order-biz');
    await workspaceSync.push('order-biz', snapshot({ businessProfile: { name: 'X', more: { z: 3, y: 2 }, a: 1 } }), 'owner');
    expect(puts()).toEqual([]);
    await workspaceSync.push('order-biz', snapshot({ businessProfile: { name: 'Y', more: { z: 3, y: 2 }, a: 1 } }), 'owner');
    expect(puts()).toEqual(['businessProfile']);
  });
});
