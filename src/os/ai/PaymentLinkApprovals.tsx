import React, { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { Badge, card, ErrorBox, Loading, useLoad } from "../hr/ui";
import { useOptionalWorkspace } from "../context/WorkspaceContext";
import { useApp } from "../../context/AppContext";
import { ProposalConfirmation } from "../../components/ai/agent/ProposalConfirmation";
import type { ProposalState } from "../../lib/ai/agentChat";
import type { AgentProposal } from "../../lib/ai/askContract";
import { agentApi, AgentApiError, AI_ACTION_EVENT, type AgentHistoryItem } from "./agentApi";
import { paymentCardInfo } from "./paymentCard";

type T = (en: string, ar: string) => string;

/** Pending send_payment_link cards (server filter `tool=`; an older backend rejects it with 400 → filter here). */
export async function loadPendingPaymentRows(api: Pick<typeof agentApi, "history"> = agentApi, now = Date.now()): Promise<AgentHistoryItem[]> {
  let items: AgentHistoryItem[];
  try { items = (await api.history("pending", 100, "send_payment_link"))?.items ?? []; }
  catch (e) {
    if (!(e instanceof AgentApiError && e.status === 400)) throw e;
    items = (await api.history("pending", 100))?.items ?? [];
  }
  return items.filter((i) => i.tool === "send_payment_link" && i.status === "pending" && (!i.expiresAt || Date.parse(i.expiresAt) > now));
}

/**
 * The card's summary. /ai/history carries ids only, so the text comes from the
 * card's own (summary) field when the server adds it, else from the owner's
 * "ai_approval" notification for that card ("Mona is ready to pay 1,450 EGP …").
 */
export function cardSummary(item: AgentHistoryItem & { summary?: unknown }, notifications: { body_en?: string; title_en?: string; data?: Record<string, any> | null }[]): string {
  if (typeof item.summary === "string" && item.summary.trim()) return item.summary.trim();
  const n = notifications.find((x) => x.data?.toolCallId === item.id);
  return (n?.body_en || n?.title_en || "").trim();
}

/** The AI hub: payment links the AI salesperson prepared for a ready lead, waiting for the owner's OK. */
export const PaymentLinkApprovals: React.FC<{ t: T; isAr: boolean; hideWhenEmpty?: boolean }> = ({ t, isAr, hideWhenEmpty }) => {
  const ws = useOptionalWorkspace();
  const { notifications } = useApp();
  const role = ws?.serverRole ?? null;
  const manager = role === "owner" || role === "admin";
  const list = useLoad<AgentHistoryItem[] | "missing">(async () => {
    try { return await loadPendingPaymentRows(); }
    catch (e) { if (e instanceof AgentApiError && (e.status === 404 || e.status === 403)) return "missing"; throw e; }
  }, [], manager);
  const [states, setStates] = useState<Record<string, ProposalState>>({});
  // Answered cards stay on screen (with their link) until the page reloads.
  const [kept, setKept] = useState<Record<string, AgentHistoryItem>>({});
  useEffect(() => {
    if (!manager) return;
    const on = () => { void list.reload(); };
    window.addEventListener(AI_ACTION_EVENT, on);
    return () => window.removeEventListener(AI_ACTION_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager]);

  if (!manager || list.data === "missing") return null;
  const pending = list.data ?? [];
  const items = [...pending, ...Object.values(kept).filter((k) => !pending.some((p) => p.id === k.id))];
  if (hideWhenEmpty && (list.data === null || list.error || items.length === 0)) return null;

  const decide = async (item: AgentHistoryItem, confirm: boolean) => {
    setKept((k) => ({ ...k, [item.id]: item }));
    setStates((s) => ({ ...s, [item.id]: { status: "working" } }));
    try {
      if (confirm) {
        const r = await agentApi.confirm(item.id);
        setStates((s) => ({ ...s, [item.id]: { status: "done", result: r?.result } }));
      } else {
        await agentApi.reject(item.id);
        setStates((s) => ({ ...s, [item.id]: { status: "rejected" } }));
      }
      window.dispatchEvent(new CustomEvent(AI_ACTION_EVENT, { detail: { tool: "send_payment_link" } }));
    } catch (e) {
      setStates((s) => ({ ...s, [item.id]: { status: "failed", error: (e as Error)?.message } }));
    }
  };

  return (
    <section className={card + " space-y-3"} data-testid="payment-link-approvals">
      <h2 className="text-sm font-black text-white flex items-center gap-2">
        <CreditCard className="w-4 h-4 text-emerald-400" />{t("Leads ready to pay", "عملاء جاهزون للدفع")}
        {pending.length > 0 && <Badge tone="amber">{pending.length}</Badge>}
      </h2>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : list.data === null ? <Loading />
        : items.length === 0 ? <p className="text-xs text-white/60">{t("When a lead is ready to buy, Raqimo AI prepares the payment link here for your OK.", "عندما يكون العميل جاهزًا للشراء، يجهّز رقيمو رابط الدفع هنا لموافقتك.")}</p>
        : (
          <ul className="space-y-2">
            {items.map((i) => {
              const summary = cardSummary(i, notifications ?? []);
              const proposal: AgentProposal = { id: i.id, tool: "send_payment_link", arguments: i.arguments ?? {}, summary, problems: [] };
              if (role !== "owner") {
                const info = paymentCardInfo(i.arguments, summary);
                return (
                  <li key={i.id} className="p-3 rounded-2xl border border-white/10 text-xs space-y-1">
                    <p className="font-bold text-white" dir="auto">{summary || (info.lead ?? t("A lead is ready to pay", "عميل جاهز للدفع"))}</p>
                    <p className="text-[11px] text-white/60">{t("Waiting for the owner's OK.", "بانتظار موافقة المالك.")}</p>
                  </li>
                );
              }
              return (
                <li key={i.id}>
                  <ProposalConfirmation proposal={proposal} state={states[i.id]} isAr={isAr} t={t} onDecide={(c) => void decide(i, c)} />
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
};
