import { apiRequest, ApiResponse } from "./api";

/**
 * Typed client for the v2 Business OS endpoints (NestJS). Same transport,
 * auth and business scoping as the rest of the app (lib/api.ts). The server
 * enforces every permission; these types only describe the payloads.
 */

export type Role = "owner" | "admin" | "accountant" | "viewer" | "sales" | "courier" | "staff" | "cashier";
export type ModuleKey =
  | "dashboard" | "invoices" | "expenses" | "customers" | "products" | "crm" | "orders" | "pos" | "inventory"
  | "deliveries" | "projects" | "tasks" | "team" | "attendance" | "reports" | "ai" | "settings" | "purchasing" | "workflows";

export interface WorkspaceContext {
  business: { id: string; name: string | null; type: string | null; currency: string; vatRate?: number; logoUrl: string | null; onboarded: boolean;
    /** False once the type is chosen: an account runs one kind of business (Raqimo's own accounts excepted). */
    canSwitchType?: boolean;
    /** Printed at the bottom of till and return receipts. */
    receiptFooter?: string | null;
    geofence: { lat: number; lng: number; radiusM: number } | null };
  me: { userId: string; role: Role; displayName: string | null; jobTitle: string | null; isEmployee: boolean; /** Raqimo's own owner. */ platformOwner?: boolean };
  enabledModules: ModuleKey[];
  modules: { key: ModuleKey; canWrite: boolean }[];
  /** Effective plan (free, trial, starter, pro, business, expired); absent on older backends. */
  plan?: string | null;
  /** Modules the plan includes (raqimo-backend plan-entitlements.ts); null/absent = unknown, nothing locked. */
  planModules?: string[] | null;
}
export interface WorkspacePresets {
  businessTypes: string[];
  modules: ModuleKey[];
  typePresets: Record<string, ModuleKey[]>;
  roleModules: Record<Role, ModuleKey[]>;
}
export type Today = Partial<Record<"myOpenTasks" | "myOverdueTasks" | "activeDeliveries" | "openDeals" | "followUpsDue" | "ordersToFulfil" | "lowStock" | "pendingLeave" | "waitingChats", number>>;

