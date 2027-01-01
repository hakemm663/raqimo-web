/**
 * Raqimo AI chat state: one pure reducer that turns user intents and the
 * typed `/ai/ask` events into the turns the chat renders. Shared by the full
 * AI page and the floating assistant so the two never drift.
 */
import type { ChatFile } from "./chatFiles";
import { proposalExtras, toPlan } from "./askContract";
import type { AgentPlan, AgentProposal, AgentStep, AskError, AskChart, AskResponse, AskStreamEvent, AskUsage, Citation, AskLocale } from "./askContract";

export type ProposalStatus = "pending" | "working" | "done" | "rejected" | "failed";
export interface ProposalState { status: ProposalStatus; error?: string; result?: unknown }

export interface UserTurn { id: string; role: "user"; text: string; at: number; voice?: boolean; files?: ChatFile[] }

export type AssistantStatus = "pending" | "streaming" | "done" | "error" | "aborted";

export interface AssistantTurn {
  id: string;
  role: "assistant";
  at: number;
  /** The question this turn answers (for Retry / Regenerate). */
  question: string;
  /** The files of that question, so Try again sends them too. */
  files?: ChatFile[];
  /** Another model answered than the one chosen, and why. */
  switched?: { model: string; reason: string };
  status: AssistantStatus;
  runId?: string;
  language?: AskLocale;
  steps: AgentStep[];
  reasoning?: { text: string; durationMs?: number };
  answer: string;
  proposals: AgentProposal[];
  /** The agent's multi-step plan, when it made one. */
  plan?: AgentPlan;
  proposalStates: Record<string, ProposalState>;
  citations: Citation[];
  suggestions: string[];
  charts?: AskChart[];
  usage?: AskUsage;
  error?: AskError;
  /** Loaded from the saved conversation (text only, no run details). */
  restored?: boolean;
  finishedAt?: number;
}

export type Turn = UserTurn | AssistantTurn;

export interface QueuedPrompt { id: string; text: string; voice?: boolean; files?: ChatFile[] }

/** A saved message as the history endpoints return it. */
export interface SavedMessage { id: string; role: "user" | "assistant"; content: string; createdAt?: string; attachments?: (ChatFile & { status?: string })[] }

export interface AgentChatState {
  turns: Turn[];
  conversationId?: string;
  /** After a client-side restore there is no server thread that matches the
   *  screen, so each ask carries the kept turns as `history` instead. */
  historyMode: boolean;
  queue: QueuedPrompt[];
  history: "idle" | "loading" | "loaded";
}

export const initialAgentChat: AgentChatState = { turns: [], historyMode: false, queue: [], history: "idle" };

export type AgentChatAction =
  | { type: "start"; userId: string; assistantId: string; text: string; voice?: boolean; files?: ChatFile[]; at: number }
  | { type: "rerun"; assistantId: string; at: number }
  | { type: "event"; id: string; event: AskStreamEvent; at?: number }
  | { type: "abort"; id: string; at?: number }
  | { type: "proposal"; id: string; proposalId: string; state: ProposalState }
  | { type: "restore"; turnId: string }
  | { type: "reset" }
  | { type: "history/loading" }
  | { type: "history/loaded"; conversationId?: string | null; messages?: SavedMessage[] }
  | { type: "conversation/open"; conversationId: string; messages: SavedMessage[] }
  | { type: "queue/add"; item: QueuedPrompt }
  | { type: "queue/remove"; id: string }
  | { type: "queue/shift" };

/** A restored question whose reply was never saved: an error turn, so the thread offers Try again instead of a bare bubble. */
const unanswered = (id: string, question: string, at: number, files?: ChatFile[]): AssistantTurn => ({
  ...blankAssistant(id, question, at, files), status: "error", restored: true, finishedAt: at,
  error: { code: "no_reply", message: "" },
});

const blankAssistant = (id: string, question: string, at: number, files?: ChatFile[]): AssistantTurn => ({
  id, role: "assistant", at, question, ...(files?.length ? { files } : {}), status: "pending",
  steps: [], answer: "", proposals: [], proposalStates: {}, citations: [], suggestions: [],
});

const isAssistant = (t: Turn | undefined): t is AssistantTurn => !!t && t.role === "assistant";

function upsertStep(steps: AgentStep[], step: AgentStep): AgentStep[] {
  const i = steps.findIndex((s) => s.id === step.id);
  if (i === -1) return [...steps, step];
  const next = steps.slice();
  next[i] = { ...steps[i], ...step };
  return next;
}

