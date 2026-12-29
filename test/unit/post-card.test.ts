import { planStates } from "../../src/components/ai/agent/PlanCard";
import { describe, expect, it } from "vitest";
import { readCard, siteIn, wrap } from "../../src/os/social/postCard";

describe("post picture", () => {
  it("keeps only what can be drawn", () => {
    expect(readCard("  شغلك   متفرق؟ ", [["المخزون", "إكسل"], ["بدون قيمة"], null, ["أ", ""], ["1", "2"], ["3", "4"], ["5", "6"], ["7", "8"]]))
      .toEqual({ headline: "شغلك متفرق؟", rows: [["المخزون", "إكسل"], ["1", "2"], ["3", "4"], ["5", "6"]] });
    expect(readCard("", [["a", "b"]])).toBeNull();
    expect(readCard(undefined, undefined)).toBeNull();
  });
  it("shows the site of the last link", () => {
    expect(siteIn("جرّب:\nhttps://app.raqmio.com/auth?mode=signup\n\n#رقيمو")).toBe("raqmio.com");
    expect(siteIn("no link")).toBeNull();
  });
  it("wraps by words and never drops one", () => {
    const w = (s: string) => s.length;
    expect(wrap("one two three four", 9, w)).toEqual(["one two", "three", "four"]);
    expect(wrap("averyveryverylongword ok", 5, w).join(" ")).toBe("averyveryverylongword ok");
  });
  it("a campaign's plan is done up to the approval", () => {
    const plan = { intent: "create_campaign", steps: [1, 2, 3].map((n) => ({ n, text: "s" })) } as never;
    const cards = [1, 2].map((n) => ({ id: `p${n}`, tool: "draft_social_post", step: n })) as never;
    expect(planStates(plan, cards, {})).toEqual(["done", "done", "waiting"]);
    expect(planStates(plan, cards, { p1: { status: "done" }, p2: { status: "rejected" } } as never)).toEqual(["done", "done", "done"]);
  });
});
