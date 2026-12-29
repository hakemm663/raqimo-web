import React from "react";
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, chartCursor, ChartTip, FLOW } from "../../components/ui/chart-kit";
import { buildTrend, trimLeadingEmpty } from "../../components/lib/reportTrend";
import { type MoneyChartProps, WORDS } from "./kit";
import { running, soFar } from "./model";

const axisMoney = (isAr: boolean) => (v: number) => new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);

/** The drawing itself. Pages use MoneyChart from ./kit, which downloads this on demand. */
export const MoneyChart: React.FC<MoneyChartProps> = ({ points, monthly, money, isAr, className = "h-72" }) => {
  const bars = buildTrend(points, monthly ? "month" : "day", isAr ? "ar-EG" : "en-GB");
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

