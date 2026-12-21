import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, Loader2, Minimize2, RotateCcw, Send, Sparkles, X, XCircle } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { agentApi, AgentProposal, AI_ACTION_EVENT, actionLabel } from "../../ai/agentApi";

type PState = { status: "pending" | "working" | "done" | "rejected" | "failed"; error?: string };
interface Msg { id: string; role: "user" | "assistant"; text: string; proposals?: AgentProposal[]; states?: Record<string, PState>; error?: boolean }

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function promptsFor(section: string, isAr: boolean): string[] {
  const t = (en: string, ar: string) => (isAr ? ar : en);
  if (section.startsWith("hr-") || section.startsWith("team")) return [t("Who is on leave this week?", "مين في إجازة الأسبوع ده؟"), t("Any leave requests waiting for me?", "فيه طلبات إجازة مستنية موافقتي؟")];
  if (section.startsWith("crm") || section.startsWith("sales") || section.startsWith("social")) return [t("Which follow-ups are overdue?", "إيه المتابعات المتأخرة؟"), t("What's in my pipeline this month?", "إيه الصفقات المفتوحة الشهر ده؟"), t("Any unread customer chats?", "فيه رسايل عملاء مش مقروءة؟")];
  return [t("How much am I waiting to collect?", "قد إيه فلوس مستني أحصّلها؟"), t("What were my biggest expenses this month?", "إيه أكبر مصاريفي الشهر ده؟"), t("What needs my attention today?", "إيه اللي محتاج انتباهي النهارده؟")];
}

