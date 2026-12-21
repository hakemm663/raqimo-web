/**
 * Typed client for Raqimo AI's ask endpoints.
 *
 * Prefers the stream (`POST /ai/ask/stream`, Server-Sent Events read with
 * fetch so it can carry the same auth + tenant headers as every other call)
 * and falls back to `POST /ai/ask` when the host can't stream. Both paths emit
 * the same typed events, so the UI has one way to render a run.
 *
 * Nothing here can hang forever: the stream is aborted after `idleTimeoutMs`
 * without a byte (the server sends `: ping` every 15 s) and after
 * `totalTimeoutMs` overall (server stream budget is 55 s); the plain
 * `/ai/ask` fallback gets its own `askTimeoutMs` (server budget 24 s). Every
 * failure ends in exactly one `error` event with a user-safe code (never a
 * stack trace). Contract: raqimo-backend `docs/ai-agent-contract.md`.
 */
import { API_BASE_URL, apiAuthHeaders } from "../api";
import { createSseParser } from "./sse";
import { responseToEvents, toStreamEvent, type AskError, type AskRequest, type AskResponse, type AskStreamEvent } from "./askContract";

export type RunOutcome = "done" | "error" | "aborted";

export interface RunAskOptions {
  request: AskRequest;
  onEvent: (event: AskStreamEvent) => void;
  /** The person pressed Stop (or left). Ends quietly with "aborted". */
  signal?: AbortSignal;
  idleTimeoutMs?: number;
  /** Whole-stream bound. */
  totalTimeoutMs?: number;
  /** Bound for the non-streaming `/ai/ask` fallback, from when it starts. */
  askTimeoutMs?: number;
  /** Test seams. */
  fetchImpl?: typeof fetch;
  headers?: () => Promise<Record<string, string>>;
  baseUrl?: string;
  retryDelayMs?: number;
}

export const ASK_IDLE_TIMEOUT_MS = 45_000;
/** Server stream budget is 55 s (`AI_STREAM_DEADLINE_S`). */
export const ASK_TOTAL_TIMEOUT_MS = 60_000;
/** Server `/ai/ask` budget is 24 s (`AI_ASK_DEADLINE_S`). */
export const ASK_JSON_TIMEOUT_MS = 30_000;

/** Same rule the backend validates (`AskDto.section`); anything else is left out rather than sent. */
const SECTION_RE = /^[a-z0-9-]{1,40}$/;
let currentSection: string | undefined;

/** The workspace's active section; sent as `section` with every ask so the agent picks tools for that page. */
export function setAskSection(section: string | null | undefined) {
  currentSection = section && SECTION_RE.test(section) ? section : undefined;
}

/** Composer choices sent with every ask (set by the Prompt Input; persisted there). */
let currentPrefs: Pick<AskRequest, "model" | "effort" | "mode"> = {};
export function setAskPrefs(prefs: Pick<AskRequest, "model" | "effort" | "mode">) {
  currentPrefs = { ...prefs };
}

/** The request as sent: an explicit valid `section` wins, else the active section, else none; plus composer prefs. */
export function withSection(request: AskRequest): AskRequest {
  const { section: own, ...rest } = request;
  const section = own && SECTION_RE.test(own) ? own : currentSection;
  const out: AskRequest = { ...currentPrefs, ...rest };
  return section ? { ...out, section } : out;
}

/** Fields an older API may not know yet: dropped together on its "should not exist" 400. */
const OPTIONAL = ["section", "model", "effort", "mode"] as const;

/** An API deployed before `section` existed rejects unknown fields with 400 ("property section should not exist"). */
async function rejectsSection(res: Response): Promise<boolean> {
  if (res.status !== 400) return false;
  const body = await res.clone().json().catch(() => null);
  const raw = body && (body.message ?? body.error);
  const text = Array.isArray(raw) ? raw.join(" ") : String(raw ?? "");
  return OPTIONAL.some((f) => text.includes(`property ${f} should not exist`)) || text.includes("section");
}

/** Statuses that mean "this host has no stream endpoint" → use `/ai/ask`. */
const NO_STREAM = new Set([404, 405, 501]);

class Timeout extends Error {
  constructor() { super("timeout"); this.name = "Timeout"; }
}

function safeError(status: number | undefined, body: any, requestId?: string): AskError {
  const raw = body && (body.message ?? body.error);
  const text = Array.isArray(raw) ? raw.join(" ") : typeof raw === "string" ? raw : "";
  const code = (body && typeof body.code === "string" && body.code) || (status ? `http_${status}` : "network");
  // 4xx bodies are written for the user (daily limit, validation, plan). 5xx are generic by design.
  const message = status && status < 500 ? text : status === 503 ? text : "";
  return { code, message, requestId: (body && typeof body.requestId === "string" && body.requestId) || requestId };
}

