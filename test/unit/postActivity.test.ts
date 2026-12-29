import { describe, expect, it } from "vitest";
import { lessons, openTab, PostNumbers, short, since, takeTab, waitReason } from "../../src/os/social/postActivity";

const post = (likes: number, x: Partial<PostNumbers> = {}): PostNumbers => ({ id: String(Math.random()), channel_id: "c", external_id: "e", kind: "post", caption: "Shirt", permalink: null, picture_url: null, posted_at: "2026-12-29T10:00:00Z", likes, comments: 0, shares: null, saves: null, views: null, reach: null, clicks: null, follows: null, ...x });
describe("post activity", () => {
  it("never shows an unknown number as zero", () => { expect(short(null)).toBe("—"); expect(short(0)).toBe("0"); expect(short(1840)).toBe("1.8K"); });
  it("says how long ago, like the apps", () => {
    const now = Date.parse("2026-12-29T12:00:00Z"); const at = (h: number) => new Date(now - h * 3600e3).toISOString();
    expect([since(at(0), false, now), since(at(0.5), false, now), since(at(5), false, now), since(at(50), false, now), since(at(400), false, now)]).toEqual(["now", "30m", "5h", "2d", "12 Dec"]);
  });
  it("draws a lesson only from enough posts", () => {
    expect(lessons([post(100), post(1)], false)).toEqual([]);
    expect(lessons([post(100), post(1), post(1)], false)[0]).toContain("2.9 times");
    expect(lessons([post(5), post(5), post(5)], false)).toEqual([]);
    expect(lessons([post(50, { kind: "reel" }), post(50, { kind: "reel" }), post(5), post(5)], false).join()).toContain("Reels get more");
  });
  it("explains why a draft waits; never shows a code", () => {
    expect(waitReason("unknown_number", false)).toContain("number"); expect(waitReason("some_new_code", false)).toBe("Meta refused it. Try again later."); expect(waitReason("Late order", false)).toBe("Late order"); expect(waitReason(null, false)).toBeNull();
  });
  it("a notice opens its tab once, and only a known tab", () => {
    openTab("comments"); expect(takeTab()).toBe("comments"); expect(takeTab()).toBeNull(); openTab("<x>"); expect(takeTab()).toBeNull();
  });
});
