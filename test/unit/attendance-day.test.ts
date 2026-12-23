import { describe, expect, it } from "vitest";
import { clockText, liveSeconds } from "../../src/os/hr/attendance";

const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 23, h, m)).toISOString();
const record = (out: string | null) => ({ clock_in_at: at(7), clock_out_at: out, within_geofence: null, work_mode: "remote" as const });

describe("live working time", () => {
  it("stops while on a break and leaves breaks out", () => {
    const breaks = [{ kind: "lunch" as const, startedAt: at(11), endedAt: at(12) }, { kind: "short" as const, startedAt: at(13), endedAt: null }];
    expect(liveSeconds({ record: record(null), breaks }, Date.parse(at(13, 20)))).toEqual({ worked: 5 * 3600, away: 80 * 60 });
  });
  it("is fixed after check-out", () => {
    expect(liveSeconds({ record: record(at(15)), breaks: [] }, Date.parse(at(20))).worked).toBe(8 * 3600);
  });
  it("shows hours, minutes and seconds", () => expect(clockText(3725, false)).toBe("01:02:05"));
});
