import { beforeEach, describe, expect, it, vi } from "vitest";
import { announce, noteRead, noteWrite, onLive, related, topicOf, trackReads } from "../../src/lib/live";

describe("live refresh", () => {
  beforeEach(() => vi.useFakeTimers());
  const heard = () => { const got: unknown[] = []; const off = onLive((t) => got.push(t === "all" ? t : [...t])); return { got, off }; };

  it("reads the topic from an address", () => expect(topicOf("/invoices/12?x=1")).toBe("invoices"));
  it("remembers what a loader asked for", () => {
    const { topics } = trackReads(() => { noteRead("/reports/home?period=month"); noteRead("/products"); });
    expect([...topics]).toEqual(["reports", "products"]);
  });
  it("refreshes related pages only", () => {
    expect(related(new Set(["reports"]), new Set(["payments"]))).toBe(true);
    expect(related(new Set(["hr"]), new Set(["payments"]))).toBe(false);
    expect(related(new Set(["hr"]), "all")).toBe(true);
  });
  it("saving several things at once refreshes once", () => {
    const { got, off } = heard();
    noteWrite("/invoices"); noteWrite("/payments"); noteWrite("/payments");
    vi.advanceTimersByTime(400);
    expect(got).toEqual([["invoices", "payments"]]);
    off();
  });
  it("the settings copy the page saves by itself does not load every page again; a real settings change does", () => {
    const { got, off } = heard();
    noteWrite("/workspace/state/businessProfile"); vi.advanceTimersByTime(400);
    expect(got).toEqual([]);
    noteWrite("/workspace/profile"); vi.advanceTimersByTime(400);
    expect(got).toEqual([["workspace"]]);
    off();
  });
  it("a heartbeat or a question to the AI is not a change; a confirmed AI action is", () => {
    const { got, off } = heard();
    noteWrite("/hr/attendance/ping"); noteWrite("/ai/ask"); noteWrite("/notifications/1/read");
    vi.advanceTimersByTime(400);
    expect(got).toEqual([]);
    noteWrite("/ai/confirm/7"); vi.advanceTimersByTime(400);
    expect(got).toEqual(["all"]);
    announce(["work"]); off(); vi.advanceTimersByTime(400);
    expect(got).toHaveLength(1);
  });
});
