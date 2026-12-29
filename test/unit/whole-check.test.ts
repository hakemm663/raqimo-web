import { describe, expect, it } from "vitest";
import { planStates } from "../../src/components/ai/agent/PlanCard";
import { kindLabel, previewText } from "../../src/os/social/chatKind";

const plan: any = { id: "p", intent: "create_post", steps: [
  { n: 1, text: "Read services", tool: "list_services" }, { n: 2, text: "Pick one" }, { n: 3, text: "Write it" },
  { n: 4, text: "Prepare the card", tool: "draft_social_post" }, { n: 5, text: "You choose when it goes out" }] };
const card: any = { id: "a", tool: "draft_social_post", step: 4 };

describe("the AI's plan tells the truth about what is done", () => {
  it("nothing done yet: everything is planned", () => {
    expect(planStates(plan, [], {}, [])).toEqual(["planned", "planned", "planned", "planned", "planned"]);
  });
  it("the post is saved: the steps before it are done, the last one is still yours", () => {
    expect(planStates(plan, [card], { a: { status: "done" } } as any, [])).toEqual(["done", "done", "done", "done", "planned"]);
  });
  it("a read that failed is not called done", () => {
    expect(planStates(plan, [], {}, [{ id: "1", kind: "read", tool: "list_services", label: "", status: "error" }] as any)[0]).toBe("planned");
    expect(planStates(plan, [], {}, [{ id: "1", kind: "read", tool: "list_services", label: "", status: "done" }] as any)).toEqual(["done", "planned", "planned", "planned", "planned"]);
  });
});

describe("a message without text is named, never shown as [other]", () => {
  it("in both languages", () => {
    expect(previewText("[image]", true)).toBe("صورة"); expect(previewText("[audio]", false)).toBe("Voice message");
    expect(kindLabel("other", true)).not.toContain("["); expect(kindLabel("something_new", false)).toContain("open it in the app");
  });
  it("leaves real text alone", () => {
    expect(previewText("[offer] Mona · 10", false)).toBe("[offer] Mona · 10"); expect(previewText("مرحبا", true)).toBe("مرحبا"); expect(previewText(null, true)).toBe("");
  });
});

describe("customer card in Arabic", () => {
  it("shows the saved code words as Arabic, and leaves the customer's own words alone", async () => {
    const { answerValue, answerLabel } = await import("../../src/os/ai/knowledgeApi");
    expect(answerValue(["whatsapp", "social_inbox"], true)).toBe("واتساب، الرد على الرسائل");
    expect(answerValue("now", true)).toBe("الآن");
    expect(answerValue("now", false)).toBe("now");
    expect(answerValue("Cairo", true)).toBe("Cairo");
    expect(answerLabel("plan_choice", true)).toBe("الباقة التي اختارها");
  });
});
