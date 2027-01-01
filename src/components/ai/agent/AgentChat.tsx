/**
 * Raqimo AI — one agent chat for the full AI page and the floating assistant.
 *
 * Composed the way shadcn AI Elements' Chat pattern does it
 * (https://ui.shadcn.com/docs/ai-elements/base/chat): Message turns inside a
 * Message Scroller, the agent's steps as Trace rows inside each reply, and the
 * Prompt Input at the bottom. Data comes from the shared store
 * (src/lib/ai/agentChatStore.ts), which reads `/ai/ask/stream` with a
 * fallback to `/ai/ask`. Everything shown is real run data; parts the backend
 * did not send are not rendered.
 */
import { AnswerCharts } from "./AnswerCharts";
import React, { useState, useCallback, useEffect, useMemo } from "react";
import { ArrowDown, Check, Copy, History, Maximize2, MessageSquarePlus, Mic, Pencil, RefreshCw, RotateCcw, Sparkles, X } from "lucide-react";
import { Bubble, BubbleContent } from "@/src/components/ui/bubble";
import { Button } from "@/src/components/ui/button";
import { Marker, MarkerContent } from "@/src/components/ui/marker";
import { Message, MessageContent, MessageFooter } from "@/src/components/ui/message";
import {
  MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport,
} from "@/src/components/ui/message-scroller";
import { Skeleton } from "@/src/components/ui/skeleton";
import { Trace } from "@/src/components/ui/trace";
import { cn } from "@/src/lib/utils";
import { useApp } from "../../../context/AppContext";
import { useOptionalWorkspace } from "../../../os/context/WorkspaceContext";
import { AI_ACTION_EVENT, actionLabel } from "../../../os/ai/agentApi";
import type { NavSectionId } from "../../../os/types/shared";
import { agentChat, useAgentChatState } from "../../../lib/ai/agentChatStore";
import { setAskSection } from "../../../lib/ai/askClient";
import { latestUsage, runningTurn, type AssistantTurn, type Turn } from "../../../lib/ai/agentChat";
import type { AgentProposal } from "../../../lib/ai/askContract";
import { AgentMarkdown } from "./AgentMarkdown";
import { ErrorRow, PendingRow, SourcesRow, StepsRow, type T } from "./AgentTrace";
import { ProposalConfirmation } from "./ProposalConfirmation";
import { MessageFiles, switchedText } from "./ChatFiles";
import { loadLinkedModels } from "../../../lib/ai/linkedModels";
import type { ChatFile } from "../../../lib/ai/chatFiles";
import { PlanCard } from "./PlanCard";
import { pictureAfterSave } from "../../../os/social/postCard";
import { ChatHistory } from "./ChatHistory";
import { ContextUsage, PromptInput, QueueRow, SuggestionRow } from "./AgentComposer";

function starterPrompts(section: string | undefined, t: T): string[] {
  const s = section ?? "";
  if (s.startsWith("hr-")) return [t("Who is on leave this week?", "مين في إجازة الأسبوع ده؟"), t("Any leave requests waiting for me?", "فيه طلبات إجازة مستنية موافقتي؟")];
  if (s.startsWith("crm") || s.startsWith("social")) return [t("Which follow-ups are overdue?", "إيه المتابعات المتأخرة؟"), t("What's in my pipeline this month?", "إيه الصفقات المفتوحة الشهر ده؟"), t("Any unread customer chats?", "فيه رسايل عملاء مش مقروءة؟")];
  return [
    t("How much am I waiting to collect?", "كم لي عند العملاء؟"),
    t("What were my biggest expenses this month?", "ما أكبر مصروفاتي هذا الشهر؟"),
    t("Which services made me the most money?", "أي خدمة جلبت لي أكثر دخل؟"),
    t("Record a 5000 rent expense", "سجّل مصروف إيجار 5000"),
  ];
}

const clock = (at: number, isAr: boolean) =>
  at ? new Date(at).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "";

