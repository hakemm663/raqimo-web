import { apiRequest } from "../../lib/api";
import type { NavSectionId } from "../../os/types/shared";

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
  approval: { name: ["Your yes", "موافقتك"], now: ["waiting for you", "في انتظارك"], need: ["waiting for you", "في انتظارك"] },
  stock: { name: ["Stock", "المخزون"], now: ["kept for customers", "محجوز للعملاء"], need: ["need you", "تحتاجك"] },
  packing: { name: ["Packing", "التجهيز"], now: ["being prepared", "قيد التجهيز"], need: ["need you", "تحتاجك"] },
  kitchen: { name: ["Kitchen", "المطبخ"], now: ["being cooked", "قيد التحضير"], need: ["need you", "تحتاجك"] },
  quote: { name: ["Quotations", "عروض الأسعار"], now: ["open", "مفتوحة"], need: ["to read and send", "للمراجعة والإرسال"] },
  workshop: { name: ["Workshop", "الورشة"], now: ["being made", "قيد التصنيع"], need: ["need you", "تحتاجك"] },
  work: { name: ["Projects", "المشاريع"], now: ["running", "جارية"], need: ["late", "متأخرة"] },
  delivery: { name: ["Delivery", "التوصيل"], now: ["on the road", "في الطريق"], need: ["did not arrive today", "لم تصل اليوم"] },
  money: { name: ["Money", "الفلوس"], now: ["invoices to collect", "فواتير للتحصيل"], need: ["overdue", "متأخرة السداد"] },
};

/** What is new since the last answer, oldest first, so it plays in the order it happened. The first answer plays nothing. */
export function newMoves(seen: Set<string> | null, moves: LiveMove[]): LiveMove[] {
  return seen ? moves.filter((m) => !seen.has(m.id)).reverse() : [];
}
/** The places a movement passes, along the road. */
export function route(places: Place[], from: Place | null, to: Place): Place[] {
  const a = from ? places.indexOf(from) : -1; const b = places.indexOf(to);
  if (b < 0) return [];
  if (a < 0 || a === b) return [to];
  return a < b ? places.slice(a, b + 1) : places.slice(b, a + 1).reverse();
}

/** An example for an account with nothing in it yet. Always shown with its label, never mixed with real rows. */
export function example(places: Place[]): LiveMove[] {
  return places.map((to, i) => ({ id: `example:${to}`, at: "", from: i ? places[i - 1] : null, to, kind: to === "money" ? "payment" : i === 0 ? "message" : "order", title: { en: SAY[to].name[0], ar: SAY[to].name[1] }, amount: null }) as LiveMove);
}
