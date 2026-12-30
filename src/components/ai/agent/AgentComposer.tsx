/**
 * The bottom of the chat, as the AI Elements docs compose it:
 * - Queue (https://ui.shadcn.com/docs/ai-elements/base/queue): prompts typed while a reply is running, sent in order.
 * - Suggestion (…/suggestion): one-click follow-ups above the input.
 * - Prompt Input (…/prompt-input): Input Group + textarea; Enter sends, Shift+Enter is a new line.
 *   Attachments are not offered (the AI endpoints take text only). The mic button is the
 *   existing Web Speech input and only shows where the browser supports it.
 */
import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, CircleDot, ListTodo, Mic, MicOff, Plus, Square, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/src/components/ui/input-group";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/src/components/ui/hover-card";
import { Progress } from "@/src/components/ui/progress";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/src/components/ui/dropdown-menu";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/src/components/ui/trace";
import { useSpeechInput } from "../../../hooks/useSpeechInput";
import type { AskEffort, AskMode, AskModel, AskUsage } from "../../../lib/ai/askContract";
import { setAskPrefs } from "../../../lib/ai/askClient";
import { agentChat } from "../../../lib/ai/agentChatStore";
import type { QueuedPrompt } from "../../../lib/ai/agentChat";
import type { T } from "./AgentTrace";

export const QueueRow: React.FC<{ queue: QueuedPrompt[]; onRemove: (id: string) => void; t: T }> = ({ queue, onRemove, t }) => (
  <Trace data-testid="ai-queue">
    <TraceCollapsible defaultOpen>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon><ListTodo /></TraceIcon>
          <TraceTitle>{t(`${queue.length} queued`, `${queue.length} في الانتظار`)}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <ul className="flex flex-col gap-1">
          {queue.map((q) => (
            <li key={q.id} className="flex w-fit max-w-full min-w-0 items-center gap-1">
              <TraceLine className="min-w-0">
                <TraceIcon><CircleDot /></TraceIcon>
                <TraceTitle dir="auto">{q.text}</TraceTitle>
              </TraceLine>
              <Button variant="ghost" size="icon-xs" onClick={() => onRemove(q.id)} aria-label={t(`Remove "${q.text}" from the queue`, `إزالة «${q.text}» من الانتظار`)}>
                <X />
              </Button>
            </li>
          ))}
        </ul>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  </Trace>
);

export const SuggestionRow: React.FC<{ suggestions: string[]; onPick: (s: string) => void; label: string }> = ({ suggestions, onPick, label }) => (
  <div role="group" aria-label={label} className="no-scrollbar flex gap-2 overflow-x-auto overscroll-x-contain pb-0.5">
    {suggestions.map((s) => (
      <Button key={s} variant="outline" size="sm" className="shrink-0" dir="auto" onClick={() => onPick(s)}>{s}</Button>
    ))}
  </div>
);

const tokens = (v: number) => (v < 1000 ? String(v) : `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`);

/** Context: how much of the model's window the latest exchange used — real usage from the backend only. */
export const ContextUsage: React.FC<{ usage: AskUsage; t: T }> = ({ usage, t }) => {
  // contextWindow 0 = an older agent that did not report it: nothing real to show.
  if (!(usage.contextWindow > 0)) return null;
  const used = usage.inputTokens + usage.outputTokens;
  const percent = usage.contextWindow > 0 ? Math.min(100, Math.round((used / usage.contextWindow) * 100)) : 0;
  return (
    <HoverCard>
      <HoverCardTrigger delay={10} closeDelay={100} render={<Button variant="ghost" size="sm" className="text-muted-foreground" />}>
        {t(`${percent}% context`, `${percent}% من السياق`)}
      </HoverCardTrigger>
      <HoverCardContent className="flex w-64 flex-col gap-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">{t("Context", "السياق")}</span>
          <span className="text-muted-foreground" dir="ltr">{tokens(used)} / {tokens(usage.contextWindow)}</span>
        </div>
        <Progress value={percent} aria-label={t("Context used", "السياق المستخدم")} />
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t("Input", "المدخلات")}</span><span>{tokens(usage.inputTokens)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t("Output", "المخرجات")}</span><span>{tokens(usage.outputTokens)}</span></div>
          {usage.model && <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t("Model", "النموذج")}</span><span dir="ltr" className="truncate">{usage.model}</span></div>}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};

