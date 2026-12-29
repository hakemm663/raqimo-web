import { describe, expect, it, vi } from "vitest";
import { accountantSheets, sheetOf, statementHtml } from "../../src/features/accounts/exports";
import { accountsApi, entryProblem, months, periodOf, step, tableOf, yearToClose, type Books, type Statements } from "../../src/features/accounts/model";
import { makeXlsx } from "../../src/lib/xlsx";
import { buildNav } from "../../src/features/verticals/nav";
import { reportHtml } from "../../src/lib/printReport";

const api = vi.hoisted(() => vi.fn());
vi.mock("../../src/lib/api", async (real) => ({ ...(await real<object>()), apiRequest: api }));
const n = (en: string) => ({ en, ar: `${en}-ar` });
const S: Statements = {
  period: { from: "2027-01-01", to: "2027-01-31" }, before: { from: "2026-12-01", to: "2026-12-31" },
  profitLoss: { income: { lines: [{ code: "4010", name: n("Sales"), amount: 1000, before: 800 }], total: 1000, before: 800 }, goods: { lines: [], total: 0, before: 0 }, gross: { amount: 1000, before: 800 }, expenses: { lines: [{ code: "6020", name: n("Rent <b>"), amount: 1200, before: 0 }], total: 1200, before: 0 }, net: { amount: -200, before: 800 } },
  balanceSheet: { assets: { lines: [], total: 0, before: 0 }, owed: { lines: [], total: 0, before: 0 }, equity: { lines: [], total: 0, before: 0 }, openProfit: { amount: -200, before: 800 }, balanced: false },
  cashFlow: { start: 0, moves: [{ bucket: "customers", amount: 1000 }, { bucket: "new-kind", amount: -1200 }], end: -200, balanced: true }, vat: { onSales: 0, onPurchases: 0, toPay: 0 },
  trialBalance: [{ code: "1010", name: n("Cash"), opening: 0.1, debit: 0.2, credit: 0, closing: 0.3 }, { code: "4010", name: n("Sales"), opening: -0.1, debit: 0, credit: 0.2, closing: -0.3 }], ageing: { suppliers: { current: 0, d30: 0, d60: 0, d90: 0, total: 0 } },
};
const books = (p: Partial<Books>): Books => ({ on: true, start: "2026-01-01", today: "2027-01-20", closedThrough: null, lockedThrough: null, yearMonth: 1, ...p });

