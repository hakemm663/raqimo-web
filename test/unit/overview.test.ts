import { describe, expect, it } from "vitest";
import { invoiceJourney, type InvoiceEvent } from "../../src/components/invoices/journey";
import { todayTiles } from "../../src/features/verticals/dashboard";
import { soFar } from "../../src/os/reports/model";
import { arDigits } from "../../src/utils/digits";
import { tidyText } from "../../src/utils/tidyText";

const ev = (type: string, day: number): InvoiceEvent => ({ id: `${type}-${day}`, type, created_at: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z` });
const now = Date.parse("2026-12-24T10:00:00Z"), open = { status: "sent", total: 100, amountPaid: 0 };

describe("invoice journey", () => {
  it("never says 'not sent' about an invoice the customer opened", () => {
    const j = invoiceJourney([ev("delivered", 20), ev("viewed", 22)], open, now);
    expect(j.stages.map((s) => s.done)).toEqual([true, true, false]);
    expect(j.stages[0].at).toBe("2026-12-20T10:00:00Z");
    expect([j.next, j.daysWaiting]).toEqual(["remind_pay", 2]);
  });
  it("counts a view without a 'link opened' record as opened, and views as looks", () => {
    expect(invoiceJourney([ev("viewed", 21), ev("viewed", 23)], open, now).stages[1]).toMatchObject({ done: true, times: 2, at: "2026-12-21T10:00:00Z" });
  });
  it("suggests a reminder when nobody opened it, and nothing when it is finished", () => {
    expect(invoiceJourney([ev("sent", 20)], open, now)).toMatchObject({ next: "remind_open", daysWaiting: 4 });
    expect(invoiceJourney([ev("sent", 20)], { status: "paid", total: 100, amountPaid: 100 }, now)).toMatchObject({ next: "none", daysWaiting: null, paidShare: 1 });
  });
  it("does not invent an 'opened' for an invoice paid in cash", () => {
    expect(invoiceJourney([ev("sent", 20), ev("paid", 21)], { status: "paid", total: 100, amountPaid: 100 }, now).stages[1].done).toBe(false);
  });
});

describe("today strip", () => {
  const all = ["orders", "deliveries", "inventory", "crm", "tasks", "projects"];
  it("follows the business type", () => {
    expect(todayTiles({ businessType: "retail", role: "owner", modules: all }).slice(0, 3)).toEqual(["sales", "received", "orders"]);
    expect(todayTiles({ businessType: "agency", role: "owner", modules: all })[1]).toBe("deals");
  });
  it("shows no money to sales and no orders to a business without them", () => {
    expect(todayTiles({ businessType: "other", role: "sales", modules: all })).toEqual(["followups", "orders", "tasks", "deliveries"]);
    expect(todayTiles({ businessType: "retail", role: "owner", modules: [] })).toEqual(["sales", "received", "team"]);
  });
  it("never has more than six", () => {
    for (const businessType of ["retail", "pharmacy", "restaurant", "ecommerce", "furniture", "agency", "services", "freelancer", "other", null]) expect(todayTiles({ businessType, role: "owner", modules: null }).length).toBeLessThanOrEqual(6);
  });
});

describe("numbers", () => {
  it("one digit style in Arabic, codes and Latin names untouched", () => {
    expect(arDigits("6 صفقة · 90,000 ج.م")).toBe("٦ صفقة · ٩٠٬٠٠٠ ج.م");
    for (const s of ["INV-2026-0059", "+201001234567", "Garlic 5 kg, Grapes 4.5 kg.", "12:30"]) expect(arDigits(s)).toBe(s);
    expect(tidyText("2 فاتورة متأخرة", true)).toBe("٢ فاتورة متأخرة");
  });
  it("adds up day by day", () => {
    expect(soFar([{ income: 10, expenses: 4 }, { income: 0, expenses: 0 }, { income: 5, expenses: 1 }]).map((b) => [b.incomeSoFar, b.expensesSoFar])).toEqual([[10, 4], [10, 4], [15, 5]]);
  });
});
