/**
 * Raqimo REST API Client
 * The ONLY link between the web UI and the Raqimo backend. The web has no
 * backend of its own — it shares raqimo-backend (and therefore the same
 * database) with the mobile app, so both stay in sync.
 *
 * Base URL: VITE_API_URL (defaults to the local backend on :3001).
 * Auth: the live Supabase session's access token.
 * Tenant: the active business id, resolved once from GET /businesses.
 */
import { supabase } from './supabase';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3001/api/v1';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  /** HTTP status on failure (used to distinguish e.g. 404 from 401/500). */
  status?: number;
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

    const token = await currentToken();
    if (!token) {
      console.warn(`[raqimoApi] resolveBusinessId attempt ${attempt + 1}: no token yet`);
      continue;
    }

    const res = await fetch(`${API_BASE_URL}/businesses`, {
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);

    if (!res) { console.warn(`[raqimoApi] resolveBusinessId attempt ${attempt + 1}: network error`); continue; }
    if (!res.ok) { console.warn(`[raqimoApi] resolveBusinessId attempt ${attempt + 1}: HTTP ${res.status}`); continue; }

    const list = await res.json().catch(() => []);
    const first = Array.isArray(list) ? list[0] : list?.data?.[0];
    const id: string | null = first?.id ?? null;

    if (id) {
      console.log(`[raqimoApi] business resolved: ${id} (${first?.name || ''})`);
      primeBusinessId(id);
    } else {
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

  const authHeader = { Authorization: `Bearer ${token}` };

  // 1. List existing businesses for this account.
  const listRes = await fetch(`${API_BASE_URL}/businesses`, { headers: authHeader }).catch(() => null);
  if (!listRes) return { id: null, created: false, error: 'Network error reaching the server.' };
  if (!listRes.ok) return { id: null, created: false, error: `Server returned ${listRes.status}.` };

  const list = await listRes.json().catch(() => []);
  const arr: any[] = Array.isArray(list) ? list : list?.data ?? [];
  if (arr[0]?.id) {
    primeBusinessId(arr[0].id);
    return { id: arr[0].id, created: false };
  }

  // 2. None yet → create one from the signup metadata.
  if (!fallback.name) {
    return { id: null, created: false, error: 'No business found and no name available to create one.' };
  }
  const createRes = await fetch(`${API_BASE_URL}/businesses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader },
    body: JSON.stringify({ name: fallback.name, ...(fallback.ownerName ? { ownerName: fallback.ownerName } : {}) }),
  }).catch(() => null);
  if (!createRes) return { id: null, created: false, error: 'Network error creating your business.' };
  if (!createRes.ok) {
    const body = await createRes.json().catch(() => null);
    const msg = (body && (body.message || body.error)) || `Server returned ${createRes.status}.`;
    return { id: null, created: false, error: Array.isArray(msg) ? msg.join(', ') : String(msg) };
  }
  const created = await createRes.json().catch(() => null);
  const id: string | null = created?.id ?? created?.data?.id ?? null;
  if (id) {
    primeBusinessId(id);
    return { id, created: true };
  }
  return { id: null, created: false, error: 'Business created but no id was returned.' };
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = await currentToken();
  const businessId = await resolveBusinessId();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(businessId ? { 'x-business-id': businessId } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  } catch (e) {
    return { success: false, error: `Network error: ${(e as Error).message}` };
  }

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    const message = (json && (json.message || json.error)) || `HTTP ${response.status}`;
    const errStr = Array.isArray(message) ? message.join(', ') : String(message);
    console.warn(`[raqimoApi] ${options.method || 'GET'} ${endpoint} → ${response.status}: ${errStr}`);
    return { success: false, error: errStr };
  }

  // Backend may return { data: [...], pagination: {...} } or raw data.
  // Strip the pagination wrapper so callers always get the data array/object.
  return { success: true, data: (json?.data ?? json) as T };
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
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  } catch (e) {
    return { success: false, error: `Network error: ${(e as Error).message}` };
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (json && (json.message || json.error)) || `HTTP ${response.status}`;
    const errStr = Array.isArray(message) ? message.join(', ') : String(message);
    return { success: false, error: errStr, status: response.status } as ApiResponse<T>;
  }
  return { success: true, data: (json?.data ?? json) as T };
}

/** Seed the active business id from outside this module (e.g. after GET /me). */
export function setActiveBusinessId(id: string) {
  primeBusinessId(id);
}

/** Build a `?from=&to=&limit=` query string for report endpoints (omits blanks). */
function reportQuery(params: { from?: string; to?: string; limit?: number }): string {
  const q = new URLSearchParams();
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

  async recordInvoicePayment(invoiceId: string, payment: {
    amount: number;
    paymentMethod?: string;
    reference?: string;
    currency?: string;
    paidAt?: string;
  }) {
    // The backend rejects unknown fields (forbidNonWhitelisted). Its
    // CreatePaymentDto is { invoiceId, amount, currency?, method?, reference?,
    // paidAt? } — so map paymentMethod → method and send nothing extra.
    const body: Record<string, any> = { invoiceId, amount: payment.amount };
    if (payment.paymentMethod) body.method = payment.paymentMethod;
    if (payment.reference) body.reference = payment.reference;
    if (payment.currency) body.currency = payment.currency;
    if (payment.paidAt) body.paidAt = payment.paidAt;
    return request<any>('/payments', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  // --- Expenses ---
  async listExpenses(params: { category?: string; from?: string; to?: string; search?: string; limit?: number } = {}) {
    const q = new URLSearchParams();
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

  // --- Reports ---
  // All reports are computed by the backend (single source of truth). The web
  // never recomputes financial figures — it only displays these results.
  async getHomeDashboard(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/home-dashboard${reportQuery(params)}`);
  },

  async getReportSummary(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/summary${reportQuery(params)}`);
  },

  async getCashFlow(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/cash-flow${reportQuery(params)}`);
  },

  async getExpensesByCategory(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/expenses-by-category${reportQuery(params)}`);
  },

  async getReceivablesAging(params: { from?: string; to?: string } = {}) {
    return request<any>(`/reports/receivables-aging${reportQuery(params)}`);
  },

  async getTopCustomers(params: { from?: string; to?: string; limit?: number } = {}) {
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
  }) {
    return request<any>('/ai/ask', {
      method: 'POST',
      body: JSON.stringify(params),
    });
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
  async getInvoiceTimeline(id: string) {
    return request<Array<{ id: string; type: string; channel?: string; meta?: any; created_at: string }>>(
      `/invoices/${id}/timeline`);
  },
  /** Record a payment (full or partial; partial schedules the remainder). */
  async payInvoice(id: string, data: {
    amount: number;
    method: 'cash' | 'instapay' | 'mobile_wallet' | 'bank_transfer' | 'card' | 'cheque' | 'other';
    currency?: string; reference?: string; paidAt?: string;
    remainderDueDate?: string; remainderNote?: string;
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
    return request<{
      totals: { products: number; sold: number; revenue: number };
      bestSellers: any[]; marginLeaders: any[]; slowMovers: any[]; missingCost: any[];
    }>('/products/insights');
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

  // --- CFO reports ---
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
  /** Register this browser's FCM push token. */
  async registerNotificationToken(fcmToken: string) {
    return request<any>('/notifications/token', { method: 'POST', body: JSON.stringify({ fcmToken, platform: 'web' }) });
  },

  // --- Notifications ---
  /** Best-effort de-registration of this device's push token on sign-out. */
  async deleteNotificationToken(token?: string) {
    return request<any>('/notifications/token', {
      method: 'DELETE',
      ...(token ? { body: JSON.stringify({ fcmToken: token }) } : {}),
    });
  },
};

export const api = raqimoApi;