/** Raqimo AI: reads your live data with your permissions and acts only when you confirm. */
export const FloatingAIAssistant: React.FC = () => {
  const { language, activeSection, assistantOpen, setAssistantOpen, assistantMinimized, setAssistantMinimized, pushToast } = useWorkspace();
  const isAr = language === "ar";
  const t = useCallback((en: string, ar: string) => (isAr ? ar : en), [isAr]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const restored = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const open = assistantOpen && !assistantMinimized;

  // Bring back the last conversation (last 24h) the first time the panel opens.
  useEffect(() => {
    if (!open || restored.current) return;
    restored.current = true;
    agentApi.latest().then((r) => {
      if (!r.conversationId || !r.messages.length) return;
      setConversationId(r.conversationId);
      setMsgs((cur) => (cur.length ? cur : r.messages.map((m) => ({ id: m.id, role: m.role, text: m.content }))));
    }).catch(() => undefined);
  }, [open]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAssistantMinimized(true); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setAssistantMinimized]);

  const send = useCallback(async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput("");
    setMsgs((m) => [...m, { id: uid(), role: "user", text: question }]);
    setBusy(true);
    try {
      const r = await agentApi.ask(question, conversationId);
      setConversationId(r.conversationId);
      setMsgs((m) => [...m, r.type === "proposal"
        ? { id: uid(), role: "assistant", text: r.message, proposals: r.proposals, states: Object.fromEntries(r.proposals.map((p) => [p.id, { status: "pending" as const }])) }
        : { id: uid(), role: "assistant", text: r.answer }]);
    } catch (e) {
      setMsgs((m) => [...m, { id: uid(), role: "assistant", text: e instanceof Error ? e.message : String(e), error: true }]);
    } finally {
      setBusy(false);
    }
  }, [busy, conversationId]);

  // askRaqimo("…") from any page opens the assistant and sends the question.
  useEffect(() => {
    const onAsk = (e: Event) => {
      const q = (e as CustomEvent<string>).detail;
      setAssistantOpen(true); setAssistantMinimized(false);
      if (typeof q === "string" && q.trim()) void send(q);
    };
    window.addEventListener("raqimo:ask", onAsk);
    return () => window.removeEventListener("raqimo:ask", onAsk);
  }, [send, setAssistantOpen, setAssistantMinimized]);

  const setState = (msgId: string, pid: string, s: PState) =>
    setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, states: { ...x.states, [pid]: s } } : x)));

  const decide = async (msgId: string, p: AgentProposal, confirm: boolean) => {
    setState(msgId, p.id, { status: "working" });
    try {
      if (confirm) {
        await agentApi.confirm(p.id);
        setState(msgId, p.id, { status: "done" });
        pushToast(t("Done", "تم"), p.summary, "success");
        window.dispatchEvent(new CustomEvent(AI_ACTION_EVENT, { detail: { tool: p.tool } }));
      } else {
        await agentApi.reject(p.id);
        setState(msgId, p.id, { status: "rejected" });
      }
    } catch (e) {
      setState(msgId, p.id, { status: "failed", error: e instanceof Error ? e.message : String(e) });
    }
  };

  const pending = msgs.reduce((n, m) => n + Object.values(m.states ?? {}).filter((s) => s.status === "pending").length, 0);

  if (!open) {
    return (
      <button type="button" data-testid="ai-floating-launcher"
        onClick={() => { setAssistantOpen(true); setAssistantMinimized(false); }}
        className={`fixed ${activeSection === "social-inbox" ? "bottom-28 lg:bottom-5" : "bottom-5"} end-5 z-[70] w-14 h-14 rounded-full bg-brand-gradient text-white shadow-2xl hover:opacity-95 transition-transform hover:scale-105 flex items-center justify-center cursor-pointer`}
        aria-label={t("Open Raqimo AI", "فتح رقيمو الذكي")} title={t("Raqimo AI", "رقيمو الذكي")}>
        <Sparkles className="w-6 h-6" />
        {pending > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-black text-[10px] font-black flex items-center justify-center shadow">{pending}</span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 end-4 z-[75] w-[calc(100vw-2rem)] sm:w-[420px] h-[580px] max-h-[84vh] rounded-3xl bg-[#0F0F0F] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
      role="dialog" aria-label={t("Raqimo AI", "رقيمو الذكي")}>
      <div className="px-4 py-3 border-b border-white/10 bg-[#0A0A0A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-gradient text-white flex items-center justify-center shrink-0"><Bot className="w-4 h-4" /></div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{t("Raqimo AI", "رقيمو الذكي")}</p>
            <p className="text-[10px] text-white/50 truncate">{t("Reads your live data · acts only when you confirm", "يقرأ بياناتك الحية · وينفّذ بعد تأكيدك فقط")}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={() => { setMsgs([]); setConversationId(undefined); }} title={t("New chat", "محادثة جديدة")} aria-label={t("New chat", "محادثة جديدة")}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"><RotateCcw className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setAssistantMinimized(true)} title={t("Minimize", "تصغير")} aria-label={t("Minimize", "تصغير")}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"><Minimize2 className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setAssistantOpen(false)} title={t("Close", "إغلاق")} aria-label={t("Close", "إغلاق")}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite">
        {msgs.length === 0 && (
          <div className="space-y-3">
            <p className="text-xs text-white/70 leading-relaxed">
              {t("Ask about your money, sales, team or chats — or tell me what to do: “add Mona as a lead from Instagram”, “move the Nile deal to negotiation”, “remind Ahmed about invoice INV-0012”.",
                 "اسألني عن فلوسك ومبيعاتك وفريقك ومحادثاتك — أو قولّي أعمل إيه: «ضيف منى كعميل محتمل من إنستجرام»، «انقل صفقة النيل للتفاوض»، «فكّر أحمد بفاتورة INV-0012».")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {promptsFor(activeSection, isAr).map((q) => (
                <button key={q} type="button" onClick={() => void send(q)} className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-white/80 cursor-pointer text-start">{q}</button>
              ))}
            </div>
          </div>
        )}

        {msgs.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div dir="auto" className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap text-start ${m.role === "user" ? "bg-brand-gradient text-white" : m.error ? "bg-rose-500/10 border border-rose-500/30 text-rose-300" : "bg-white/5 border border-white/10 text-white/85"}`}>
              {m.text}
              {m.proposals?.map((p) => {
                const s = m.states?.[p.id] ?? { status: "pending" as const };
                const blocked = p.problems.length > 0;
                return (
                  <div key={p.id} className="mt-2 p-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 space-y-2 whitespace-normal">
                    <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wide">{actionLabel(p.tool, isAr)}</p>
                    <p className="text-xs font-semibold text-white">{p.summary}</p>
                    {blocked && (
                      <ul className="space-y-0.5">{p.problems.map((x) => <li key={x} className="flex gap-1.5 text-[11px] text-amber-400"><AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />{x}</li>)}</ul>
                    )}
                    {s.status === "pending" && (
                      <div className="flex gap-1.5">
                        <button type="button" disabled={blocked} onClick={() => void decide(m.id, p, true)} className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:pointer-events-none"><CheckCircle2 className="w-3.5 h-3.5" />{t("Confirm", "تأكيد")}</button>
                        <button type="button" onClick={() => void decide(m.id, p, false)} className="flex-1 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"><XCircle className="w-3.5 h-3.5" />{t("Cancel", "إلغاء")}</button>
                      </div>
                    )}
                    {s.status === "working" && <p className="text-[11px] text-white/50 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" />{t("Working…", "جارٍ التنفيذ…")}</p>}
                    {s.status === "done" && <p className="text-[11px] text-emerald-400 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />{t("Done", "تم")}</p>}
                    {s.status === "rejected" && <p className="text-[11px] text-white/50">{t("Cancelled", "تم الإلغاء")}</p>}
                    {s.status === "failed" && <p className="text-[11px] text-rose-400">{s.error}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-[11px] text-white/50"><Loader2 className="w-3.5 h-3.5 animate-spin" />{t("Checking your data…", "بشوف بياناتك…")}</div>}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="p-3 border-t border-white/10 bg-[#0A0A0A] flex gap-2 shrink-0">
        <input dir="auto" value={input} onChange={(e) => setInput(e.target.value)} maxLength={2000} disabled={busy}
          placeholder={t("Ask or tell Raqimo what to do…", "اسأل رقيمو أو قوله يعمل إيه…")} aria-label={t("Message Raqimo AI", "رسالة لرقيمو")}
          className="flex-1 px-3 py-2 rounded-xl bg-[#0F0F0F] border border-white/10 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-500/50" />
        <button type="submit" disabled={busy || !input.trim()} aria-label={t("Send", "إرسال")}
          className="w-9 h-9 rounded-xl bg-brand-gradient text-white flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:pointer-events-none"><Send className="w-4 h-4" /></button>
      </form>
    </div>
  );
};
