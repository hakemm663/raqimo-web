/**
 * WhatsApp from inside Raqimo. When the business has a connected WhatsApp
 * channel, reminders and "message this customer" go through the Social Inbox
 * (logged, visible to the team, automatable). wa.me — the person's own phone —
 * is only the fallback when no channel is connected.
 */
import { useEffect, useState } from "react";
import { apiRequest, type ApiResponse } from "../../lib/api";

// ── Invoice reminder: POST /invoices/:id/remind {channel:'whatsapp'} ─────────

export type RemindOutcome =
  | { kind: "sent"; mode: "text" | "template" | null; queued: boolean; conversationId: string | null; alreadySent: boolean }
  | { kind: "fallback" }
  | { kind: "error"; code: string | null; message: string };

const ERROR_TEXT: Record<string, [string, string]> = {
  template_not_approved: ["Meta hasn't approved your payment-reminder template yet. Until then, reminders can only go to customers who messaged you in the last 24 hours.", "لم توافق Meta على قالب تذكير الدفع بعد. حتى ذلك الحين، تصل التذكيرات فقط للعملاء الذين راسلوك خلال آخر 24 ساعة."],
  template_missing: ["Pick an approved WhatsApp template for payment reminders in Automations → Payment reminders.", "اختر قالب واتساب معتمدًا لتذكيرات الدفع من الأتمتة ← تذكيرات الدفع."],
  limit_reached: ["WhatsApp's sending limit for your number was reached. Try again later.", "تم الوصول لحد الإرسال في واتساب لرقمك. حاول لاحقًا."],
  no_customer_phone: ["This customer has no phone number. Add one to send a WhatsApp reminder.", "لا يوجد رقم هاتف لهذا العميل. أضف رقمًا لإرسال تذكير واتساب."],
  invoice_paid: ["This invoice is already paid — no reminder needed.", "هذه الفاتورة مدفوعة بالفعل — لا حاجة لتذكير."],
  invoice_void: ["This invoice is void.", "هذه الفاتورة ملغاة."],
};

/** Reads the endpoint's answer; a missing endpoint (404) or no WhatsApp channel (409) means "use wa.me". */
export function parseRemind(r: ApiResponse<unknown>, isAr: boolean): RemindOutcome {
  if (r.success) {
    const d = (r.data && typeof r.data === "object" ? r.data : {}) as Record<string, unknown>;
    const mode = d.mode === "text" || d.mode === "template" ? d.mode : null;
    return {
      kind: "sent", mode, queued: d.status === "queued",
      conversationId: typeof d.conversationId === "string" ? d.conversationId : typeof d.conversation_id === "string" ? d.conversation_id : null,
      alreadySent: d.alreadySentToday === true || d.already_sent === true || d.duplicate === true,
    };
  }
  if (r.status === 404 || r.status === 405 || r.status === 409 || r.code === "whatsapp_not_connected" || r.code === "wa_link") return { kind: "fallback" };
  const code = r.code ?? null;
  const known = code ? ERROR_TEXT[code] : undefined;
  if (r.status === 403) return { kind: "error", code, message: isAr ? "دورك لا يسمح بإرسال التذكيرات." : "Your role can't send reminders." };
  return { kind: "error", code, message: known ? known[isAr ? 1 : 0] : r.error || (isAr ? "تعذّر إرسال التذكير. حاول مرة أخرى." : "The reminder wasn't sent. Try again.") };
}

export async function sendInvoiceReminder(invoiceId: string, isAr: boolean): Promise<RemindOutcome> {
  const r = await apiRequest<unknown>(`/invoices/${encodeURIComponent(invoiceId)}/remind`, { method: "POST", body: JSON.stringify({ channel: "whatsapp" }) });
  return parseRemind(r, isAr);
}

// ── Is a WhatsApp channel connected? (/social/status) ────────────────────────

type Status = { channels?: { platform?: string; status?: string }[] } | null;
export const hasActiveWhatsApp = (s: Status) => !!s?.channels?.some((c) => c?.platform === "whatsapp" && c?.status === "active");

let cache: { at: number; value: Promise<boolean | null> } | null = null;
/** true / false, or null when unknown (loading, no access to channels, offline). Cached for a minute. */
export function whatsAppConnected(): Promise<boolean | null> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  const value = apiRequest<Status>("/social/status").then((r) => (r.success ? hasActiveWhatsApp(r.data ?? null) : null), () => null);
  cache = { at: Date.now(), value };
  return value;
}
export const resetWhatsAppCache = () => { cache = null; };

export function useWhatsAppConnected(enabled = true): boolean | null {
  const [v, setV] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void whatsAppConnected().then((x) => { if (live) setV(x); });
    return () => { live = false; };
  }, [enabled]);
  return v;
}

// ── Open a customer's chat in the Social Inbox ───────────────────────────────

export const INBOX_OPEN_KEY = "raqimo.inbox.open";
/** `draft`: text to put in the reply box (never sent; the person presses Send). */
export type InboxTarget = { conversationId?: string | null; customerId?: string | null; phone?: string | null; draft?: string | null };
export const DRAFT_MAX = 2000;
const cleanDraft = (d: unknown) => (typeof d === "string" && d.trim() ? d.slice(0, DRAFT_MAX) : null);

/** Leave a note for the Social Inbox to open this chat; the caller then navigates to `social-inbox`. */
export function requestInboxOpen(t: InboxTarget) {
  const clean: InboxTarget = {
    conversationId: t.conversationId || null, customerId: t.customerId || null,
    phone: t.phone ? t.phone.replace(/[^\d+]/g, "") || null : null,
    draft: cleanDraft(t.draft),
  };
  try { sessionStorage.setItem(INBOX_OPEN_KEY, JSON.stringify({ ...clean, at: Date.now() })); } catch { /* storage unavailable */ }
}
/** Read (and clear) the note; ignored after 2 minutes. */
export function takeInboxOpen(now = Date.now()): InboxTarget | null {
  try {
    const raw = sessionStorage.getItem(INBOX_OPEN_KEY);
    sessionStorage.removeItem(INBOX_OPEN_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as InboxTarget & { at?: number };
    if (typeof v.at !== "number" || now - v.at > 120_000) return null;
    if (!v.conversationId && !v.customerId && !v.phone) return null;
    return { conversationId: v.conversationId ?? null, customerId: v.customerId ?? null, phone: v.phone ?? null, draft: cleanDraft(v.draft) };
  } catch { return null; }
}

/** Which conversation to open for a target, from the loaded list. */
export function matchConversation<C extends { id: string; customer_id: string | null; platform: string; external_user_id: string; customer?: { phone: string | null } | null }>(
  rows: C[], t: InboxTarget,
): C | null {
  if (t.conversationId) { const c = rows.find((r) => r.id === t.conversationId); if (c) return c; }
  const wa = rows.filter((r) => r.platform === "whatsapp");
  if (t.customerId) { const c = wa.find((r) => r.customer_id === t.customerId) ?? rows.find((r) => r.customer_id === t.customerId); if (c) return c; }
  const digits = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const want = digits(t.phone);
  if (want.length >= 8) {
    const tail = want.slice(-9);
    const c = wa.find((r) => digits(r.external_user_id).endsWith(tail) || digits(r.customer?.phone).endsWith(tail));
    if (c) return c;
  }
  return null;
}