function addProposal(t: AssistantTurn, p: AgentProposal): AssistantTurn {
  if (t.proposals.some((x) => x.id === p.id)) return t;
  return { ...t, proposals: [...t.proposals, p], proposalStates: { ...t.proposalStates, [p.id]: t.proposalStates[p.id] ?? { status: "pending" } } };
}

function dedupeCitations(list: Citation[]): Citation[] {
  return list.filter((c, i, all) => c && typeof c.href === "string" && all.findIndex((o) => o.href === c.href) === i);
}

function applyDone(t: AssistantTurn, r: AskResponse, at?: number): AssistantTurn {
  let next: AssistantTurn = { ...t, status: "done", finishedAt: at };
  if (r.runId) next.runId = r.runId;
  if (r.language) next.language = r.language;
  if (Array.isArray(r.steps) && r.steps.length) next.steps = r.steps;
  if (r.reasoning?.text) next.reasoning = { text: r.reasoning.text, durationMs: r.reasoning.durationMs };
  else if (next.reasoning && r.reasoning?.durationMs) next.reasoning = { ...next.reasoning, durationMs: r.reasoning.durationMs };
  const text = r.type === "proposal" ? r.message ?? r.answer : r.answer ?? r.message;
  if (!next.answer.trim() && text) next.answer = text;
  for (const p of r.proposals ?? []) next = addProposal(next, { ...p, ...proposalExtras(p as unknown as Record<string, unknown>) });
  const plan = toPlan(r.plan);
  if (plan) next.plan = plan;
  if (Array.isArray(r.citations)) next.citations = dedupeCitations(r.citations);
  if (Array.isArray(r.suggestions)) next.suggestions = r.suggestions.filter((s) => typeof s === "string" && s.trim()).slice(0, 3);
  if (Array.isArray(r.charts) && r.charts.length) next.charts = r.charts;
  if (r.switched?.model && r.switched.reason) next.switched = r.switched;
  if (r.usage && typeof r.usage.contextWindow === "number") next.usage = r.usage;
  return next;
}

function applyEvent(t: AssistantTurn, e: AskStreamEvent, at?: number): AssistantTurn {
  // A finished turn ignores late events (e.g. after Stop).
  if (t.status === "done" || t.status === "error" || t.status === "aborted") return t;
  switch (e.type) {
    case "run":
      return { ...t, status: "streaming", runId: e.runId, language: e.language ?? t.language };
    case "step":
      return { ...t, status: "streaming", steps: upsertStep(t.steps, e.step) };
    case "reasoning":
      return { ...t, status: "streaming", reasoning: { text: t.reasoning?.text ? `${t.reasoning.text}\n\n${e.text}` : e.text, durationMs: t.reasoning?.durationMs } };
    case "answer":
      return { ...t, status: "streaming", answer: t.answer + e.delta };
    case "proposal":
      return addProposal({ ...t, status: "streaming" }, e.proposal);
    case "plan":
      return { ...t, status: "streaming", plan: e.plan };
    case "done":
      return applyDone(t, e.response, at);
    case "error":
      return { ...t, status: "error", error: e.error, finishedAt: at };
  }
}

function mapTurn(state: AgentChatState, id: string, f: (t: AssistantTurn) => AssistantTurn): Turn[] {
  return state.turns.map((t) => (t.id === id && isAssistant(t) ? f(t) : t));
}

/** Saved text turns → chat turns. A question without a saved reply gets a retryable error turn. */
function turnsFromHistory(messages: SavedMessage[]): Turn[] {
  const turns: Turn[] = [];
  let lastQuestion = "";
  let lastFiles: ChatFile[] | undefined;
  for (const m of messages) {
    const at = m.createdAt ? Date.parse(m.createdAt) || 0 : 0;
    if (m.role === "user") {
      // Two questions in a row: the first one's reply was never saved (the run failed). Show that, with Try again.
      const prev = turns[turns.length - 1];
      if (prev?.role === "user") turns.push(unanswered(`${prev.id}-gap`, lastQuestion, prev.at, lastFiles));
      lastQuestion = m.content;
      lastFiles = m.attachments?.length ? m.attachments : undefined;
      turns.push({ id: `h-${m.id}`, role: "user", text: m.content, at, ...(lastFiles ? { files: lastFiles } : {}) });
    } else {
      turns.push({ ...blankAssistant(`h-${m.id}`, lastQuestion, at, lastFiles), status: "done", answer: m.content, restored: true, finishedAt: at });
    }
  }
  const last = turns[turns.length - 1];
  if (last?.role === "user") turns.push(unanswered(`${last.id}-gap`, lastQuestion, last.at, lastFiles));
  return turns;
}

