import React, { useEffect, useState } from "react";
import { BadgePercent, Check, Loader2, X } from "lucide-react";
import { Badge, btnGhost, btnPrimary, card, ErrorBox, Loading, useLoad } from "../hr/ui";
import { useOptionalWorkspace } from "../context/WorkspaceContext";
import { agentApi, AgentApiError, AI_ACTION_EVENT, type AgentHistoryItem } from "./agentApi";
import { discountSummary } from "./discount";

export { discountSummary, handoffScenarioLabel, planLabel } from "./discount";

type T = (en: string, ar: string) => string;

/**
 * Pending approve_discount cards, filtered by the server (`tool=approve_discount`). A backend that does not
 * know `tool` yet rejects it (400, strict validation): then read the newest 100 pending and filter here.
 */
export async function loadPendingDiscountRows(api: Pick<typeof agentApi, "history"> = agentApi): Promise<AgentHistoryItem[]> {
  try { return (await api.history("pending", 100, "approve_discount"))?.items ?? []; }
  catch (e) {
    if (!(e instanceof AgentApiError && e.status === 400)) throw e;
    return (await api.history("pending", 100))?.items ?? [];
  }
}
export const pendingDiscountsFrom = (items: AgentHistoryItem[], now = Date.now()) =>
  items.filter((i) => i.tool === "approve_discount" && i.status === "pending" && (!i.expiresAt || Date.parse(i.expiresAt) > now));

/** Pending discount approvals (approve_discount cards). `null` while loading; "missing" when this server has no history. */
export function usePendingDiscounts(enabled: boolean) {
  const r = useLoad<AgentHistoryItem[] | "missing">(async () => {
    try {
      return pendingDiscountsFrom(await loadPendingDiscountRows());
    } catch (e) {
      if (e instanceof AgentApiError && (e.status === 404 || e.status === 403)) return "missing";
      throw e;
    }
  }, [], enabled);
  useEffect(() => {
    if (!enabled) return;
    const on = () => { void r.reload(); };
    window.addEventListener(AI_ACTION_EVENT, on);
    return () => window.removeEventListener(AI_ACTION_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return r;
}

/**
 * Approve / Reject one discount request. Only the owner who was asked can
 * decide (the backend runs the card only for that person — POST /ai/confirm/:id).
 */
export const DiscountDecision: React.FC<{ toolCallId: string; t: T; pending: boolean | null; onDone?: () => void }> = ({ toolCallId, t, pending, onDone }) => {
  const ws = useOptionalWorkspace();
  const role = ws?.serverRole ?? null;
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [done, setDone] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (role !== "owner" && role !== "admin") return null;
  if (done) return <Badge tone={done === "approved" ? "green" : "grey"}>{done === "approved" ? t("Approved", "تمت الموافقة") : t("Rejected", "مرفوض")}</Badge>;
  if (pending === false) return <Badge tone="grey">{t("Already decided or expired", "تم البت فيه أو انتهت مدته")}</Badge>;
  if (role !== "owner") return <p className="text-[11px] text-white/60">{t("Waiting for the owner's OK.", "بانتظار موافقة المالك.")}</p>;

  const decide = async (approve: boolean) => {
    setBusy(approve ? "approve" : "reject"); setError(null);
    try {
      if (approve) await agentApi.confirm(toolCallId); else await agentApi.reject(toolCallId);
      setDone(approve ? "approved" : "rejected");
      window.dispatchEvent(new CustomEvent(AI_ACTION_EVENT, { detail: { tool: "approve_discount" } }));
      ws?.pushToast?.(approve ? t("Discount approved — the team was told.", "تمت الموافقة على الخصم — وأُبلغ الفريق.") : t("Discount request rejected.", "تم رفض طلب الخصم."));
      onDone?.();
    } catch (e) {
      setError((e as Error)?.message || t("That didn't work. Try again.", "لم ينجح ذلك. حاول مرة أخرى."));
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary + " min-h-11"} disabled={!!busy || pending === null} onClick={() => void decide(true)} data-testid="discount-approve">
          {busy === "approve" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}{t("Approve", "موافقة")}
        </button>
        <button type="button" className={btnGhost + " min-h-11"} disabled={!!busy || pending === null} onClick={() => void decide(false)} data-testid="discount-reject">
          {busy === "reject" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}{t("Reject", "رفض")}
        </button>
      </div>
      {error && <p className="text-[11px] text-rose-400" role="alert">{error}</p>}
    </div>
  );
};

/** AI hub card: every discount the AI salesperson is waiting on the owner for. */
export const DiscountApprovals: React.FC<{ t: T; isAr: boolean; hideWhenEmpty?: boolean }> = ({ t, isAr, hideWhenEmpty }) => {
  const ws = useOptionalWorkspace();
  const manager = ws?.serverRole === "owner" || ws?.serverRole === "admin";
  const list = usePendingDiscounts(manager);
  if (!manager || list.data === "missing") return null;
  const items = list.data ?? [];
  // Above the chat: only take room when something is actually waiting.
  if (hideWhenEmpty && (list.data === null || list.error || items.length === 0)) return null;
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }) : "");

  return (
    <section className={card + " space-y-3"} data-testid="discount-approvals">
      <h2 className="text-sm font-black text-white flex items-center gap-2">
        <BadgePercent className="w-4 h-4 text-amber-400" />{t("Discounts waiting for your OK", "خصومات بانتظار موافقتك")}
        {items.length > 0 && <Badge tone="amber">{items.length}</Badge>}
      </h2>
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
        : list.data === null ? <Loading />
        : items.length === 0 ? <p className="text-xs text-white/60">{t("No discount requests. When a lead asks for a price the playbook doesn't allow, the AI asks you here.", "لا توجد طلبات خصم. عندما يطلب عميل سعرًا لا تسمح به خطة البيع، يسألك الذكاء هنا.")}</p>
        : (
          <ul className="space-y-2">
            {items.map((i) => {
              const a = i.arguments ?? {};
              return (
                <li key={i.id} className="p-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-white">{discountSummary(a, isAr)}</p>
                      {typeof a.requested === "string" && <p className="text-white/70 mt-0.5" dir="auto">{a.requested}</p>}
                      {typeof a.reason === "string" && a.reason && <p className="text-white/60 mt-0.5" dir="auto">{a.reason}</p>}
                    </div>
                    <span className="text-[10px] text-white/60 shrink-0">{when(i.createdAt)}</span>
                  </div>
                  {i.expiresAt && <p className="text-[10px] text-white/60">{t("Expires", "ينتهي")} {when(i.expiresAt)}</p>}
                  <DiscountDecision toolCallId={i.id} t={t} pending onDone={() => void list.reload()} />
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
};
