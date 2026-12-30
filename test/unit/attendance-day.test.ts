import { describe, expect, it } from "vitest";
import { clockText, dayTimeline, liveSeconds, minuteText } from "../../src/os/hr/attendance";

const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 23, h, m)).toISOString();
const record = (out: string | null) => ({ clock_in_at: at(7), clock_out_at: out, within_geofence: null, work_mode: "remote" as const });

describe("live working time", () => {
  it("stops while on a break and leaves breaks out", () => {
    const breaks = [{ kind: "lunch" as const, startedAt: at(11), endedAt: at(12) }, { kind: "short" as const, startedAt: at(13), endedAt: null }];
    expect(liveSeconds({ record: record(null), breaks }, Date.parse(at(13, 20)))).toEqual({ worked: 5 * 3600, away: 80 * 60, out: 0 });
  });
  it("going home and coming back is not a break", () => {
    const breaks = [{ kind: "away" as const, startedAt: at(9), endedAt: at(14) }, { kind: "prayer" as const, startedAt: at(14, 30), endedAt: at(14, 40) }];
    expect(liveSeconds({ record: record(at(16)), breaks }, Date.parse(at(20)))).toEqual({ worked: 9 * 3600 - 5 * 3600 - 600, away: 600, out: 5 * 3600 });
  });
  it("is fixed after check-out", () => {
    expect(liveSeconds({ record: record(at(15)), breaks: [] }, Date.parse(at(20))).worked).toBe(8 * 3600);
  });
  it("shows hours, minutes and seconds", () => expect(clockText(3725, false)).toBe("01:02:05"));
});

describe("the day as one bar", () => {
  const shift = { name: "Day", startTime: "09:00", endTime: "17:00", workDays: [0] };
  it("fills the shift with work and breaks up to now", () => {
    const line = dayTimeline({ record: record(null), shift, breaks: [{ kind: "lunch", startedAt: at(11), endedAt: at(12) }] }, Date.parse(at(13)))!;
    expect(line.window).toEqual({ from: 540, to: 1020 }); // 07:00 UTC is 09:00 in Cairo
    expect(line.segments).toEqual([
      { from: 540, to: 780, kind: "work", live: false }, { from: 780, to: 840, kind: "lunch", live: false }, { from: 840, to: 900, kind: "work", live: true }]);
  });
  it("keeps a night shift in one piece", () => {
    const night = { record: { ...record(null), clock_in_at: at(20) }, breaks: [], shift: { ...shift, startTime: "22:00", endTime: "06:00" } };
    expect(dayTimeline(night, Date.parse(at(20)) + 4 * 3_600_000)!.window).toEqual({ from: 1320, to: 1800 });
    expect(minuteText(1800, false)).toBe("06:00");
  });
});

describe("a day nobody checked out of", () => {
  const day = { record: { clock_in_at: "2026-12-29T23:48:46Z", clock_out_at: null, within_geofence: null, work_mode: "remote" as const }, breaks: [], missingCheckOut: true };
  it("shows no invented hours and is not live", () => {
    const now = Date.parse("2026-12-30T17:12:00Z");
    expect(liveSeconds(day, now)).toEqual({ worked: 0, away: 0, out: 0 });
    expect(dayTimeline(day, now)).toBeNull();
  });
});
