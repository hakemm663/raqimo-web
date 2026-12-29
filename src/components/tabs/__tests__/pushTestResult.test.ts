import { describe, expect, it } from "vitest";
import { testResult } from "../NotificationsTab";

describe("what the test button says", () => {
  it("names the devices it reached and the ones it did not", () => {
    const r = testResult({ configured: true, devices: [{ platform: "android", result: "sent" }, { platform: "web", result: "failed" }] }, false);
    expect(r.ok).toBe(false);
    expect(r.text).toContain("Sent to: Android phone.");
    expect(r.text).toContain("Failed on: browser.");
  });
  it("never claims success with no device or no setup", () => {
    expect(testResult({ configured: true, devices: [] }, true).ok).toBe(false);
    expect(testResult({ configured: false, devices: [] }, false).ok).toBe(false);
  });
});
