import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../../src/lib/supabase", () => ({ supabase: {}, isSupabaseConfigured: false }));
import { isConnectPath, rememberReturn, safeRedirect, takeReturn } from "../../src/lib/returnTo";
import { cursorConfig, vscodeInstallUrl } from "../../src/os/connect/ConnectApps";
import { ConnectError, sayError } from "../../src/os/connect/connectApi";
import { typeOf } from "../../src/lib/ai/chatFiles";
import { agentChatReducer, initialAgentChat, lastAssistant } from "../../src/lib/ai/agentChat";
import { isLinkedModel } from "../../src/lib/ai/askContract";

describe("coming back after sign-in", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  });
  it("keeps one of our connect pages, once", () => {
    rememberReturn("/connect/authorize?client_id=x");
    expect(takeReturn()).toBe("/connect/authorize?client_id=x");
    expect(takeReturn()).toBeNull();
  });
  it("never keeps another address, and forgets after 20 minutes", () => {
    for (const bad of ["https://evil.example/connect/authorize", "//evil.example", "/app", "/connect/authorizeX?a"]) { rememberReturn(bad); expect(takeReturn()).toBeNull(); }
    rememberReturn("/connect/google?code=1", 0);
    expect(takeReturn(21 * 60_000)).toBeNull();
  });
  it("knows the connect pages", () => { expect(isConnectPath("/connect/google")).toBe(true); expect(isConnectPath("/connect")).toBe(false); });
  it("sends people to web pages and app links, never to script", () => {
    expect(safeRedirect("https://claude.ai/api/mcp/auth_callback?code=1")).toContain("claude.ai");
    expect(safeRedirect("cursor://anysphere.cursor-mcp/oauth?code=1")).toContain("cursor://");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "/app", ""]) expect(safeRedirect(bad)).toBeNull();
  });
});

describe("connect helpers", () => {
  it("builds the VS Code link its docs describe", () => {
    const inner = new URL(vscodeInstallUrl("https://api.raqmio.com/mcp")).searchParams.get("url")!;
    expect(inner.startsWith("vscode:mcp/install?")).toBe(true);
    expect(JSON.parse(decodeURIComponent(inner.split("?")[1]))).toEqual({ name: "raqimo", type: "http", url: "https://api.raqmio.com/mcp" });
    expect(JSON.parse(cursorConfig("u")).mcpServers.raqimo.url).toBe("u");
  });
  it("says server errors in Arabic, never in English", () => {
    expect(sayError(new ConnectError("Shopify has no store", "shopify_not_found"), true)).toMatch(/متجر/);
    expect(sayError(new ConnectError("Some new text", "brand_new"), true)).not.toMatch(/[a-z]/i);
  });
});

describe("chat files and models", () => {
  it("reads the kind from the name when the phone sends a wrong or empty type", () => {
    expect(typeOf("a.csv", "application/vnd.ms-excel")?.mime).toBe("text/csv");
    expect(typeOf("note.md", "")?.kind).toBe("document");
    expect(typeOf("IMG_1.HEIC", "")?.mime).toBe("image/heic");
    expect(typeOf("say.webm", "audio/webm")?.kind).toBe("audio");
    expect(typeOf("x.exe", "application/x-msdownload")).toBeNull();
  });
  it("accepts linked model ids only in their real shape", () => {
    expect(isLinkedModel("claude-opus-5-6")).toBe(true); expect(isLinkedModel("gpt-6.2-sol")).toBe(true); expect(isLinkedModel("auto")).toBe(false); expect(isLinkedModel("claude-<x>")).toBe(false);
  });
  const file = { id: "f1", name: "r.jpg", kind: "image" as const, mime: "image/jpeg", size: 1 };
  it("keeps the files on the question, for Try again, and says when another model answered", () => {
    let s = agentChatReducer(initialAgentChat, { type: "start", userId: "u", assistantId: "a", text: "how much?", files: [file], at: 1 });
    expect(s.turns[0]).toMatchObject({ files: [file] });
    s = agentChatReducer(s, { type: "event", id: "a", event: { type: "done", response: { answer: "120", switched: { model: "claude-opus-5-6", reason: "credit" } } } });
    expect(lastAssistant(s)?.switched?.reason).toBe("credit");
    s = agentChatReducer(s, { type: "rerun", assistantId: "a", at: 2 });
    expect(lastAssistant(s)).toMatchObject({ files: [file], status: "pending" });
    expect(lastAssistant(s)?.switched).toBeUndefined();
  });
  it("shows saved files again when a chat is opened", () => {
    const s = agentChatReducer(initialAgentChat, { type: "conversation/open", conversationId: "c", messages: [{ id: "1", role: "user", content: "q", attachments: [file] }, { id: "2", role: "assistant", content: "ok" }] });
    expect(s.turns[0]).toMatchObject({ files: [file] });
  });
});
