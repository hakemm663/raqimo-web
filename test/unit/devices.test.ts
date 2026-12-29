import { describe, expect, it } from "vitest";
import { deviceName, PAGES, seen, SYNCED } from "../../src/features/devices/model";

describe("devices", () => {
  it("names a device and when it was last open", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    expect([deviceName({ platform: "android" }, false), deviceName({ platform: "ios" }, true), deviceName({ platform: "tv" }, false)]).toEqual(["Android phone", "آيفون", "tv"]);
    expect([seen("2026-12-29T11:59:40Z", false, now), seen("2026-12-29T11:15:00Z", false, now), seen("2026-12-29T02:00:00Z", false, now)]).toEqual(["just now", "45 min ago", "10 h ago"]);
  });
  it("has words in both languages for every page and every shared thing", () => {
    for (const w of [...Object.values(PAGES), ...SYNCED.flatMap((s) => [s.name, s.what])]) expect(w.every(Boolean)).toBe(true);
  });
});
