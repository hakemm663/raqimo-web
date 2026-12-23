import * as React from "react";

/** Brand chart colours, in the order series should use them. */
export const CHART = { blue: "#2680EB", teal: "#1FA6C9", green: "#10B981", amber: "#F59E0B", rose: "#F43F5E", violet: "#8B5CF6" } as const;
/** Money in and money out: a pair colour-blind readers can tell apart, on black and on white. */
export const FLOW = { in: "#2680EB", out: "#D97706", balance: "#1FA6C9" } as const;
export const SERIES = [CHART.blue, CHART.teal, CHART.green, CHART.violet, CHART.amber, CHART.rose];
export const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" } as const;
export const chartCursor = { fill: "var(--muted-foreground)", fillOpacity: 0.08 } as const;

interface TipProps {
  active?: boolean; label?: React.ReactNode;
  payload?: ReadonlyArray<{ name?: any; value?: any; dataKey?: any; color?: string; payload?: any }>;
  /** Value text for one series. */
  format?: (value: number, item: { name?: any; dataKey?: any; payload?: any }) => React.ReactNode;
  /** Series name, when it differs from the chart's own. */
  nameOf?: (item: { name?: any; dataKey?: any; payload?: any }) => React.ReactNode;
  title?: (label: React.ReactNode, payload: any) => React.ReactNode;
}

/**
 * The one chart tooltip: theme colours, so its text is readable in dark and
 * light, and the page's own direction even though charts are drawn left to right.
 * Use as `<Tooltip content={<ChartTip format={money} />} />`.
 */
export const ChartTip: React.FC<TipProps> = ({ active, payload, label, format, nameOf, title }) => {
  if (!active || !payload?.length) return null;
  const heading = title ? title(label, payload[0].payload) : label ?? payload[0].name;
  return (
    <div dir={document.documentElement.dir || "ltr"} className="min-w-36 space-y-1 rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      {heading != null && heading !== "" && <p className="font-bold">{heading}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: p.payload?.fill ?? p.color }} />{nameOf ? nameOf(p) : p.name}
          </span>
          <b className="tabular-nums">{format ? format(Number(p.value), p) : p.value}</b>
        </p>
      ))}
    </div>
  );
};
