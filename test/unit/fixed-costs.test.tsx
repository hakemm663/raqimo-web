import { describe, expect, it } from "vitest";
import { netOf } from "../../src/features/finance/FixedCosts";
import { formatMoney } from "../../src/os/utils/reportsMetrics";
import { formatCurrency } from "../../src/utils/formatters";

describe("salaries: what each person gets", () => {
  it("takes deductions off, to the piastre", () => {
    expect(netOf("9500", "250.10")).toBe(9249.9);
    expect(netOf("9500", "")).toBe(9500);
  });
  it("is never below zero", () => expect(netOf(100, 500)).toBe(0));
});

describe("money is written one way on every page", () => {
  it.each(["EGP", "USD", "SAR"] as const)("%s, English and Arabic", (c) => {
    for (const ar of [false, true]) expect(formatMoney(1234.5, c, ar)).toBe(formatCurrency(1234.5, c, ar));
  });
});
