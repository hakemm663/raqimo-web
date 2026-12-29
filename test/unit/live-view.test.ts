import { describe, expect, it } from "vitest";
import { ago, newMoves, OPENS, SAY, waitingFor, type LiveMove, type Place } from "../../src/features/live/model";
import { SECTION_BY_ID } from "../../src/features/verticals/sections";

const move = (id: string): LiveMove => ({ id, at: "2026-12-29T10:00:00Z", from: "approval", to: "packing", kind: "order", title: { en: "New order", ar: "طلب جديد" }, amount: 300 });

describe("live view", () => {
  it("plays nothing on opening, then only what is new, oldest first", () => {
    expect(newMoves(null, [move("a")])).toEqual([]);
    expect(newMoves(new Set(["a"]), [move("c"), move("b"), move("a")]).map((m) => m.id)).toEqual(["b", "c"]);
    expect(newMoves(new Set(["a"]), [move("a")])).toEqual([]);
  });
  it("every place has words in both languages and opens a page that exists", () => {
    for (const k of Object.keys(OPENS) as Place[]) { expect(SECTION_BY_ID.get(OPENS[k])).toBeDefined(); for (const pair of Object.values(SAY[k])) expect(pair.every(Boolean)).toBe(true); }
  });
  it("says how long ago in short words, and never a time in the future", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    expect(["2026-12-29T12:01:00Z", "2026-12-29T11:55:00Z", "2026-12-29T09:00:00Z", "2026-12-27T12:00:00Z"].map((x) => ago(x, false, now))).toEqual(["just now", "5 min ago", "3 h ago", "2 d ago"]);
  });
  it("names the step a run really waits on", () => {
    const step = (status: string, label_en: string) => ({ status, label_en }) as any;
    expect(waitingFor({ steps: [step("done", "Check"), step("waiting", "Your yes")] } as any)?.label_en).toBe("Your yes");
    expect(waitingFor({ steps: [step("done", "Check")] } as any)).toBeNull();
  });
});