const CopyButton: React.FC<{ text: string; t: T; label?: string }> = ({ text, t, label }) => {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button variant="ghost" size="icon-sm" aria-label={copied ? t("Copied", "نُسخ") : label ?? t("Copy answer", "نسخ الرد")} title={t("Copy", "نسخ")}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
      }}>
      {copied ? <Check /> : <Copy />}
    </Button>
  );
};

/** A campaign is several posts: one tap saves them all as drafts. Each card can still be rejected or edited first. */
const ApproveAll: React.FC<{ turn: AssistantTurn; t: T; onDecide: (turn: AssistantTurn, p: AgentProposal, confirm: boolean) => Promise<void> | void }> = ({ turn, t, onDecide }) => {
  const [busy, setBusy] = useState(false);
  const waiting = turn.proposals.filter((p) => p.tool === "draft_social_post" && (p.arguments?.mode ?? "draft") === "draft" && p.autonomy !== "suggest"
    && !p.problems?.length && ["pending", "failed"].includes(turn.proposalStates[p.id]?.status ?? "pending"));
  if (waiting.length < 2 && !busy) return null;
  return (
    <Button size="sm" className="self-start" disabled={busy} data-testid="ai-approve-all" onClick={async () => {
      setBusy(true);
      try { for (const p of waiting) await onDecide(turn, p, true); } finally { setBusy(false); }
    }}>{busy ? t("Saving the drafts…", "جارٍ حفظ المسودات…") : t(`Save all ${waiting.length} as drafts`, `احفظ الـ ${waiting.length} كمسودات`)}</Button>
  );
};