export async function runAsk(opts: RunAskOptions): Promise<RunOutcome> {
  const {
    request, onEvent, signal,
    idleTimeoutMs = ASK_IDLE_TIMEOUT_MS,
    totalTimeoutMs = ASK_TOTAL_TIMEOUT_MS,
    askTimeoutMs = ASK_JSON_TIMEOUT_MS,
    fetchImpl = (...a: Parameters<typeof fetch>) => fetch(...a),
    headers = apiAuthHeaders,
    baseUrl = API_BASE_URL,
    retryDelayMs = 600,
  } = opts;

  if (signal?.aborted) return "aborted";
  const controller = new AbortController();
  let timedOut = false;
  const timeout = () => { timedOut = true; controller.abort(new Timeout()); };
  const onUserAbort = () => controller.abort();
  signal?.addEventListener("abort", onUserAbort, { once: true });
  let total = setTimeout(timeout, totalTimeoutMs);
  let idle: ReturnType<typeof setTimeout> | undefined;
  const touch = () => { clearTimeout(idle); idle = setTimeout(timeout, idleTimeoutMs); };
  /** The JSON path has no bytes to watch: one bound from when it starts. */
  const jsonBound = () => { clearTimeout(idle); clearTimeout(total); total = setTimeout(timeout, askTimeoutMs); };

  let finished: RunOutcome | null = null;
  const emit = (e: AskStreamEvent) => {
    if (finished) return;
    if (e.type === "done") finished = "done";
    if (e.type === "error") finished = "error";
    onEvent(e);
  };
  const fail = (error: AskError): RunOutcome => { emit({ type: "error", error }); return "error"; };

  let sent = withSection(request);
  let body = JSON.stringify(sent);
  const post = async (path: string, accept: string) =>
    fetchImpl(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: accept, ...(await headers()) },
      body,
      signal: controller.signal,
    });

  const postOnce = async (path: string, accept: string): Promise<Response> => {
    try {
      return await post(path, accept);
    } catch (e) {
      if (controller.signal.aborted) throw e;
      await new Promise((r) => setTimeout(r, retryDelayMs));
      if (controller.signal.aborted) throw e;
      return post(path, accept);
    }
  };
  /** One retry, only when the request never reached the server (connection failure); and once without `section` for an older API. */
  const postWithRetry = async (path: string, accept: string): Promise<Response> => {
    const res = await postOnce(path, accept);
    if (!OPTIONAL.some((f) => sent[f] !== undefined) || !(await rejectsSection(res))) return res;
    const rest: AskRequest = { ...sent };
    for (const f of OPTIONAL) delete rest[f];
    sent = rest;
    body = JSON.stringify(sent);
    return postOnce(path, accept);
  };

  const readJson = async (res: Response): Promise<RunOutcome> => {
    const json = await res.json().catch(() => null);
    const requestId = res.headers.get("x-request-id") ?? undefined;
    if (!res.ok) return fail(safeError(res.status, json, requestId));
    if (!json || typeof json !== "object") return fail({ code: "bad_response", message: "", requestId });
    for (const e of responseToEvents(json as AskResponse)) emit(e);
    return finished ?? "done";
  };

  try {
    touch();
    let res = await postWithRetry("/ai/ask/stream", "text/event-stream");
    touch();
    if (NO_STREAM.has(res.status)) {
      jsonBound();
      res = await postWithRetry("/ai/ask", "application/json");
      return await readJson(res);
    }
    const type = res.headers.get("content-type") ?? "";
    // 400/403/429/503 before the stream starts are normal JSON error bodies.
    if (!res.ok || !type.includes("text/event-stream") || !res.body) { clearTimeout(idle); return await readJson(res); }

    const requestId = res.headers.get("x-request-id") ?? undefined;
    const parser = createSseParser((m) => {
      let data: unknown;
      try { data = JSON.parse(m.data); } catch { return; }
      const e = toStreamEvent(m.event, data);
      if (!e) return;
      if (e.type === "error" && !e.error.requestId && requestId) e.error.requestId = requestId;
      emit(e);
    });
    const reader = res.body.getReader();
    // Ends a pending read on Stop / timeout even if the body ignores the signal.
    const cancel = () => { reader.cancel().catch(() => undefined); };
    controller.signal.addEventListener("abort", cancel, { once: true });
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        touch();
        parser.push(decoder.decode(value, { stream: true }));
        if (finished) { cancel(); break; }
      }
    } finally {
      controller.signal.removeEventListener("abort", cancel);
    }
    if (!finished && controller.signal.aborted) throw new Timeout();
    parser.push(decoder.decode());
    parser.end();
    if (!finished) return fail({ code: "stream_incomplete", message: "", requestId });
    return finished;
  } catch (e) {
    if (timedOut) return fail({ code: "timeout", message: "" });
    if (signal?.aborted) return "aborted";
    return fail({ code: "network", message: "" });
  } finally {
    clearTimeout(total);
    clearTimeout(idle);
    signal?.removeEventListener("abort", onUserAbort);
  }
}
