/**
 * The AI's send_payment_link card (A3: args {customer_id, offer} | {deal_id} | {invoice_id},
 * plus conversation_id when it came from a chat). The args carry ids only, so the lead's
 * name and the amount are read from the server-written summary, e.g.
 * "Mona is ready to pay 1,450 EGP (Pro plan) — send the payment link?" or
 * "Mona is ready to buy Pro plan — set the price and send the payment link?".
 */
export interface PaymentCardInfo {
  lead: string | null; amount: number | null; currency: string | null; offer: string | null;
  /** The server found no price: the owner must set one (deal value or a product) before confirming. */
  needsPrice: boolean;
  on: "invoice" | "deal" | "lead" | null;
}

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, max) : null);

export function paymentCardInfo(args: Record<string, unknown> | null | undefined, summary: string | null | undefined): PaymentCardInfo {
  const a = args ?? {};
  const s = typeof summary === "string" ? summary : "";
  const lead = str(a.customer_name ?? a.lead_name, 80) ?? str(s.match(/^(.{1,80}?) is ready to (?:pay|buy)\b/)?.[1], 80);
  const m = s.match(/ready to pay ([\d,]+(?:\.\d+)?) ([A-Z]{3})\b/);
  const argAmount = Number(a.amount);
  const amount = Number.isFinite(argAmount) && argAmount > 0 ? argAmount : m ? Number(m[1].replace(/,/g, "")) || null : null;
  const currency = str(a.currency, 3) ?? (m ? m[2] : null);
  const offer = str(a.offer);
  const on = typeof a.invoice_id === "string" ? "invoice" : typeof a.deal_id === "string" ? "deal" : typeof a.customer_id === "string" ? "lead" : null;
  const needsPrice = amount == null && (a.price_missing === true || /set the price/i.test(s));
  return { lead, amount, currency, offer, needsPrice, on };
}

/** Where "Put in reply" should open: the chat the card came from, else the lead's chat. Null = no button. */
export function replyTargetOf(args: Record<string, unknown> | null | undefined): { conversationId: string | null; customerId: string | null } | null {
  const a = args ?? {};
  const conversationId = typeof a.conversation_id === "string" && a.conversation_id ? a.conversation_id : null;
  const customerId = typeof a.customer_id === "string" && a.customer_id ? a.customer_id : null;
  return conversationId || customerId ? { conversationId, customerId } : null;
}

/** The text put in the reply box (the person can edit it, and presses Send). */
export function replyTextFor(link: { url: string; trial?: boolean }, isAr: boolean): string {
  if (link.trial) return isAr ? `ده رابط التسجيل في التجربة المجانية: ${link.url}` : `Here is your free trial sign-up link: ${link.url}`;
  return isAr ? `ده رابط الدفع الآمن: ${link.url}` : `Here is your secure payment link: ${link.url}`;
}