export const DEAL_STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type DealStage = (typeof DEAL_STAGES)[number];
export interface Deal {
  id: string; title: string; value: number; currency_code: string; stage: DealStage; probability: number;
  expected_close: string | null; source: string | null; owner_user_id: string | null; invoice_id: string | null;
  lost_reason: string | null; won_at: string | null; customer_id: string | null; updated_at: string;
  customer?: { id: string; name: string; phone: string | null; lifecycle_stage: string } | null;
}
export interface Pipeline { stages: { stage: DealStage; count: number; value: number }[]; openValue: number; weightedForecast: number; winRate: number | null }
export interface Activity {
  id: string; title: string; kind: string; body: string | null; due_at: string | null; done_at: string | null;
  customer_id: string | null; deal_id: string | null; assignee_user_id: string | null;
  customer?: { id: string; name: string } | null; deal?: { id: string; title: string } | null;
}
export interface Contact {
  id: string; name: string; phone: string | null; email: string | null; company: string | null; address: string | null;
  lifecycle_stage: "lead" | "prospect" | "customer" | "inactive"; source: string | null; tags: string[];
  outstanding_balance?: number; total_invoiced?: number;
}
export interface Task {
  id: string; title: string; description: string | null; status: string; priority: string; due_date: string | null;
  assignee_user_id: string | null; project_id: string | null; position: number;
  project?: { id: string; name: string } | null; customer?: { id: string; name: string } | null;
}
export interface Project { id: string; name: string; status: string; budget: number | null; due_date: string | null; progress?: number; task_count?: number; done_count?: number; customer?: { id: string; name: string } | null }
export interface OrderItem { id?: string; product_id: string | null; description: string; quantity: number; unit_price: number; line_total?: number }
export interface Order {
  id: string; order_number: string | null; status: string; channel: string; total: number; currency_code: string;
  notes: string | null; invoice_id: string | null; customer_id: string | null; created_at: string;
  customer?: { id: string; name: string; phone: string | null } | null; items?: OrderItem[];
}
/** A cashier's till shift; takings are computed in Postgres from their payments. */
export interface PosShift {
  id: string; openedAt: string; openingCash: number; closedAt: string | null; cashier: string | null;
  cashSales: number; otherSales: number; salesCount: number; byMethod: Record<string, number>; expectedCash: number;
  countedCash: number | null; difference: number | null; notes: string | null;
  /** Money given back during the shift (cash comes out of the drawer). */
  cashRefunds?: number; otherRefunds?: number; returnsCount?: number;
}
/** A sale found for a return (GET /commerce/pos/returns/lookup). */
export interface ReturnLookup {
  orderId: string; orderNumber: string | null; invoiceNumber: string | null; invoiceStatus: string | null; issuedAt: string;
  customer: string | null; currency: string; vatRate: number; vatMixed?: boolean; total: number; returnedTotal: number;
  lines: { orderItemId: string; productId: string | null; description: string; quantity: number; unitPrice: number; returned: number; vatRate?: number }[];
}
export type ReturnLine = { orderItemId: string; quantity: number };
/** A return (credit note) as the database recorded it. */
export interface PosReturn {
  id: string; returnNumber: string; kind: "refund" | "exchange"; createdAt: string;
  orderNumber: string | null; invoiceNumber: string | null; business: PosReceipt["business"];
  currency: string; vatRate: number; vatMixed?: boolean; subtotal: number; vatAmount: number; total: number;
  refunded: number; refundMethod: string | null; creditApplied: number; reason: string | null; cashier: string | null;
  items: { description: string; quantity: number; unitPrice: number; lineTotal: number }[];
}
export interface PosExchangeResult { return: PosReturn; invoiceId: string; total: number; creditApplied: number; due: number; refund: number }
/** What a printed receipt shows (GET /commerce/orders/:id/receipt). */
export interface PosReceipt {
  business: { name: string | null; nameAr: string | null; address: string | null; phone: string | null; taxNumber: string | null; commercialRegister: string | null };
  orderNumber: string | null; invoiceNumber: string | null; issuedAt: string; currency: string;
  subtotal: number; discount: number; vatRate: number; vatMixed?: boolean; vatAmount: number; total: number; paid: number;
  payments: { method: string; amount: number }[];
  items: { description: string; quantity: number; unitPrice: number; lineTotal: number }[];
}
export interface StockMovement { id: string; qty_change: number; reason: string; note: string | null; created_at: string; product?: { id: string; name: string; sku: string | null } | null }
export interface LowStock { id: string; name: string; sku: string | null; stock_qty: number; low_stock_threshold: number | null }
export interface Delivery {
  id: string; status: string; address: string | null; city: string | null; recipient_name: string | null; recipient_phone: string | null;
  courier_user_id: string | null; dest_lat: number | null; dest_lng: number | null; last_lat: number | null; last_lng: number | null;
  last_seen_at: string | null; eta_minutes: number | null; arrived_at?: string | null; dest_source?: "dispatcher" | "customer" | null; proof_note: string | null; failure_reason: string | null;
  delivered_at: string | null; tracking_url: string | null; order_id: string | null; updated_at: string;
  order?: { id: string; order_number: string; total: number; currency_code: string } | null;
}
export interface AttendanceToday { state: "not_started" | "on_shift" | "done"; record: { clock_in_at: string; clock_out_at: string | null; within_geofence: boolean | null } | null; workedMinutes: number; geofence: { lat: number; lng: number; radiusM: number } | null }
export interface AttendanceRow { id: string; user_id: string; work_date: string; clock_in_at: string; clock_out_at: string | null; within_geofence: boolean | null }
export interface LeaveRequest { id: string; user_id: string; kind: string; start_date: string; end_date: string; reason: string | null; status: string; created_at: string }
export interface TeamMember { userId: string; role: Role; joinedAt: string; fullName: string | null; jobTitle: string | null; email: string | null }

