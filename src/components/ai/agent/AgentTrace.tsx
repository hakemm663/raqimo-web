/**
 * The agent's activity inside one reply, built on shadcn Trace the way the AI
 * Elements patterns compose it:
 * - Reasoning (https://ui.shadcn.com/docs/ai-elements/base/reasoning): only when the model returned reasoning text.
 * - Chain of Thought (…/chain-of-thought): a summary line that expands into the steps; open while running.
 * - Tool (…/tool): each step, from input to result.
 * - Sources (…/sources): the Raqimo pages behind the data; they switch section in-app.
 * - Stack Trace (…/stack-trace): a failed run, with details that show only code + request id.
 */
import React from "react";
import {
  ArrowUpRight, CircleAlert, CircleCheck, ClipboardCheck, Database, FileText, ListChecks, LoaderCircle, RotateCcw, Sparkles, TriangleAlert,
} from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle,
} from "@/src/components/ui/trace";
import type { AgentStep, AskError, Citation } from "../../../lib/ai/askContract";
import type { AssistantTurn } from "../../../lib/ai/agentChat";
import type { NavSectionId } from "../../../os/types/shared";
import { sectionForHref } from "./AgentMarkdown";

export type T = (en: string, ar: string) => string;

const seconds = (ms?: number) => (typeof ms === "number" && ms >= 0 ? `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)}s` : undefined);

/**
 * The model's own reasoning, only when the backend sent it. Collapsed by default:
 * it is usually short English even for an Arabic answer (contract v2 §1).
 */
export const ReasoningRow: React.FC<{ text: string; durationMs?: number; running: boolean; t: T }> = ({ text, durationMs, running, t }) => {
  const [open, setOpen] = React.useState<boolean>();
  return (
    <TraceCollapsible open={open ?? false} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : undefined}>
          <TraceIcon>{running ? <LoaderCircle className="animate-spin" /> : <Sparkles />}</TraceIcon>
          <TraceTitle>{running ? t("Model reasoning…", "تفكير النموذج…") : t("Model reasoning", "تفكير النموذج")}</TraceTitle>
          {!running && seconds(durationMs) && <TraceDescription>{seconds(durationMs)}</TraceDescription>}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="max-h-64 overflow-y-auto whitespace-pre-wrap" dir="auto">{text}</TraceCollapsibleContent>
    </TraceCollapsible>
  );
};

type LineStatus = "running" | "error" | undefined;

/** A step's display status. A step still "running" when the reply has ended did not finish. */
function stepStatus(step: AgentStep, turn: AssistantTurn["status"]): LineStatus {
  if (step.status === "error") return "error";
  if (step.status !== "running") return undefined;
  if (turn === "pending" || turn === "streaming") return "running";
  return turn === "done" ? undefined : "error";
}

function StepIcon({ step, status }: { step: AgentStep; status: LineStatus }) {
  if (status === "running") return <LoaderCircle className="animate-spin" />;
  if (status === "error") return <CircleAlert />;
  if (step.status === "prepared") return <ClipboardCheck />;
  if (step.kind === "read") return <Database />;
  if (step.kind === "answer") return <FileText />;
  return <CircleCheck />;
}

function formatValue(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  try { return JSON.stringify(v); } catch { return "—"; }
}

