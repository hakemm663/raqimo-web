import { apiRequest, ApiResponse } from "../../lib/api";

// Real Sales & CRM data from the Raqimo backend. Leads and contacts are the
// business's customers (lifecycle_stage), so a lead that buys is the same
// record that invoices and payments use.

export type Lifecycle = "lead" | "prospect" | "customer" | "inactive";
export type LeadStatus = "new" | "contacted" | "qualified" | "unqualified";
export type DealStage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ActivityKind = "call" | "meeting" | "note" | "email" | "whatsapp" | "follow_up";

export interface Contact {
  id: string; code: string; name: string; phone: string | null; email: string | null; company: string | null;
  company_id: string | null; company_ref: { id: string; name: string } | null; job_title: string | null;
  lifecycle_stage: Lifecycle; lead_status: LeadStatus | null; source: string | null; owner_user_id: string | null;
  estimated_value: number | null; last_contacted_at: string | null; converted_at: string | null; notes: string | null;
  tags: string[]; address: string | null; created_at: string;
  total_invoiced?: number; total_paid?: number; outstanding_balance?: number; open_invoices?: number; overdue_invoices?: number;
}
export interface Company {
  id: string; name: string; industry: string | null; website: string | null; phone: string | null; email: string | null;
  city: string | null; notes: string | null; owner_user_id: string | null; created_at: string;
  contacts_count?: number; open_deals?: number; open_value?: number; won_value?: number;
}
/** What the deal-won automation did (POST /crm/deals/:id/stage → automation). */
export interface WonAutomation { projectId?: string | null; projectCreated?: boolean; tasksCreated?: number; fallbacks?: number; skipped?: boolean | string }

/** Toast text for a won deal: the automation's real result, else the old "create the invoice" hint. */
export function wonMessage(a: WonAutomation | null | undefined, t: (en: string, ar: string) => string): string {
  if (a && (a.projectCreated || (a.tasksCreated ?? 0) > 0)) {
    const n = a.tasksCreated ?? 0;
    return t(`Won! Project started, ${n} task${n === 1 ? "" : "s"} assigned to your team.`, `تم الفوز! بدأ المشروع ووُزّعت ${n} مهمة على فريقك.`);
  }
  return t("Won! 🎉 Create the invoice to get paid.", "تم الفوز! أنشئ الفاتورة لتحصيل المبلغ.");
}

export interface Deal {
  id: string; title: string; customer_id: string | null; company_id: string | null; value: number; currency_code: string;
  stage: DealStage; probability: number; expected_close: string | null; source: string | null; owner_user_id: string | null;
  invoice_id: string | null; lost_reason: string | null; won_at: string | null; created_at: string; updated_at: string;
  customer: { id: string; name: string; phone: string | null; email: string | null; lifecycle_stage: Lifecycle } | null;
  company: { id: string; name: string } | null;
}
export interface ActivityRow {
  id: string; kind: ActivityKind; title: string; body: string | null; due_at: string | null; done_at: string | null;
  customer_id: string | null; deal_id: string | null; company_id: string | null; assignee_user_id: string | null; created_at: string;
  customer: { id: string; name: string; phone: string | null; lifecycle_stage: Lifecycle } | null;
  deal: { id: string; title: string; stage: DealStage } | null;
  company: { id: string; name: string } | null;
}
export interface CompanyDetail extends Company {
  contacts: Pick<Contact, "id" | "name" | "phone" | "email" | "job_title" | "lifecycle_stage" | "lead_status" | "last_contacted_at">[];
  deals: Pick<Deal, "id" | "title" | "value" | "currency_code" | "stage" | "probability" | "expected_close" | "won_at" | "invoice_id">[];
  activities: Pick<ActivityRow, "id" | "kind" | "title" | "body" | "due_at" | "done_at" | "customer_id">[];
}
export interface CrmOverview {
  leads: { open: number; new: number; contacted: number; qualified: number; unqualified: number; addedThisMonth: number; convertedThisMonth: number; uncontacted: number };
  conversionRate: number | null;
  sources: { source: string; leads: number; converted: number; wonValue: number }[];
  pipeline: { openCount: number; openValue: number; weighted: number; wonThisMonth: number; wonValueThisMonth: number; lostThisMonth: number;
    winRate: number | null; closingThisMonth: number; overdueClose: number; stale: number };
  stages: { stage: DealStage; count: number; value: number }[];
  followUps: { overdue: number; today: number; next7: number; doneThisMonth: number };
  topDeals: { id: string; title: string; value: number; currency_code: string; stage: DealStage; probability: number; expected_close: string | null; customer_name: string | null }[];
  asOf: string;
}
export interface Member { userId: string; role: string; name: string | null; email: string | null }
export interface Statement {
  totals: { invoiced: number; collected: number; outstanding: number; invoice_count: number; overdue_count: number };
  invoices: { id: string; invoice_number: string; issue_date: string; due_date: string; status: string; total: number; amount_paid: number; balance_due: number; currency: string }[];
}

