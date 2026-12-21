import { describe, expect, it } from "vitest";
import { agentChatReducer as reducer, initialAgentChat as initialState } from "../../src/lib/ai/agentChat";

describe("history restore: questions without a saved reply", () => {
  it("adds a retryable error turn after a trailing question and between two questions", () => {
    const s = reducer(initialState, {
      type: "history/loaded", conversationId: "c1",
      messages: [
        { id: "1", role: "user", content: "first?" },
        { id: "2", role: "user", content: "second?" },
      ],
    } as never);
    const roles = s.turns.map((t) => `${t.role}:${"status" in t ? t.status : ""}`);
    expect(roles).toEqual(["user:", "assistant:error", "user:", "assistant:error"]);
    const last = s.turns[3] as { question: string; error: { code: string } };
    expect(last.question).toBe("second?");
    expect(last.error.code).toBe("no_reply");
  });
});

describe("opening a saved conversation", () => {
  it("replaces the current chat, keeps the id, and pairs replies with questions", () => {
    const busy = { ...initialState, turns: [{ id: "x", role: "user" as const, text: "old", at: 1 }], queue: [{ id: "q", text: "later" }] };
    const s = reducer(busy, {
      type: "conversation/open", conversationId: "c9",
      messages: [{ id: "1", role: "user", content: "How much?" }, { id: "2", role: "assistant", content: "EGP 3,280" }],
    } as never);
    expect(s.conversationId).toBe("c9");
    expect(s.queue).toEqual([]);
    expect(s.turns).toHaveLength(2);
    expect((s.turns[1] as { question: string; answer: string }).question).toBe("How much?");
    expect((s.turns[1] as { answer: string }).answer).toBe("EGP 3,280");
  });
});

it("gives every restored turn a unique id (React keys)", () => {
  const s = reducer(initialState, { type: "history/loaded", conversationId: "c", messages: [
    { id: "1", role: "user", content: "a?" }, { id: "2", role: "user", content: "b?" }, { id: "3", role: "user", content: "c?" },
  ] } as never);
  const ids = s.turns.map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
});