const json = (body: unknown) => ({ body: JSON.stringify(body) });
const qs = (p: Record<string, string | number | undefined | null>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const get = <T,>(p: string) => apiRequest<T>(p);
const post = <T,>(p: string, b: unknown = {}) => apiRequest<T>(p, { method: "POST", ...json(b) });
const patch = <T,>(p: string, b: unknown) => apiRequest<T>(p, { method: "PATCH", ...json(b) });
const del = <T,>(p: string) => apiRequest<T>(p, { method: "DELETE" });

export const osApi = {
  workspace: {
    context: () => get<WorkspaceContext>("/workspace/context"),
    presets: () => get<WorkspacePresets>("/workspace/presets"),
    today: () => get<Today>("/workspace/today"),
    update: (b: { businessType?: string; enabledModules?: ModuleKey[]; geofenceLat?: number; geofenceLng?: number; geofenceRadiusM?: number; clearGeofence?: boolean }) => patch("/workspace/profile", b),
  },
  crm: {
    pipeline: () => get<Pipeline>("/crm/pipeline"),
    deals: (p: { stage?: string; search?: string } = {}) => get<Deal[]>(`/crm/deals${qs({ ...p, limit: 100 })}`),
    createDeal: (b: { title: string; customerId?: string; value?: number; stage?: DealStage; expectedClose?: string; source?: string }) => post<Deal>("/crm/deals", b),
    moveDeal: (id: string, stage: DealStage, lostReason?: string) => post<Deal>(`/crm/deals/${id}/stage`, { stage, lostReason }),
    invoiceDeal: (id: string) => post<{ invoice: { id: string; invoice_number: string } }>(`/crm/deals/${id}/invoice`, {}),
    activities: (p: { state?: string; assignee?: "me"; customerId?: string } = {}) => get<Activity[]>(`/crm/activities${qs({ ...p, limit: 100 })}`),
    createActivity: (b: { title: string; kind?: string; dueAt?: string; customerId?: string; dealId?: string; body?: string; assigneeUserId?: string }) => post<Activity>("/crm/activities", b),
    setActivityDone: (id: string, done: boolean) => patch<Activity>(`/crm/activities/${id}`, { done }),
  },
  contacts: {
    list: (p: { stage?: string; search?: string } = {}) => get<Contact[]>(`/customers${qs({ ...p, limit: 100 })}`),
    create: (b: { name: string; phone?: string; email?: string; company?: string; lifecycleStage?: string; source?: string }) => post<Contact>("/customers", b),
    setStage: (id: string, lifecycleStage: string) => patch<Contact>(`/customers/${id}`, { lifecycleStage }),
  },
  work: {
    tasks: (p: { assignee?: "me"; due?: string; status?: string; projectId?: string } = {}) => get<Task[]>(`/work/tasks${qs({ ...p, limit: 100 })}`),
    createTask: (b: { title: string; dueDate?: string; priority?: string; assigneeUserId?: string; projectId?: string; description?: string }) => post<Task>("/work/tasks", b),
    updateTask: (id: string, b: Partial<{ status: string; title: string; priority: string; dueDate: string | null; assigneeUserId: string | null }>) => patch<Task>(`/work/tasks/${id}`, b),
    projects: () => get<Project[]>("/work/projects?limit=100"),
    createProject: (b: { name: string; dueDate?: string; budget?: number; customerId?: string }) => post<Project>("/work/projects", b),
  },
  commerce: {
    orders: (p: { status?: string; search?: string } = {}) => get<Order[]>(`/commerce/orders${qs({ ...p, limit: 100 })}`),
    createOrder: (b: { customerId?: string; channel?: string; status?: string; notes?: string; items: { productId?: string; description: string; quantity: number; unitPrice: number }[] }) => post<Order>("/commerce/orders", b),
    setStatus: (id: string, status: string) => post<Order>(`/commerce/orders/${id}/status`, { status }),
    checkout: (id: string, b: { mode: "sent" | "paid_now" | "draft"; paymentMethod?: string; discount?: number }) => post<{ order: Order; receipt: { invoiceId: string; total: number; currency: string; paid: boolean } }>(`/commerce/orders/${id}/checkout`, b),
    lowStock: () => get<LowStock[]>("/commerce/stock/low"),
    movements: () => get<StockMovement[]>("/commerce/stock/movements?limit=100"),
    addStock: (b: { productId: string; qtyChange: number; reason: "purchase" | "adjustment" | "return"; note?: string; costCenterId?: string }) => post("/commerce/stock/movements", b),
    receipt: (orderId: string) => get<PosReceipt>(`/commerce/orders/${orderId}/receipt`),
    shift: () => get<PosShift | null>("/commerce/pos/shift"),
    openShift: (openingCash: number) => post<PosShift>("/commerce/pos/shift/open", { openingCash }),
    closeShift: (countedCash: number, notes?: string) => post<PosShift>("/commerce/pos/shift/close", { countedCash, notes }),
    returnLookup: (code: string) => get<ReturnLookup | null>(`/commerce/pos/returns/lookup${qs({ code })}`),
    refund: (b: { orderId: string; lines: ReturnLine[]; method: string; reason?: string }) => post<PosReturn>("/commerce/pos/returns", b),
    exchange: (b: { returnOrderId: string; lines: ReturnLine[]; newOrderId: string; method: string; reason?: string }) => post<PosExchangeResult>("/commerce/pos/exchange", b),
  },
  deliveries: {
    list: (p: { state?: string; courier?: "me" } = {}) => get<Delivery[]>(`/deliveries${qs({ ...p, limit: 100 })}`),
    create: (b: { orderId?: string; customerId?: string; courierUserId?: string; address?: string; city?: string; recipientName?: string; recipientPhone?: string; destLat?: number; destLng?: number }) => post<Delivery>("/deliveries", b),
    assign: (id: string, courierUserId: string | null) => post<Delivery>(`/deliveries/${id}/assign`, { courierUserId }),
    progress: (id: string, b: { status: "picked_up" | "in_transit" | "delivered" | "failed"; proofNote?: string; failureReason?: string; lat?: number; lng?: number }) => post<Delivery>(`/deliveries/${id}/progress`, b),
    ping: (id: string, lat: number, lng: number) => post(`/deliveries/${id}/location`, { lat, lng }),
    track: (token: string) => get<{ status: string; etaMinutes: number | null; courier: { lat: number; lng: number; seenAt: string } | null; deliveredAt: string | null; businessName: string }>(`/public/track/${encodeURIComponent(token)}`),
  },
  hr: {
    today: () => get<AttendanceToday>("/hr/attendance/today"),
    clockIn: (lat?: number, lng?: number) => post("/hr/attendance/clock-in", { lat, lng }),
    clockOut: () => post("/hr/attendance/clock-out", {}),
    attendance: (p: { from?: string; to?: string } = {}) => get<AttendanceRow[]>(`/hr/attendance${qs({ ...p, limit: 100 })}`),
    leave: (p: { status?: string; who?: "me" } = {}) => get<LeaveRequest[]>(`/hr/leave${qs({ ...p, limit: 100 })}`),
    requestLeave: (b: { kind: string; startDate: string; endDate: string; reason?: string }) => post<LeaveRequest>("/hr/leave", b),
    decideLeave: (id: string, decision: "approved" | "rejected") => post<LeaveRequest>(`/hr/leave/${id}/decision`, { decision }),
    cancelLeave: (id: string) => post<LeaveRequest>(`/hr/leave/${id}/cancel`, {}),
  },
  team: {
    list: () => get<TeamMember[]>("/team"),
    createEmployee: (b: { email: string; role: Role; displayName: string; jobTitle?: string }) => post<{ message: string; accountCreated: boolean }>("/team/employees", b),
    changeRole: (userId: string, role: Role) => patch(`/team/${userId}/role`, { role }),
    remove: (userId: string) => del(`/team/${userId}`),
  },
};

export type { ApiResponse };
