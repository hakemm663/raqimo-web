import React from "react";
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { GlassCard } from "../../components/v2/ui";
import { axisTick, chartCursor, ChartTip, FLOW } from "../../components/ui/chart-kit";
import { buildTrend, hasMovement, trimLeadingEmpty, type TrendPoint } from "../../components/lib/reportTrend";
import { arDigits } from "../../utils/digits";
import { running, soFar, sparkPath } from "./model";

/** The pieces the overview and the reports share, so both read as one product. */

/** One hue, darker the later it is: lateness is an order, not a set of names. */
export const LATE = ["#2680EB", "#FBBF24", "#F59E0B", "#D97706", "#B45309"];

/** Whole pounds for overviews and reports; invoice pages keep the piastres. */
export const wholeMoney = (full: (n: number, cur?: string) => string, base?: string) => (n: number | null | undefined, cur = base) => {
  const v = Math.round(Number(n || 0));
  return (v < 0 ? "−" : "") + full(Math.abs(v), cur).replace(/[.٫][0٠]{2}(?=\D|$)/, "");
};
const axisMoney = (isAr: boolean) => (v: number) => new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);

const WORDS = {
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
export const MoneyChart: React.FC<{ points: TrendPoint[] | null | undefined; monthly: boolean; money: (n: number) => string; isAr: boolean; className?: string }> = ({ points, monthly, money, isAr, className = "h-72" }) => {
  const bars = buildTrend(points, monthly ? "month" : "day", isAr ? "ar-EG" : "en-GB");
  if (!hasMovement(bars)) return <None>{isAr ? "لا حركة في هذه الفترة بعد." : "No money moved in this period yet."}</None>;
  const nameOf = (i: { dataKey?: any }) => WORDS[i.dataKey as keyof typeof WORDS]?.[isAr ? 1 : 0];
  const axes = [
    <CartesianGrid key="g" vertical={false} stroke="var(--border)" strokeOpacity={0.6} />,
    <XAxis key="x" dataKey="name" reversed={isAr} padding={{ left: monthly ? 14 : 4, right: monthly ? 14 : 4 }} tick={axisTick} axisLine={false} tickLine={false} minTickGap={36} interval="preserveStartEnd" />,
    <YAxis key="y" orientation={isAr ? "right" : "left"} tick={axisTick} axisLine={false} tickLine={false} width={52} tickCount={5} tickFormatter={axisMoney(isAr)} />,
  ];
  const margin = { top: 8, right: 8, left: isAr ? 8 : -6, bottom: 0 };
  return (
    <div className={className} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        {monthly ? (
          <ComposedChart data={running(trimLeadingEmpty(bars))} margin={margin} barGap={2}>
            {axes}
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
            <Tooltip cursor={chartCursor} content={<ChartTip format={(v) => money(v)} title={(l, p) => p?.fullLabel ?? l} nameOf={nameOf} />} />
            <Bar dataKey="income" fill={FLOW.in} radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Bar dataKey="expenses" fill={FLOW.out} radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Line dataKey="balance" type="monotone" stroke="var(--foreground)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
          </ComposedChart>
        ) : (
          <AreaChart data={soFar(bars)} margin={margin}>
            <defs>{([["in", FLOW.in], ["out", FLOW.out]] as const).map(([id, c]) => (
              <linearGradient key={id} id={`flow-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.32} /><stop offset="100%" stopColor={c} stopOpacity={0.02} /></linearGradient>))}</defs>
            {axes}
            <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }} content={<ChartTip format={(v) => money(v)} title={(l, p) => p?.fullLabel ?? l} nameOf={nameOf} />} />
            <Area dataKey="incomeSoFar" type="stepAfter" stroke={FLOW.in} strokeWidth={2.5} fill="url(#flow-in)" activeDot={{ r: 4 }} />
            <Area dataKey="expensesSoFar" type="stepAfter" stroke={FLOW.out} strokeWidth={2.5} fill="url(#flow-out)" activeDot={{ r: 4 }} />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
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
        <div className="min-w-0"><h3 className="text-sm font-bold rqx-strong">{title}</h3>{sub && <p className="text-xs rqx-muted">{sub}</p>}</div></div>
      {right}
    </div>
    {children}
  </GlassCard>
);

export const Fact: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => (
  <div className={`p-3 rounded-2xl rq-inset border ${strong ? "border-cyan-500/40!" : ""}`}><dd className="text-base font-bold rqx-strong tabular-nums">{value}</dd><dt className="text-xs rqx-muted mt-0.5">{label}</dt></div>
);
export const Key: React.FC<{ color: string; line?: boolean; children: React.ReactNode }> = ({ color, line, children }) => (
  <span className="inline-flex items-center gap-1.5"><span className={line ? "w-3.5 h-0.5 rounded" : "size-2.5 rounded-sm"} style={{ background: color }} aria-hidden="true" />{children}</span>
);
export const None: React.FC<{ children: React.ReactNode; good?: boolean }> = ({ children, good }) => (
  <p className={`py-8 text-center text-sm ${good ? "rqx-positive" : "rqx-muted"}`}>{children}</p>
);
