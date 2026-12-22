/**
 * G2 — the legacy workspace store only saves the collections the caller's role may write,
 * and a 403 from the server is handled quietly (no retry storm, no error surfaced).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls: { endpoint: string; method?: string }[] = [];
let answer: (endpoint: string) => { success: boolean; data?: unknown; status?: number } = () => ({ success: true, data: { version: 1 } });

vi.mock('../../src/lib/api', () => ({
  apiRequest: vi.fn(async (endpoint: string, options: RequestInit = {}) => {
    calls.push({ endpoint, method: options.method });
    if (endpoint === '/workspace/state') return { success: true, data: { collections: {} } };
    return answer(endpoint);
  }),
}));

import { canSaveCollection, workspaceSync } from '../../src/os/services/workspaceRepository';

const snapshot = (over: Record<string, unknown> = {}) => ({
  version: 3, businessProfile: { name: 'X' }, team: [{ id: 'me', email: 'a@b.c' }], leads: [{ id: 'l1' }], catalog: [{ id: 'c1' }],
  deliveries: [{ id: 'd1' }], employees: [{ id: 'e1' }], auditEvents: [{ id: 'a1' }], invoices: [], expenses: [], tasks: [], ...over,
}) as any;

const puts = () => calls.filter((c) => c.method === 'PUT').map((c) => decodeURIComponent(c.endpoint.replace('/workspace/state/', ''))).sort();

beforeEach(() => { calls.length = 0; answer = () => ({ success: true, data: { version: 1 } }); });

describe('canSaveCollection', () => {
  it('owner/admin save everything; employees only their modules; unknown role saves nothing', () => {
    expect(canSaveCollection('team', 'owner')).toBe(true);
    expect(canSaveCollection('auditEvents', 'admin')).toBe(true);
    expect(canSaveCollection('leads', 'sales')).toBe(true);
    expect(canSaveCollection('team', 'sales')).toBe(false);
    expect(canSaveCollection('businessProfile', 'sales')).toBe(false);
    expect(canSaveCollection('catalog', 'cashier')).toBe(true);
    expect(canSaveCollection('leads', 'staff')).toBe(false);
    expect(canSaveCollection('deliveries', 'courier')).toBe(true);
    expect(canSaveCollection('catalog', 'courier')).toBe(false);
    expect(canSaveCollection('leads', 'viewer')).toBe(false);
    expect(canSaveCollection('leads', 'accountant')).toBe(false);
    expect(canSaveCollection('leads', null)).toBe(false);
    expect(canSaveCollection('toString', 'sales')).toBe(false);
  });
});

describe('workspaceSync.push role filter', () => {
  it('a salesperson sends CRM + operations, never team/HR/audit/profile', async () => {
    await workspaceSync.pull('biz-sales');
    await workspaceSync.push('biz-sales', snapshot(), 'sales');
    expect(puts()).toEqual(['catalog', 'deliveries', 'leads']);
  });

  it('staff sends operations only', async () => {
    await workspaceSync.pull('biz-staff');
    await workspaceSync.push('biz-staff', snapshot(), 'staff');
    expect(puts()).toEqual(['catalog', 'deliveries']);
  });

  it('nothing is sent before the role is known', async () => {
    await workspaceSync.pull('biz-null');
    await workspaceSync.push('biz-null', snapshot(), null);
    expect(puts()).toEqual([]);
  });

  it('the owner still saves every changed collection (finance and work keys excluded)', async () => {
    await workspaceSync.pull('biz-owner');
    await workspaceSync.push('biz-owner', snapshot(), 'owner');
    expect(puts()).toEqual(['auditEvents', 'businessProfile', 'catalog', 'deliveries', 'employees', 'leads', 'team']);
  });

  it('a 403 is quiet: no conflict pull, and that collection is not retried', async () => {
    await workspaceSync.pull('biz-403');
    calls.length = 0;
    answer = (endpoint) => (endpoint.endsWith('/leads') ? { success: false, status: 403 } : { success: true, data: { version: 1 } });
    await expect(workspaceSync.push('biz-403', snapshot(), 'sales')).resolves.toBeNull();
    expect(calls.some((c) => c.endpoint === '/workspace/state')).toBe(false);
    calls.length = 0;
    await workspaceSync.push('biz-403', snapshot({ leads: [{ id: 'l1' }, { id: 'l2' }] }), 'sales');
    expect(puts()).toEqual([]);
  });
});
