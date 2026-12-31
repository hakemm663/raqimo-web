/**
 * Raqimo REST API Client
 * The ONLY link between the web UI and the Raqimo backend. The web has no
 * backend of its own — it shares raqimo-backend (and therefore the same
 * database) with the mobile app, so both stay in sync.
 *
 * Base URL: VITE_API_URL (defaults to api.raqmio.com in production builds, :3001 in dev).
 * Auth: the live Supabase session's access token.
 * Tenant: the active business id, resolved once from GET /businesses.
 */
import { supabase } from './supabase';

import { noteRead, noteWrite } from './live';
import type { DecisionsReport } from '../os/reports/model';
export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  // A production build must never silently talk to a developer's laptop.
  (import.meta.env.PROD ? 'https://api.raqmio.com/api/v1' : 'http://localhost:3001/api/v1');

/** One delivery of a product with its expiry date (pharmacy). */
export interface ProductInsight {
  id: string; name: string; name_ar: string | null; variant_label: string | null; unit_price: number; times_sold: number; total_qty: number;
  total_revenue: number; last_sold_at: string | null; unit_margin: number | null; margin_pct: number | null;
}
export interface StockBrief { id: string; name: string; name_ar: string | null; variant_label: string | null; stock_qty: number; reorder_at: number }
export interface ProductInsights {
  totals: { products: number; sold: number; units: number; revenue: number };
  bestSellers: ProductInsight[]; marginLeaders: ProductInsight[]; slowMovers: ProductInsight[]; missingCost: ProductInsight[];
  stock: {
    tracked: number; units: number; saleValue: number; costValue: number; withoutCost: number;
    outCount: number; lowCount: number; okCount: number; out: StockBrief[]; low: StockBrief[];
    byCollection: { collection: string | null; items: number; units: number; saleValue: number }[];
  };
  movement: { date: string; in: number; out: number }[];
}

export interface ProductBatch {
  id: string; product_id: string; batch_no: string | null; expiry_date: string; qty_received: number; qty_left: number;
  cost_price: number | null; created_at: string;
  product: { id: string; name: string; name_ar: string | null; sku: string | null; variant_label: string | null; collection: string | null; image_url: string | null; rx_only: boolean } | null;
}

export interface InvoiceTimelineEvent {
  id: string;
  type: string;
  channel?: string;
  meta?: any;
  created_at: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  /** A message that is safe to show the user. */
  error?: string;
  /** HTTP status on failure (used to distinguish e.g. 404 from 401/500). */
  status?: number;
  /** Stable machine-readable reason from the backend, e.g. "free_plan_limit",
   *  "invoice_has_payments", "overpayment", "too_many_requests", "network". */
  code?: string;
  /** Backend request id — quote it to support to find the server log. */
  requestId?: string;
  /** Present on list endpoints. */
  pagination?: { total: number; limit: number; offset: number };
}

/** Friendly text for failures that carry no useful server message. */
function fallbackMessage(status: number | undefined): string {
  if (!status) return "We couldn't reach Raqimo. Check your internet connection and try again.";
  if (status === 401) return 'Your session has ended. Please sign in again.';
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return 'That item no longer exists.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return 'Something went wrong. Please try again.';
}

/** Shape of GET /me (profile + businesses the user belongs to). */
export interface MeResponse {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  locale: 'ar' | 'en';
  businesses: Array<{ id: string; name: string | null; name_ar: string | null; role: string }>;
}

let cachedBusinessId: string | null = null;
let businessIdListeners: Array<(id: string) => void> = [];

/** Subscribe to be notified when the business ID is first resolved. */
export function onBusinessIdResolved(cb: (id: string) => void): () => void {
  if (cachedBusinessId) { cb(cachedBusinessId); return () => {}; }
  businessIdListeners.push(cb);
  return () => { businessIdListeners = businessIdListeners.filter(l => l !== cb); };
}

async function currentToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || '';
}

/** Resolve (and cache) the active business id from the backend.
 *  Always validates against the server — never trusts stale localStorage blindly.
 *  Retries up to 3x with backoff so token-refresh races don't break the first load. */
export async function resolveBusinessId(): Promise<string | null> {
  if (cachedBusinessId) return cachedBusinessId;

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 700 * attempt));

    // Wait for the session token — a fresh OAuth/refresh can lag the first render.
    const token = await currentToken();
    if (!token) {
      if (import.meta.env.DEV) console.warn(`[raqimoApi] resolveBusinessId attempt ${attempt + 1}: no token yet`);
      continue;
    }

    // Goes through the shared transport (timeout + one retry + one error shape).
    const res = await authedRequest<unknown>('/businesses');
    if (!res.success) {
      if (import.meta.env.DEV) console.warn(`[raqimoApi] resolveBusinessId attempt ${attempt + 1}: ${res.error}`);
      continue;
    }

    const arr = Array.isArray(res.data)
      ? (res.data as Array<{ id?: string; name?: string }>)
      : ((res.data as { data?: Array<{ id?: string; name?: string }> } | null)?.data ?? []);
    const first = arr[0];
    const id: string | null = first?.id ?? null;

    if (id) {
      if (import.meta.env.DEV) console.log(`[raqimoApi] business resolved: ${id} (${first?.name || ''})`);
      primeBusinessId(id);
    } else if (import.meta.env.DEV) {
      console.warn('[raqimoApi] resolveBusinessId: /businesses returned no business records');
    }
    return id;
  }

  console.error('[raqimoApi] resolveBusinessId: could not resolve after 3 attempts — data will not load');
  return null;
}

/** Seed the resolved business id (after a fetch or a fresh create) and notify
 *  any waiters. Keeps localStorage + the in-memory cache in sync. */
