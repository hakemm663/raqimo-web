import { apiRequest, ApiResponse } from "../../../lib/api";

export type IntegrationState = "connected" | "attention" | "not_connected" | "test_mode";
export interface IntegrationItem { id: string; category: string; state: IntegrationState; detail: string | null; section: string }
export interface WebhookEndpoint { id: "meta" | "paymob"; url: string | null; configured: boolean; lastEventAt: string | null }
export interface WebhookEvent { id: number; kind: string; data: Record<string, any>; created_at: string }
export interface PageHealth { pageId: string; channels: string[]; subscribed: boolean; fields: string[]; missing: string[]; fixed?: boolean; error?: string }
export interface WebhookHealth { pages: PageHealth[]; required: string[]; lastEventAt: string | null }
export interface AssignmentRule {
  id: string; channel_id: string | null; enabled: boolean; strategy: "round_robin" | "least_busy" | "fixed"; member_ids: string[];
  prefer_customer_owner: boolean; skip_on_leave: boolean; sla_minutes: number | null; updated_at: string;
}
export interface RuleInput { channelId: string | null; enabled: boolean; strategy: AssignmentRule["strategy"]; memberIds: string[]; preferCustomerOwner: boolean; skipOnLeave: boolean; slaMinutes: number | null }

async function ok<T>(p: Promise<ApiResponse<T>>): Promise<T> {
  const r = await p;
  if (!r.success) throw new Error(r.error || "Something went wrong. Please try again.");
  return r.data as T;
}
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const integrationsApi = {
  overview: () => ok(apiRequest<{ items: IntegrationItem[]; metaConfigured: boolean }>("/integrations/overview")),
  webhooks: () => ok(apiRequest<{ endpoints: WebhookEndpoint[]; events: WebhookEvent[] }>("/integrations/webhooks?limit=50")),
  webhookHealth: () => ok(apiRequest<WebhookHealth>("/social/webhooks/health")),
  resubscribe: () => ok(apiRequest<WebhookHealth>("/social/webhooks/resubscribe", json("POST"))),
  rules: async () => { const d = await ok(apiRequest<AssignmentRule[]>("/social/assignment-rules")); return Array.isArray(d) ? d : []; },
  saveRule: (r: RuleInput) => ok(apiRequest<AssignmentRule>("/social/assignment-rules", json("PUT", r))),
};
