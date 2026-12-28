import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Bot, Check, Clock3, MessageCircle, Search, UserRoundCheck, X, Zap } from "lucide-react";
import type { StepDef } from "./api";

const ICON: Record<StepDef["kind"], React.ElementType> = { check: Search, ai: Bot, action: Zap, approval: UserRoundCheck, message: MessageCircle, wait: Clock3 };
export type NodeState = "idle" | "done" | "now" | "failed" | "skipped";
export interface PathNode { key: string; kind: StepDef["kind"]; label: string; state?: NodeState }

/**
 * A workflow drawn as the way it runs: steps joined by a line, the person's step in amber. While it runs or waits,
 * a light travels along the line to the step it has reached.
 */
export const FlowPath: React.FC<{ nodes: PathNode[]; live?: boolean; label: string }> = ({ nodes, live, label }) => {
  const still = useReducedMotion();
  const now = nodes.findIndex((n) => n.state === "now");
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1" role="img" aria-label={`${label}: ${nodes.map((n) => n.label).join(" → ")}`} tabIndex={0}>
      <ol className="flex w-max min-w-full items-start" aria-hidden="true">
        {nodes.map((n, i) => {
          const Icon = n.state === "done" ? Check : n.state === "failed" ? X : ICON[n.kind];
          const person = n.kind === "approval";
          const look = n.state === "done" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : n.state === "failed" ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
            : person ? "bg-amber-500/15 text-amber-400 border-amber-500/40" : n.state === "skipped" ? "bg-white/5 text-white/35 border-white/10" : "bg-cyan-500/10 text-cyan-400 border-cyan-500/25";
          return (
            <li key={n.key} className="relative flex w-24 flex-1 flex-col items-center gap-1.5 text-center">
              {i > 0 && (
                <span className="absolute top-[1.125rem] h-px w-[calc(100%-2.75rem)] overflow-hidden bg-cyan-500/35 end-[calc(50%+1.375rem)]">
                  {live && !still && i === now && <motion.i className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" animate={{ insetInlineStart: ["-50%", "100%"] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} />}
                </span>
              )}
              <span className={`relative grid size-9 place-items-center rounded-xl border ${look}`}>
                {n.state === "now" && !still && <motion.i className="absolute inset-0 rounded-xl border border-current" animate={{ scale: [1, 1.35], opacity: [0.6, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }} />}
                <Icon className="size-4" />
              </span>
              <span className={`px-1 text-[11px] leading-snug ${person ? "font-bold text-white" : "text-white/60"}`}>{n.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
