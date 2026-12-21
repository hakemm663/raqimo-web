/**
 * The bottom of the chat, as the AI Elements docs compose it:
 * - Queue (https://ui.shadcn.com/docs/ai-elements/base/queue): prompts typed while a reply is running, sent in order.
 * - Suggestion (…/suggestion): one-click follow-ups above the input.
 * - Prompt Input (…/prompt-input): Input Group + textarea; Enter sends, Shift+Enter is a new line.
 *   Attachments are not offered (the AI endpoints take text only). The mic button is the
 *   existing Web Speech input and only shows where the browser supports it.
 */
import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, CircleDot, ListTodo, Mic, MicOff, Square, X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/src/components/ui/input-group";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/src/components/ui/hover-card";
import { Progress } from "@/src/components/ui/progress";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/src/components/ui/trace";
import { useSpeechInput } from "../../../hooks/useSpeechInput";
import type { AskUsage } from "../../../lib/ai/askContract";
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
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voice = useSpeechInput(language, (said) => onSend(said, true));
  const canSend = text.trim().length >= 2;

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div className="flex flex-col gap-2">
      {voice.listening && (
        <p role="status" className="flex items-center gap-2 text-xs font-medium text-foreground">
          <span className="size-2 animate-pulse rounded-full bg-rose-500" aria-hidden="true" />{t("Listening… speak now", "أستمع… تحدّث الآن")}
        </p>
      )}
      {voice.error && !voice.listening && <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{voice.error}</p>}
      <form ref={formRef} onSubmit={submit}>
        <InputGroup className="bg-card shadow-sm dark:bg-input/30">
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
            className="max-h-40 min-h-12 px-4 pt-3 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                formRef.current?.requestSubmit();
              }
            }}
          />
          <InputGroupAddon align="block-end" className="gap-1 pt-1">
            <span className="ps-1 text-[11px] text-muted-foreground">{t("Nothing is saved without your OK", "لا يُحفظ شيء بدون موافقتك")}</span>
            {voice.supported && (
              <InputGroupButton type="button" size="icon-sm" variant={voice.listening ? "destructive" : "ghost"} className="ms-auto rounded-full"
                onClick={voice.listening ? voice.stop : voice.start} aria-pressed={voice.listening}
                aria-label={voice.listening ? t("Stop listening", "إيقاف الاستماع") : t("Speak", "تحدّث")}>
                {voice.listening ? <MicOff /> : <Mic />}
              </InputGroupButton>
            )}
            {running && !canSend ? (
              <InputGroupButton type="button" size="icon-sm" variant="outline" className={`rounded-full ${voice.supported ? "" : "ms-auto"}`} onClick={onStop} aria-label={t("Stop", "إيقاف")}>
                <Square className="fill-current" />
              </InputGroupButton>
            ) : (
              <InputGroupButton type="submit" size="icon-sm" variant="default" className={`rounded-full ${voice.supported ? "" : "ms-auto"}`} disabled={!canSend}
                aria-label={running ? t("Add to queue", "أضف إلى الانتظار") : t("Send", "إرسال")}>
                <ArrowUp />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  );
};
