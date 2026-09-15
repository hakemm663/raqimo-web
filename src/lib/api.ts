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
      cachedBusinessId = id;
      localStorage.setItem('raqimo_business_id', id);
      businessIdListeners.forEach(cb => cb(id));
      businessIdListeners = [];
    } else {
      console.warn('[raqimoApi] resolveBusinessId: /businesses returned no business records');
    }
    return id;
  }

  console.error('[raqimoApi] resolveBusinessId: could not resolve after 3 attempts — data will not load');
  return null;
}

/** Clear the cached business ID (call on sign-out). */
export function clearBusinessIdCache() {
  cachedBusinessId = null;
  localStorage.removeItem('raqimo_business_id');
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
  // --- Businesses ---
  async updateBusiness(id: string, data: Record<string, any>) {
    return request<any>(`/businesses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getBusiness(id: string) {
    return request<any>(`/businesses/${id}`);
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
    items: Array<{ description: string; descriptionAr?: string; quantity: number; unitPrice: number }>;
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
};

export const api = raqimoApi;
