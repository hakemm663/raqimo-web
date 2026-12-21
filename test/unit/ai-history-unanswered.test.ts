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
