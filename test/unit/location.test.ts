import { describe, expect, it } from "vitest";
import { detectPlatform, deviceSteps, distanceText, explainFailure, metersBetween, siteSteps } from "../../src/lib/location";
import { toNight } from "../../src/components/maps/mapStyle";

const SAFARI_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const CHROME_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("why a location is refused", () => {
  it("tells a blocked website from a blocked device", () => {
    expect(explainFailure(1, "denied", "mac")).toBe("site_blocked");
    expect(explainFailure(1, "granted", "mac")).toBe("device_blocked");
    expect(explainFailure(1, "unknown", "ios")).toBe("blocked");
  });
  it("treats 'position unavailable' as a device switch on computers only", () => {
    expect(explainFailure(2, "granted", "mac")).toBe("device_blocked");
    expect(explainFailure(2, "granted", "android")).toBe("unavailable");
    expect(explainFailure(3, "granted", "windows")).toBe("timeout");
  });
});

describe("platform", () => {
  it("reads the browser and system", () => {
    expect(detectPlatform(SAFARI_MAC)).toMatchObject({ os: "mac", browser: "safari" });
    expect(detectPlatform(CHROME_WIN)).toMatchObject({ os: "windows", browser: "chrome" });
    expect(detectPlatform(`${CHROME_WIN} Edg/140.0`)).toMatchObject({ browser: "edge" });
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36")).toMatchObject({ os: "android", browser: "chrome" });
  });
  it("sees an iPad that calls itself a Mac", () => {
    expect(detectPlatform(SAFARI_MAC, { touchPoints: 5 }).os).toBe("ios");
  });
  it("names the right switch and gives English and Arabic for each step", () => {
    const mac = detectPlatform(SAFARI_MAC);
    expect(deviceSteps(mac).settingsUrl).toContain("Privacy_LocationServices");
    expect(deviceSteps(mac).steps[1][0]).toContain("Safari");
    for (const [en, ar] of [...siteSteps(mac, "app.raqmio.com"), ...deviceSteps(mac).steps]) { expect(en).toBeTruthy(); expect(ar).toMatch(/[\u0600-\u06FF]/); }
  });
});

describe("distance", () => {
  it("measures and says it simply", () => {
    expect(metersBetween({ lat: 30.0444, lng: 31.2357 }, { lat: 31.2001, lng: 29.9187 })).toBeCloseTo(179_500, -4);
    expect(distanceText(84.4, false)).toBe("84 m");
    expect(distanceText(12_340, false)).toBe("12.3 km");
  });
});

describe("night map", () => {
  it("turns white land dark and black text light", () => {
    const sum = (c: string) => c.match(/\d+/g)!.slice(0, 3).reduce((a, x) => a + Number(x), 0);
    expect(sum(toNight("#ffffff"))).toBeLessThan(150);
    expect(sum(toNight("#000"))).toBeGreaterThan(600);
    expect(toNight("hsla(0, 0%, 100%, 0.5)")).toContain("0.5");
    expect(toNight("interpolate")).toBe("interpolate");
  });
});
