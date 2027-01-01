/**
 * Raqimo AI — `/ai/ask` contract v2, as the web client reads it.
 *
 * Shared with raqimo-backend (`POST /api/v1/ai/ask` and the SSE stream
 * `POST /api/v1/ai/ask/stream`). Every field is real data from the agent run;
 * when a field is missing the UI hides that part instead of inventing it.
 * Old backends that only return the v1 fields (`type`, `answer`, `message`,
 * `proposals`, `conversationId`) are still rendered.
 */

export type AskLocale = "ar" | "en";

export interface AskRequest {
  question: string;
  conversationId?: string;
  /** UI language — a hint only; the agent answers in the question's language. */
  locale?: AskLocale;
  /** Used after a client-side restore: the kept turns, when there is no server thread to continue. */
  history?: { role: "user" | "assistant"; content: string }[];
  /** The workspace section the question was asked from (`/app/<section>`), so the agent picks the right tools. */
  section?: string;
  /** Composer choices (backend allowlists): Auto / Raqimo Pro / Raqimo Fast, reasoning effort, Ask (read-only) or Act. */
  model?: AskModel;
  effort?: AskEffort;
  mode?: AskMode;
  /** Files of this question, already uploaded and read. */
  attachmentIds?: string[];
}

/** Raqimo's own models, or the id of a model from the business's linked Claude / OpenAI account. */
export type AskModel = "auto" | "pro" | "fast" | `claude-${string}` | `gpt-${string}`;
export const isLinkedModel = (m: unknown): m is AskModel => typeof m === "string" && /^(claude|gpt)-[a-z0-9.-]{3,70}$/.test(m);
export type AskEffort = "low" | "medium" | "high";
export type AskMode = "ask" | "act";

export type AgentStepStatus = "running" | "done" | "error" | "prepared";

export interface AgentStep {
  id: string;
  kind: "read" | "action" | "answer";
  tool?: string;
  /** Human label, already in the answer's language. */
  label: string;
  status: AgentStepStatus;
  startedAt?: string;
  durationMs?: number;
  /** Tool arguments, already made safe by the server. */
  input?: Record<string, unknown>;
  /** Short result summary, e.g. "12 expenses found". */
  summary?: string;
  error?: { code: string; message: string };
}

export interface Citation {
  id: string;
  tool: string;
  title: string;
  /** In-app path such as "/app/expenses". */
  href: string;
}

export interface AgentProposal {
  id: string;
  tool: string;
  arguments: Record<string, unknown>;
  summary: string;
  problems: string[];
  /** Multi-step plans: which plan this action belongs to and its place in it. */
  planId?: string;
  step?: number;
  stepCount?: number;
  /** What the business's autonomy level allows for this action (advisory; the server enforces it). */
  autonomy?: "suggest" | "approve" | "auto";
  risk?: "low" | "high";
}

/** The agent's plan for a multi-step request ("close this deal", "build an ad"). */
export interface AgentPlan {
  id: string;
  intent: string;
  steps: { n: number; text: string; tool?: string }[];
}

export interface AskUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  contextWindow: number;
  model: string;
}

export interface AskChart { id: string; type: "bar"; title: string; unit: "money" | "count"; points: { label: string; value: number }[] }

/** The full (v1 + v2) response of `/ai/ask`, also sent as the stream's `done` event. */
export interface AskResponse {
  type?: "answer" | "proposal";
  answer?: string;
  message?: string;
  conversationId?: string;
  proposals?: AgentProposal[];
  requiresConfirmation?: boolean;
  /** v1: tool names. Kept for old clients; the UI uses `citations`. */
  sources?: string[];
  runId?: string;
  language?: AskLocale;
  steps?: AgentStep[];
  citations?: Citation[];
  reasoning?: { text: string; durationMs?: number } | null;
  suggestions?: string[];
  /** Bars from rows the tools returned to this person. */
  charts?: AskChart[];
  usage?: AskUsage;
  plan?: AgentPlan | null;
  /** The chosen linked model could not answer, so Raqimo's own did, and why. */
  switched?: { model: string; reason: string } | null;
}

/** A user-safe failure. Never carries a stack trace. */
export interface AskError {
  code: string;
  message: string;
  requestId?: string;
}

