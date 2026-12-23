/** Where one invoice stands, from its recorded events: sent → opened → paid. */
export interface InvoiceEvent { id: string; type: string; channel?: string; created_at: string }
export type StageKey = "sent" | "opened" | "paid";
export interface Stage { key: StageKey; done: boolean; at?: string; last?: string; times: number }
export interface Journey { stages: Stage[]; paidShare: number; daysWaiting: number | null; next: "send" | "remind_open" | "remind_pay" | "none" }

const SENT = ["sent", "delivered"], OPENED = ["link_opened", "viewed", "pdf_downloaded"];

/**
 * A later stage proves the earlier ones: a customer cannot open an invoice that never reached them,
 * so "sent" is never "not yet" while "opened" is done. Paying does not prove the link was opened
 * (many people pay by cash), so that stage says only what was recorded.
 */
export function invoiceJourney(events: InvoiceEvent[], inv: { status: string; total: number; amountPaid: number }, now = Date.now()): Journey {
  const pick = (types: string[]) => events.filter((e) => types.includes(e.type)).map((e) => e.created_at).sort();
  const sent = pick(SENT), views = pick(["viewed"]), opens = pick(OPENED), paid = pick(["paid"]);
  const isPaid = inv.status === "paid", isDraft = inv.status === "draft";
  const paidShare = inv.total > 0 ? Math.min(1, Math.max(0, inv.amountPaid / inv.total)) : 0;
  const since = opens[0] ?? sent[0];
  const daysWaiting = !isPaid && !isDraft && since ? Math.max(0, Math.floor((now - Date.parse(since)) / 864e5)) : null;
  const opened = opens.length > 0;
  return {
    stages: [
      { key: "sent", done: !isDraft || sent.length > 0 || opened, at: sent[0], times: sent.length },
      { key: "opened", done: opened, at: opens[0], last: opens[opens.length - 1], times: views.length || pick(["link_opened"]).length || opens.length },
      { key: "paid", done: isPaid, at: isPaid ? paid[paid.length - 1] : undefined, times: paid.length },
    ],
    paidShare, daysWaiting,
    next: isPaid || inv.status === "void" ? "none" : isDraft ? "send" : opened ? "remind_pay" : "remind_open",
  };
}
