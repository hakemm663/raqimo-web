import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { GlassCard } from "../../components/v2/ui";
import { arDigits } from "../../utils/digits";
import type { TodayTile } from "../../features/verticals/dashboard";

export interface TileData { value: string; hint?: string; change?: number | null; invert?: boolean; tone?: "warn" | "bad"; to: string }

/** Today in one line: the few numbers this kind of business checks every morning. Each one opens its page. */
export const TodayStrip: React.FC<{ title: string; date: string; tiles: { id: TodayTile; label: string; data: TileData | null }[]; isAr: boolean; go: (s: string) => void }> = ({ title, date, tiles, isAr, go }) => (
  <GlassCard as="section" aria-label={title}>
    <div className="flex items-baseline justify-between gap-3 mb-4"><h2 className="text-base font-bold rqx-strong">{title}</h2><p className="text-xs rqx-muted">{date}</p></div>
    <ul className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 ${tiles.length >= 6 ? "xl:grid-cols-6" : tiles.length === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
      {tiles.map(({ id, label, data }) => (
        <li key={id} className="min-w-0">
          {!data ? <div className="h-[104px] rounded-2xl rq-inset border animate-pulse" aria-hidden="true" /> : (
            <button onClick={() => go(data.to)} className="w-full h-full min-h-[104px] flex flex-col items-start p-3.5 rounded-2xl rq-inset border text-start cursor-pointer">
              <span className="text-xs rqx-muted">{label}</span>
              <span key={data.value} className={`rqx-tick mt-1.5 max-w-full break-words font-bold tabular-nums ${data.value.length > 12 ? "text-sm sm:text-base xl:text-sm" : data.value.length > 9 ? "text-base sm:text-lg xl:text-base" : "text-lg sm:text-xl"} ${data.tone === "bad" ? "rqx-negative" : data.tone === "warn" ? "rqx-warning" : "rqx-strong"}`}>{data.value}</span>
              <span className="mt-auto pt-1 text-xs rqx-muted">{data.change != null
                ? <span className={`inline-flex items-center gap-1 font-semibold ${(data.invert ? data.change <= 0 : data.change >= 0) ? "rqx-positive" : "rqx-negative"}`}>{data.change >= 0 ? <TrendingUp className="size-3.5" aria-hidden="true" /> : <TrendingDown className="size-3.5" aria-hidden="true" />}{isAr ? arDigits(`${Math.abs(Math.round(data.change))}%`) : `${Math.abs(Math.round(data.change))}%`}<span className="rqx-muted font-normal">{isAr ? "عن الأسبوع الماضي" : "vs last week"}</span></span>
                : data.hint}</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  </GlassCard>
);
