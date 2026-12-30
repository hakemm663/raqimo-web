import { apiRequest, ApiResponse } from "../../lib/api";

// Raqimo AI — the Python agent behind the NestJS gateway. The agent reads the
// business through the API as the signed-in person and only *prepares*
// actions; nothing changes until the person confirms (POST /ai/confirm/:id).

export interface AgentProposal { id: string; tool: string; arguments: Record<string, unknown>; summary: string; problems: string[] }
export type AgentReply =
  | { type: "answer"; answer: string; conversationId: string; sources?: string[] }
  | { type: "proposal"; message: string; proposals: AgentProposal[]; conversationId: string; sources?: string[] };

export interface AgentHub {
  connected: boolean;
  plan: string;
  role: string | null;
  allowance: { limit: number; usedToday: number; remainingToday: number };
  month: { totalUsd: number; questions: number; inputTokens: number; outputTokens: number } | null;
  actionsThisMonth: { executed: number; rejected: number; failed: number; pending: number };
  allowedActions: string[];
  recent: { id: string; tool: string; status: string; createdAt: string; executedAt: string | null }[];
}

export interface AgentHistoryItem {
  id: string; tool: string; status: string; arguments: Record<string, unknown> | null;
  createdAt: string; executedAt: string | null; expiresAt: string | null;
}

export function historyPath(status?: string, limit = 50, tool?: string) {
  const q = new URLSearchParams({ limit: String(limit) });
  if (status) q.set("status", status);
  if (tool) q.set("tool", tool);
  return `/ai/history?${q.toString()}`;
}

/** An API failure that keeps the HTTP status (so callers can tell 400/403/404 apart). */
export class AgentApiError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) { super(message); this.name = "AgentApiError"; }
}

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new AgentApiError(r.error || "Raqimo AI is busy right now. Try again in a moment.", r.status, r.code);
  return r.data as T;
}
const post = (body?: unknown): RequestInit => ({ method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const agentApi = {
  hub: () => ok(apiRequest<AgentHub>("/ai/hub")),
  ask: (question: string, conversationId?: string) => ok(apiRequest<AgentReply>("/ai/ask", post({ question, conversationId }))),
  confirm: (id: string) => ok(apiRequest<{ id: string; tool: string; executed: boolean; result: unknown }>(`/ai/confirm/${id}`, post())),
  reject: (id: string) => ok(apiRequest<unknown>(`/ai/reject/${id}`, post())),
  /** Saved AI actions (owner/admin/accountant/viewer); `pending` lists what still waits for an OK. */
  history: (status?: "pending" | "executed" | "rejected" | "failed" | "expired", limit = 50, tool?: string) =>
    ok(apiRequest<{ total: number; items: AgentHistoryItem[] }>(historyPath(status, limit, tool))),
  latest: () => ok(apiRequest<{ conversationId: string | null; messages: { id: string; role: "user" | "assistant"; content: string; createdAt: string }[] }>("/ai/conversations/latest")),
};

/** Ask Raqimo AI from anywhere in the app: opens the assistant and sends the question. */
export function askRaqimo(question: string) {
  window.dispatchEvent(new CustomEvent("raqimo:ask", { detail: question }));
}
/** Fired after a confirmed AI action so open pages can refresh. */
export const AI_ACTION_EVENT = "raqimo:ai-action";

/** Human names for actions (Agents Hub + proposal cards). */
export const ACTION_LABEL: Record<string, [string, string]> = {
  create_invoice: ["Create invoices", "إنشاء فواتير"],
  record_expense: ["Record expenses", "تسجيل مصروفات"],
  record_payment: ["Record payments", "تسجيل مدفوعات"],
  create_customer: ["Add customers", "إضافة عملاء"],
  void_invoice: ["Void invoices", "إلغاء فواتير"],
  edit_invoice: ["Edit invoice due dates & notes", "تعديل الفواتير"],
  send_payment_reminder: ["WhatsApp payment reminders", "تذكير بالدفع عبر واتساب"],
  create_lead: ["Add leads", "إضافة عملاء محتملين"],
  update_lead_status: ["Update lead status", "تحديث حالة العميل المحتمل"],
  qualify_lead: ["Qualify leads & open deals", "تأهيل العملاء وفتح صفقات"],
  create_deal: ["Create deals", "إنشاء صفقات"],
  move_deal: ["Move deals through the pipeline", "تحريك الصفقات"],
  schedule_follow_up: ["Schedule follow-ups", "جدولة متابعات"],
  log_activity: ["Log calls, meetings & notes", "تسجيل المكالمات والاجتماعات"],
  complete_follow_up: ["Complete follow-ups", "إنهاء المتابعات"],
  create_task: ["Create tasks", "إنشاء مهام"],
  decide_leave: ["Approve or reject leave", "الموافقة على الإجازات أو رفضها"],
  reply_to_chat: ["Reply to WhatsApp, Messenger & Instagram chats", "الرد على محادثات واتساب وماسنجر وإنستجرام"],
  draft_social_post: ["Write, schedule & publish posts", "كتابة وجدولة ونشر المنشورات"],
  create_social_post: ["Write, schedule & publish posts", "كتابة وجدولة ونشر المنشورات"],
  send_payment_link: ["Send payment links (invoice pay page)", "إرسال روابط الدفع (صفحة دفع الفاتورة)"],
  create_payment_link: ["Create payment links (test mode)", "إنشاء روابط دفع (تجريبي)"],
  close_deal: ["Close deals (won → invoice → payment link)", "إغلاق الصفقات (فوز ← فاتورة ← رابط دفع)"],
  assign_task_smart: ["Assign tasks to the right person", "إسناد المهام للشخص المناسب"],
  invite_employee: ["Add employees", "إضافة موظفين"],
  set_working_hours: ["Set working hours", "ضبط ساعات العمل"],
  set_workflow: ["Switch a workflow", "ضبط سير عمل"],
  notify_owner: ["Notify you", "تنبيهك"],
  update_lead_qualification: ["Record lead answers & fit", "تسجيل إجابات العميل ومدى ملاءمته"],
  start_onboarding: ["Start onboarding (project + tasks)", "بدء التهيئة (مشروع ومهام)"],
  create_service: ["Add services & products", "إضافة خدمات ومنتجات"],
  send_trial_link: ["Send a free trial link", "إرسال رابط التجربة المجانية"],
  hand_off_to_human: ["Hand a chat to the right person", "تحويل المحادثة للشخص المناسب"],
  request_discount_approval: ["Ask you to approve a discount", "طلب موافقتك على خصم"],
  approve_discount: ["Approve a discount", "الموافقة على خصم"],
  offer_discount: ["Offer a pre-approved discount", "عرض خصم معتمد مسبقًا"],
  update_task_status: ["Update task status", "تحديث حالة المهام"],
  add_task_comment: ["Comment on tasks", "التعليق على المهام"],
  start_project_from_deal: ["Start projects from deals", "بدء مشاريع من الصفقات"],
  assign_conversation: ["Hand chats to your team", "تحويل المحادثات لفريقك"],
};
export const actionLabel = (tool: string, isAr: boolean) => (ACTION_LABEL[tool] ? ACTION_LABEL[tool][isAr ? 1 : 0] : tool.replace(/_/g, " "));