export type AskStreamEvent =
  | { type: "run"; runId: string; language?: AskLocale }
  | { type: "step"; step: AgentStep }
  | { type: "reasoning"; text: string }
  | { type: "answer"; delta: string }
  | { type: "proposal"; proposal: AgentProposal }
  | { type: "plan"; plan: AgentPlan }
  | { type: "done"; response: AskResponse }
  | { type: "error"; error: AskError };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** The optional plan / autonomy fields of a proposal (newer agents only). */
export function proposalExtras(d: Record<string, unknown>): Pick<AgentProposal, "planId" | "step" | "stepCount" | "autonomy" | "risk"> {
  const out: Pick<AgentProposal, "planId" | "step" | "stepCount" | "autonomy" | "risk"> = {};
  const planId = str(d.planId) ?? str(d.plan_id);
  if (planId) out.planId = planId;
  const step = num(d.step); if (step !== undefined) out.step = step;
  const stepCount = num(d.stepCount) ?? num(d.step_count); if (stepCount !== undefined) out.stepCount = stepCount;
  if (d.autonomy === "suggest" || d.autonomy === "approve" || d.autonomy === "auto") out.autonomy = d.autonomy;
  if (d.risk === "low" || d.risk === "high") out.risk = d.risk;
  return out;
}

/** A plan event / `done.plan`; malformed plans are dropped. */
export function toPlan(d: unknown): AgentPlan | null {
  if (!isObj(d) || !str(d.id) || !Array.isArray(d.steps)) return null;
  const steps = d.steps.filter(isObj).map((s, i) => ({ n: num(s.n) ?? i + 1, text: str(s.text) ?? "", tool: str(s.tool) })).filter((s) => s.text);
  return steps.length ? { id: d.id as string, intent: str(d.intent) ?? "", steps } : null;
}

/**
 * Turns one raw SSE message (`event:` name + parsed JSON `data:`) into a typed
 * event. Unknown events and malformed payloads return null and are ignored, so
 * a newer backend can add events without breaking this client.
 */
export function toStreamEvent(event: string, data: unknown): AskStreamEvent | null {
  if (!isObj(data)) return null;
  switch (event) {
    case "run": {
      const runId = str(data.runId);
      if (!runId) return null;
      const language = data.language === "ar" || data.language === "en" ? data.language : undefined;
      return { type: "run", runId, language };
    }
    case "step":
      if (!str(data.id) || !str(data.label) || !str(data.status)) return null;
      return { type: "step", step: data as unknown as AgentStep };
    case "reasoning": {
      const text = str(data.text);
      return text === undefined ? null : { type: "reasoning", text };
    }
    case "answer": {
      const delta = str(data.delta);
      return delta === undefined ? null : { type: "answer", delta };
    }
    case "proposal":
      if (!str(data.id) || !str(data.tool)) return null;
      return {
        type: "proposal",
        proposal: {
          id: data.id as string,
          tool: data.tool as string,
          arguments: isObj(data.arguments) ? data.arguments : {},
          summary: str(data.summary) ?? "",
          problems: Array.isArray(data.problems) ? data.problems.filter((p): p is string => typeof p === "string") : [],
          ...proposalExtras(data),
        },
      };
    case "plan": {
      const plan = toPlan(data);
      return plan ? { type: "plan", plan } : null;
    }
    case "done":
      return { type: "done", response: data as AskResponse };
    case "error":
      return {
        type: "error",
        error: { code: str(data.code) ?? "ai_error", message: str(data.message) ?? "", requestId: str(data.requestId) },
      };
    default:
      return null;
  }
}

/**
 * The events a non-streaming `/ai/ask` response stands for, so the stream and
 * the fallback feed the same reducer and render the same components.
 */
export function responseToEvents(r: AskResponse): AskStreamEvent[] {
  const out: AskStreamEvent[] = [];
  if (r.runId) out.push({ type: "run", runId: r.runId, language: r.language });
  for (const step of r.steps ?? []) out.push({ type: "step", step });
  const plan = toPlan(r.plan);
  if (plan) out.push({ type: "plan", plan });
  if (r.reasoning?.text) out.push({ type: "reasoning", text: r.reasoning.text });
  const text = r.type === "proposal" ? r.message ?? r.answer : r.answer ?? r.message;
  if (text) out.push({ type: "answer", delta: text });
  for (const proposal of r.proposals ?? []) out.push({ type: "proposal", proposal });
  out.push({ type: "done", response: r });
  return out;
}
