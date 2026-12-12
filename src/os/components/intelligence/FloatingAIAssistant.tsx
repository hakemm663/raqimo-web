import React, { useEffect, useState } from "react";
import {
  Sparkles,
  X,
  Minimize2,
  Send,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  RotateCcw,
  Bot,
  ArrowUpRight,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { getContextualQuickPrompts } from "../../utils/intelligenceMetrics";

export const FloatingAIAssistant: React.FC = () => {
  const {
    data,
    language,
    activeSection,
    assistantOpen,
    setAssistantOpen,
    assistantMinimized,
    setAssistantMinimized,
    assistantActiveAgentId,
    setAssistantActiveAgentId,
    assistantMessages,
    sendAssistantPrompt,
    clearAssistantMessages,
    approveAndExecuteAgentAction,
    rejectAgentAction,
    setActiveSection,
  } = useWorkspace();

  const isAr = language === "ar";
  const [input, setInput] = useState("");
  const currentAgent = data.aiAgents.find((a) => a.id === assistantActiveAgentId) || data.aiAgents[0];

  const quickPrompts = getContextualQuickPrompts(activeSection, isAr);

  const pendingProposalsCount = assistantMessages.reduce(
    (sum, m) => sum + (m.proposals?.filter((p) => p.status === "proposed").length || 0),
    0
  );

  useEffect(() => {
    if (!assistantOpen || assistantMinimized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAssistantMinimized(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [assistantOpen, assistantMinimized, setAssistantMinimized]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendAssistantPrompt(input);
    setInput("");
  };

  if (!assistantOpen || assistantMinimized) {
    return (
      <button
        type="button"
        data-testid="ai-floating-launcher"
        onClick={() => {
          setAssistantOpen(true);
          setAssistantMinimized(false);
        }}
        className="fixed bottom-5 end-5 z-[70] w-14 h-14 rounded-full bg-brand-gradient text-white shadow-2xl hover:opacity-95 transition-transform hover:scale-105 flex items-center justify-center cursor-pointer"
        aria-label={isAr ? "فتح مساعد رقيمو الذكي" : "Open Raqimo AI Assistant"}
        title={isAr ? "مساعد رقيمو الذكي" : "Raqimo AI Assistant"}
      >
        <Sparkles className="w-6 h-6" />
        {pendingProposalsCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-black text-[10px] font-black font-mono flex items-center justify-center shadow">
            {pendingProposalsCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-4 end-4 z-[75] w-[calc(100vw-2rem)] sm:w-[410px] h-[550px] max-h-[82vh] rounded-3xl bg-[#0F0F0F] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "مساعد رقيمو الذكي" : "Raqimo AI Assistant"}
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#0A0A0A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-gradient text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {isAr ? currentAgent?.nameAr : currentAgent?.name}
            </p>
            <p className="text-[10px] text-cyan-400 font-mono truncate">
              {currentAgent?.providerId} · {currentAgent?.model} · {activeSection}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={clearAssistantMessages}
            aria-label={isAr ? "محادثة جديدة" : "New chat"}
            title={isAr ? "محادثة جديدة" : "New chat"}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setAssistantMinimized(true)}
            aria-label={isAr ? "تصغير المساعد" : "Minimize AI Assistant"}
            title={isAr ? "تصغير إلى أيقونة" : "Minimize to floating icon"}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setAssistantOpen(false)}
            aria-label="Close AI Assistant"
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!assistantMinimized && (
        <>
          {/* Agent Selector */}
          <div className="px-3 py-2 border-b border-white/5 bg-[#0A0A0A]/50 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10px] text-white/50 font-bold uppercase">
              {isAr ? "الوكيل:" : "Agent:"}
            </span>
            <select
              value={assistantActiveAgentId}
              onChange={(e) => setAssistantActiveAgentId(e.target.value)}
              className="flex-1 bg-[#0F0F0F] border border-white/10 rounded-xl px-2 py-1 text-[11px] text-white focus:outline-none"
            >
              {data.aiAgents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {isAr ? ag.nameAr : ag.name} ({ag.roleTemplate})
                </option>
              ))}
            </select>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {assistantMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"} space-y-2`}
              >
                <div
                  className={`max-w-[92%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-brand-gradient text-white font-medium"
                      : "bg-[#0A0A0A] border border-white/10 text-white/90"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.proposals && msg.proposals.length > 0 && (
                  <div className="w-full space-y-2">
                    {msg.proposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="p-3 rounded-2xl bg-[#0A0A0A] border border-cyan-500/20 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-white">
                            {isAr ? prop.titleAr : prop.titleEn}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 font-mono text-[10px] shrink-0">
                            L{prop.approvalLevel}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/60">
                          {isAr ? prop.summaryAr : prop.summaryEn}
                        </p>
                        {(prop.rationaleEn || prop.rationaleAr) && (
                          <p className="text-[10px] text-cyan-400/90 leading-relaxed">
                            {isAr ? prop.rationaleAr || prop.rationaleEn : prop.rationaleEn || prop.rationaleAr}
                          </p>
                        )}
                        {prop.affectedRecords && prop.affectedRecords.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {prop.affectedRecords.map((rec) => (
                              <span
                                key={rec}
                                className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-mono text-white/75"
                              >
                                {rec}
                              </span>
                            ))}
                          </div>
                        )}
                        {prop.executionError && (
                          <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[10px] text-rose-400 flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            <span>{prop.executionError}</span>
                          </div>
                        )}

                        {prop.status === "proposed" ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => approveAndExecuteAgentAction(msg.id, prop.id)}
                              className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-400 font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isAr ? "اعتماد وتنفيذ" : "Approve & Execute"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectAgentAction(msg.id, prop.id)}
                              className="py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-400 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isAr ? "رفض" : "Reject"}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between pt-1">
                            <span
                              className={`text-[10px] font-bold flex items-center gap-1 ${
                                prop.status === "executed"
                                  ? "text-emerald-400"
                                  : prop.status === "blocked"
                                  ? "text-rose-400"
                                  : "text-white/50"
                              }`}
                            >
                              {prop.status === "blocked" && <ShieldAlert className="w-3 h-3" />}
                              {prop.status.toUpperCase()}
                            </span>
                            {prop.targetSection && prop.status === "executed" && (
                              <button
                                type="button"
                                onClick={() => setActiveSection(prop.targetSection!)}
                                className="text-[10px] font-bold text-cyan-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>{isAr ? "عرض السجل" : "Open section"}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-t border-white/5 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => sendAssistantPrompt(qp)}
                className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-white/80 whitespace-nowrap cursor-pointer shrink-0"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-white/10 bg-[#0A0A0A] flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isAr ? "اسأل المساعد أو اطلب إجراءً..." : "Ask Raqimo AI or request an action..."}
              className="flex-1 bg-[#0F0F0F] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-500/40"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-brand-gradient text-white cursor-pointer hover:opacity-95 shrink-0"
              aria-label="Send prompt"
            >
              <Send className="w-4 h-4 rtl:rotate-180" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
