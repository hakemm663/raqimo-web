import React, { useState } from "react";
import { tidyText } from "../../utils/tidyText";
import { ArrowRight, Bell, History, Sparkles } from "lucide-react";
import { card, ErrorBox, Loading, useLoad } from "../hr/ui";
import { isMissing, knowledgeApi, type AttentionItem } from "../ai/knowledgeApi";
import { sectionForHref } from "../../components/ai/agent/AgentMarkdown";
import type { NavSectionId } from "../types/shared";

type T = (en: string, ar: string) => string;

const when = (iso: string | null, isAr: boolean) =>
  iso ? new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

const TONE: Record<AttentionItem["severity"], string> = {
  urgent: "bg-rose-500/10 border-rose-500/20 text-rose-200",
  warn: "bg-amber-500/10 border-amber-500/20 text-amber-200",
  info: "bg-cyan-500/10 border-cyan-500/20 text-cyan-200",
};

/** Loads a feed; a 404 (not on this server yet) hides the card instead of showing an error. */
function useFeed<X>(fn: () => Promise<X[]>, enabled: boolean) {
  return useLoad<X[] | "missing">(async () => {
    try { return await fn(); } catch (e) { if (isMissing(e)) return "missing"; throw e; }
  }, [], enabled);
}

/**
 * The owner's autopilot view on Home: what Raqimo AI and the automations need
 * from them, and what already happened while they were away (deal won →
 * project → tasks assigned → people notified). Real rows only.
 */
export const AgentFeed: React.FC<{ t: T; isAr: boolean; go: (s: NavSectionId) => void }> = ({ t, isAr, go }) => {
  const attention = useFeed(() => knowledgeApi.attention(), true);
  const history = useFeed(() => knowledgeApi.history(30), true);
  const [all, setAll] = useState(false);
  const open = (href: string | null) => { const s = href ? sectionForHref(href) : null; if (s) go(s); };

  // Neither feed exists on this server: show nothing.
  if (attention.data === "missing" && history.data === "missing") return null;

  const items = attention.data === "missing" ? [] : attention.data;
  const hist = history.data === "missing" || !history.data ? [] : history.data;
  const shown = all ? hist : hist.slice(0, 8);

  return (
    <div className="grid lg:grid-cols-2 gap-4" data-testid="agent-feed">
      {attention.data !== "missing" && (
        <section className={card + " space-y-2"}>
          <h2 className="text-sm font-black text-white flex items-center gap-2"><Bell className="w-4 h-4 text-amber-400" />{t("Needs your attention", "يحتاج انتباهك")}</h2>
          {attention.error ? <ErrorBox message={attention.error} onRetry={attention.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
            : !items ? <Loading />
            : items.length === 0 ? <p className="text-xs text-emerald-400">{t("Nothing is waiting for you. Raqimo AI will put approvals and problems here.", "لا شيء ينتظرك. سيضع رقيمو هنا ما يحتاج موافقتك والمشكلات.")}</p>
            : items.map((a) => {
              const target = a.href ? sectionForHref(a.href) : null;
              const body = (
                <>
                  <span className="min-w-0"><b className="block" dir="auto">{tidyText((isAr && a.titleAr) || a.title, isAr)}{a.count && a.count > 1 ? <span className="ms-1.5 rounded-md bg-white/10 px-1.5 text-[10px] tabular-nums">{a.count}</span> : null}</b>{(isAr ? a.bodyAr || a.body : a.body) && <span className="block opacity-80 line-clamp-2" dir="auto">{tidyText(isAr ? a.bodyAr || a.body : a.body, isAr)}</span>}<span className="block text-[10px] opacity-60">{when(a.createdAt, isAr)}</span></span>
                  {target && <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" />}
                </>
              );
              return target ? (
                <button key={a.id} onClick={() => open(a.href)} className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-xs text-start cursor-pointer min-h-11 ${TONE[a.severity]}`}>{body}</button>
              ) : <div key={a.id} className={`flex items-center justify-between gap-3 p-3 rounded-2xl border text-xs ${TONE[a.severity]}`}>{body}</div>;
            })}
        </section>
      )}
      {history.data !== "missing" && (
        <section className={card + " space-y-2"}>
          <h2 className="text-sm font-black text-white flex items-center gap-2"><History className="w-4 h-4 text-cyan-400" />{t("What happened while you were away", "ما حدث أثناء غيابك")}</h2>
          {history.error ? <ErrorBox message={history.error} onRetry={history.reload} retryLabel={t("Retry", "إعادة المحاولة")} />
            : !history.data ? <Loading />
            : hist.length === 0 ? <p className="text-xs text-white/50">{t("No activity yet. When a lead buys, Raqimo opens the project, assigns the tasks and notes every step here.", "لا نشاط بعد. عندما يشتري عميل، يفتح رقيمو المشروع ويوزع المهام ويسجل كل خطوة هنا.")}</p>
            : (
              <>
                <ol className="relative space-y-2 ps-4 border-s border-white/10">
                  {shown.map((h) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -start-[1.32rem] top-1.5 w-2 h-2 rounded-full bg-cyan-400" aria-hidden="true" />
                      <button type="button" disabled={!h.href || !sectionForHref(h.href)} onClick={() => open(h.href)} className="w-full text-start text-xs cursor-pointer disabled:cursor-default">
                        <span className="block text-white" dir="auto">{tidyText((isAr && h.titleAr) || h.title, isAr)}</span>
                        <span className="block text-[10px] text-white/40">{[h.actor, when(h.createdAt, isAr)].filter(Boolean).join(" · ")}{h.type.startsWith("ai") && <Sparkles className="inline w-3 h-3 ms-1 text-cyan-400" aria-label="AI" />}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                {hist.length > 8 && <button className="text-[11px] font-bold text-cyan-400 cursor-pointer min-h-11" onClick={() => setAll(!all)}>{all ? t("Show less", "عرض أقل") : t(`Show all (${hist.length})`, `عرض الكل (${hist.length})`)}</button>}
              </>
            )}
        </section>
      )}
    </div>
  );
};
