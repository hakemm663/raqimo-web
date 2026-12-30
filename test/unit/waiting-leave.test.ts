import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_SECTIONS, SHORT_NAMES } from "../../src/features/verticals/sections";

const api = vi.hoisted(() => vi.fn());
vi.mock("../../src/lib/api", () => ({ apiRequest: api }));
import { flowApi } from "../../src/features/workflows/api";

const row = { id: "l1", user_id: "u", kind: "annual", start_date: "2027-01-03", end_date: "2027-01-05", reason: "Family", status: "pending", decided_at: null, created_at: "2026-12-30T10:00:00Z", employee: { id: "e", fullName: "Mona", employeeCode: "1", department: null } };
const answer = (over: Record<string, unknown> = {}) => api.mockImplementation(async (p: string) => {
  const key = p.startsWith("/hr") ? "leave" : "flows";
  if (over[key] === "fail") return { success: false, error: "down" };
  return { success: true, data: key === "leave" ? [row] : { items: [], total: 0 } };
});

describe("leave in Waiting for you", () => {
  beforeEach(() => { api.mockReset(); });
  it("an owner sees who asks and for which days", async () => {
    answer();
    const { items, total } = await flowApi.forMe("owner");
    expect(total).toBe(1);
    expect(items[0]).toMatchObject({ source: "leave", title: { en: "Mona asks for leave" }, detail: { en: "Annual leave: 2027-01-03 to 2027-01-05\nFamily" } });
  });
  it("an employee is never asked about leave", async () => {
    answer();
    expect((await flowApi.forMe("staff")).total).toBe(0);
    expect(api).toHaveBeenCalledTimes(1);
  });
  it("one part being down does not hide the other", async () => {
    answer({ flows: "fail" }); expect((await flowApi.forMe("admin")).total).toBe(1);
    answer({ leave: "fail" }); expect((await flowApi.forMe("admin")).total).toBe(0);
    answer({ flows: "fail" }); await expect(flowApi.forMe("staff")).rejects.toThrow("down");
  });
  it("the answer goes to HR, not to the workflow engine", async () => {
    answer(); await flowApi.decide({ id: "l1", source: "leave" }, true);
    expect(api).toHaveBeenCalledWith("/hr/leave/l1/decision", expect.objectContaining({ body: JSON.stringify({ decision: "approved" }) }));
  });
});

it("every short address leads to a real page and hides none", () => {
  for (const [name, page] of Object.entries(SHORT_NAMES)) { expect(ALL_SECTIONS).toContain(page); expect(ALL_SECTIONS as string[]).not.toContain(name); }
});
