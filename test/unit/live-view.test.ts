import { describe, expect, it } from "vitest";
import { example, newMoves, OPENS, route, SAY, type LiveMove, type Place } from "../../src/features/live/model";
import { SECTION_BY_ID } from "../../src/features/verticals/sections";

const shop: Place[] = ["chat", "approval", "stock", "packing", "delivery", "money"];
const move = (id: string): LiveMove => ({ id, at: "2026-12-29T10:00:00Z", from: "approval", to: "packing", kind: "order", title: { en: "New order", ar: "طلب جديد" }, amount: 300 });

describe("live view", () => {
  it("plays nothing on opening, then only what is new, oldest first", () => {
    expect(newMoves(null, [move("a")])).toEqual([]);
    expect(newMoves(new Set(["a"]), [move("c"), move("b"), move("a")]).map((m) => m.id)).toEqual(["b", "c"]);
    expect(newMoves(new Set(["a"]), [move("a")])).toEqual([]);
  });
  it("travels along the road, through the places between", () => {
    expect(route(shop, "approval", "packing")).toEqual(["approval", "stock", "packing"]);
    expect(route(shop, null, "chat")).toEqual(["chat"]);
    expect(route(shop, "chat", "kitchen")).toEqual([]);
  });
  it("every place has words in both languages and opens a page that exists", () => {
    for (const k of Object.keys(OPENS) as Place[]) { expect(SECTION_BY_ID.get(OPENS[k])).toBeDefined(); for (const pair of Object.values(SAY[k])) expect(pair.every(Boolean)).toBe(true); }
  });
  it("example movements carry no time, so they can never pass for real ones", () => {
    expect(example(shop).every((m) => m.at === "" && m.id.startsWith("example:"))).toBe(true);
  });
});
