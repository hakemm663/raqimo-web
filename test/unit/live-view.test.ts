import { describe, expect, it } from "vitest";
import { example, newMoves, OPENS, route, SAY, type LiveMove, type Place } from "../../src/features/live/model";
import { PerspectiveCamera } from "three";
import { anchorOf, fit, heightFor, isWide, planFor, TAG_H, tagWidth } from "../../src/features/live/layout";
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

describe("live view in 3D", () => {
  it("runs the other way in Arabic, and folds into two columns on a phone", () => {
    for (const wide of [true, false]) { const en = planFor(6, wide, false).spots, ar = planFor(6, wide, true).spots; en.forEach((s, i) => { expect(ar[i].x).toBeCloseTo(-s.x); expect(ar[i].z).toBeCloseTo(s.z); }); }
    expect(new Set(planFor(6, false, false).spots.map((s) => s.x)).size).toBe(2);
    expect([isWide(1300, 6), isWide(390, 6)]).toEqual([true, false]);
  });
  it("the line passes through every place, so a comet stops where the work is", () => {
    const { spots, curve } = planFor(5, true, false); spots.forEach((s, i) => expect(curve.getPoint(i / 4).distanceTo(s)).toBeLessThan(0.001));
  });
  it("keeps every place and its tag inside the picture, at every size", () => {
    for (const w of [320, 390, 768, 1024, 1440, 1900]) for (const n of [5, 6]) {
      const wide = isWide(w, n), h = heightFor(w, n, wide), plan = planFor(n, wide, false), cam = new PerspectiveCamera(); fit(cam, plan, w, h, wide);
      for (const s of plan.spots) { const v = anchorOf(s).project(cam); const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h; expect(x - tagWidth(w) / 2).toBeGreaterThanOrEqual(0); expect(x + tagWidth(w) / 2).toBeLessThanOrEqual(w); expect(y).toBeGreaterThan(0); expect(y + TAG_H).toBeLessThanOrEqual(h); }
    }
  });
});