/** One step, Tool-style: the line, and its input / result / error when expanded. */
export const StepRow: React.FC<{ step: AgentStep; turnStatus: AssistantTurn["status"]; t: T }> = ({ step, turnStatus, t }) => {
  const status = stepStatus(step, turnStatus);
  const input = step.input && Object.keys(step.input).length ? Object.entries(step.input) : [];
  const line = (
    <TraceLine status={status}>
      <TraceIcon><StepIcon step={step} status={status} /></TraceIcon>
      <TraceTitle dir="auto">{step.label}</TraceTitle>
      {step.status === "prepared" && <TraceDescription>{t("waiting for you", "ينتظر تأكيدك")}</TraceDescription>}
      {status !== "running" && step.status !== "prepared" && seconds(step.durationMs) && <TraceDescription>{seconds(step.durationMs)}</TraceDescription>}
    </TraceLine>
  );
  if (!input.length && !step.summary && !step.error) return line;
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="flex flex-col gap-2 text-xs">
        {step.summary && <p dir="auto" className="text-foreground">{step.summary}</p>}
        {step.error && (
          <p dir="auto" className="text-destructive">
            {step.error.message || t("This step failed.", "تعذّرت هذه الخطوة.")} <span className="font-mono opacity-80">({step.error.code})</span>
          </p>
        )}
        {input.length > 0 && (
          <dl dir="ltr" className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-muted p-2.5 font-mono text-[11px] text-foreground">
            {input.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 truncate" title={formatValue(v)}>{formatValue(v)}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
        {step.tool && <p dir="ltr" className="text-start font-mono text-[11px] text-muted-foreground">{step.tool}</p>}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
};

/** Chain of Thought: "Checking your data…" → "Checked 3 things" that expands into each step. */
export const StepsRow: React.FC<{ steps: AgentStep[]; turnStatus: AssistantTurn["status"]; t: T }> = ({ steps, turnStatus, t }) => {
  const live = turnStatus === "pending" || turnStatus === "streaming";
  const [open, setOpen] = React.useState<boolean>();
  const statuses = steps.map((s) => stepStatus(s, turnStatus));
  const running = statuses.includes("running");
  const failed = statuses.filter((s) => s === "error").length;
  const total = steps.reduce((ms, s) => ms + (s.durationMs ?? 0), 0);
  const current = steps[statuses.lastIndexOf("running")];
  const title = running && current
    ? current.label
    : failed
      ? t(`${steps.length} steps, ${failed} failed`, `${steps.length} خطوات، تعذّرت ${failed}`)
      : t(steps.length === 1 ? "Checked 1 thing" : `Checked ${steps.length} things`, steps.length === 1 ? "تحقّق من شيء واحد" : `تحقّق من ${steps.length} أشياء`);
  return (
    <TraceCollapsible open={open ?? live} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : failed ? "error" : undefined}>
          <TraceIcon>{running ? <LoaderCircle className="animate-spin" /> : failed ? <TriangleAlert /> : <ListChecks />}</TraceIcon>
          <TraceTitle dir="auto">{title}</TraceTitle>
          {!running && total > 0 && <TraceDescription>{seconds(total)}</TraceDescription>}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent keepMounted>
        <Trace>{steps.map((s) => <StepRow key={s.id} step={s} turnStatus={turnStatus} t={t} />)}</Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
};

/** Sources: "Used 2 pages" → a link for each Raqimo page behind the answer. */
export const SourcesRow: React.FC<{ citations: Citation[]; onNavigate?: (s: NavSectionId) => void; t: T }> = ({ citations, onNavigate, t }) => (
  <Trace>
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon><FileText /></TraceIcon>
          <TraceTitle>{t(citations.length === 1 ? "Based on 1 page" : `Based on ${citations.length} pages`, citations.length === 1 ? "اعتمد على صفحة واحدة" : `اعتمد على ${citations.length} صفحات`)}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {citations.map((c) => {
            const section = sectionForHref(c.href);
            const inner = (
              <TraceLine>
                <TraceTitle dir="auto">{c.title}</TraceTitle>
                {section && onNavigate && <TraceIcon><ArrowUpRight className="rtl:-scale-x-100" /></TraceIcon>}
              </TraceLine>
            );
            return section && onNavigate ? (
              <a key={c.id || c.href} href={c.href} onClick={(e) => { e.preventDefault(); onNavigate(section); }}>{inner}</a>
            ) : (
              <div key={c.id || c.href}>{inner}</div>
            );
          })}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  </Trace>
);

/** The text a person sees for a failure. Server text is used only when it was written for people. */
export function errorText(e: AskError, t: T): string {
  switch (e.code) {
    case "timeout": case "ai_timeout": case "db_timeout":
      return e.message || t("Raqimo AI took too long to answer. Please try again.", "رقيمو AI تأخّر في الرد. حاول مرة أخرى.");
    case "network": return t("We couldn't reach Raqimo AI. Check your connection and try again.", "تعذّر الوصول إلى رقيمو AI. تأكّد من الاتصال وحاول مرة أخرى.");
    case "no_reply": return t("No reply was saved for this question.", "لم يُحفظ رد على هذا السؤال.");
    case "stream_incomplete": return t("The answer was cut off. Please try again.", "انقطع الرد قبل اكتماله. حاول مرة أخرى.");
    case "ai_busy":
      return e.message || t("Raqimo AI is busy right now. Please try again in a moment.", "رقيمو AI مشغول الآن. حاول بعد قليل.");
    case "http_503": case "ai_unavailable":
      return e.message || t("Raqimo AI isn't available right now. Everything else in Raqimo works — try again later.", "رقيمو AI غير متاح الآن. باقي رقيمو يعمل — حاول لاحقًا.");
    default:
      if (e.message) return e.message;
      if (/^http_5/.test(e.code)) return t("Something went wrong on our side. Please try again in a moment.", "حدث خطأ من جهتنا. حاول بعد قليل.");
      return t("I couldn't answer that. Please try again.", "لم أتمكن من الرد. حاول مرة أخرى.");
  }
}

/** A failed reply, Stack Trace-style: the safe message, and details (code + request id only — never a stack). */
export const ErrorRow: React.FC<{ error: AskError; onRetry?: () => void; t: T }> = ({ error, onRetry, t }) => (
  <div role="alert" className="flex flex-col items-start gap-2">
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status="error">
            <TraceIcon><CircleAlert /></TraceIcon>
            <TraceTitle className="whitespace-normal" dir="auto">{errorText(error, t)}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <dl dir="ltr" className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-muted p-2.5 font-mono text-[11px] text-foreground">
            <dt className="text-muted-foreground">code</dt><dd className="min-w-0 break-all">{error.code}</dd>
            <dt className="text-muted-foreground">requestId</dt><dd className="min-w-0 break-all">{error.requestId || "—"}</dd>
          </dl>
          <p className="mt-1.5 text-[11px]">{t("Share the request id with Raqimo support if this keeps happening.", "أرسل رقم الطلب لدعم رقيمو إذا تكرر الخطأ.")}</p>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw data-icon="inline-start" />{t("Try again", "حاول مرة أخرى")}</Button>
    )}
  </div>
);

/** Before the first event arrives. Readable in both themes (shimmer is drawn from currentColor). */
export const PendingRow: React.FC<{ t: T }> = ({ t }) => (
  <Trace role="status">
    <TraceLine status="running">
      <TraceIcon><LoaderCircle className="animate-spin" /></TraceIcon>
      <TraceTitle>{t("Looking at your numbers…", "أراجع أرقامك…")}</TraceTitle>
    </TraceLine>
  </Trace>
);