const AssistantMessage: React.FC<{
  turn: AssistantTurn;
  isLast: boolean;
  busy: boolean;
  isAr: boolean;
  t: T;
  onNavigate?: (s: NavSectionId) => void;
  onDecide: (turn: AssistantTurn, p: AgentProposal, confirm: boolean) => Promise<void> | void;
}> = ({ turn, isLast, busy, isAr, t, onNavigate, onDecide }) => {
  const live = turn.status === "pending" || turn.status === "streaming";
  // The "answer" step is the reply itself; it is listed only when it failed (e.g. the run hit its time budget).
  const { business } = useApp();
  const steps = turn.steps.filter((s) => s.kind !== "answer" || s.status === "error");
  // The model's private notes are never shown, also not those saved with older chats: the steps say what was really read.
  const hasActivity = steps.length > 0;
  return (
    <Message data-testid="ai-assistant-turn" data-status={turn.status} className="group/turn">
      <MessageContent className="gap-3">
        {hasActivity && (
          <Trace>
            {steps.length > 0 && <StepsRow steps={steps} turnStatus={turn.status} t={t} />}
          </Trace>
        )}
        {live && !hasActivity && !turn.answer && <PendingRow t={t} />}
        {turn.answer && <AgentMarkdown text={turn.answer} onNavigate={onNavigate} />}
        {turn.status === "done" && !!turn.charts?.length && <AnswerCharts charts={turn.charts} isAr={isAr} t={t} businessName={business?.businessName} />}
        {turn.plan && <PlanCard plan={turn.plan} proposals={turn.proposals} states={turn.proposalStates} steps={turn.steps} t={t} />}
        <ApproveAll turn={turn} t={t} onDecide={onDecide} />
        {turn.proposals.map((p) => (
          <ProposalConfirmation key={p.id} proposal={p} state={turn.proposalStates[p.id]} isAr={isAr} t={t} onDecide={(c) => onDecide(turn, p, c)}
            onEdit={() => agentChat.editDraft(t(`Change this before doing it — ${p.summary || actionLabel(p.tool, false)}: `, `غيّر هذا قبل التنفيذ — ${p.summary || actionLabel(p.tool, true)}: `))} />
        ))}
        {turn.switched && <p role="status" className="text-xs text-muted-foreground">{switchedText(turn.switched, t)}</p>}
        {turn.status === "done" && turn.citations.length > 0 && <SourcesRow citations={turn.citations} onNavigate={onNavigate} t={t} />}
        {turn.status === "error" && turn.error?.code === "no_reply" && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{t("No reply was saved for this question.", "لم يُحفظ رد على هذا السؤال.")}</span>
            {isLast && !busy && <Button variant="outline" size="sm" onClick={() => void agentChat.rerun(turn.id)}><RotateCcw data-icon="inline-start" />{t("Ask again", "اسأل مرة أخرى")}</Button>}
          </div>
        )}
        {turn.status === "error" && turn.error && turn.error.code !== "no_reply" && (
          <ErrorRow error={turn.error} onRetry={isLast && !busy ? () => void agentChat.rerun(turn.id) : undefined} t={t} />
        )}
        {turn.status === "aborted" && (
          <div className="flex flex-wrap items-center gap-2">
            <Marker className="w-auto text-xs"><MarkerContent>{t("Stopped", "تم الإيقاف")}</MarkerContent></Marker>
            {isLast && !busy && (
              <Button variant="outline" size="sm" onClick={() => void agentChat.rerun(turn.id)}><RotateCcw data-icon="inline-start" />{t("Try again", "حاول مرة أخرى")}</Button>
            )}
          </div>
        )}
        {turn.status === "done" && turn.answer && (
          <MessageFooter className={cn("-ms-2 gap-0.5 px-0 transition-opacity duration-150", !isLast && "opacity-0 group-hover/turn:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100")}>
            <CopyButton text={turn.answer} t={t} />
            {isLast && !busy && turn.question && (
              <Button variant="ghost" size="icon-sm" aria-label={t("Regenerate the answer", "أعد توليد الرد")} title={t("Regenerate", "إعادة التوليد")}
                onClick={() => void agentChat.rerun(turn.id)}>
                <RefreshCw />
              </Button>
            )}
            <span className="ps-1 text-[11px] font-normal">{clock(turn.finishedAt ?? turn.at, isAr)}</span>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
};

/** A sent message. On hover (always on touch), like a desktop chat app: time, Retry, Edit, Copy. */
const UserMessage: React.FC<{ files?: ChatFile[]; text: string; at: number; voice?: boolean; busy: boolean; isAr: boolean; t: T }> = ({ files, text, at, voice, busy, isAr, t }) => (
  <Message align="end" className="group/turn">
    <MessageContent className="gap-1">
      {!!files?.length && <MessageFiles files={files} t={t} />}
      <Bubble align="end" variant="muted" className="max-w-[85%]">
        <BubbleContent dir="auto" className="whitespace-pre-wrap text-foreground">{text}</BubbleContent>
      </Bubble>
      <MessageFooter className="gap-0.5 text-[11px] font-normal opacity-0 transition-opacity duration-150 group-hover/turn:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
        {voice && <span className="inline-flex items-center gap-1 pe-1"><Mic className="size-3" aria-hidden="true" />{t("Voice", "بالصوت")}</span>}
        {at > 0 && <time className="pe-1" dateTime={new Date(at).toISOString()}>{clock(at, isAr)}</time>}
        <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => void agentChat.send(text, { files })} aria-label={t("Ask this again", "اسأل مرة أخرى")} title={t("Retry", "إعادة")}>
          <RefreshCw />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => agentChat.editDraft(text)} aria-label={t("Edit this message", "تعديل الرسالة")} title={t("Edit", "تعديل")}>
          <Pencil />
        </Button>
        <CopyButton text={text} t={t} label={t("Copy message", "نسخ الرسالة")} />
      </MessageFooter>
    </MessageContent>
  </Message>
);

