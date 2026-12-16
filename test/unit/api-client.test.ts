/**
 * API client error mapping + response unwrapping — owned by web-qa.
 * Target: src/lib/api.ts (`send` / `request` / `authedRequest` → ApiResponse,
 * incl. the private `fallbackMessage` behaviour surfaced through the public API).
 *
 * Supabase is mocked (auth-only; always yields a token); global fetch is stubbed
 * per-test. No network is touched.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { access_token: 'test-token' } } })),
    },
  },
}));

import { raqimoApi, setActiveBusinessId, API_BASE_URL } from '../../src/lib/api';

function res(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    headers: { get: () => null },
    json: async () => body,
  } as unknown as Response;
}

describe('API_BASE_URL', () => {
  it('uses the injected test base (never a laptop by accident)', () => {
    expect(API_BASE_URL).toBe('https://api.test.local/api/v1');
  });
});

describe('authedRequest error mapping (via getMe)', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('returns the plain object body on success (no pagination → no unwrap)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => res({ id: 'u1', email: 'qa@x.co' })));
    const r = await raqimoApi.getMe();
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ id: 'u1', email: 'qa@x.co' });
  });

  it('maps a 404 string message and preserves status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => res({ message: 'Not found here' }, { ok: false, status: 404 })));
    const r = await raqimoApi.getMe();
    expect(r.success).toBe(false);
    expect(r.error).toBe('Not found here');
    expect(r.status).toBe(404);
  });

  it('joins an array message (NestJS validation) with spaces', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      res({ message: ['name must be a string', 'amount must be positive'] }, { ok: false, status: 400 })
    ));
    const r = await raqimoApi.getMe();
    expect(r.error).toBe('name must be a string amount must be positive');
    expect(r.status).toBe(400);
  });

  it('suppresses a 5xx body message and shows the friendly fallback', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => res({ message: 'stack trace leak' }, { ok: false, status: 500 })));
    const r = await raqimoApi.getMe();
    expect(r.success).toBe(false);
    expect(r.error).toBe('Something went wrong on our side. Please try again in a moment.');
    expect(r.error).not.toContain('stack trace');
    expect(r.status).toBe(500);
  });

  it('uses the 403 fallback message when the body carries none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => res(null, { ok: false, status: 403 })));
    const r = await raqimoApi.getMe();
    expect(r.error).toBe("You don't have permission to do that.");
    expect(r.status).toBe(403);
  });

  it('passes through a machine-readable `code`', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      res({ message: 'Limit reached', code: 'free_plan_limit' }, { ok: false, status: 402 })
    ));
    const r = await raqimoApi.getMe();
    expect(r.code).toBe('free_plan_limit');
  });

  it('maps a thrown fetch (offline) to the network fallback + code', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNREFUSED'); }));
    const r = await raqimoApi.getMe();
    expect(r.success).toBe(false);
    expect(r.code).toBe('network');
    expect(r.error).toBe("We couldn't reach Raqimo. Check your internet connection and try again.");
  });
});

describe('request (business-scoped): headers + pagination strip', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('attaches x-business-id + bearer and unwraps { data, pagination }', async () => {
    setActiveBusinessId('biz-qa-1'); // primes the cache so no /businesses lookup fires
    const fetchMock = vi.fn(async () =>
      res({ data: [{ id: 'inv1' }], pagination: { total: 1, limit: 100, offset: 0 } })
    );
    vi.stubGlobal('fetch', fetchMock);

    const r = await raqimoApi.listInvoices({ status: 'sent' });

    expect(r.success).toBe(true);
    expect(r.data).toEqual([{ id: 'inv1' }]);
    expect(r.pagination).toEqual({ total: 1, limit: 100, offset: 0 });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toContain('https://api.test.local/api/v1/invoices');
    expect(String(url)).toContain('status=sent');
    const headers = (init as RequestInit).headers as Record<string, string>;
    expect(headers['x-business-id']).toBe('biz-qa-1');
    expect(headers.Authorization).toBe('Bearer test-token');
  });

  it('getInvoiceTimeline unwraps { data } even without pagination', async () => {
    setActiveBusinessId('biz-qa-1');
    const events = [{ id: 'e1', type: 'viewed', created_at: '2026-10-01T10:00:00Z' }];
    vi.stubGlobal('fetch', vi.fn(async () => res({ data: events })));
    const r = await raqimoApi.getInvoiceTimeline('inv1');
    expect(r.success).toBe(true);
    expect(r.data).toEqual(events);
  });

  it('getInvoiceTimeline also accepts a bare array', async () => {
    setActiveBusinessId('biz-qa-1');
    const events = [{ id: 'e2', type: 'paid', created_at: '2026-10-01T11:00:00Z' }];
    vi.stubGlobal('fetch', vi.fn(async () => res(events)));
    const r = await raqimoApi.getInvoiceTimeline('inv1');
    expect(r.data).toEqual(events);
  });

  it('maps a non-OK business-scoped response to an error string', async () => {
    setActiveBusinessId('biz-qa-1');
    vi.stubGlobal('fetch', vi.fn(async () => res({ error: 'Nope' }, { ok: false, status: 400 })));
    const r = await raqimoApi.listInvoices();
    expect(r.success).toBe(false);
    expect(r.error).toBe('Nope');
  });
});
