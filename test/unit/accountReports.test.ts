import { describe, expect, it, vi } from "vitest";
import { bankLines, guessColumns, readAmount, readDay } from "../../src/features/accounts/bankFile";
import { ageingSheet, matchSheet, statementsSheet, statementTable, type Match, type PartyStatement } from "../../src/features/accounts/reports";
import { tableOf } from "../../src/features/accounts/model";
import { sectionForHref } from "../../src/components/ai/agent/sectionForHref";
import { makeXlsx } from "../../src/lib/xlsx";

vi.mock("../../src/lib/api", () => ({ apiRequest: vi.fn() }));

describe("the bank's file", () => {
  it("finds the columns under the bank's own heading, in English and Arabic", () => {
    const en = [["Account statement"], ["From", "01/12/2026"], ["Transaction Date", "Value Date", "Description", "Debit", "Credit", "Balance"]];
    expect(guessColumns(en)).toEqual({ header: 2, day: 0, memo: 2, out: 3, in: 4, amount: -1 });
    expect(guessColumns([["التاريخ", "البيان", "مدين", "دائن", "الرصيد"]])).toMatchObject({ header: 0, day: 0, memo: 1, out: 2, in: 3 });
    expect(guessColumns([["Date", "Narrative", "Amount (EGP)"]])).toMatchObject({ day: 0, memo: 1, amount: 2 });
    expect(guessColumns([["name", "price"]])).toBeNull();
  });
  it("reads amounts and days the way banks write them", () => {
    expect(["1,234.50", "1.234,50", "(1,234.50)", "-1234.5", "١٬٢٣٤٫٥٠", "EGP 1,234.50 DR", "1,000", "", "-"].map(readAmount)).toEqual([1234.5, 1234.5, -1234.5, -1234.5, 1234.5, -1234.5, 1000, null, null]);
    expect(["05/12/2026", "2026-12-05", "5-Dec-26", "46361", "٥/١٢/٢٠٢٦", "31/02/2026", "Total"].map((d) => readDay(d))).toEqual(["2026-12-05", "2026-12-05", "2026-12-05", "2026-12-05", "2026-12-05", null, null]);
  });
  it("keeps the sign, leaves totals out, and reads the month first only when the file proves it", () => {
    const c = { header: 0, day: 0, memo: 1, out: 2, in: 3, amount: -1 };
    const head = ["Date", "Description", "Debit", "Credit"];
    expect(bankLines([head, ["03/12/2026", "Fee", "15.00", ""], ["04/12/2026", "Client", "", "900"], ["", "Total", "15", "900"]], c)).toEqual({ lines: [{ day: "2026-12-03", amount: -15, memo: "Fee" }, { day: "2026-12-04", amount: 900, memo: "Client" }], skipped: 1 });
    expect(bankLines([head, ["12/03/2026", "a", "1", ""], ["12/25/2026", "b", "1", ""]], c).lines.map((l) => l.day)).toEqual(["2026-12-03", "2026-12-25"]);
  });
});

describe("statements for people and Excel", () => {
  const s: PartyStatement = { party: { id: "1", name: "A", phone: null }, opening: 100, debit: 50, credit: 30, closing: 120, lines: [{ day: "2026-12-02", kind: "invoice", ref: "INV-1", doc: "d", debit: 50, credit: 0, balance: 150 }, { day: "2026-12-09", kind: "payment", ref: "", doc: "p", debit: 0, credit: 30, balance: 120 }] };
  it("starts with the opening balance and ends on the closing one", () => {
    const x = statementsSheet("customers", [s], { from: "2026-12-01", to: "2026-12-31" }, false);
    expect(x.rows.map((r) => r[6])).toEqual([100, 150, 120, 120]); expect(x.strong).toEqual([0, 3]);
    const t = statementTable(s, true); expect(t.rows[0].label).toBe("رصيد أول المدة"); expect(t.rows.at(-1)!.values).toEqual([50, 30, 120]);
  });
  it("shows what has no name, so ageing equals the books", () => {
    const a = ageingSheet("suppliers", { rows: [{ id: "1", name: "A", phone: null, total: 10, notDue: 4, d30: 0, d60: 0, d90: 0, older: 6, oldestDays: 100, lastPaid: null }], total: 10, books: 15, noName: 5 }, false);
    expect(a.rows.map((r) => r[7])).toEqual([10, 10, 5, 15]); expect(a.strong).toEqual([1, 3]);
  });
  it("marks the totals of the bank matching, also when a side is empty", () => {
    const m: Match = { books: 100, bankShouldBe: 90, bankLines: 1, lastImport: null, matched: [], onlyBank: [{ id: "b", day: "2026-12-01", amount: -10, memo: "fee" }], onlyBooks: [] };
    const x = matchSheet("Bank", m, false); expect(x.strong!.map((i) => x.rows[i][3])).toEqual([100, 0, -10, 90]);
  });
  it("keeps the accountant's order in the income statement", () => {
    const st = { incomeStatement: [{ id: "sales", kind: "line", amount: 1000, lines: [{ code: "4010", name: { en: "Sales", ar: "مبيعات" }, amount: 1000 }] }, { id: "netSales", kind: "sum", amount: 1000 }, { id: "cost", kind: "less", amount: 400, lines: [{ code: "5010", name: { en: "Cost", ar: "ت" }, amount: 400 }] }, { id: "net", kind: "result", amount: -50 }], balanceSheet: { balanced: true }, cashFlow: { balanced: true } };
    expect(tableOf("income", st as never, false).rows.map((r) => [r.label, r.kind])).toEqual([["Sales", "line"], ["Sales", "sum"], ["Net sales", "sum"], ["Cost of sales", "sum"], ["Net loss", "result"]]);
  });
});

it("writes text the way Excel does: once, in a shared list", () => {
  const f = new TextDecoder().decode(makeXlsx({ name: "a", columns: [{ header: "Name" }], rows: [["A & B"], ["A & B"]] }));
  expect(f).toContain("sharedStrings.xml"); expect(f).toContain('count="3" uniqueCount="2"'); expect(f.match(/A &amp; B/g)).toHaveLength(1); expect(f).not.toContain("inlineStr");
});
it("opens the right page for a link with a view", () => { expect(sectionForHref("/app/accounts?view=customers")).toBe("accounts"); });