function primeBusinessId(id: string) {
  cachedBusinessId = id;
  try { localStorage.setItem('raqimo_business_id', id); } catch { /* storage unavailable */ }
  businessIdListeners.forEach((cb) => cb(id));
  businessIdListeners = [];
}

/** Clear the cached business ID (call on sign-out). */
export function clearBusinessIdCache() {
  cachedBusinessId = null;
  try { localStorage.removeItem('raqimo_business_id'); } catch { /* storage unavailable */ }
}

/**
 * Resolve the active business id, creating a business for a brand-new account
 * that doesn't have one yet.
 *
 * The mobile app and this web app share the backend; a first-time signup lands
 * with zero businesses, so after the first sign-in we create one from the name
 * captured at signup (Supabase user metadata). Returns the id plus whether it
 * was freshly created and, on failure, a human-readable reason.
 *
 * NOTE: the backend exposes no `GET /me` (it 404s on the live API); the
 * authoritative "who am I + which businesses" bootstrap is `GET /businesses`,
 * which is what this uses.
 */
export async function ensureBusinessId(
  fallback: { name?: string; ownerName?: string } = {}
): Promise<{ id: string | null; created: boolean; error?: string }> {
  if (cachedBusinessId) return { id: cachedBusinessId, created: false };

  // Wait for the session token — a fresh OAuth/refresh can lag the first render.
  let token = '';
  for (let attempt = 0; attempt < 3 && !token; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 600 * attempt));
    token = await currentToken();
  }
  if (!token) return { id: null, created: false, error: 'No session token yet.' };

  // 1. List existing businesses for this account (shared transport: timeout +
  //    retry + unified error shape).
  const listRes = await authedRequest<unknown>('/businesses');
  if (!listRes.success) {
    return { id: null, created: false, error: listRes.error || 'Network error reaching the server.' };
  }
  const arr = Array.isArray(listRes.data)
    ? (listRes.data as Array<{ id?: string }>)
    : ((listRes.data as { data?: Array<{ id?: string }> } | null)?.data ?? []);
  if (arr[0]?.id) {
    primeBusinessId(arr[0].id);
    return { id: arr[0].id, created: false };
  }

  // 2. None yet → create one from the signup metadata.
  if (!fallback.name) {
    return { id: null, created: false, error: 'No business found and no name available to create one.' };
  }
  const createRes = await authedRequest<{ id?: string }>('/businesses', {
    method: 'POST',
    body: JSON.stringify({ name: fallback.name, ...(fallback.ownerName ? { ownerName: fallback.ownerName } : {}) }),
  });
  if (!createRes.success) {
    return { id: null, created: false, error: createRes.error || 'Network error creating your business.' };
  }
  const id: string | null = createRes.data?.id ?? null;
  if (id) {
    primeBusinessId(id);
    return { id, created: true };
  }
  return { id: null, created: false, error: 'Business created but no id was returned.' };
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> { return request<T>(endpoint, options); }

/** The auth + tenant headers every API call carries — for callers that must
 *  use fetch directly (e.g. reading the AI answer as a stream). */
export async function apiAuthHeaders(): Promise<Record<string, string>> {
  const token = await currentToken();
  const businessId = await resolveBusinessId();
  return {
    ...(businessId ? { 'x-business-id': businessId } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (method === 'GET') noteRead(endpoint);
  const token = await currentToken();
  const businessId = await resolveBusinessId();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(businessId ? { 'x-business-id': businessId } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  // Several screens ask for the same list at the same moment (shell + page);
  // share one in-flight GET instead of hitting the API several times.
  if (method !== 'GET') {
    const res = await send<T>(endpoint, { ...options, headers });
    if (res.success) noteWrite(endpoint);
    return res;
  }
  const key = `${businessId ?? '-'}|${endpoint}`;
  const pending = inflightGets.get(key) as Promise<ApiResponse<T>> | undefined;
  if (pending) return pending;
  const p = send<T>(endpoint, { ...options, headers }).finally(() => inflightGets.delete(key));
  inflightGets.set(key, p);
  return p;
}
const inflightGets = new Map<string, Promise<ApiResponse<unknown>>>();

/** Per-request timeout. Keep generous so slow mobile networks still complete,
 *  short enough that nothing spins forever. */
const REQUEST_TIMEOUT_MS = 30_000;
/** One retry (so two attempts total) for transient failures. */
const MAX_ATTEMPTS = 2;
const RETRY_BACKOFF_MS = 600;

/** Only idempotent methods may be retried — a retried POST/PATCH could create a
 *  duplicate invoice or record a payment twice. */
function isRetriableMethod(method?: string): boolean {
  const m = (method || 'GET').toUpperCase();
  return m === 'GET' || m === 'HEAD';
}

/**
 * The single low-level transport for every call. One place owns the timeout
 * (AbortController), the retry/backoff policy, and the `ApiResponse` error
 * shape — so `request`, `authedRequest`, `resolveBusinessId` and
 * `ensureBusinessId` all behave identically.
 *
 * Transient failures (network drop, timeout, HTTP 429, HTTP 5xx) are retried
 * once with a short backoff, but ONLY for idempotent methods. Deterministic
 * failures (4xx other than 429) return immediately.
 */
async function send<T>(endpoint: string, options: RequestInit): Promise<ApiResponse<T>> {
  const maxAttempts = isRetriableMethod(options.method) ? MAX_ATTEMPTS : 1;
  let last: ApiResponse<T> = { success: false, code: 'network', error: fallbackMessage(undefined) };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, RETRY_BACKOFF_MS * (attempt - 1)));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options, signal: controller.signal,
        // Business data is private and always current: never answer from a copy the browser kept.
        cache: 'no-store',
      });
    } catch (e) {
      const aborted = (e as Error).name === 'AbortError';
      last = {
        success: false,
        code: aborted ? 'timeout' : 'network',
        error: aborted ? 'Raqimo is taking too long to respond. Please try again.' : fallbackMessage(undefined),
      };
      continue; // network error / timeout → transient, retry if attempts remain
    } finally {
      clearTimeout(timer);
    }

    const json = await response.json().catch(() => null);
    const requestId = (json && json.requestId) || response.headers.get('x-request-id') || undefined;

    if (!response.ok) {
      const raw = json && (json.message || json.error);
      const missingRoute = response.status === 404 && /^Cannot (GET|POST|PUT|PATCH|DELETE) \//.test(String(raw ?? '')); // web is newer than the API
      const message = missingRoute ? 'This is not available on the server yet. Please try again later.' : Array.isArray(raw) ? raw.join(' ') : raw ? String(raw) : fallbackMessage(response.status);
      // 5xx bodies are generic by design; keep the friendly text. A 503 is the
      // exception: the backend writes it for the user (e.g. "card payments are
      // temporarily unavailable"), so show it.
      const error = response.status >= 500 && !(response.status === 503 && raw) ? fallbackMessage(response.status) : message;
      if (import.meta.env.DEV) console.warn(`[raqimoApi] ${options.method || 'GET'} ${endpoint} → ${response.status} (${requestId}): ${message}`);
      last = { success: false, error, status: response.status, code: json?.code, requestId };
      // 5xx and 429 are transient; every other 4xx is final.
      if (response.status >= 500 || response.status === 429) continue;
      return last;
    }

    // Lists come as { data, pagination }; everything else is the object itself.
    const isPage = json && typeof json === 'object' && 'data' in json && 'pagination' in json;
    return {
      success: true,
      data: (isPage ? json.data : json) as T,
      pagination: isPage ? json.pagination : undefined,
      requestId,
    };
  }

  return last;
}