const PREFS_STORAGE_ITEM = "raqimo_ai_prefs_v1";
type Prefs = { model: AskModel; effort: AskEffort; mode: AskMode };
const DEFAULT_PREFS: Prefs = { model: "auto", effort: "medium", mode: "act" };
function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_STORAGE_ITEM) || "{}");
    return {
      model: ["auto", "pro", "fast"].includes(p.model) ? p.model : DEFAULT_PREFS.model,
      effort: ["low", "medium", "high"].includes(p.effort) ? p.effort : DEFAULT_PREFS.effort,
      mode: ["ask", "act"].includes(p.mode) ? p.mode : DEFAULT_PREFS.mode,
    };
  } catch { return DEFAULT_PREFS; }
}

/**
 * Prompt Input, composed as https://ui.shadcn.com/docs/ai-elements/base/prompt-input documents it: one Input Group —
 * auto-growing textarea, then a block-end row with "+" (Ask/Act mode + quick prompts), the Model Selector and Effort
 * menus, the mic and a round send / stop button. Model, effort and mode are real request fields (backend allowlists:
 * auto|pro|fast → gpt-oss-120b / gpt-oss-20b, Groq reasoning_effort, Ask = no action tools). No file attachments: no
 * Raqimo AI endpoint accepts files yet, so none are offered.
 */
