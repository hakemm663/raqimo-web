/**
 * Calls the Raqimo REST API as the signed-in QA user, from inside the page (same origin + CORS
 * as the app, same Supabase session, same x-business-id). Used ONLY for test setup and cleanup
 * around journeys that are themselves driven through the UI. Nothing secret is read or printed:
 * the bearer token is the QA session the browser already holds.
 */
import type { Page } from '@playwright/test';

const API = (process.env.VITE_API_URL || 'http://localhost:3001/api/v1').replace(/\/$/, '');

export async function api<T = any>(page: Page, method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  return page.evaluate(
    async ({ base, method, path, body }) => {
      const raw = Object.entries(localStorage).find(([k]) => k.startsWith('sb-') && k.endsWith('-auth-token'))?.[1];
      const token = raw ? (JSON.parse(raw).access_token as string) : '';
      const biz = localStorage.getItem('raqimo_business_id') || '';
      const res = await fetch(`${base}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(biz ? { 'x-business-id': biz } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, data: json && typeof json === 'object' && 'data' in json && 'pagination' in json ? json.data : json };
    },
    { base: API, method, path, body },
  );
}

/** Best-effort cleanup: remove the invoice's payments, then void it (Raqimo's delete = void). */
export async function voidInvoiceViaApi(page: Page, invoiceId: string) {
  if (page.isClosed()) return;
  const pays = await api<any[]>(page, 'GET', `/payments?invoiceId=${invoiceId}`).catch(() => ({ status: 0, data: [] as any[] }));
  for (const p of Array.isArray(pays.data) ? pays.data : []) await api(page, 'DELETE', `/payments/${p.id}`).catch(() => undefined);
  await api(page, 'DELETE', `/invoices/${invoiceId}`).catch(() => undefined);
}