/**
 * Fetches every page of a list endpoint (100 per request) up to `max` rows.
 * Small businesses rarely exceed a few hundred records; the cap keeps a very
 * large account from loading forever, and callers show "showing N of M".
 */
export async function fetchAllPages<T>(path: string, max = 1000): Promise<ApiResponse<T[]>> {
  const out: T[] = [];
  let offset = 0;
  let total = 0;
  for (;;) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await request<T[]>(`${path}${sep}limit=100&offset=${offset}`);
    if (!res.success) return res as ApiResponse<T[]>;
    const page = res.data ?? [];
    out.push(...page);
    total = res.pagination?.total ?? out.length;
    offset += page.length;
    if (!page.length || offset >= total || out.length >= max) break;
  }
  return { success: true, data: out, pagination: { total, limit: out.length, offset: 0 } };
}

/** Authenticated request that does NOT resolve/attach a business id. Used for
 *  account-level endpoints (`/me`) where business scoping is irrelevant and,
 *  for the bootstrap call, must not depend on a prior `/businesses` lookup. */
async function authedRequest<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = await currentToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  return send<T>(endpoint, { ...options, headers });
}

/** Seed the active business id from outside this module (e.g. after GET /me). */
export function setActiveBusinessId(id: string) {
  primeBusinessId(id);
}

/** Build a `?from=&to=&limit=` query string for report endpoints (omits blanks). */
export type ProposalStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'converted';
export interface ProposalItem { productId?: string; description: string; quantity: number; unitPrice: number }
export interface Proposal {
  id: string; proposal_number: string; title: string; status: ProposalStatus; currency: string;
  line_items: ProposalItem[]; subtotal: number; discount: number; total: number;
  valid_until: string | null; notes: string | null; sent_at: string | null; responded_at: string | null;
  converted_invoice_id: string | null; created_at: string; updated_at: string;
  customer: { id: string; code: string | null; name: string; name_ar: string | null; phone: string | null; email: string | null } | null;
  deal: { id: string; title: string; stage: string } | null;
}
export interface ProposalInput {
  title: string; customerId?: string; dealId?: string; currency?: string; discount?: number;
  validUntil?: string; notes?: string; items: ProposalItem[];
}

