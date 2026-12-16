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

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Raqimo AI is busy right now. Try again in a moment.");
  return r.data as T;
}
const post = (body?: unknown): RequestInit => ({ method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const agentApi = {
  hub: () => ok(apiRequest<AgentHub>("/ai/hub")),
  ask: (question: string, conversationId?: string) => ok(apiRequest<AgentReply>("/ai/ask", post({ question, conversationId }))),
  confirm: (id: string) => ok(apiRequest<{ id: string; tool: string; executed: boolean; result: unknown }>(`/ai/confirm/${id}`, post())),
  reject: (id: string) => ok(apiRequest<unknown>(`/ai/reject/${id}`, post())),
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
};
export const actionLabel = (tool: string, isAr: boolean) => (ACTION_LABEL[tool] ? ACTION_LABEL[tool][isAr ? 1 : 0] : tool.replace(/_/g, " "));