export type ContactInput = Partial<{
  name: string; phone: string; email: string; company: string; companyId: string | null; jobTitle: string; source: string;
  lifecycleStage: Lifecycle; leadStatus: LeadStatus; estimatedValue: number | null; ownerUserId: string | null; notes: string; address: string; tags: string[];
}>;
export type DealInput = Partial<{
  title: string; customerId: string | null; companyId: string | null; value: number; probability: number; expectedClose: string | null;
  source: string; ownerUserId: string | null; lostReason: string;
}>;
export type ActivityInput = Partial<{
  title: string; kind: ActivityKind; body: string; customerId: string | null; dealId: string | null; companyId: string | null;
  dueAt: string | null; assigneeUserId: string | null; logged: boolean; done: boolean;
}>;
export type CompanyInput = Partial<{ name: string; industry: string; website: string; phone: string; email: string; city: string; notes: string; ownerUserId: string | null }>;

interface Page<T> { data: T[]; total: number }
function page<T>(res: ApiResponse<any>): Page<T> {
  if (!res.success) throw new Error(res.error || "Could not load data.");
  const d = res.data;
  const data: T[] = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  return { data, total: Number(d?.pagination?.total ?? data.length) };
}
async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const res = await p;
  if (!res.success) throw new Error(res.error || "Something went wrong. Please try again.");
  return res.data as T;
}
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const qs = (o: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const crmApi = {
  overview: () => ok(apiRequest<CrmOverview>("/crm/overview")),
  members: async () => { const r = await apiRequest<any>("/team"); return r.success && Array.isArray(r.data) ? r.data.map((m: any): Member => ({ ...m, name: m.fullName || m.name })) : []; },

  contacts: async (q: { stages?: string; stage?: Lifecycle; leadStatus?: LeadStatus; source?: string; companyId?: string; ownerUserId?: string; search?: string; sort?: "name" | "recent" | "value"; limit?: number; offset?: number }) =>
    page<Contact>(await apiRequest(`/customers${qs({ limit: 100, ...q })}`)),
  contact: (id: string) => ok(apiRequest<Contact>(`/customers/${id}`)),
  statement: (id: string) => ok(apiRequest<Statement>(`/customers/${id}/statement`)),
  createContact: (body: ContactInput & { name: string }) => ok(apiRequest<Contact>("/customers", json("POST", body))),
  updateContact: (id: string, body: ContactInput) => ok(apiRequest<Contact>(`/customers/${id}`, json("PATCH", body))),
  removeContact: (id: string) => ok(apiRequest<unknown>(`/customers/${id}`, json("DELETE"))),
  convertLead: (id: string, body: { companyName?: string; dealTitle?: string; dealValue?: number; expectedClose?: string }) =>
    ok(apiRequest<{ customerId: string; companyId: string | null; dealId: string | null }>(`/crm/leads/${id}/convert`, json("POST", body))),

  companies: async (q: { search?: string; industry?: string } = {}) => page<Company>(await apiRequest(`/crm/companies${qs({ limit: 100, ...q })}`)),
  company: (id: string) => ok(apiRequest<CompanyDetail>(`/crm/companies/${id}`)),
  createCompany: (body: CompanyInput & { name: string }) => ok(apiRequest<Company>("/crm/companies", json("POST", body))),
  updateCompany: (id: string, body: CompanyInput) => ok(apiRequest<Company>(`/crm/companies/${id}`, json("PATCH", body))),
  removeCompany: (id: string) => ok(apiRequest<unknown>(`/crm/companies/${id}`, json("DELETE"))),

  deals: async (q: { stage?: DealStage; status?: "open" | "closed"; customerId?: string; companyId?: string; ownerUserId?: string; search?: string } = {}) =>
    page<Deal>(await apiRequest(`/crm/deals${qs({ limit: 100, ...q })}`)),
  createDeal: (body: DealInput & { title: string }) => ok(apiRequest<Deal>("/crm/deals", json("POST", body))),
  updateDeal: (id: string, body: DealInput) => ok(apiRequest<Deal>(`/crm/deals/${id}`, json("PATCH", body))),
  /** Moving to "won" also starts the onboarding automation (project + assigned tasks) on newer backends. */
  moveDeal: (id: string, stage: DealStage, lostReason?: string) => ok(apiRequest<Deal & { automation?: WonAutomation | null }>(`/crm/deals/${id}/stage`, json("POST", { stage, lostReason }))),
  invoiceDeal: (id: string, body: { dueDate?: string; status?: "draft" | "sent" } = {}) =>
    ok(apiRequest<{ invoice: { id: string; invoice_number: string } }>(`/crm/deals/${id}/invoice`, json("POST", body))),
  removeDeal: (id: string) => ok(apiRequest<unknown>(`/crm/deals/${id}`, json("DELETE"))),

  activities: async (q: { state?: "open" | "done" | "overdue" | "today" | "upcoming" | "all"; kind?: ActivityKind; customerId?: string; dealId?: string; companyId?: string; assignee?: "me"; search?: string; limit?: number } = {}) =>
    page<ActivityRow>(await apiRequest(`/crm/activities${qs({ limit: 100, ...q })}`)),
  createActivity: (body: ActivityInput & { title: string }) => ok(apiRequest<ActivityRow>("/crm/activities", json("POST", body))),
  updateActivity: (id: string, body: ActivityInput) => ok(apiRequest<ActivityRow>(`/crm/activities/${id}`, json("PATCH", body))),
  removeActivity: (id: string) => ok(apiRequest<unknown>(`/crm/activities/${id}`, json("DELETE"))),
};
