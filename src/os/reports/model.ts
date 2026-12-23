/** Shapes of GET /reports/decisions, and the small pure helpers the Reports screen draws with. */
type Text = { en: string; ar: string };
export interface Decision {
  code: string; severity: "high" | "medium" | "low"; amount: number; amountMeans: Text;
  title: Text; why: Text; action: Text; to: { section: string; id?: string };
}
export interface ProductLine {
  id: string | null; name: string; quantity: number; revenue: number; profit: number | null; marginPct: number | null; stock: number | null; reorderLevel: number;
}
export interface DecisionsReport {
  currency: string; decisions: Decision[]; products: ProductLine[];
  next90: { expected: number; costs: number } | null; previousCosts: { category: string; amount: number }[] | null;
}

/** "What if": what the period's net cash would have been. Late money is a share of what is overdue now. */
export function whatIf(now: { received: number; costs: number; overdue: number }, change: { collect: number; price: number; costs: number }) {
  const extra = {
    collect: (now.overdue * change.collect) / 100,
    price: (now.received * change.price) / 100,
    costs: (now.costs * change.costs) / 100,
  };
  const before = now.received - now.costs;
  return { before, after: before + extra.collect + extra.price + extra.costs, extra };
}

/** Change against the period before, in percent; null when there is nothing to compare with. */
export const changePct = (now: number, before: number | undefined | null) => (before && before > 0 ? Math.round((now / before - 1) * 100) : null);

/** Points of a small trend line in a w × h box. A flat or single-point series has no line. */
export function sparkPath(values: number[], w: number, h: number): string {
  const min = Math.min(...values), max = Math.max(...values);
  if (values.length < 2 || max === min) return "";
  return values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * w).toFixed(1)} ${(h - 2 - ((v - min) / (max - min)) * (h - 4)).toFixed(1)}`).join("");
}

/** Running total, so the chart shows where the cash stands after each day or month. */
export function running<T extends { income: number; expenses: number }>(bars: T[]): (T & { balance: number })[] {
  let sum = 0;
  return bars.map((b) => ({ ...b, balance: (sum += b.income - b.expenses) }));
}

/** Totals up to and including each day: "where do I stand", not "what happened on that one day". */
export function soFar<T extends { income: number; expenses: number }>(bars: T[]): (T & { incomeSoFar: number; expensesSoFar: number })[] {
  let i = 0, e = 0;
  return bars.map((b) => ({ ...b, incomeSoFar: (i += b.income), expensesSoFar: (e += b.expenses) }));
}
