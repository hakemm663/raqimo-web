import { apiRequest, ApiResponse } from "../../lib/api";
import { hrApi, type LeaveRow } from "../../os/hr/hrApi";

export type Bi = { en: string | null; ar: string | null };
export type Mode = "auto" | "ask" | "off";
export interface SaleLine { productId: string; name: string; qty: number; unitPrice: number | null; tracked?: boolean }
export interface WaitingItem {
  id: string; source: "workflow" | "ai" | "leave"; runId: string | null; kind: string; title: Bi; detail: Bi;
  data: Record<string, any>; expiresAt: string | null; createdAt: string;
}
export interface StepDef { key: string; kind: "check" | "ai" | "action" | "approval" | "message" | "wait"; label: Bi }
export interface WorkflowInfo {
  key: string; label: Bi; runs: "engine" | "built_in"; mode: Mode | null; config: { autoUpTo?: number; holdMinutes?: number; path?: "order" | "quote" };
  steps: StepDef[]; last30Days: { started: number; waiting: number; failed: number };
}
export interface RunRow {
  id: string; workflow: string; status: "running" | "waiting" | "done" | "stopped" | "failed"; step: string; title_en: string; title_ar: string; outcome: string | null;
  created_at: string; updated_at: string; finished_at: string | null; subject_type: string | null; subject_id: string | null;
}
export interface RunStep {
  id: string; seq: number; step: string; kind: StepDef["kind"]; status: "waiting" | "done" | "failed" | "skipped"; label_en: string; label_ar: string;
  detail_en: string | null; detail_ar: string | null; decision: "approved" | "rejected" | "expired" | null; note: string | null; created_at: string; decided_at: string | null;
}
export interface Supplier { id: string; name: string; contact_name: string | null; phone: string | null; email: string | null; payment_terms: string | null; notes: string | null; is_active: boolean;
  products?: { id: string; product_id: string; unit_cost: number; lead_days: number; min_quantity: number; preferred: boolean; product?: { name: string } | null }[] }
export interface PurchaseItem { id: string; product_id: string | null; description: string; quantity: number; unit_cost: number; received_qty: number; rejected_qty: number; line_total: number }
export interface PurchaseOrder { id: string; number: string; status: "draft" | "approved" | "sent" | "part_received" | "received" | "cancelled"; supplier_id: string | null; expected_date: string | null; currency_code: string;
  notes: string | null; reason: string | null; created_at: string; supplier?: { id: string; name: string; phone: string | null; email: string | null } | null; items: PurchaseItem[] }
export interface Suggestion { product_id: string; name: string; on_hand: number; held: number; on_order: number; per_day: number; days_left: number | null; supplier_id: string | null; supplier_name: string | null; unit_cost: number | null; lead_days: number; suggested_qty: number; order_by: string }
export interface Consents { latest: Record<string, { granted: boolean; at: string }>; history: unknown[] }

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Could not do this. Try again.");
  return r.data as T;
}
const list = <T,>(d: unknown): T[] => (Array.isArray(d) ? d : Array.isArray((d as any)?.data) ? (d as any).data : []) as T[];
const get = <T,>(p: string) => ok(apiRequest<T>(p));
const send = <T,>(method: string, p: string, b: unknown = {}) => ok(apiRequest<T>(p, { method, body: JSON.stringify(b) }));

const LEAVE: Record<LeaveRow["kind"], [string, string]> = { annual: ["Annual leave", "إجازة سنوية"], sick: ["Sick leave", "إجازة مرضية"], unpaid: ["Unpaid leave", "إجازة بدون أجر"], other: ["Leave", "إجازة"] };
/** A leave request in the same shape as every other question. It has no deadline: it waits until somebody answers. */
export const leaveCard = (l: LeaveRow): WaitingItem => {
  const who = l.employee?.fullName || null; const days = l.start_date === l.end_date;
  return {
    id: l.id, source: "leave", runId: null, kind: "leave", data: {}, expiresAt: null, createdAt: l.created_at,
    title: { en: `${who ?? "An employee"} asks for leave`, ar: `${who ?? "أحد الموظفين"}: طلب إجازة` },
    detail: {
      en: [`${LEAVE[l.kind]?.[0] ?? "Leave"}: ${days ? l.start_date : `${l.start_date} to ${l.end_date}`}`, l.reason].filter(Boolean).join("\n"),
      ar: [`${LEAVE[l.kind]?.[1] ?? "إجازة"}: ${days ? l.start_date : `من ${l.start_date} إلى ${l.end_date}`}`, l.reason].filter(Boolean).join("\n"),
    },
  };
};