/** Checkpoint (https://ui.shadcn.com/docs/ai-elements/base/checkpoint): restore keeps this turn and drops later ones. */
const Checkpoint: React.FC<{ turn: AssistantTurn; isAr: boolean; t: T; disabled: boolean }> = ({ turn, isAr, t, disabled }) => (
  <Marker variant="separator" className="text-xs">
    <MarkerContent className="inline-flex items-center gap-2">
      {clock(turn.finishedAt ?? turn.at, isAr)}
      <Button size="xs" variant="outline" disabled={disabled} onClick={() => agentChat.restore(turn.id)}
        aria-label={t(`Restore the conversation to ${clock(turn.finishedAt ?? turn.at, isAr)}`, `استعادة المحادثة إلى ${clock(turn.finishedAt ?? turn.at, isAr)}`)}
        title={t("Drops the later messages from this chat. Anything you already confirmed stays saved.", "يحذف الرسائل التالية من المحادثة. ما أكّدته يبقى محفوظًا.")}>
        {t("Restore", "استعادة")}
      </Button>
    </MarkerContent>
  </Marker>
);

const HistorySkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div role="status" aria-label={label} className="flex flex-col gap-6 px-4 py-6 sm:px-6">
    <Skeleton className="ms-auto h-10 w-2/5 rounded-3xl" />
    <div className="flex flex-col gap-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>
    <Skeleton className="ms-auto h-10 w-1/3 rounded-3xl" />
    <div className="flex flex-col gap-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
  </div>
);