describe("accounts", () => {
  it("knows months, quarters and years, also for a year that starts in July", () => {
    expect(periodOf("month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(periodOf("quarter", "2027-01-20")).toEqual({ from: "2027-01-01", to: "2027-03-31" });
    expect(periodOf("year", "2027-01-20", 7)).toEqual({ from: "2026-07-01", to: "2027-06-30" });
    expect(periodOf("quarter", "2027-01-20", 2)).toEqual({ from: "2026-11-01", to: "2027-01-31" });
    expect(step("2027-01-01", "month", -1)).toBe("2026-12-01");
  });
  it("offers one month to close, the oldest open one that is over", () => {
    const m = months(books({ closedThrough: "2026-10-31", lockedThrough: null }));
    expect(m.map((x) => x.state).slice(0, 4)).toEqual(["now", "waiting", "ready", "closed"]);
    expect(m.find((x) => x.state === "ready")!.from).toBe("2026-11-01");
    expect(months({ on: false })).toEqual([]);
  });
  it("offers the year only when every month in it is closed", () => {
    expect(yearToClose(books({ closedThrough: "2026-11-30" }))).toBeNull();
    expect(yearToClose(books({ closedThrough: "2026-12-31" }))).toBe("2026-12-31");
    expect(yearToClose(books({ closedThrough: "2026-12-31", lockedThrough: "2026-12-31" }))).toBeNull();
  });
  it("does not let an unequal entry through, and piasters add up", () => {
    const l = (code: string, debit: number, credit: number) => ({ code, debit, credit });
    expect(entryProblem([l("1010", 0.3, 0), l("3010", 0, 0.1), l("3020", 0, 0.2)])).toBeNull();
    expect(entryProblem([l("1010", 10, 0), l("3010", 0, 9)])).toBe("unbalanced");
    expect([entryProblem([l("1010", 10, 0)]), entryProblem([l("1010", 10, 0), l("3010", 0, 10), l("", 5, 0)])]).toEqual(["lines", "lines"]);
  });
  it("shows a loss as a loss, warns when a report does not add up, and keeps an unknown kind of money", () => {
    const p = tableOf("profit", S, false); expect(p.rows.at(-1)).toMatchObject({ kind: "result", label: "Loss", values: [-200, 800] });
    expect([tableOf("balance", S, false).warn, tableOf("cash", S, false).warn, tableOf("trial", S, false).warn]).toEqual([true, false, false]);
    expect(tableOf("cash", S, true).rows.map((r) => r.label)).toContain("مصروفات أخرى");
    expect(tableOf("trial", S, false).rows.at(-1)!.values).toEqual([0, 0.2, 0.2, 0]);
  });
  it("gives Excel real numbers, and paper safe text in the right direction", () => {
    const t = tableOf("profit", S, true); const sheet = sheetOf(t, "يناير", true);
    expect(sheet.rtl).toBe(true); expect(sheet.rows.find((r) => r[0] === "4010")).toEqual(["4010", "Sales-ar", 1000, 800]);
    const html = statementHtml(tableOf("profit", S, false), { business: "A & B", period: "January", isAr: false, money: (v) => `EGP ${v}` });
    expect(html).toContain('dir="ltr"'); expect(html).toContain("A &amp; B"); expect(html).not.toContain("Rent <b>");
    expect(reportHtml({ title: "x", isAr: true, head: ["a", "b"], rows: [], format: String })).toContain("Cairo,");
  });
  it("puts every report and every journal line in one file for the accountant, oldest first, and it adds up", () => {
    const entry = (no: number, kind = "normal", lines = [{ code: "1010", debit: 0.1, credit: 0 }, { code: "4010", debit: 0, credit: 0.1 }]) => ({ id: String(no), entry_no: no, entry_date: "2027-01-05", source: "invoice", kind, memo: "=1+1", by_name: null, lines });
    const sheets = accountantSheets(S, [entry(3, "reversal"), entry(2), entry(1)], [{ code: "1010", name: "Cash", name_ar: "النقدية", is_active: true }], "January 2027", false, { on: true, start: "2027-01-01", today: "2027-02-10", closedThrough: "2027-01-31" } as any);
    expect(sheets.map((x) => x.name)).toEqual(["Overview", "Profit and loss", "Balance sheet", "Cash flow", "Trial balance", "VAT", "Journal", "Closing"]);
    expect(sheets.at(-1)!.rows.map((r) => r[3])).toEqual(["Still running", "Closed"]); expect(sheets[0].rows[3]).toEqual(["Loss in this period", -200]);
    const j = sheets.at(-2)!; expect(j.rows).toHaveLength(7); expect(j.rows[0].slice(0, 8)).toEqual([1, "2027-01-05", "Invoice", "=1+1", "1010", "Cash", 0.1, null]); expect(j.rows[4][2]).toBe("Reversal");
    expect(j.rows[6].slice(6, 8)).toEqual([0.3, 0.3]); expect(j.strong).toEqual([6]);
    const file = new TextDecoder().decode(makeXlsx(sheets));
    expect(file.match(/<sheet name=/g)).toHaveLength(8); expect(file).toContain('Target="worksheets/sheet8.xml"'); expect(file).toContain('Id="rId9"'); expect(file).not.toContain("<f>");
  });
  it("never gives half a journal", async () => {
    const page = (from: number, count: number, total: number) => ({ success: true, data: { data: Array.from({ length: count }, (_, i) => ({ id: `e${from + i}`, entry_no: from + i, lines: [] })), total } });
    api.mockImplementation(async (u: string) => (u.includes("offset=200") ? page(200, 50, 250) : page(0, 200, 250)));
    expect(await accountsApi.wholeJournal("2027-01-01", "2027-01-31")).toHaveLength(250); expect(api).toHaveBeenCalledTimes(2);
    api.mockImplementation(async () => page(0, 10, 11));
    await expect(accountsApi.wholeJournal("2027-01-01", "2027-01-31")).rejects.toThrow("changed while it was read");
  });
  it("writes empty cells too, so a preview shows every row", () => {
    expect(new TextDecoder().decode(makeXlsx({ name: "a", columns: [{ header: "x" }, { header: "y" }], rows: [["", "b"]] }))).toContain('<c r="A2"/><c r="B2"');
  });
  it("is in the menu for the people who may open it, and nobody else", () => {
    const has = (role: string) => JSON.stringify(buildNav({ businessType: "retail", role, modules: ["reports", "invoices", "expenses"] } as never)).includes('"accounts"');
    expect([has("owner"), has("accountant"), has("viewer"), has("sales")]).toEqual([true, true, false, false]);
  });
});
