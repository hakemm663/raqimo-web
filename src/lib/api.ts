/**
 * Raqimo REST API Client
 * The ONLY link between the web UI and the Raqimo backend. The web has no
 * backend of its own — it shares raqimo-backend (and therefore the same
 * database) with the mobile app, so both stay in sync.
 *
 * Base URL: VITE_API_URL (defaults to the local backend on :3001).
 * Auth: the live Supabase session's access token.
 * Tenant: the active business id, resolved once from GET /businesses.
 * The backend returns raw JSON; request() wraps it in {success,data} for the UI.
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

async function currentToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || '';
}

/** Resolve (and cache) the active business id from the backend. */
export async function resolveBusinessId(): Promise<string | null> {
  if (cachedBusinessId) return cachedBusinessId;
  const stored = localStorage.getItem('raqimo_business_id');
  if (stored) { cachedBusinessId = stored; return stored; }

  const token = await currentToken();
  if (!token) return null;
  const res = await fetch(`${API_BASE_URL}/businesses`, {
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res || !res.ok) return null;
  const list = await res.json().catch(() => []);
  const first = Array.isArray(list) ? list[0] : list?.data?.[0];
  const id = first?.id ?? null;
  if (id) { cachedBusinessId = id; localStorage.setItem('raqimo_business_id', id); }
  return id;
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
    return { success: false, error: `Network error reaching the API. ${(e as Error).message}` };
  }

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    const message = (json && (json.message || json.error)) || `HTTP Error ${response.status}`;
    return { success: false, error: Array.isArray(message) ? message.join(', ') : String(message) };
  }

  // Backend returns raw data; wrap it in the envelope the UI expects.
  return { success: true, data: (json?.data ?? json) as T };
}

export const raqimoApi = {
  // --- Customers ---
  async listCustomers(params: { search?: string; isArchived?: boolean; page?: number; limit?: number } = {}) {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.isArchived !== undefined) query.set('isArchived', String(params.isArchived));
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<any>(`/customers?${query.toString()}`);
  },

  async createCustomer(data: { name: string; nameAr?: string; phone?: string; email?: string; company?: string; notes?: string }) {
    return request<any>('/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateCustomer(id: string, data: any) {
    return request<any>(`/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async archiveCustomer(id: string) {
    return request<any>(`/customers/${id}`, {
      method: 'DELETE',
    });
  },

  // --- Invoices ---
  async listInvoices(params: { status?: string; customerId?: string; search?: string; page?: number; limit?: number } = {}) {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.customerId) query.set('customerId', params.customerId);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<any>(`/invoices?${query.toString()}`);
  },

  async getInvoiceById(id: string) {
    return request<any>(`/invoices/${id}`);
  },

  async createInvoice(data: {
    customerId: string;
    dueDate: string;
    items: Array<{ description: string; quantity: number; unitPrice: number; discount?: number }>;
    discount?: number;
    vatRate?: number;
    notes?: string;
  }) {
    return request<any>('/invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async recordInvoicePayment(invoiceId: string, payment: {
    amount: number;
    paymentMethod: string;
    reference?: string;
    notes?: string;
  }) {
    return request<any>(`/invoices/${invoiceId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payment),
    });
  },

  // --- Expenses ---
  async listExpenses(params: { category?: string; startDate?: string; endDate?: string; search?: string } = {}) {
    const query = new URLSearchParams();
    if (params.category) query.set('category', params.category);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.search) query.set('search', params.search);
    return request<any>(`/expenses?${query.toString()}`);
  },

  async createExpense(data: {
    title: string;
    amount: number;
    category: string;
    expenseDate?: string;
    paymentMethod?: string;
    notes?: string;
  }) {
    return request<any>('/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getExpenseAnalytics() {
    return request<any>('/expenses/analytics/summary');
  },

  async archiveExpense(id: string) {
    return request<any>(`/expenses/${id}`, {
      method: 'DELETE',
    });
  },

  async getExpenseReceiptUploadUrl(id: string, fileName: string, contentType: string, fileSizeBytes?: number) {
    return request<{ signedUrl: string; token: string; storagePath: string; expiresInSeconds: number }>(
      `/expenses/${id}/receipt/upload-url`,
      {
        method: 'POST',
        body: JSON.stringify({ fileName, contentType, fileSizeBytes }),
      }
    );
  },

  async completeExpenseReceiptUpload(id: string, storagePath: string) {
    return request<any>(`/expenses/${id}/receipt/complete`, {
      method: 'POST',
      body: JSON.stringify({ storagePath }),
    });
  },

  async getExpenseReceiptUrl(id: string) {
    return request<{ signedUrl: string; storagePath: string; expenseId: string }>(
      `/expenses/${id}/receipt/url`
    );
  },

  async deleteExpenseReceipt(id: string) {
    return request<any>(`/expenses/${id}/receipt`, {
      method: 'DELETE',
    });
  },

  // --- Analytics ---
  async getBusinessSummary() {
    return request<any>('/analytics/summary');
  },

  // --- AI Agent ---
  async sendAiMessage(params: {
    message: string;
    history?: Array<{ role: string; content: string }>;
    language?: 'ar' | 'en';
    isVoiceInput?: boolean;
    confirmedAction?: { toolName: string; toolArguments: any };
  }) {
    return request<any>('/ai/agent', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async executeAiTool(toolName: string, toolArguments: any) {
    return request<any>('/ai/tools/execute', {
      method: 'POST',
      body: JSON.stringify({ toolName, toolArguments }),
    });
  },

  // --- Notifications ---
  async listNotifications() {
    return request<any[]>('/notifications');
  },

  async markNotificationAsRead(id: string) {
    return request<any>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },
};

export const api = raqimoApi;