type ReportParams = { from?: string; to?: string; limit?: number; period?: 'month' | '30d' | 'quarter' | 'ytd' | 'all' };
function reportQuery(params: ReportParams): string {
  const q = new URLSearchParams();
  if (params.period) q.set('period', params.period);
  if (params.from) q.set('from', params.from);
  if (params.to) q.set('to', params.to);
  if (params.limit) q.set('limit', String(params.limit));
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export const raqimoApi = {
  // --- Account (the signed-in user) ---
  /** Bootstrap after login: the user's profile + the businesses they belong to. */
  async getMe() {
    return authedRequest<MeResponse>('/me');
  },

  /** Update the signed-in user's own profile (full name, phone, locale). */
  async updateMe(data: { fullName?: string; phone?: string; locale?: 'ar' | 'en' }) {
    return authedRequest<any>('/me', { method: 'PATCH', body: JSON.stringify(data) });
  },

  /** Permanently delete the signed-in user's account and the businesses they
   *  own. Irreversible. Backend runs delete_own_account() under the caller JWT. */
  async deleteAccount() {
    return authedRequest<{ deleted: boolean }>('/me', { method: 'DELETE' });
  },

  // --- Businesses ---
  /** List the businesses the signed-in user belongs to (the bootstrap call —
   *  the backend has no `GET /me`). */
  async listBusinesses() {
    return request<any[]>('/businesses');
  },

  async createBusiness(data: { name: string; ownerName?: string; ownerNameAr?: string }) {
    return request<any>('/businesses', { method: 'POST', body: JSON.stringify(data) });
  },

  async updateBusiness(id: string, data: Record<string, any>) {
    return request<any>(`/businesses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getBusiness(id: string) {
    return request<any>(`/businesses/${id}`);
  },

  // Business logo (mirrors the expense-receipt signed-upload flow). Contract is
  // documented for the backend in docs/handoff/BACKEND_PROMPT.md.
  async getBusinessLogoUploadUrl(id: string, fileName: string, contentType: string, fileSizeBytes?: number) {
    return request<{ signedUrl: string; token?: string; storagePath: string; expiresInSeconds?: number }>(
      `/businesses/${id}/logo/upload-url`,
      { method: 'POST', body: JSON.stringify({ fileName, contentType, fileSizeBytes }) }
    );
  },

  async completeBusinessLogoUpload(id: string, storagePath: string) {
    return request<{ logoUrl?: string; storagePath?: string }>(`/businesses/${id}/logo/complete`, {
      method: 'POST',
      body: JSON.stringify({ storagePath }),
    });
  },

  async deleteBusinessLogo(id: string) {
    return request<any>(`/businesses/${id}/logo`, { method: 'DELETE' });
  },

  // --- Customers ---
  async listCustomers(params: { search?: string; isArchived?: boolean; page?: number; limit?: number } = {}) {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.isArchived !== undefined) q.set('isArchived', String(params.isArchived));
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    return request<any>(`/customers?${q.toString()}`);
  },

  async createCustomer(data: { name: string; nameAr?: string; phone?: string; email?: string; company?: string; notes?: string }) {
    return request<any>('/customers', { method: 'POST', body: JSON.stringify(data) });
  },

  async updateCustomer(id: string, data: any) {
    return request<any>(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },

  async archiveCustomer(id: string) {
    return request<any>(`/customers/${id}`, { method: 'DELETE' });
  },

  // --- Invoices ---
  async listInvoices(params: { status?: string; customerId?: string; search?: string; from?: string; to?: string; page?: number; limit?: number } = {}) {
    const q = new URLSearchParams();
    if (params.status && params.status !== 'ALL') q.set('status', params.status);
    if (params.customerId) q.set('customerId', params.customerId);
    if (params.search) q.set('search', params.search);
    if (params.from) q.set('from', params.from);
    if (params.to) q.set('to', params.to);
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    return request<any>(`/invoices?${q.toString()}`);
  },

  async getInvoiceById(id: string) {
    return request<any>(`/invoices/${id}`);
  },

  async createInvoice(data: {
    customerId?: string;
    dueDate?: string;
    issueDate?: string;
    currency?: string;
    discountAmount?: number;
    vatRate?: number;
    notes?: string;
    status?: "draft" | "sent";
    items: Array<{ description: string; descriptionAr?: string; quantity: number; unitPrice: number; productId?: string; costPrice?: number }>;
  }) {
    return request<any>('/invoices', { method: 'POST', body: JSON.stringify(data) });
  },

  async updateInvoice(id: string, data: Record<string, any>) {
    return request<any>(`/invoices/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },

  async deleteInvoice(id: string) {
    return request<any>(`/invoices/${id}`, { method: 'DELETE' });
  },

  /** Payments recorded against one invoice (or all, newest first). */
  async listPayments(params: { invoiceId?: string; from?: string; to?: string; limit?: number; offset?: number } = {}) {
    const q = new URLSearchParams();
    if (params.invoiceId) q.set('invoiceId', params.invoiceId);
    if (params.from) q.set('from', params.from);
    if (params.to) q.set('to', params.to);
    if (params.limit) q.set('limit', String(params.limit));
    if (params.offset) q.set('offset', String(params.offset));
    return request<any[]>(`/payments?${q.toString()}`);
  },

  /** Remove a recorded payment (a correction or refund) — re-opens the balance. */
  async deletePayment(id: string) {
    return request<any>(`/payments/${id}`, { method: 'DELETE' });
  },

  /** Free-plan usage this month. */
  async getInvoiceQuota() {
    return request<{ plan: string; limit: number | null; used: number; remaining: number | null; resets_at: string }>('/invoices/quota');
  },

  /** The official PDF (same design the customer gets), with the reader's language first. */
  async downloadInvoicePdf(id: string, lang: 'en' | 'ar' = 'en'): Promise<ApiResponse<Blob>> {
    const token = await currentToken();
    const businessId = await resolveBusinessId();
    try {
      const res = await fetch(`${API_BASE_URL}/invoices/${id}/pdf?lang=${lang}`, {
        headers: { Authorization: `Bearer ${token}`, ...(businessId ? { 'x-business-id': businessId } : {}) },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        return { success: false, status: res.status, code: json?.code, error: res.status >= 500 ? 'We could not create the PDF right now. Please try again.' : (json?.message || fallbackMessage(res.status)) };
      }
      return { success: true, data: await res.blob() };
    } catch {
      return { success: false, code: 'network', error: fallbackMessage(undefined) };
    }
  },

  /** Tell the backend the owner shared the invoice (adds "delivered" to the timeline). */
  async recordInvoiceShared(id: string, channel: 'whatsapp' | 'email' | 'sms' | 'web' | 'manual') {
    return request<any>(`/invoices/${id}/shared`, { method: 'POST', body: JSON.stringify({ channel }) });
  },

  // --- Expenses ---
  async listExpenses(params: { category?: string; from?: string; to?: string; search?: string; limit?: number; offset?: number } = {}) {
    const q = new URLSearchParams();
    if (params.offset) q.set('offset', String(params.offset));
    if (params.category) q.set('category', params.category);
    if (params.from) q.set('from', params.from);
    if (params.to) q.set('to', params.to);
    if (params.search) q.set('search', params.search);
    if (params.limit) q.set('limit', String(params.limit));
    return request<any>(`/expenses?${q.toString()}`);
  },

  async createExpense(data: {
    description?: string;
    amount: number;
    category: string;
    spentAt?: string;
    currency?: string;
    receiptUrl?: string;
  }) {
    return request<any>('/expenses', { method: 'POST', body: JSON.stringify(data) });
  },

  async updateExpense(id: string, data: any) {
    return request<any>(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },

  async deleteExpense(id: string) {
    return request<any>(`/expenses/${id}`, { method: 'DELETE' });
  },

  async getExpenseReceiptUploadUrl(id: string, fileName: string, contentType: string, fileSizeBytes?: number) {
    return request<{ signedUrl: string; token: string; storagePath: string; expiresInSeconds: number }>(
      `/expenses/${id}/receipt/upload-url`,
      { method: 'POST', body: JSON.stringify({ fileName, contentType, fileSizeBytes }) }
    );
  },

  async completeExpenseReceiptUpload(id: string, storagePath: string) {
    return request<any>(`/expenses/${id}/receipt/complete`, {
      method: 'POST',
      body: JSON.stringify({ storagePath }),
    });
  },

  async getExpenseReceiptUrl(id: string) {
    return request<{ signedUrl: string; storagePath: string; expenseId: string }>(`/expenses/${id}/receipt/url`);
  },

  async deleteExpenseReceipt(id: string) {
    return request<any>(`/expenses/${id}/receipt`, { method: 'DELETE' });
  },

  /** Read a receipt photo into a DRAFT expense. Saves nothing. */
  async scanReceipt(imageBase64: string, contentType: string) {
    return request<{
      isReceipt: boolean;
      confidence: 'high' | 'medium' | 'low';
      draft: { amount: number | null; currency: string; spentAt: string | null; category: string | null; description: string | null };
    }>('/expenses/receipt/scan', { method: 'POST', body: JSON.stringify({ imageBase64, contentType }) });
  },

  async listExpenseCategories() {
    return request<Array<{ category: string; uses: number }>>('/expenses/categories');
  },

  // --- Reports ---
  // All reports are computed by the backend (single source of truth). The web
  // never recomputes financial figures — it only displays these results.
  /** THE Home analytics (same numbers as mobile and Raqimo AI). */
  async getHome(params: { period?: 'today' | 'month' | '30d' | 'quarter' | 'ytd' | 'all'; from?: string; to?: string } = {}) {
    const q = new URLSearchParams();
    if (params.period) q.set('period', params.period);
    if (params.from) q.set('from', params.from);
    if (params.to) q.set('to', params.to);
    const qs = q.toString();
    return request<any>(`/reports/home${qs ? `?${qs}` : ''}`);
  },

  /** @deprecated use getHome — kept for components not yet migrated. */
  async getHomeDashboard(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/home-dashboard${reportQuery(params)}`);
  },

  async getTopProducts(params: ReportParams = {}) {
    return request<any[]>(`/reports/top-products${reportQuery(params)}`);
  },

  async getInsights(limit = 3) {
    return request<{ insights: any[] }>(`/ai/insights?limit=${limit}`);
  },

  /** Plain-language executive summary of the month (grounded in /reports/home). */
  async getAiAudit() {
    return request<{
      source: 'ai' | 'fallback' | 'welcome';
      headline: { en: string; ar: string };
      summary: { en: string; ar: string };
      actions: Array<{ en: string; ar: string }>;
      /** Computed from the numbers by the backend; the text only phrases it. Absent for a welcome. */
      verdict?: import('./ai/verdict').Verdict;
      reasons?: import('./ai/verdict').VerdictReason[];
    }>('/ai/audit');
  },

  async getCollectionSpeed(params: ReportParams = {}) {
    return request<{ paid_invoice_count: number; avg_days: number | null; median_days: number | null; on_time_count: number }>(
      `/reports/collection-speed${reportQuery(params)}`);
  },

  async getReportSummary(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/summary${reportQuery(params)}`);
  },

  async getCashFlow(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/cash-flow${reportQuery(params)}`);
  },

  async getExpensesByCategory(params: ReportParams = {}) {
    return request<any>(`/reports/expenses-by-category${reportQuery(params)}`);
  },

  async getReceivablesAging(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/receivables-aging${reportQuery(params)}`);
  },

  async getTopCustomers(params: ReportParams = {}) {
    return request<any>(`/reports/top-customers${reportQuery(params)}`);
  },

  async getVatSummary(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/vat-summary${reportQuery(params)}`);
  },

  // --- AI Agent ---
  // POST /ai/ask — backend DTO: { question, history?, conversationId? }
  // Response: { type: 'answer', answer, conversationId } | { type: 'proposal', message, proposals, conversationId }
  async sendAiMessage(params: {
    question: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    conversationId?: string;
    locale?: 'ar' | 'en';
  }) {
    return request<any>('/ai/ask', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  // --- Billing ---
  async getBillingPlans() {
    return request<BillingPlan[]>('/billing/plans');
  },
  async getSubscription() {
    return request<{ plan: string; status: string; current_period_end: string | null; cancel_at_period_end: boolean; card_last4?: string | null; card_brand?: string | null }>(
      '/billing/subscription');
  },
  /** Current plan, trial and renewal state (owner/admin). */
  async getBillingAccess() {
    return request<BillingAccess>('/billing/access');
  },
  /** Where a checkout stands after Paymob sends the buyer back. */
  async getCheckoutStatus(merchantOrderId: string) {
    return request<{ merchantOrderId: string; plan: PaidPlanId; amountEgp: number; status: 'pending' | 'paid' | 'failed' }>(
      `/billing/checkout/${encodeURIComponent(merchantOrderId)}`);
  },
  /** Recent subscription payments, paid and failed. */
  async getBillingPayments() {
    return request<BillingPayment[]>('/billing/payments');
  },
  /** Starts a Paymob checkout; the browser is then sent to `checkoutUrl`. */
  async startCheckout(plan: PaidPlanId) {
    return request<{ checkoutUrl: string; merchantOrderId: string; plan: string; amountEgp: number }>(
      '/billing/checkout', { method: 'POST', body: JSON.stringify({ plan }) });
  },
  async cancelSubscription() {
    return request<any>('/billing/cancel', { method: 'POST' });
  },

  /** The chat history list: the caller's conversations, newest activity first. */
  async listAiConversations(q?: string) {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim().slice(0, 80))}` : '';
    return request<{ conversations: AiConversationSummary[] }>(`/ai/conversations${qs}`);
  },
  async getAiConversation(id: string) {
    return request<{ conversationId: string; title: string | null; messages: Array<{ id: string; role: 'user' | 'assistant'; content: string; createdAt: string }> }>(
      `/ai/conversations/${encodeURIComponent(id)}`);
  },
  async renameAiConversation(id: string, title: string) {
    return request<{ id: string; title: string }>(`/ai/conversations/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ title }) });
  },
  async deleteAiConversation(id: string) {
    return request<{ id: string; deleted: boolean }>(`/ai/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  /** Restore the most recent conversation (last 24h) after a reload / on another device. */
  async getLatestAiConversation() {
    return request<{ conversationId: string | null; messages: Array<{ id: string; role: 'user' | 'assistant'; content: string; createdAt: string }> }>(
      '/ai/conversations/latest');
  },

  async confirmAiProposal(proposalId: string) {
    return request<any>(`/ai/confirm/${proposalId}`, { method: 'POST' });
  },

  async rejectAiProposal(proposalId: string) {
    return request<any>(`/ai/reject/${proposalId}`, { method: 'POST' });
  },

  // ── Intelligence Engine ─────────────────────────────────────────────────────
  // (raqimo-backend@feat/raqimo-intelligence-engine). See docs/intelligence-engine-brief.md.

  // --- Invoices: send / share / timeline / pay ---
  /** Flip a draft to sent; returns the shareable /i/:token url. */
  async sendInvoice(id: string) {
    return request<{ url: string; token: string; invoiceNumber: string; total: number; currency: string }>(
      `/invoices/${id}/send`, { method: 'POST' });
  },
  async shareInvoice(id: string) {
    return request<{ url: string; token: string; invoiceNumber: string; total: number; currency: string }>(
      `/invoices/${id}/share`, { method: 'POST' });
  },
  /** Live customer-preview events, newest first. */
  async getInvoiceTimeline(id: string): Promise<ApiResponse<InvoiceTimelineEvent[]>> {
    // The backend returns `{ data: [...] }` without `pagination`, so `send()`
    // doesn't unwrap it — normalise here so callers always get an array.
    const res = await request<InvoiceTimelineEvent[] | { data?: InvoiceTimelineEvent[] }>(`/invoices/${id}/timeline`);
    if (!res.success) return res as ApiResponse<InvoiceTimelineEvent[]>;
    const raw = res.data;
    const data = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
    return { ...res, data };
  },
  /** Record a payment (full or partial; partial schedules the remainder). */
  async payInvoice(id: string, data: {
    amount: number;
    method: 'cash' | 'instapay' | 'mobile_wallet' | 'bank_transfer' | 'card' | 'cheque' | 'other';
    currency?: string; reference?: string; paidAt?: string;
    remainderDueDate?: string; remainderNote?: string; moneyAccountId?: string;
  }) {
    return request<any>(`/invoices/${id}/pay`, { method: 'POST', body: JSON.stringify(data) });
  },

  // --- Installments ---
  async listInstallments(invoiceId?: string) {
    const q = invoiceId ? `?invoiceId=${invoiceId}` : '';
    return request<any[]>(`/installments${q}`);
  },

  // --- Products intelligence ---
  async getProductInsights() {
    return request<ProductInsights>('/products/insights');
  },
  async listProducts(params: { search?: string; limit?: number } = {}) {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.limit) q.set('limit', String(params.limit));
    return request<any>(`/products?${q.toString()}`);
  },
  async createProduct(data: Record<string, any>) {
    return request<any>('/products', { method: 'POST', body: JSON.stringify(data) });
  },
  async updateProduct(id: string, data: Record<string, any>) {
    return request<any>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },
  async deleteProduct(id: string) {
    return request<any>(`/products/${id}`, { method: 'DELETE' });
  },
  /** Bring in sheet rows (owner/admin). Bad rows come back with their row number; the rest go in. */
  async importProducts(rows: Record<string, string | number>[]) {
    return request<{
      created: { row: number; id: string; name: string; label: string | null; styleId: string | null }[];
      failed: { row: number; name: string; code: string; detail?: string }[];
      warnings: { row: number; name: string; code: string; detail?: string }[];
    }>('/products/import', { method: 'POST', body: JSON.stringify({ rows }) });
  },
  /** Pharmacy batches with stock, earliest expiry first. */
  async listBatches(params: { productId?: string; within?: number } = {}) {
    const q = new URLSearchParams();
    if (params.productId) q.set('productId', params.productId);
    if (params.within !== undefined) q.set('within', String(params.within));
    return request<ProductBatch[]>(`/products/batches?${q.toString()}`);
  },
  async receiveBatches(items: { productId: string; qty: number; expiry: string; batchNo?: string; cost?: number; note?: string }[]) {
    return request<{ product_id: string; batch_id: string; qty: number; expiry: string }[]>('/products/batches/receive', { method: 'POST', body: JSON.stringify({ items }) });
  },
  async writeOffBatch(batchId: string, body: { qty?: number; note?: string } = {}) {
    return request<{ batch_id: string; written_off: number; left: number }>(`/products/batches/${batchId}/write-off`, { method: 'POST', body: JSON.stringify(body) });
  },
  async productImageUploadUrl(id: string, contentType: string, fileSizeBytes: number) {
    return request<{ signedUrl: string; storagePath: string }>(`/products/${id}/image/upload-url`, { method: 'POST', body: JSON.stringify({ contentType, fileSizeBytes }) });
  },
  async productImageComplete(id: string, storagePath: string) {
    return request<any>(`/products/${id}/image/complete`, { method: 'POST', body: JSON.stringify({ storagePath }) });
  },
  /** Copy a photo that lives on another website into Raqimo's storage, for every product carrying that link. */
  async productImageFromLink(url: string) {
    return request<{ image_url: string; products: number }>('/products/images/from-link', { method: 'POST', body: JSON.stringify({ url }) });
  },
  async removeProductImage(id: string) {
    return request<any>(`/products/${id}/image`, { method: 'DELETE' });
  },
  /** Sizes/colours of a style (owner/admin). Each becomes its own product with its own barcode and stock. */
  async createVariants(id: string, variants: { label: string; sku?: string; unitPrice?: number; openingStock?: number }[]) {
    return request<any>(`/products/${id}/variants`, { method: 'POST', body: JSON.stringify({ variants }) });
  },

  // --- CFO reports ---
  /** Ranked problems for the period, products with profit, and the 90-day cash view. */
  async getDecisions(period: string) {
    return request<DecisionsReport>(`/reports/decisions?period=${period}`);
  },
  async getCashFlowForecast(days = 90) {
    return request<{ expected_total: number; overdue_amount: number; from_installments: number; from_open_invoices: number }>(
      `/reports/cash-flow-forecast?days=${days}`);
  },
  async getBurnRate() {
    return request<{
      period: { from: string; to: string }; currency: string;
      monthly_revenue: number; monthly_expenses: number; monthly_net: number;
      burning: boolean; monthly_burn: number; runway_months: number | null; expected_inflow_90d: number;
    }>('/reports/burn-rate');
  },
  async getFiscalSettings() {
    return request<{ business_id: string; fiscal_year_start_month: number; monthly_budget: number | null; currency: string }>(
      '/reports/fiscal-settings');
  },
  async updateFiscalSettings(data: { fiscalYearStartMonth?: number; monthlyBudget?: number | null; currency?: string }) {
    return request<any>('/reports/fiscal-settings', { method: 'PUT', body: JSON.stringify(data) });
  },

  // --- Workspace context + attendance ---
  async workspaceContext() {
    return request<{
      business: {
        id: string; name: string | null; type: string | null; currency: string; onboarded: boolean;
        /** False once the type is chosen (one kind of business per account). */
        canSwitchType?: boolean;
        geofence: { lat: number; lng: number; radiusM: number } | null;
      };
      me: { userId: string; role: string; displayName: string | null; isEmployee: boolean; platformOwner?: boolean };
      /** Modules switched on for the business (before role limits). */
      enabledModules: string[];
      /** Enabled modules this role may open. */
      modules: Array<{ key: string; canWrite: boolean }>;
      /** Effective plan and the modules it includes (one source: backend plan-entitlements.ts). */
      plan?: string | null;
      planModules?: string[] | null;
    }>('/workspace/context');
  },
  /** Today's counts for the caller; a key is present only when the role may open that module. */
  async workspaceToday() {
    return request<{
      myOpenTasks: number; myOverdueTasks: number;
      activeDeliveries?: number; openDeals?: number; followUpsDue?: number;
      ordersToFulfil?: number; lowStock?: number; pendingLeave?: number;
    }>('/workspace/today');
  },
  // --- Proposals (quotations). Subtotal/total are computed by Postgres. ---
  async listProposals(params: { status?: string; customerId?: string; q?: string; page?: number; limit?: number } = {}) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
    const qs = q.toString();
    // This endpoint answers { items, total, page, limit } instead of { data, pagination }.
    const r = await request<{ items: Proposal[]; total: number; page: number; limit: number }>(`/proposals${qs ? `?${qs}` : ''}`);
    if (!r.success) return { ...r, data: undefined } as ApiResponse<Proposal[]>;
    const body = r.data;
    const limit = body?.limit ?? params.limit ?? 20;
    return {
      ...r,
      data: body?.items ?? [],
      pagination: { total: body?.total ?? 0, limit, offset: ((body?.page ?? 1) - 1) * limit },
    } as ApiResponse<Proposal[]>;
  },
  async getProposal(id: string) {
    return request<Proposal>(`/proposals/${encodeURIComponent(id)}`);
  },
  async createProposal(body: ProposalInput) {
    return request<Proposal>('/proposals', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateProposal(id: string, body: Partial<ProposalInput>) {
    return request<Proposal>(`/proposals/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  /** draft → sent; sent → accepted | rejected; accepted → converted (creates the invoice). */
  async proposalAction(id: string, action: 'send' | 'accept' | 'reject') {
    return request<Proposal>(`/proposals/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
  },
  async convertProposal(id: string) {
    return request<{ proposal: Proposal; invoice: { id: string; invoice_number?: string } }>(
      `/proposals/${encodeURIComponent(id)}/convert`, { method: 'POST' });
  },
  async deleteProposal(id: string) {
    return request<unknown>(`/proposals/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  /** Stock-tracked products at or below their reorder point, lowest first. */
  async lowStock() {
    return request<Array<{ id: string; name: string; sku: string | null; stock_qty: number; low_stock_threshold: number | null; unit_price: number }>>(
      '/commerce/stock/low');
  },
  async updateWorkspaceProfile(patch: { geofenceLat?: number; geofenceLng?: number; geofenceRadiusM?: number }) {
    return request<any>('/workspace/profile', { method: 'PATCH', body: JSON.stringify(patch) });
  },
  async attendanceToday() {
    return request<any>('/hr/attendance/today');
  },
  async clockIn(body: { mode: 'onsite' | 'remote'; lat?: number; lng?: number }) {
    return request<any>('/hr/attendance/clock-in', { method: 'POST', body: JSON.stringify(body) });
  },
  async startBreak(kind: 'lunch' | 'prayer' | 'short' | 'other') {
    return request<any>('/hr/attendance/break', { method: 'POST', body: JSON.stringify({ kind }) });
  },
  async attendancePing() {
    return request<{ counted: boolean }>('/hr/attendance/ping', { method: 'POST' });
  },
  async logAway(kind: 'lunch' | 'prayer' | 'short' | 'other') {
    return request<any>('/hr/attendance/away', { method: 'POST', body: JSON.stringify({ kind }) });
  },
  async endBreak() {
    return request<any>('/hr/attendance/break/end', { method: 'POST' });
  },
  async clockOut() {
    return request<any>('/hr/attendance/clock-out', { method: 'POST' });
  },
  async teamLocations() {
    return request<Array<{ userId: string; name: string | null; role: string | null; lat: number; lng: number; withinGeofence: boolean | null; clockInAt: string; clockOutAt: string | null }>>('/hr/team-locations');
  },

  async createTeamEmployee(body: { email: string; displayName: string; jobTitle?: string; role: string }) {
    return request<{ userId: string; role: string; accountCreated: boolean; credentialsSent: boolean; alreadyMember: boolean; message?: string }>(
      '/team/employees', { method: 'POST', body: JSON.stringify(body) });
  },
  async updateTeamMemberProfile(userId: string, body: { displayName?: string; jobTitle?: string }) {
    return request<any>(`/team/${userId}/profile`, { method: 'PATCH', body: JSON.stringify(body) });
  },

  // --- Notifications inbox ---
  async listNotifications() {
    return request<{
      data: Array<{ id: string; type: string; title_en: string; title_ar: string; body_en: string; body_ar: string; data: any; read_at: string | null; created_at: string }>;
      unread: number;
    }>('/notifications');
  },
  async markNotificationRead(id: string) {
    return request<any>(`/notifications/${id}/read`, { method: 'PATCH' });
  },
  async markAllNotificationsRead() {
    return request<any>('/notifications/read-all', { method: 'PATCH' });
  },
  async getAccountHealth() {
    return request<{ percent: number; completed: number; total: number; missing: Array<{ key: string; done?: boolean; labelEn: string; labelAr: string }> }>(
      '/notifications/account-health');
  },
  /** A test push to this person's own devices, with what happened on each. */
  async sendTestNotification() {
    return request<{ configured: boolean; devices: Array<{ platform: string; lastSeenAt: string; result: "sent" | "removed" | "failed" }> }>('/notifications/test', { method: 'POST' });
  },
  /** Register this browser's FCM push token. */
  async registerNotificationToken(fcmToken: string) {
    return request<any>('/notifications/token', { method: 'POST', body: JSON.stringify({ fcmToken, platform: 'web' }) });
  },

  // --- Notifications ---
  /** Best-effort de-registration of this device's push token on sign-out. */
  async deleteNotificationToken(token: string) {
    return request<any>('/notifications/token', {
      method: 'DELETE',
      body: JSON.stringify({ fcmToken: token }),
    });
  },
};

export const api = raqimoApi;

// ── Billing (subscription) ──────────────────────────────────────────────────
export type PaidPlanId = 'starter' | 'pro' | 'business';
export interface BillingPlan {
  id: PaidPlanId; nameEn: string; nameAr: string; priceEgp: number; amountCents: number;
  invoiceLimit: number | null; teamMembersLimit: number | null;
  featuresEn: string[]; featuresAr: string[]; cardPaymentsAvailable: boolean;
}
export interface BillingAccess {
  plan: string; displayPlan: string; status: string; isTrial: boolean; isActive: boolean;
  trialEndsAt: string | null; trialDaysLeft: number | null; periodEnd: string | null;
  cancelAtPeriodEnd: boolean; card: { last4: string; brand: string | null } | null;
  /** What the plan includes — the same source as /invoices/quota and /workspace/context. */
  availableModules?: string[];
  limitations?: { invoiceLimit: number | null; teamMembersLimit: number | null };
}
export interface BillingPayment {
  id: string; reference: string | null; plan: PaidPlanId | null; planNameEn: string | null; planNameAr: string | null;
  amountEgp: number; currency: string; status: 'success' | 'failed' | 'refunded'; createdAt: string;
}

/**
 * Settings → REST API tester: one GET against the Raqimo API with the signed-in
 * user's session, returning the raw status, timing and body (no unwrapping).
 * Read-only on purpose: the tester never sends writes.
 */
export async function rawApiGet(path: string): Promise<{ status: number; ms: number; body: unknown }> {
  if (!/^\/[A-Za-z0-9\-_/.?=&%,:]*$/.test(path) || path.includes('//')) throw new Error('Enter an API path that starts with /, e.g. /customers?limit=5');
  const [token, businessId] = await Promise.all([currentToken(), resolveBusinessId()]);
  const t0 = performance.now();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { ...(businessId ? { 'x-business-id': businessId } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const text = await res.text();
  let body: unknown = text;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, ms: Math.round(performance.now() - t0), body };
}

export interface AiConversationSummary { id: string; title: string; createdAt: string; updatedAt: string }