export const flowApi = {
  /** Every question for this person in one list. Leave is asked for only from owner and admin, who decide it. */
  forMe: async (role: string | null | undefined): Promise<{ items: WaitingItem[]; total: number }> => {
    const manager = role === "owner" || role === "admin";
    const [flows, leave] = await Promise.allSettled([flowApi.waiting(), manager ? hrApi.leave({ status: "pending" }) : Promise.resolve([])]);
    if (flows.status === "rejected" && (!manager || leave.status === "rejected")) throw flows.reason;
    const items = [...(flows.status === "fulfilled" ? flows.value.items : []), ...(leave.status === "fulfilled" ? leave.value.map(leaveCard) : [])];
    return { items, total: items.length };
  },
  waiting: () => get<{ items: WaitingItem[]; total: number }>("/workflows/waiting"),
  /** An AI card is confirmed through the AI's own endpoint; a workflow's card through the engine. */
  decide: (i: Pick<WaitingItem, "id" | "source">, approve: boolean, note?: string): Promise<any> => i.source === "leave" ? hrApi.decideLeave(i.id, approve ? "approved" : "rejected") : i.source === "ai"
    ? send<any>("POST", `/ai/${approve ? "confirm" : "reject"}/${i.id}`)
    : send<{ run: { status: string; outcome: string | null } | null }>("POST", `/workflows/waiting/${i.id}`, { approve, ...(note?.trim() ? { note: note.trim() } : {}) }),
  list: () => get<{ stopped: boolean; workflows: WorkflowInfo[] }>("/workflows"),
  save: (key: string, b: { mode: Mode; autoUpTo?: number; holdMinutes?: number; path?: "order" | "quote" }) => send("PUT", `/workflows/${key}`, b),
  runs: async (p: { status?: string; workflow?: string } = {}) => {
    const q = new URLSearchParams({ limit: "50", ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string> });
    return list<RunRow>(await get<unknown>(`/workflows/runs?${q}`));
  },
  run: (id: string) => get<RunRow & { steps: RunStep[] }>(`/workflows/runs/${id}`),
};
export const supplyApi = {
  suggestions: async () => list<Suggestion>(await get<unknown>("/supply/suggestions")),
  suppliers: async () => list<Supplier>(await get<unknown>("/supply/suppliers?limit=100")),
  supplier: (id: string) => get<Supplier>(`/supply/suppliers/${id}`),
  saveSupplier: (id: string | null, b: Record<string, unknown>) => (id ? send<Supplier>("PATCH", `/supply/suppliers/${id}`, b) : send<Supplier>("POST", "/supply/suppliers", b)),
  setProduct: (id: string, b: { productId: string; unitCost: number; leadDays?: number; preferred?: boolean }) => send("PUT", `/supply/suppliers/${id}/products`, b),
  orders: async () => list<PurchaseOrder>(await get<unknown>("/supply/orders?limit=100")),
  createOrder: (b: { supplierId?: string; notes?: string; items: { productId?: string; description: string; quantity: number; unitCost: number }[] }) => send<PurchaseOrder>("POST", "/supply/orders", b),
  setStatus: (id: string, status: "approved" | "sent" | "cancelled") => send<PurchaseOrder>("POST", `/supply/orders/${id}/status`, { status }),
  receive: (id: string, b: { key: string; lines: { itemId: string; received: number; rejected?: number }[]; notes?: string }) => send<{ order: PurchaseOrder }>("POST", `/supply/orders/${id}/receive`, b),
};
export const consentApi = {
  get: (customerId: string) => get<Consents>(`/customers/${customerId}/consents`),
  add: (customerId: string, b: { channel: string; granted: boolean; source: string }) => send<Consents>("POST", `/customers/${customerId}/consents`, b),
};

/** Arabic counts: يوم، يومان، ٣ أيام، ١٥ يومًا. */
export const arCount = (n: number, one: string, two: string, few: string, many: string) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
/** "2 h left", "3 days left"; urgent under an hour. */
export function timeLeft(expiresAt: string | null, now = Date.now()): { en: string; ar: string; urgent: boolean; ended: boolean } | null {
  if (!expiresAt) return null;
  const m = Math.floor((Date.parse(expiresAt) - now) / 60_000);
  if (m <= 0) return { en: "Time is up", ar: "انتهى الوقت", urgent: true, ended: true };
  if (m < 60) return { en: `${m} min left`, ar: `باقي ${arCount(m, "دقيقة", "دقيقتان", "دقائق", "دقيقة")}`, urgent: true, ended: false };
  if (m < 48 * 60) return { en: `${Math.floor(m / 60)} h left`, ar: `باقي ${arCount(Math.floor(m / 60), "ساعة", "ساعتان", "ساعات", "ساعة")}`, urgent: false, ended: false };
  return { en: `${Math.floor(m / 1440)} days left`, ar: `باقي ${arCount(Math.floor(m / 1440), "يوم", "يومان", "أيام", "يومًا")}`, urgent: false, ended: false };
}
/** Share of the answer time that is still left, 0–1. */
export const shareLeft = (createdAt: string, expiresAt: string | null, now = Date.now()) => {
  if (!expiresAt) return 1;
  const all = Date.parse(expiresAt) - Date.parse(createdAt);
  return all > 0 ? Math.min(1, Math.max(0, (Date.parse(expiresAt) - now) / all)) : 0;
};
