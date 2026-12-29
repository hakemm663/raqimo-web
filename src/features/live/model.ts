import { apiRequest } from "../../lib/api";
import type { NavSectionId } from "../../os/types/shared";
import { flowApi, type RunRow, type RunStep } from "../workflows/api";

export type Place = "chat" | "approval" | "stock" | "packing" | "kitchen" | "quote" | "workshop" | "work" | "delivery" | "money";
export interface LivePlace { key: Place; count: number; needsYou: number }
export interface LiveMove { id: string; at: string; from: Place | null; to: Place; kind: "message" | "approval" | "order" | "quote" | "project" | "delivery" | "payment"; title: { en: string; ar: string }; amount: number | null }
export interface LiveView { type: string | null; currency: string; at: string; empty: boolean; places: LivePlace[]; moves: LiveMove[] }

export async function loadLive(): Promise<LiveView> {
  const r = await apiRequest<LiveView>("/workflows/live");
  if (!r.success || !Array.isArray(r.data?.places) || !Array.isArray(r.data?.moves)) throw new Error(r.error || "Could not load the live view.");
  return r.data;
}

/** The page that opens when a place is tapped. */
export const OPENS: Record<Place, NavSectionId> = {
  chat: "social-inbox", approval: "approvals", stock: "ops-inventory", packing: "ops-orders", kitchen: "kitchen",
  quote: "proposals", workshop: "ops-orders", work: "tasks-projects", delivery: "ops-deliveries", money: "invoices",
};
type Say = { name: [string, string]; now: [string, string]; need: [string, string] };
export const SAY: Record<Place, Say> = {
  chat: { name: ["Chats", "المحادثات"], now: ["to answer", "تنتظر ردًا"], need: ["to answer", "تنتظر ردًا"] },
  approval: { name: ["Approvals", "الموافقات"], now: ["to decide", "في انتظارك"], need: ["to decide", "في انتظارك"] },
  stock: { name: ["Stock", "المخزون"], now: ["reserved", "محجوز للعملاء"], need: ["need you", "تحتاجك"] },
  packing: { name: ["Packing", "التجهيز"], now: ["in progress", "قيد التجهيز"], need: ["need you", "تحتاجك"] },
  kitchen: { name: ["Kitchen", "المطبخ"], now: ["cooking", "قيد التحضير"], need: ["need you", "تحتاجك"] },
  quote: { name: ["Quotations", "عروض الأسعار"], now: ["open", "مفتوحة"], need: ["to read and send", "للمراجعة والإرسال"] },
  workshop: { name: ["Workshop", "الورشة"], now: ["in progress", "قيد التصنيع"], need: ["need you", "تحتاجك"] },
  work: { name: ["Projects", "المشاريع"], now: ["running", "جارية"], need: ["late", "متأخرة"] },
  delivery: { name: ["Delivery", "التوصيل"], now: ["on the way", "في الطريق"], need: ["not delivered", "لم تصل اليوم"] },
  money: { name: ["Money", "الفلوس"], now: ["to collect", "للتحصيل"], need: ["overdue", "متأخرة السداد"] },
};

/** What is new since the last answer, oldest first, so it plays in the order it happened. The first answer plays nothing. */
export function newMoves(seen: Set<string> | null, moves: LiveMove[]): LiveMove[] {
  return seen ? moves.filter((m) => !seen.has(m.id)).reverse() : [];
}

/** How long ago, in short words. */
export function ago(iso: string, isAr: boolean, now = Date.now()): string {
  const m = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (m < 1) return isAr ? "الآن" : "just now";
  if (m < 60) return isAr ? `منذ ${m} د` : `${m} min ago`;
  if (m < 1440) return isAr ? `منذ ${Math.floor(m / 60)} س` : `${Math.floor(m / 60)} h ago`;
  return isAr ? `منذ ${Math.floor(m / 1440)} يوم` : `${Math.floor(m / 1440)} d ago`;
}
export type ActiveRun = RunRow & { steps: RunStep[] };
const SHOWN = 5;
/** The work under way with its real steps, the ones that need a person first, then what finished last. */
export async function loadRuns(): Promise<{ active: ActiveRun[]; finished: RunRow[] }> {
  const all = await flowApi.runs();
  const active = all.filter((r) => r.status === "waiting" || r.status === "running" || r.status === "failed");
  const rank = { waiting: 0, failed: 1, running: 2 } as Record<string, number>;
  const first = [...active].sort((a, b) => rank[a.status] - rank[b.status]).slice(0, SHOWN);
  const steps = await Promise.all(first.map((r) => flowApi.run(r.id).then((x) => x.steps ?? [], () => [] as RunStep[])));
  return { active: first.map((r, i) => ({ ...r, steps: steps[i] })), finished: all.filter((r) => r.status === "done").slice(0, SHOWN) };
}
export const waitingFor = (r: ActiveRun) => r.steps.find((s) => s.status === "waiting") ?? null;
