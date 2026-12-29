/**
 * The agent's plan for a multi-step request ("close this deal", "build an
 * ad"): each step with its live state — waiting for approval, done, failed or
 * cancelled — matched to the actions it prepared. Read-only; the decisions
 * stay on the action cards below it.
 */
import React from "react";
import { CircleCheck, CircleDashed, CircleSlash, CircleX, Clock3, LoaderCircle, Route } from "lucide-react";
import type { AgentPlan, AgentProposal, AgentStep } from "../../../lib/ai/askContract";
import type { ProposalState } from "../../../lib/ai/agentChat";
import type { T } from "./AgentTrace";

type StepState = "planned" | "waiting" | "working" | "done" | "failed" | "cancelled";

const INTENT: Record<string, [string, string]> = {
  create_post: ["Write a post", "كتابة منشور"], create_campaign: ["Marketing campaign", "حملة تسويق"], close_deal: ["Close a deal", "إغلاق صفقة"], assign_work: ["Give out work", "توزيع العمل"], research: ["Look it up", "بحث"],
};

/**
 * A step is done when its own read or action is, or when a later step already has a result:
 * the agent works in order, so "write the caption" is over once the post card exists.
 */
export function planStates(plan: AgentPlan, proposals: AgentProposal[], states: Record<string, ProposalState>, steps: AgentStep[] = []): StepState[] {
  // A campaign's cards are all its last step; the ones before it are over once the cards exist.
  if (plan.intent === "create_campaign" && proposals.length) {
    const all = proposals.map((p) => states[p.id]?.status ?? "pending");
    const end: StepState = all.includes("working") ? "working" : all.includes("pending") ? "waiting" : all.includes("failed") ? "failed" : all.includes("done") ? "done" : "cancelled";
    return plan.steps.map((_, i) => (i < plan.steps.length - 1 ? "done" : end));
  }
  const read = new Set(steps.filter((s) => s.status === "done" && s.tool).map((s) => s.tool));
  const own = plan.steps.map((s): StepState => { const st = stateFor(s.n, s.tool, proposals, states); return st === "planned" && s.tool && read.has(s.tool) ? "done" : st; });
  const last = own.reduce((at, st, i) => (st === "planned" ? at : i), -1);
  return own.map((st, i) => (st === "planned" && i < last ? "done" : st));
}

function stateFor(n: number, tool: string | undefined, proposals: AgentProposal[], states: Record<string, ProposalState>): StepState {
  const p = proposals.find((x) => x.step === n) ?? (tool ? proposals.find((x) => x.step === undefined && x.tool === tool) : undefined);
  if (!p) return "planned";
  const st = states[p.id]?.status ?? "pending";
  return st === "pending" ? "waiting" : st === "rejected" ? "cancelled" : st;
}

const ICON: Record<StepState, React.ReactNode> = {
  planned: <CircleDashed className="size-4 text-muted-foreground" />,
  waiting: <Clock3 className="size-4 text-amber-600 dark:text-amber-300" />,
  working: <LoaderCircle className="size-4 animate-spin text-primary" />,
  done: <CircleCheck className="size-4 text-emerald-600 dark:text-emerald-400" />,
  failed: <CircleX className="size-4 text-destructive" />,
  cancelled: <CircleSlash className="size-4 text-muted-foreground" />,
};

export const PlanCard: React.FC<{ plan: AgentPlan; proposals: AgentProposal[]; states: Record<string, ProposalState>; steps?: AgentStep[]; t: T }> = ({ plan, proposals, states, steps, t }) => {
  const label: Record<StepState, string> = {
    planned: t("Planned", "مخطط"), waiting: t("Waiting for your OK", "بانتظار موافقتك"), working: t("Running", "قيد التنفيذ"),
    done: t("Done", "تم"), failed: t("Failed", "فشل"), cancelled: t("Cancelled", "أُلغي"),
  };
  const all = planStates(plan, proposals, states, steps);
  const rows = plan.steps.map((s, i) => ({ ...s, state: all[i] }));
  const done = rows.filter((r) => r.state === "done").length;
  return (
    <div className="rounded-2xl border border-border bg-card p-3 text-xs" data-testid="ai-plan">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground"><Route className="size-4 shrink-0 text-primary" /><span className="truncate" dir="auto">{INTENT[plan.intent ?? ""] ? t(...INTENT[plan.intent!]) : t("Plan", "الخطة")}</span></span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{t(`${done} of ${rows.length} done`, `تم ${done} من ${rows.length}`)}</span>
      </div>
      <ol className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.n} className="flex items-start gap-2" data-state={r.state}>
            <span className="mt-px shrink-0" aria-hidden="true">{ICON[r.state]}</span>
            <span className="min-w-0 flex-1 text-foreground" dir="auto">{r.n}. {r.text}</span>
            <span className="shrink-0 text-muted-foreground">{label[r.state]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
