import React, { lazy, Suspense } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { GlassCard } from "../../components/v2/ui";
import { FLOW } from "../../components/ui/chart-kit";
import { buildTrend, hasMovement, type TrendPoint } from "../../components/lib/reportTrend";
import { arDigits } from "../../utils/digits";
import { sparkPath } from "./model";

/** The pieces the overview and the reports share, so both read as one product. */

/** One hue, darker the later it is: lateness is an order, not a set of names. */
export const LATE = ["#2680EB", "#FBBF24", "#F59E0B", "#D97706", "#B45309"];

/** Whole pounds for overviews and reports; invoice pages keep the piastres. */
export const wholeMoney = (full: (n: number, cur?: string) => string, base?: string) => (n: number | null | undefined, cur = base) => {
  const v = Math.round(Number(n || 0));
  return (v < 0 ? "−" : "") + full(Math.abs(v), cur).replace(/[.٫][0٠]{2}(?=\D|$)/, "");
};

export const WORDS = {
  income: ["Received", "مستلم"], expenses: ["Costs", "مصروفات"], balance: ["Cash left so far", "النقد المتبقي"],
  incomeSoFar: ["Received so far", "المستلم حتى الآن"], expensesSoFar: ["Costs so far", "المصروفات حتى الآن"],
} as const;

export const MoneyLegend: React.FC<{ monthly: boolean; isAr: boolean }> = ({ monthly, isAr }) => {
  const w = (k: keyof typeof WORDS) => WORDS[k][isAr ? 1 : 0];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs rqx-muted">
      <Key color={FLOW.in}>{w(monthly ? "income" : "incomeSoFar")}</Key><Key color={FLOW.out}>{w(monthly ? "expenses" : "expensesSoFar")}</Key>
      {monthly && <Key color="var(--foreground)" line>{w("balance")}</Key>}
    </div>
  );
};

/**
 * Money in and out. A month of days adds up as it goes (few businesses are paid every day, so daily
 * bars are mostly gaps); longer periods compare months side by side.
 */
const ChartMissing: React.FC<MoneyChartProps> = ({ isAr }) => <None>{isAr ? "تعذّر عرض الرسم. حدّث الصفحة." : "The chart could not be shown. Refresh the page."}</None>;
const MoneyChartView = lazy(() => import("./MoneyChart").then((m) => ({ default: m.MoneyChart }), () => ({ default: ChartMissing })));
export interface MoneyChartProps { points: TrendPoint[] | null | undefined; monthly: boolean; money: (n: number) => string; isAr: boolean; className?: string }
/** The chart library is downloaded after the numbers are on screen; its place is kept, so nothing jumps. */
export const MoneyChart: React.FC<MoneyChartProps> = (p) => {
  if (!hasMovement(buildTrend(p.points, p.monthly ? "month" : "day", p.isAr ? "ar-EG" : "en-GB"))) return <None>{p.isAr ? "لا حركة في هذه الفترة بعد." : "No money moved in this period yet."}</None>;
  return <Suspense fallback={<div className={p.className ?? "h-72"} aria-hidden="true" />}><MoneyChartView {...p} /></Suspense>;
};

export const Kpi: React.FC<{ icon: React.ReactNode; label: string; hint: string; value: string; change?: number | null; invert?: boolean; negative?: boolean; line?: number[]; color?: string; isAr: boolean }> = ({ icon, label, hint, value, change, invert, negative, line, color, isAr }) => {
  const path = line ? sparkPath(line, 100, 28) : "";
  const good = change == null ? null : invert ? change <= 0 : change >= 0;
  return (
    <GlassCard className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2"><span className="rqx-label">{label}</span><span className="rqx-chip-icon rqx-default [&>svg]:size-4" aria-hidden="true">{icon}</span></div>
      <div key={value} className={`rqx-tick text-lg sm:text-2xl font-bold tabular-nums truncate ${negative ? "rqx-negative" : "rqx-strong"}`}>{value}</div>
      <p className="text-xs rqx-muted">{hint}</p>
      <div className="mt-auto pt-1 flex items-end justify-between gap-3 min-h-8">
        {change != null ? <span className={`inline-flex items-center gap-1 text-xs font-semibold ${good ? "rqx-positive" : "rqx-negative"}`}>
          {change >= 0 ? <TrendingUp className="size-3.5" aria-hidden="true" /> : <TrendingDown className="size-3.5" aria-hidden="true" />}
          <span dir="ltr">{change > 0 ? "+" : change < 0 ? "−" : ""}{isAr ? arDigits(`${Math.abs(change)}%`) : `${Math.abs(change)}%`}</span><span className="rqx-muted font-normal">{isAr ? "عن السابق" : "vs before"}</span></span> : <span />}
        {path && <svg viewBox="0 0 100 28" className="w-20 h-7 hidden sm:block rtl:-scale-x-100" aria-hidden="true"><path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
      </div>
    </GlassCard>
  );
};

export const Panel: React.FC<{ icon: React.ReactNode; title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode }> = ({ icon, title, sub, right, children }) => (
  <GlassCard as="section">
    <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
      <div className="flex items-center gap-3 min-w-0"><span className="rqx-chip-icon rqx-default [&>svg]:size-4" aria-hidden="true">{icon}</span>
        <div className="min-w-0"><h2 className="text-sm font-bold rqx-strong">{title}</h2>{sub && <p className="text-xs rqx-muted">{sub}</p>}</div></div>
      {right}
    </div>
    {children}
  </GlassCard>
);

export const Fact: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => (
  <div className={`p-3 rounded-2xl rq-inset border ${strong ? "border-cyan-500/40!" : ""}`}><p className="text-base font-bold rqx-strong tabular-nums">{value}</p><p className="text-xs rqx-muted mt-0.5">{label}</p></div>
);
export const Key: React.FC<{ color: string; line?: boolean; children: React.ReactNode }> = ({ color, line, children }) => (
  <span className="inline-flex items-center gap-1.5"><span className={line ? "w-3.5 h-0.5 rounded" : "size-2.5 rounded-sm"} style={{ background: color }} aria-hidden="true" />{children}</span>
);
export const None: React.FC<{ children: React.ReactNode; good?: boolean }> = ({ children, good }) => (
  <p className={`py-8 text-center text-sm ${good ? "rqx-positive" : "rqx-muted"}`}>{children}</p>
);
