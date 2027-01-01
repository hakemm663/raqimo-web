/**
 * One Raqimo AI conversation for the whole workspace.
 *
 * The full AI page and the floating assistant read the same store, so a chat
 * started in the floating panel continues on the full page ("Expand") and
 * vice versa. The store is scoped to the active business: switching business
 * or signing out starts a new, empty conversation.
 */
import { useSyncExternalStore } from "react";
import { raqimoApi } from "../api";
import { runAsk } from "./askClient";
import type { ChatFile } from "./chatFiles";
import type { AgentProposal, AskLocale } from "./askContract";
import {
  agentChatReducer, historyFor, initialAgentChat, runningTurn,
  type AgentChatAction, type AgentChatState, type AssistantTurn,
} from "./agentChat";

let state: AgentChatState = initialAgentChat;
let scope: string | undefined;
let active: { id: string; controller: AbortController } | null = null;
let locale: AskLocale = "en";
const listeners = new Set<() => void>();

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function dispatch(action: AgentChatAction) {
  const next = agentChatReducer(state, action);
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
}

function findAssistant(id: string): AssistantTurn | undefined {
  const t = state.turns.find((x) => x.id === id);
  return t && t.role === "assistant" ? t : undefined;
}

async function run(assistantId: string, question: string, files?: ChatFile[]) {
  const controller = new AbortController();
  active = { id: assistantId, controller };
  const history = state.historyMode ? historyFor({ ...state, turns: state.turns.filter((t) => t.id !== assistantId) }).slice(0, -1) : undefined;
  await runAsk({
    request: {
      question,
      locale,
      ...(state.conversationId && !state.historyMode ? { conversationId: state.conversationId } : {}),
      ...(history?.length ? { history } : {}),
      ...(files?.length ? { attachmentIds: files.map((f) => f.id) } : {}),
    },
    signal: controller.signal,
    onEvent: (event) => dispatch({ type: "event", id: assistantId, event, at: Date.now() }),
  });
  if (active?.id === assistantId) active = null;
  // Next queued prompt, if the person typed while this one was running.
  const [next] = state.queue;
  if (next && !runningTurn(state)) {
    dispatch({ type: "queue/shift" });
    void agentChat.send(next.text, { voice: next.voice, files: next.files });
  }
}

const draftListeners = new Set<(text: string) => void>();

export const agentChat = {
  getState: () => state,
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },

  /** Bind the store to the signed-in business; a different business starts over. */
  setScope(businessId: string | undefined) {
    if (businessId === scope) return;
    const previous = scope;
    scope = businessId;
    // The first time the business id becomes known is not a switch: keep a
    // question asked while the workspace was still loading.
    if (previous === undefined) return;
    active?.controller.abort();
    active = null;
    state = initialAgentChat;
    listeners.forEach((l) => l());
  },

  setLocale(l: AskLocale) { locale = l; },

  /** Restore the latest saved conversation (last 24h) once per business. */
  async loadHistory() {
    if (state.history !== "idle" || !scope) return;
    dispatch({ type: "history/loading" });
    const forScope = scope;
    const res = await raqimoApi.getLatestAiConversation().catch(() => null);
    if (forScope !== scope) return;
    dispatch({ type: "history/loaded", conversationId: res?.success ? res.data?.conversationId : null, messages: res?.success ? res.data?.messages : [] });
  },

  /** Ask now, or queue it when a run is already in flight. */
  async send(raw: string, opts: { voice?: boolean; files?: ChatFile[] } = {}) {
    const text = raw.trim();
    if (text.length < 2) return;
    if (runningTurn(state)) {
      dispatch({ type: "queue/add", item: { id: uid("q"), text: text.slice(0, 1000), voice: opts.voice, files: opts.files } });
      return;
    }
    const assistantId = uid("a");
    const question = text.slice(0, 1000);
    dispatch({ type: "start", userId: uid("u"), assistantId, text: question, voice: opts.voice, files: opts.files, at: Date.now() });
    await run(assistantId, question, opts.files);
  },

  stop() {
    if (!active) return;
    const { id, controller } = active;
    controller.abort();
    dispatch({ type: "abort", id, at: Date.now() });
  },

  /** Ask the same question again in place (Retry after an error, or Regenerate). */
  async rerun(assistantId: string) {
    const t = findAssistant(assistantId);
    if (!t || runningTurn(state) || !t.question) return;
    dispatch({ type: "rerun", assistantId, at: Date.now() });
    await run(assistantId, t.question, t.files);
  },

  removeQueued(id: string) { dispatch({ type: "queue/remove", id }); },

  /** Checkpoint: keep this turn, drop every later one (client-side). */
  restore(turnId: string) {
    if (runningTurn(state)) return;
    dispatch({ type: "restore", turnId });
  },

  /** Open a saved conversation from the history list (replaces the current chat). */
  async open(conversationId: string): Promise<boolean> {
    if (state.conversationId === conversationId && state.turns.length) return true;
    active?.controller.abort();
    active = null;
    const forScope = scope;
    const res = await raqimoApi.getAiConversation(conversationId).catch(() => null);
    if (forScope !== scope || !res?.success || !res.data) return false;
    dispatch({ type: "conversation/open", conversationId: res.data.conversationId, messages: res.data.messages });
    return true;
  },

  /** Put text into the composer (Edit on a sent message). */
  editDraft(text: string) { draftListeners.forEach((l) => l(text)); },
  onDraft(l: (text: string) => void) { draftListeners.add(l); return () => { draftListeners.delete(l); }; },

  reset() {
    active?.controller.abort();
    active = null;
    dispatch({ type: "reset" });
  },

  /** Confirm or cancel a prepared action through the existing endpoints. */
  async decide(turnId: string, proposal: AgentProposal, confirm: boolean): Promise<{ ok: boolean; result?: unknown; error?: string }> {
    dispatch({ type: "proposal", id: turnId, proposalId: proposal.id, state: { status: "working" } });
    const res = confirm ? await raqimoApi.confirmAiProposal(proposal.id) : await raqimoApi.rejectAiProposal(proposal.id);
    if (res.success) {
      dispatch({ type: "proposal", id: turnId, proposalId: proposal.id, state: confirm ? { status: "done", result: res.data?.result } : { status: "rejected" } });
      return { ok: true, result: res.data?.result };
    }
    dispatch({ type: "proposal", id: turnId, proposalId: proposal.id, state: { status: "failed", error: res.error } });
    return { ok: false, error: res.error };
  },
};

export function useAgentChatState(): AgentChatState {
  return useSyncExternalStore(agentChat.subscribe, agentChat.getState, agentChat.getState);
}
