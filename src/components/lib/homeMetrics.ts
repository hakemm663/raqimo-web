import type { HomeReport } from "../../types";

/**
 * Canonical accessors for the Home / Reports metric contract (GET /reports/home).
 *
 * The backend renamed two value fields (revenue → invoiced, net_profit →
 * net_cash) and made `collection_rate` nullable (null = no invoices in the
 * period, so there is NO basis to compute a rate). The period-delta fields keep
 * the `_pct` suffix on the live service (invoiced_change_pct, net_cash_change_pct,
 * collected_change_pct, expenses_change_pct), with the pre-rename names
 * (revenue_change_pct / net_profit_change_pct) still read as a fallback.
 *
 * These readers take the canonical name FIRST and fall back to the legacy name,
 * so the UI renders correctly before AND after the backend/types rollout — and
 * they never invent a number. `null` means "the backend gave us nothing to
 * show", which the UI must render as "—" (or hide), never as 0.
 */
type HomeLike = HomeReport | null | undefined;

function readNum(home: HomeLike, keys: string[]): number | null {
  if (!home) return null;
  const rec = home as unknown as Record<string, unknown>;
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

export const homeInvoiced = (h: HomeLike) => readNum(h, ["invoiced", "revenue"]);
export const homeInvoicedChange = (h: HomeLike) => readNum(h, ["invoiced_change_pct", "revenue_change_pct"]);
export const homeCollected = (h: HomeLike) => readNum(h, ["collected"]);
export const homeCollectedChange = (h: HomeLike) => readNum(h, ["collected_change_pct"]);
export const homeExpenses = (h: HomeLike) => readNum(h, ["expenses"]);
export const homeExpensesChange = (h: HomeLike) => readNum(h, ["expenses_change_pct"]);
export const homeNetCash = (h: HomeLike) => readNum(h, ["net_cash", "net_profit"]);
export const homeNetCashChange = (h: HomeLike) => readNum(h, ["net_cash_change_pct", "net_profit_change_pct"]);
export const homeOutstanding = (h: HomeLike) => readNum(h, ["outstanding"]);

/**
 * Collection rate as a 0–100 integer, or `null` when the backend has no basis
 * to compute it (no invoices in the period). This is the null-vs-zero bug the
 * metric contract exists to kill: null MUST render as "—", never 0%. The value
 * is also clamped to [0, 100] so a bad figure can never show an impossible rate.
 */
export function homeCollectionRate(h: HomeLike): number | null {
  const v = readNum(h, ["collection_rate"]);
  if (v === null) return null;
  return Math.round(Math.min(100, Math.max(0, v)));
}

/** "—" when there is no basis, otherwise "NN%". */
export function homeCollectionRateLabel(h: HomeLike): string {
  const r = homeCollectionRate(h);
  return r === null ? "—" : `${r}%`;
}
