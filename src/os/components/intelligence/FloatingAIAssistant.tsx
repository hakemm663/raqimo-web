import React, { lazy, Suspense, useEffect } from "react";
import { Sparkles, X } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { agentChat, useAgentChatState } from "../../../lib/ai/agentChatStore";
import { pendingProposalCount } from "../../../lib/ai/agentChat";

/** The chat is downloaded when someone reaches for the button, not with every page. */
const loadChat = () => import("../../../components/ai/agent/AgentChat").then((m) => ({ default: m.AgentChat }));
const AgentChat = lazy(loadChat);
const warmChat = () => { void loadChat().catch(() => undefined); };

/**
 * Raqimo AI on every page: a floating launcher that opens the same agent chat
 * as the full AI page (one shared conversation, see agentChatStore).
 *
 * Opens from the launcher, ⌘/Ctrl+J, the command palette (workspace
 * `assistantOpen`), `raqimo:ai:open`, and `askRaqimo("…")` (`raqimo:ask`),
 * which also sends the question. On the full AI page the launcher is hidden
 * and `askRaqimo` sends straight into the page's chat.
 */
export const FloatingAIAssistant: React.FC = () => {
  const { language, activeSection, setActiveSection, assistantOpen, setAssistantOpen, assistantMinimized, setAssistantMinimized } = useWorkspace();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const onAiPage = activeSection === "ai";
  const open = assistantOpen && !assistantMinimized && !onAiPage;
  const pending = pendingProposalCount(useAgentChatState());

  useEffect(() => {
    const show = () => { setAssistantOpen(true); setAssistantMinimized(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setAssistantOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        if (open) setAssistantOpen(false); else show();
      }
    };
    const onAsk = (e: Event) => {
      const q = (e as CustomEvent<string>).detail;
      if (!onAiPage) show();
      if (typeof q === "string" && q.trim()) void agentChat.send(q);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("raqimo:ai:open", show);
    window.addEventListener("raqimo:ask", onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("raqimo:ai:open", show);
      window.removeEventListener("raqimo:ask", onAsk);
    };
  }, [open, onAiPage, setAssistantOpen, setAssistantMinimized]);

  if (onAiPage) return null;
  const label = t("Raqimo AI", "رقيمو AI");
  return (
    <>
      {open && (
        <div className="rq-ai-dock" role="dialog" aria-label={label} data-testid="ai-floating-panel">
          <Suspense fallback={<div className="grid h-full min-h-40 place-items-center" role="status"><span className="sr-only">{t("Loading…", "جارٍ التحميل…")}</span><Sparkles className="size-6 animate-pulse opacity-60" aria-hidden="true" /></div>}>
            <AgentChat variant="dock" onClose={() => setAssistantOpen(false)} onExpand={() => { setAssistantOpen(false); setActiveSection("ai"); }} />
          </Suspense>
        </div>
      )}
      <button type="button" data-testid="ai-floating-launcher" className="rq-ai-fab" aria-expanded={open} onPointerEnter={warmChat} onFocus={warmChat}
        onClick={() => { if (open) setAssistantOpen(false); else { setAssistantOpen(true); setAssistantMinimized(false); } }}
        aria-label={open ? t("Close Raqimo AI", "إغلاق رقيمو AI") : t("Open Raqimo AI", "افتح رقيمو AI")}
        title={`${label} (Ctrl/⌘ J)`}>
        {open ? <X aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
        {pending > 0 && !open && (
          <span className="absolute -top-1 -end-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-black shadow"
            aria-label={t(`${pending} actions waiting for you`, `${pending} إجراءات تنتظرك`)}>{pending}</span>
        )}
      </button>
    </>
  );
};