export const PromptInput: React.FC<{
  id: string;
  language: "ar" | "en";
  running: boolean;
  autoFocus?: boolean;
  onSend: (text: string, voice?: boolean) => void;
  onStop: () => void;
  t: T;
}> = ({ id, language, running, autoFocus, onSend, onStop, t }) => {
  const [text, setText] = useState("");
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voice = useSpeechInput(language, (said) => onSend(said, true));
  const canSend = text.trim().length >= 2;

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);
  // Edit on a sent message puts its text here, cursor at the end.
  useEffect(() => agentChat.onDraft((d) => insert(d)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setAskPrefs(prefs);
    try { localStorage.setItem(PREFS_STORAGE_ITEM, JSON.stringify(prefs)); } catch { /* private mode */ }
  }, [prefs]);

  const models: { id: AskModel; name: string; hint: string }[] = [
    { id: "auto", name: t("Auto", "تلقائي"), hint: t("Best available right now", "الأفضل المتاح الآن") },
    { id: "pro", name: "Raqimo Pro", hint: t("Deeper answers · gpt-oss-120b", "إجابات أعمق · gpt-oss-120b") },
    { id: "fast", name: "Raqimo Fast", hint: t("Quickest replies · gpt-oss-20b", "أسرع رد · gpt-oss-20b") },
  ];
  const efforts: { id: AskEffort; name: string }[] = [
    { id: "low", name: t("Low", "منخفض") },
    { id: "medium", name: t("Medium", "متوسط") },
    { id: "high", name: t("High", "عالٍ") },
  ];
  const model = models.find((m) => m.id === prefs.model) ?? models[0];
  const effort = efforts.find((e) => e.id === prefs.effort) ?? efforts[1];
  const quick = [
    t("Prepare an invoice for ", "جهّز فاتورة لـ "),
    t("Record an expense of ", "سجّل مصروف بقيمة "),
    t("What needs my attention today?", "إيه اللي محتاج انتباهي النهارده؟"),
  ];
  const insert = (q: string) => { setText(q); requestAnimationFrame(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(q.length, q.length); } }); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div className="flex flex-col gap-2">
      {voice.listening && (
        <p role="status" className="flex items-center gap-2 text-xs font-medium text-foreground animate-in fade-in-0">
          <span className="size-2 animate-pulse rounded-full bg-rose-500" aria-hidden="true" />{t("Listening… speak now", "أستمع… تحدّث الآن")}
        </p>
      )}
      {voice.error && !voice.listening && <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{voice.error}</p>}
      <form ref={formRef} onSubmit={submit}>
        <InputGroup
          data-testid="ai-prompt-input"
          className="h-auto rounded-3xl border-border bg-card shadow-lg shadow-black/5 transition-[box-shadow,border-color] duration-200 has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:shadow-xl has-[textarea:focus-visible]:ring-4 has-[textarea:focus-visible]:ring-ring/15 dark:bg-card dark:shadow-black/30"
        >
          <label htmlFor={id} className="sr-only">{t("Ask Raqimo AI", "اسأل رقيمو AI")}</label>
          <InputGroupTextarea
            id={id}
            ref={inputRef}
            dir="auto"
            value={text}
            maxLength={1000}
            rows={1}
            onChange={(e) => setText(e.target.value)}
            placeholder={running ? t("Type the next question — it will wait its turn", "اكتب سؤالك التالي — سينتظر دوره") : t("Ask about your money, customers or team…", "اسأل عن فلوسك أو عملائك أو فريقك…")}
            className="field-sizing-content max-h-48 min-h-14 bg-transparent px-4 pt-4 text-[15px] leading-relaxed shadow-none dark:bg-transparent"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                formRef.current?.requestSubmit();
              }
            }}
          />
          <InputGroupAddon align="block-end" className="gap-1.5 px-3 pb-3">
            <DropdownMenu>
              <DropdownMenuTrigger render={<InputGroupButton size="icon-sm" variant="outline" className="rounded-full" aria-label={t("Mode and quick prompts", "الوضع والأوامر السريعة")} />}>
                <Plus />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("Mode", "الوضع")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={prefs.mode} onValueChange={(v) => setPrefs((p) => ({ ...p, mode: v as AskMode }))}>
                    <DropdownMenuRadioItem value="act" closeOnClick>
                      <span className="flex flex-col"><span>{t("Act", "تنفيذ")}</span><span className="text-xs text-muted-foreground">{t("Can prepare invoices, expenses… you confirm", "يجهّز فواتير ومصروفات… وأنت تؤكد")}</span></span>
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="ask" closeOnClick>
                      <span className="flex flex-col"><span>{t("Ask", "سؤال")}</span><span className="text-xs text-muted-foreground">{t("Read-only answers, never prepares changes", "إجابات فقط، بدون أي تغييرات")}</span></span>
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("Quick prompts", "أوامر سريعة")}</DropdownMenuLabel>
                  {quick.map((q) => <DropdownMenuItem key={q} onClick={() => insert(q)}>{q.trim()}…</DropdownMenuItem>)}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {prefs.mode === "ask" && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground animate-in fade-in-0 zoom-in-95">{t("Ask only", "سؤال فقط")}</span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger render={<InputGroupButton size="sm" variant="ghost" className="ms-auto rounded-full text-muted-foreground hover:text-foreground" aria-label={t(`Model: ${model.name}`, `النموذج: ${model.name}`)} />}>
                {model.name}<ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuRadioGroup value={prefs.model} onValueChange={(v) => setPrefs((p) => ({ ...p, model: v as AskModel }))}>
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Raqimo AI</DropdownMenuLabel>
                    {models.map((m) => (
                      <DropdownMenuRadioItem key={m.id} value={m.id} closeOnClick>
                        <span className="flex flex-col"><span>{m.name}</span><span className="text-xs text-muted-foreground" dir="auto">{m.hint}</span></span>
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger render={<InputGroupButton size="sm" variant="ghost" className="hidden rounded-full sm:inline-flex" aria-label={t(`Effort: ${effort.name}`, `الجهد: ${effort.name}`)} />}>
                <span className="text-muted-foreground">{t("Effort", "الجهد")}</span>{effort.name}<ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("Reasoning effort", "جهد التفكير")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={prefs.effort} onValueChange={(v) => setPrefs((p) => ({ ...p, effort: v as AskEffort }))}>
                    {efforts.map((e) => <DropdownMenuRadioItem key={e.id} value={e.id} closeOnClick>{e.name}</DropdownMenuRadioItem>)}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {voice.supported && (
              <InputGroupButton type="button" size="icon-sm" variant={voice.listening ? "destructive" : "ghost"} className="rounded-full"
                onClick={voice.listening ? voice.stop : voice.start} aria-pressed={voice.listening}
                aria-label={voice.listening ? t("Stop listening", "إيقاف الاستماع") : t("Speak", "تحدّث")}>
                {voice.listening ? <MicOff /> : <Mic />}
              </InputGroupButton>
            )}
            {running && !canSend ? (
              <InputGroupButton type="button" size="icon-sm" variant="default" className="rounded-full animate-in zoom-in-75" onClick={onStop} aria-label={t("Stop", "إيقاف")}>
                <Square className="fill-current" />
              </InputGroupButton>
            ) : (
              <InputGroupButton type="submit" size="icon-sm" variant="default" className="rounded-full transition-transform duration-150 enabled:hover:scale-105 disabled:opacity-40" disabled={!canSend}
                aria-label={running ? t("Add to queue", "أضف إلى الانتظار") : t("Send", "إرسال")}>
                <ArrowUp />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>
      <p className="text-center text-[11px] text-muted-foreground">{t("Raqimo AI reads only your business data. You approve money, publishing and settings.", "رقيمو AI يقرأ بيانات عملك فقط. أنت توافق على الأموال والنشر والإعدادات.")}</p>
    </div>
  );
};