export function agentChatReducer(state: AgentChatState, action: AgentChatAction): AgentChatState {
  switch (action.type) {
    case "start": {
      const user: UserTurn = { id: action.userId, role: "user", text: action.text, at: action.at, voice: action.voice, ...(action.files?.length ? { files: action.files } : {}) };
      return { ...state, turns: [...state.turns, user, blankAssistant(action.assistantId, action.text, action.at, action.files)] };
    }
    case "rerun":
      return { ...state, turns: mapTurn(state, action.assistantId, (t) => blankAssistant(t.id, t.question, action.at, t.files)) };
    case "event": {
      let conversationId = state.conversationId;
      if (action.event.type === "done" && action.event.response.conversationId && !state.historyMode) {
        conversationId = action.event.response.conversationId;
      }
      return { ...state, conversationId, turns: mapTurn(state, action.id, (t) => applyEvent(t, action.event, action.at)) };
    }
    case "abort":
      return {
        ...state,
        turns: mapTurn(state, action.id, (t) =>
          t.status === "pending" || t.status === "streaming" ? { ...t, status: "aborted", finishedAt: action.at } : t),
      };
    case "proposal":
      return {
        ...state,
        turns: mapTurn(state, action.id, (t) => ({ ...t, proposalStates: { ...t.proposalStates, [action.proposalId]: action.state } })),
      };
    case "restore": {
      const i = state.turns.findIndex((t) => t.id === action.turnId);
      if (i === -1 || i === state.turns.length - 1) return state;
      return { ...state, turns: state.turns.slice(0, i + 1), conversationId: undefined, historyMode: true, queue: [] };
    }
    case "reset":
      return { ...initialAgentChat, history: "loaded" };
    case "history/loading":
      return state.history === "idle" ? { ...state, history: "loading" } : state;
    case "conversation/open":
      return { ...initialAgentChat, turns: turnsFromHistory(action.messages), conversationId: action.conversationId, history: "loaded" };
    case "history/loaded": {
      // Never overwrite a conversation the person already started.
      if (state.turns.length || !action.conversationId || !action.messages?.length) return { ...state, history: "loaded" };
      const turns = turnsFromHistory(action.messages);
      return { ...state, turns, conversationId: action.conversationId, history: "loaded" };
    }
    case "queue/add":
      return { ...state, queue: [...state.queue, action.item] };
    case "queue/remove":
      return { ...state, queue: state.queue.filter((q) => q.id !== action.id) };
    case "queue/shift":
      return { ...state, queue: state.queue.slice(1) };
  }
}

// ── Selectors ────────────────────────────────────────────────────────────────

export const runningTurn = (s: AgentChatState): AssistantTurn | undefined =>
  s.turns.find((t): t is AssistantTurn => isAssistant(t) && (t.status === "pending" || t.status === "streaming"));

export const lastAssistant = (s: AgentChatState): AssistantTurn | undefined => {
  for (let i = s.turns.length - 1; i >= 0; i--) { const t = s.turns[i]; if (isAssistant(t)) return t; }
  return undefined;
};

/** The latest real token usage the backend reported (for Context). */
export const latestUsage = (s: AgentChatState): AskUsage | undefined => {
  for (let i = s.turns.length - 1; i >= 0; i--) { const t = s.turns[i]; if (isAssistant(t) && t.usage) return t.usage; }
  return undefined;
};

export const pendingProposalCount = (s: AgentChatState): number =>
  s.turns.reduce((n, t) => n + (isAssistant(t) ? Object.values(t.proposalStates).filter((p) => p.status === "pending").length : 0), 0);

/** The kept turns as `history` for `/ai/ask` (backend: ≤ 20 turns, ≤ 2000 chars each). */
export function historyFor(s: AgentChatState): { role: "user" | "assistant"; content: string }[] {
  const out: { role: "user" | "assistant"; content: string }[] = [];
  for (const t of s.turns) {
    if (t.role === "user") out.push({ role: "user", content: t.text.slice(0, 2000) });
    else if (t.status === "done" && t.answer.trim()) out.push({ role: "assistant", content: t.answer.slice(0, 2000) });
  }
  return out.slice(-20);
}
