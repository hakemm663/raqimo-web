import React, { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { arDigits } from "../../utils/digits";
import { SAY, route, type LiveMove, type LivePlace, type Place } from "./model";

/** Drawn by hand in isometric SVG: no 3D library, so it stays light on an old phone. Colours are in index.css (.rq-live). */
const U = 26, C = Math.cos(Math.PI / 6);
type P3 = [number, number, number];
type Spot = { x: number; y: number };

export const Scene: React.FC<{
  places: LivePlace[]; move: LiveMove | null; onMoved: () => void; onOpen: (p: Place) => void; isAr: boolean; tall: boolean;
}> = ({ places, move, onMoved, onOpen, isAr, tall }) => {
  const still = useReducedMotion();
  const dir = isAr ? -1 : 1;
  const spots = useMemo<Spot[]>(() => {
    // Wide: right-up, right-down, … Tall (phone): right-down, left-down, … One road, always along the grid.
    let x = 0, y = 0;
    return places.map((_, i) => {
      if (i) { if (tall) { if (i % 2) x += 6.4; else y += 6.4; } else if (i % 2) y -= 6; else x += 6; }
      return { x, y };
    });
  }, [places, tall]);
  const at = (x: number, y: number, z = 0): [number, number] => [(x - y) * C * U * dir, (x + y) * 0.5 * U - z * U];
  const centers = spots.map((s) => at(s.x, s.y));
  const pad = { x: 84, top: 78, bottom: 96 };
  const xs = centers.map((c) => c[0]), ys = centers.map((c) => c[1]);
  const box = { x: Math.min(...xs) - pad.x, y: Math.min(...ys) - pad.top, w: 0, h: 0 };
  box.w = Math.max(...xs) + pad.x - box.x; box.h = Math.max(...ys) + pad.bottom - box.y;
  const order = places.map((_, i) => i).sort((a, b) => spots[a].x + spots[a].y - spots[b].x - spots[b].y);
  const path = move ? route(places.map((p) => p.key), move.from, move.to).map((k) => centers[places.findIndex((p) => p.key === k)]) : [];
  const last = path[path.length - 1];
  const time = Math.max(0.9, (path.length - 1) * 1.1);

  return (
    <div className="rq-live relative mx-auto w-full" style={{ maxWidth: tall ? 420 : box.w * 1.35, aspectRatio: `${box.w} / ${box.h}` }}>
      <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="absolute inset-0 size-full" aria-hidden="true">
        {spots.slice(1).map((s, i) => { const a = centers[i], b = centers[i + 1]; return (
          <g key={i}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="rq-live-road" strokeWidth={20} /><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="rq-live-dash" strokeWidth={1.6} strokeDasharray="7 8" /></g>
        ); })}
        {order.map((i) => (
          <g key={places[i].key} className={places[i].needsYou ? "rq-live-need" : undefined}>
            <Building place={places[i].key} at={(p) => at(spots[i].x + p[0], spots[i].y + p[1], p[2])} />
          </g>
        ))}
        {move && last && (still
          ? <circle cx={last[0]} cy={last[1]} r={30} className="rq-live-ring" />
          : (
            <motion.g key={move.id} initial={{ x: path[0][0], y: path[0][1] - (path.length === 1 ? 46 : 0), opacity: 0 }}
              animate={path.length === 1 ? { y: last[1], opacity: [0, 1, 1, 0] } : { x: path.map((p) => p[0]), y: path.map((p) => p[1]), opacity: 1 }}
              transition={{ duration: time, ease: "easeInOut", opacity: path.length === 1 ? { duration: time } : { duration: 0.2 } }} onAnimationComplete={onMoved}>
              <Parcel kind={move.kind} dir={dir} />
            </motion.g>
          ))}
      </svg>
      {places.map((p, i) => {
        const say = SAY[p.key]; const l = isAr ? 1 : 0; const need = p.needsYou > 0;
        const text = need ? `${p.needsYou} ${say.need[l]}` : p.count ? `${p.count} ${say.now[l]}` : isAr ? "لا شيء الآن" : "Nothing now";
        const line = isAr ? arDigits(text) : text;
        return (
          <button key={p.key} type="button" onClick={() => onOpen(p.key)} aria-label={`${say.name[l]}: ${line}`}
            className={`absolute flex min-h-11 w-[8.25rem] -translate-x-1/2 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center leading-tight transition-colors rq-live-tag ${need ? "rq-live-tag-need" : ""}`}
            style={{ left: `${((centers[i][0] - box.x) / box.w) * 100}%`, top: `${((centers[i][1] + 48 - box.y) / box.h) * 100}%` }}>
            <span className="text-xs font-black text-white">{say.name[l]}</span>
            <span className={`text-[11px] tabular-nums ${need ? "rq-live-tag-line font-bold" : "text-white/70"}`}>{line}</span>
          </button>
        );
      })}
    </div>
  );
};

type At = (p: P3) => [number, number];
const poly = (ps: [number, number][]) => ps.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

/** A block from (x, y, z), w along x, d along y, h up. Only the three faces that can be seen. */
const Block: React.FC<{ at: At; p: P3; s: P3; tone?: string }> = ({ at, p: [x, y, z], s: [w, d, h], tone = "a" }) => (
  <g className={`rq-live-${tone}`}>
    <polygon className="f-left" points={poly([at([x, y + d, z]), at([x + w, y + d, z]), at([x + w, y + d, z + h]), at([x, y + d, z + h])])} />
    <polygon className="f-right" points={poly([at([x + w, y, z]), at([x + w, y + d, z]), at([x + w, y + d, z + h]), at([x + w, y, z + h])])} />
    <polygon className="f-top" points={poly([at([x, y, z + h]), at([x + w, y, z + h]), at([x + w, y + d, z + h]), at([x, y + d, z + h])])} />
  </g>
);

/** tone a = building, b = brand colour, c = light detail, g = floor */
const SHAPES: Record<Place, [P3, P3, string?][]> = {
  chat: [[[-0.9, -0.9, 0], [0.5, 1.8, 1.5]], [[-0.4, -0.7, 0.55], [0.12, 1.4, 0.8], "b"], [[0.2, 0.1, 0], [0.7, 0.7, 0.45], "c"]],
  approval: [[[-0.9, -1, 0], [0.35, 0.35, 1.7]], [[-0.9, 0.65, 0], [0.35, 0.35, 1.7]], [[-0.9, -1, 1.7], [0.35, 2, 0.35], "b"], [[0.1, -0.5, 0], [0.7, 1, 0.55], "c"]],
  stock: [[[-1, -1, 0], [0.7, 2, 0.6]], [[-1, -1, 0.6], [0.7, 0.9, 0.6], "b"], [[-1, 0.1, 0.6], [0.7, 0.9, 0.6], "c"], [[-1, -1, 1.2], [0.7, 0.9, 0.5]], [[0.2, -0.6, 0], [0.7, 0.7, 0.6], "c"], [[0.2, 0.3, 0], [0.7, 0.6, 0.45], "b"]],
  packing: [[[-1, -0.9, 0], [0.5, 1.8, 1.1]], [[0, -1, 0], [0.8, 2, 0.4]], [[0.1, -0.8, 0.4], [0.55, 0.55, 0.45], "b"], [[0.1, 0.1, 0.4], [0.55, 0.55, 0.45], "c"]],
  kitchen: [[[-1, -1, 0], [0.7, 2, 0.8]], [[-1, -0.5, 0.8], [0.6, 1, 0.12], "c"], [[-0.9, -0.3, 1.35], [0.5, 0.6, 0.8], "b"], [[0.25, -0.8, 0], [0.6, 1.6, 0.6]], [[0.35, -0.5, 0.6], [0.35, 0.35, 0.12], "c"], [[0.35, 0.2, 0.6], [0.35, 0.35, 0.12], "c"]],
  quote: [[[-1, -1, 0], [0.9, 2, 0.6]], [[-0.85, -0.7, 0.6], [0.6, 0.6, 0.35], "c"], [[-0.9, 0.2, 0.6], [0.12, 0.7, 0.95], "b"], [[0.3, -0.4, 0], [0.5, 0.8, 0.4], "c"]],
  workshop: [[[-1, -1, 0], [0.6, 2, 1.3]], [[-0.95, -0.95, 1.3], [0.5, 0.5, 0.6], "b"], [[0, -0.8, 0], [0.8, 1.6, 0.45]], [[0.1, -0.7, 0.45], [0.2, 1.4, 0.15], "c"], [[0.42, -0.7, 0.45], [0.2, 1.4, 0.15], "c"]],
  work: [[[-1, -1, 0], [0.5, 2, 1.5]], [[-0.1, -0.9, 0], [0.7, 0.8, 0.45]], [[-0.05, -0.75, 0.45], [0.1, 0.5, 0.45], "b"], [[-0.1, 0.1, 0], [0.7, 0.8, 0.45]], [[-0.05, 0.25, 0.45], [0.1, 0.5, 0.45], "b"]],
  delivery: [[[-1, -0.5, 0.25], [1.25, 1, 1.05], "b"], [[0.25, -0.5, 0.25], [0.55, 1, 0.65], "c"], [[-0.75, 0.4, 0], [0.35, 0.15, 0.35]], [[0.3, 0.4, 0], [0.35, 0.15, 0.35]]],
  money: [[[-1, -1, 0], [0.8, 2, 0.35]], [[-0.9, -0.8, 0.35], [0.6, 1.6, 0.9]], [[-1, -1, 1.25], [0.8, 2, 0.25], "b"], [[0.2, -0.6, 0], [0.55, 0.55, 0.3], "c"], [[0.2, -0.6, 0.3], [0.55, 0.55, 0.3], "b"], [[0.25, 0.3, 0], [0.5, 0.5, 0.3], "c"]],
};
const Building: React.FC<{ place: Place; at: At }> = ({ place, at }) => (
  <>
    <Block at={at} p={[-1.5, -1.5, -0.22]} s={[3, 3, 0.22]} tone="g" />
    {SHAPES[place].map(([p, s, tone], i) => <Block key={i} at={at} p={p} s={s} tone={tone} />)}
  </>
);
const Parcel: React.FC<{ kind: LiveMove["kind"]; dir: number }> = ({ kind, dir }) => {
  const at: At = ([x, y, z]) => [(x - y) * C * U * dir, (x + y) * 0.5 * U - z * U];
  return <><circle r={20} className="rq-live-glow" /><Block at={at} p={[-0.28, -0.28, 0]} s={[0.56, 0.56, kind === "payment" ? 0.25 : 0.56]} tone={kind === "approval" ? "n" : kind === "payment" ? "m" : "p"} /></>;
};