export const AgentChat: React.FC<{
  variant: "full" | "dock";
  onClose?: () => void;
  onExpand?: () => void;
  /** In-app navigation for citations and links. Defaults to the workspace section switcher. */
  onNavigate?: (section: NavSectionId) => void;
}> = ({ variant, onClose, onExpand, onNavigate }) => {
  const app = useApp();
  const ws = useOptionalWorkspace();
  const isAr = app.language === "ar";
  const t = useCallback<T>((en, ar) => (isAr ? ar : en), [isAr]);
  const state = useAgentChatState();
  const running = runningTurn(state);
  const usage = latestUsage(state);
  const navigate = onNavigate ?? ws?.setActiveSection;
  const full = variant === "full";
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const settled = state.turns.filter((x) => x.role === "assistant" && (x.status === "done" || x.status === "error")).length;
  const historyKey = `${state.conversationId ?? "new"}:${settled}`;
  const openChat = useCallback(async (id: string) => {
    setHistoryOpen(false);
    const ok = await agentChat.open(id);
    if (!ok) ws?.pushToast(t("Couldn't open that chat", "تعذّر فتح المحادثة"), t("Please try again.", "حاول مرة أخرى."), "error");
  }, [ws, t]);
  const newChat = useCallback(() => { setHistoryOpen(false); agentChat.reset(); }, []);
  const history = (onClose?: () => void, className?: string) => (
    <ChatHistory activeId={state.conversationId} refreshKey={historyKey} onOpen={(id) => void openChat(id)} onNew={newChat}
      onDeleted={(id) => { if (id === state.conversationId) agentChat.reset(); }} onClose={onClose} t={t} className={className} />
  );

  useEffect(() => { agentChat.setLocale(app.language); }, [app.language]);
  // The page the person is on goes with every question (askClient adds it as `section`).
  useEffect(() => { setAskSection(ws?.activeSection); }, [ws?.activeSection]);
  useEffect(() => {
    agentChat.setScope(app.business.id || undefined);
    if (app.business.id) { void agentChat.loadHistory(); loadLinkedModels(app.business.id); }
  }, [app.business.id]);

  const onDecide = useCallback(async (turn: AssistantTurn, p: AgentProposal, confirm: boolean) => {
    const r = await agentChat.decide(turn.id, p, confirm);
    if (r.ok && confirm) {
      // The picture is drawn here (the server has no canvas) and put on the draft that was just saved.
      if (p.tool === "draft_social_post" && !(await pictureAfterSave(r.result, p.arguments ?? {}, { name: app.business.businessName || "", logoUrl: app.business.logoUrl }, (p.step ?? 1) - 1))) {
        ws?.pushToast(t("Saved without the picture", "تم الحفظ بدون الصورة"), t("Open the draft in Publishing and press Make the picture.", "افتح المسودة في النشر واضغط «اعمل الصورة»."), "warning");
      }
      window.dispatchEvent(new CustomEvent(AI_ACTION_EVENT, { detail: { tool: p.tool } }));
      ws?.pushToast(t("Saved", "تم الحفظ"), p.summary, "success");
      void app.refreshData();
    }
  }, [app, ws, t]);

  const send = useCallback((text: string, voice?: boolean, files?: ChatFile[]) => { void agentChat.send(text, { voice, files }); }, []);

  const last = state.turns[state.turns.length - 1] as Turn | undefined;
  const suggestions = useMemo(() => {
    if (running || !last || last.role !== "assistant" || last.status !== "done") return [];
    return last.suggestions;
  }, [running, last]);
  const empty = state.turns.length === 0;
  const loading = empty && state.history === "loading";
  const pad = full ? "px-4 sm:px-8" : "px-4";
  const h = new Date().getHours();
  const greet = isAr ? (h < 12 ? "صباح الخير" : "مساء الخير") : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const iconBtn = "size-11 sm:size-9";

  return (
    <section
      data-slot="agent-chat"
      aria-label={t("Raqimo AI", "رقيمو AI")}
      className={cn(
        "flex h-full min-h-0 overflow-hidden text-foreground",
        full ? "rounded-[28px] border border-border bg-card shadow-sm" : "bg-transparent"
      )}
    >
      {full && <aside className="hidden w-64 shrink-0 flex-col border-e border-border bg-muted/20 lg:flex">{history()}</aside>}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {historyOpen && (
        <div className={cn("absolute inset-0 z-20 flex", full && "lg:hidden")}>
          <button type="button" aria-label={t("Close history", "إغلاق السجل")} className="absolute inset-0 bg-background/60 backdrop-blur-sm animate-in fade-in-0" onClick={() => setHistoryOpen(false)} />
          <div className="relative flex h-full w-[min(20rem,85%)] flex-col border-e border-border bg-card shadow-xl animate-in slide-in-from-left-4 rtl:slide-in-from-right-4 duration-200">
            {history(() => setHistoryOpen(false))}
          </div>
        </div>
      )}
      <header className={cn("flex items-center justify-between gap-3 border-b border-border py-3", pad)}>
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white", running && "animate-pulse")} aria-hidden="true">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-tight">{t("Raqimo AI", "رقيمو AI")}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {t("Answers from your real numbers, and prepares the work for you", "يجيب من أرقامك الحقيقية ويجهّز لك العمل")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button variant="ghost" size="icon" className={cn(iconBtn, full && "lg:hidden")} onClick={() => setHistoryOpen((v) => !v)}
            aria-expanded={historyOpen} aria-label={t("Chat history", "سجل المحادثات")} title={t("Chat history", "سجل المحادثات")}>
            <History />
          </Button>
          {usage && <span className="hidden sm:inline-flex"><ContextUsage usage={usage} t={t} /></span>}
          {!empty && (
            <Button variant="ghost" size="icon" className={iconBtn} onClick={() => agentChat.reset()} aria-label={t("New conversation", "محادثة جديدة")} title={t("New conversation", "محادثة جديدة")}>
              <MessageSquarePlus />
            </Button>
          )}
          {onExpand && (
            <Button variant="ghost" size="icon" className={iconBtn} onClick={onExpand} aria-label={t("Open full screen", "فتح بملء الشاشة")} title={t("Full screen", "ملء الشاشة")}>
              <Maximize2 />
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" className={iconBtn} onClick={onClose} aria-label={t("Close", "إغلاق")}>
              <X />
            </Button>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {loading ? (
          <HistorySkeleton label={t("Loading your conversation…", "جارٍ تحميل محادثتك…")} />
        ) : empty ? (
          <div className={cn("flex h-full flex-col items-center justify-center overflow-y-auto py-8 text-center", pad)}>
            <span className="grid size-14 place-items-center rounded-3xl bg-brand-gradient text-white shadow-lg" aria-hidden="true"><Sparkles className="size-6" /></span>
            <h3 className={cn("mt-5 font-bold tracking-tight", full ? "text-2xl sm:text-3xl" : "text-xl")}>
              {greet}, <span className="text-brand-gradient">{t("how can I help?", "كيف أساعدك؟")}</span>
            </h3>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {t("Ask about your money, customers, team and chats, add a photo or file, or ask me to prepare an invoice or expense. I'll show you before saving.",
                 "اسألني عن فلوسك وعملائك وفريقك ومحادثاتك، أو أضف صورة أو ملفًا، أو اطلب فاتورة أو مصروف — سأعرضه عليك قبل الحفظ.")}
            </p>
            <div className={cn("mt-6 grid w-full gap-2", full ? "max-w-2xl sm:grid-cols-2" : "max-w-sm")} role="group" aria-label={t("Suggested questions", "أسئلة مقترحة")}>
              {starterPrompts(ws?.activeSection, t).map((q) => (
                <Button key={q} variant="outline" className="h-auto min-h-11 justify-start whitespace-normal rounded-2xl px-4 py-2.5 text-start font-normal" onClick={() => send(q)}>
                  {q}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <MessageScrollerProvider defaultScrollPosition="end" autoScroll>
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent aria-busy={!!running} aria-label={t("Conversation", "المحادثة")} className={cn("gap-6 py-6", pad, full && "mx-auto w-full max-w-3xl")}>
                  {state.turns.map((turn, i) => {
                    const isLast = i === state.turns.length - 1;
                    if (turn.role === "user") {
                      return (
                        <MessageScrollerItem key={turn.id} messageId={turn.id} scrollAnchor>
                          <UserMessage files={turn.files} text={turn.text} at={turn.at} voice={turn.voice} busy={!!running} isAr={isAr} t={t} />
                        </MessageScrollerItem>
                      );
                    }
                    return (
                      <React.Fragment key={turn.id}>
                        <MessageScrollerItem messageId={turn.id}>
                          <AssistantMessage turn={turn} isLast={isLast} busy={!!running} isAr={isAr} t={t} onNavigate={navigate} onDecide={onDecide} />
                        </MessageScrollerItem>
                        {!isLast && turn.status === "done" && (
                          <MessageScrollerItem><Checkpoint turn={turn} isAr={isAr} t={t} disabled={!!running} /></MessageScrollerItem>
                        )}
                      </React.Fragment>
                    );
                  })}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton><ArrowDown /><span className="sr-only">{t("Jump to the latest message", "الانتقال إلى آخر رسالة")}</span></MessageScrollerButton>
            </MessageScroller>
          </MessageScrollerProvider>
        )}
      </div>

      <footer className={cn("flex flex-col gap-2 pb-4 pt-2", pad)}>
        <div className={cn("flex flex-col gap-2", full && "mx-auto w-full max-w-3xl")}>
          {state.queue.length > 0 && <QueueRow queue={state.queue} onRemove={(id) => agentChat.removeQueued(id)} t={t} />}
          {suggestions.length > 0 && <SuggestionRow suggestions={suggestions} onPick={(s) => send(s)} label={t("Suggested follow-ups", "متابعات مقترحة")} />}
          <PromptInput id={`ai-input-${variant}`} language={app.language} running={!!running} autoFocus={variant === "dock"} onSend={send} onStop={() => agentChat.stop()} onLinkAi={navigate ? () => navigate("conn-integrations") : undefined} t={t} />
        </div>
      </footer>
      </div>
    </section>
  );
};
