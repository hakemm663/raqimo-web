/**
 * Pure helpers that turn the backend trend series (GET /reports/home → trend[])
 * into chart bars for the Reports screen. No money is calculated here — values
 * are passed through unchanged; only empty leading buckets are dropped and the
 * labels are made unambiguous.
 */

export interface TrendPoint { date: string; income: number | string; expenses: number | string }
export interface TrendBar {
  /** Short x-axis label ("1 Nov", "Nov", "Oct 25"). */
  name: string;
  /** Unambiguous label for the tooltip ("1 November 2026", "October 2025"). */
  fullLabel: string;
  income: number;
  expenses: number;
}
export type TrendGranularity = "day" | "month";
export type TrendLocale = "ar-EG" | "en-GB";

/** A series spanning more than this many month buckets needs the year on its labels. */
const MAX_MONTHS_WITHOUT_YEAR = 12;

const toDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const fmt = (d: Date, locale: TrendLocale, o: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString(locale, { ...o, timeZone: "UTC" });

/** Drops leading buckets in which nothing moved (e.g. years before the first record). */
export function trimLeadingEmpty<T extends { income: number; expenses: number }>(bars: T[]): T[] {
  const first = bars.findIndex((b) => b.income !== 0 || b.expenses !== 0);
  return first <= 0 ? bars : bars.slice(first);
}

export function buildTrend(points: TrendPoint[] | null | undefined, granularity: TrendGranularity, locale: TrendLocale): TrendBar[] {
  const numeric = (points ?? []).map((p) => ({
    date: p.date,
    income: Number(p.income || 0),
    expenses: Number(p.expenses || 0),
  }));
  // Only long series (all-time) are trimmed. A one-year view keeps its empty
  // months: "nothing happened Jan–Oct" is real context for that period.
  const kept = numeric.length > MAX_MONTHS_WITHOUT_YEAR ? trimLeadingEmpty(numeric) : numeric;
  const needsYear = granularity === "month" && kept.length > MAX_MONTHS_WITHOUT_YEAR;

  return kept.map((p) => {
    const d = toDate(p.date);
    if (granularity === "month") {
      return {
        name: fmt(d, locale, needsYear ? { month: "short", year: "2-digit" } : { month: "short" }),
        fullLabel: fmt(d, locale, { month: "long", year: "numeric" }),
        income: p.income,
        expenses: p.expenses,
      };
    }
    return {
      name: fmt(d, locale, { day: "numeric", month: "short" }),
      fullLabel: fmt(d, locale, { day: "numeric", month: "long", year: "numeric" }),
      income: p.income,
      expenses: p.expenses,
    };
  });
}

/** Chart is worth drawing only if some bucket actually moved money. */
export const hasMovement = (bars: TrendBar[]) => bars.some((b) => b.income !== 0 || b.expenses !== 0);
