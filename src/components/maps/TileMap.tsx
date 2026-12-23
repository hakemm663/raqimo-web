import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bike, Store, MapPin, Plus, Minus, LocateFixed } from "lucide-react";

/**
 * Raqimo's built-in map: raster tiles (OpenStreetMap by default) drawn with
 * plain DOM — no map SDK, no key. The fallback for devices without WebGL.
 *
 * Shows typed pins (shop, courier, drop-off), geofence circles and a route
 * line; markers glide between positions so a courier moves smoothly as GPS
 * pings arrive. Drag to pan, buttons to zoom, tap to pick (when `onPick`).
 *
 * Tiles: VITE_MAP_TILES_URL ("{z}/{x}/{y}" template) + VITE_MAP_TILES_ATTRIBUTION.
 * The OSM default is fine for low traffic; use a tile provider in production.
 */
export type MapTone = "hub" | "ok" | "late" | "warn" | "muted";
export type TilePin = {
  id: string; lat: number; lng: number; label?: string;
  tone?: MapTone; kind?: "shop" | "courier" | "dest";
};
export type TileCircle = { id: string; lat: number; lng: number; radiusM: number; tone?: MapTone };
type LatLng = { lat: number; lng: number };

const TILE = 256;
const env = (import.meta as any).env ?? {};
const TILES_URL: string = env.VITE_MAP_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION: string = env.VITE_MAP_TILES_ATTRIBUTION || "© OpenStreetMap contributors";
const CAIRO: LatLng = { lat: 30.0444, lng: 31.2357 };
export const MAP_COLOR = { hub: "#2680eb", ok: "#10b981", late: "#f43f5e", warn: "#f59e0b", muted: "#94a3b8" } as const;
const COLOR = MAP_COLOR;
export type MapProps = {
  pins: TilePin[];
  /** Areas, e.g. the workplace or the drop-off arrival zone. */
  circles?: TileCircle[];
  /** Drawn as a line through these points (shop → courier → drop-off). */
  route?: LatLng[];
  isAr: boolean;
  isDark?: boolean;
  className?: string;
  /** Tap the map to choose a place. */
  onPick?: (p: LatLng) => void;
};

export function project(p: LatLng, z: number) {
  const s = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((p.lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((p.lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
}
export function unproject(x: number, y: number, z: number): LatLng {
  const s = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / s;
  return { lat: (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng: (x / s) * 360 - 180 };
}
const metersPerPx = (lat: number, z: number) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;

/** Largest zoom (≤ 17) at which every point and circle fits with padding. */
export function fit(points: LatLng[], circles: TileCircle[], w: number, h: number): { center: LatLng; zoom: number } {
  const all = [...points, ...circles];
  if (!all.length) return { center: CAIRO, zoom: 11 };
  if (all.length === 1 && !circles.length) return { center: all[0], zoom: 15 };
  const pad = 56;
  for (let z = 17; z >= 3; z--) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) { const q = project(p, z); minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
    for (const c of circles) {
      const q = project(c, z); const r = c.radiusM / metersPerPx(c.lat, z);
      minX = Math.min(minX, q.x - r); maxX = Math.max(maxX, q.x + r); minY = Math.min(minY, q.y - r); maxY = Math.max(maxY, q.y + r);
    }
    if (maxX - minX <= w - 2 * pad && maxY - minY <= h - 2 * pad) {
      return { center: unproject((minX + maxX) / 2, (minY + maxY) / 2, z), zoom: z };
    }
  }
  return { center: points[0] ?? circles[0], zoom: 3 };
}

export const TileMap: React.FC<MapProps> = ({ pins, circles = [], route = [], isAr, isDark = true, className = "h-72", onPick }) => {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 288 });
  const [view, setView] = useState<{ center: LatLng; zoom: number }>({ center: CAIRO, zoom: 11 });
  const [touched, setTouched] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; c: { x: number; y: number }; moved: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 640, h: el.clientHeight || 288 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-fit until the user pans or zooms; "recenter" brings it back.
  const fitKey = useMemo(
    () => [...pins.map((p) => `${p.id}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`), ...circles.map((c) => `${c.id}:${c.radiusM}`), size.w, size.h].join("|"),
    [pins, circles, size.w, size.h],
  );
  useEffect(() => {
    if (!touched) setView(fit(pins, circles, size.w, size.h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, touched]);

  const c = project(view.center, view.zoom);
  const origin = { x: c.x - size.w / 2, y: c.y - size.h / 2 };
  const at = (p: LatLng) => { const q = project(p, view.zoom); return { x: q.x - origin.x, y: q.y - origin.y }; };

  const n = 2 ** view.zoom;
  const tiles: { key: string; src: string; left: number; top: number }[] = [];
  for (let ty = Math.floor(origin.y / TILE); ty <= Math.floor((origin.y + size.h) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(origin.x / TILE); tx <= Math.floor((origin.x + size.w) / TILE); tx++) {
      const wx = ((tx % n) + n) % n;
      tiles.push({
        key: `${view.zoom}/${tx}/${ty}`,
        src: TILES_URL.replace("{z}", String(view.zoom)).replace("{x}", String(wx)).replace("{y}", String(ty)),
        left: tx * TILE - origin.x, top: ty * TILE - origin.y,
      });
    }
  }

  const zoomBy = (d: number) => { setTouched(true); setView((v) => ({ ...v, zoom: Math.min(18, Math.max(3, v.zoom + d)) })); };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a")) return;
    drag.current = { x: e.clientX, y: e.clientY, c: project(view.center, view.zoom), moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) { d.moved = true; setDragging(true); setTouched(true); }
    setView((v) => ({ ...v, center: unproject(d.c.x - dx, d.c.y - dy, v.zoom) }));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d && !d.moved && onPick && box.current) {
      const r = box.current.getBoundingClientRect();
      setTouched(true); // keep the view still under the user's finger
      onPick(unproject(origin.x + (e.clientX - r.left), origin.y + (e.clientY - r.top), view.zoom));
    }
  };

  const glide = dragging ? "none" : "transform 1.2s linear";
  const routePts = route.map(at);

  return (
    <div
      ref={box}
      className={`relative w-full overflow-hidden rounded-2xl select-none touch-none bg-[#dfe6ee] ${onPick ? "cursor-crosshair" : dragging ? "cursor-grabbing" : "cursor-grab"} ${className}`}
      role="region"
      aria-label={isAr ? "خريطة" : "Map"}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { drag.current = null; setDragging(false); }}
    >
      <div className="absolute inset-0" style={isDark ? { filter: "invert(1) hue-rotate(180deg) brightness(.92) contrast(.9) saturate(.55)" } : undefined}>
        {tiles.map((t) => (
          <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            className="absolute max-w-none pointer-events-none" style={{ left: t.left, top: t.top, width: TILE, height: TILE }} />
        ))}
      </div>

      <svg className="absolute inset-0 pointer-events-none" width={size.w} height={size.h} aria-hidden="true">
        {circles.map((g) => {
          const p = at(g); const r = g.radiusM / metersPerPx(g.lat, view.zoom); const col = COLOR[g.tone ?? "hub"];
          return <circle key={g.id} cx={p.x} cy={p.y} r={Math.max(r, 6)} fill={col} fillOpacity={0.12} stroke={col} strokeOpacity={0.7} strokeWidth={2} strokeDasharray="6 5" />;
        })}
        {routePts.length > 1 && (
          <>
            <polyline points={routePts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={routePts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#2680eb" strokeWidth={4} strokeDasharray="10 8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>

      {pins.map((p) => {
        const q = at(p);
        const col = COLOR[p.tone ?? (p.kind === "courier" ? "ok" : p.kind === "dest" ? "late" : "hub")];
        const Icon = p.kind === "courier" ? Bike : p.kind === "shop" ? Store : p.kind === "dest" ? MapPin : null;
        return (
          <div key={p.id} className="absolute left-0 top-0 pointer-events-none" style={{ transform: `translate(${q.x}px, ${q.y}px)`, transition: glide }}>
            <div className="relative -translate-x-1/2 -translate-y-1/2">
              <span className="relative grid place-items-center">
                {p.kind === "courier" && <span className="absolute inline-flex h-11 w-11 rounded-full animate-ping" style={{ background: `${col}55` }} />}
                <span className="relative grid place-items-center rounded-full border-[3px] border-white shadow-lg"
                  style={{ width: Icon ? 34 : 16, height: Icon ? 34 : 16, background: col, boxShadow: `0 0 0 4px ${col}33, 0 6px 16px rgba(0,0,0,.35)` }}>
                  {Icon && <Icon className="w-4 h-4" style={{ color: "#fff" }} strokeWidth={2.5} />}
                </span>
              </span>
              {p.label && <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-white text-[#0B1220] shadow">{p.label}</span>}
            </div>
          </div>
        );
      })}

      <div className="absolute top-2 end-2 flex flex-col gap-1.5">
        <button type="button" onClick={() => zoomBy(1)} aria-label={isAr ? "تكبير" : "Zoom in"} className="grid place-items-center w-8 h-8 rounded-lg bg-white text-[#0B1220] shadow cursor-pointer"><Plus className="w-4 h-4" /></button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label={isAr ? "تصغير" : "Zoom out"} className="grid place-items-center w-8 h-8 rounded-lg bg-white text-[#0B1220] shadow cursor-pointer"><Minus className="w-4 h-4" /></button>
        {touched && (
          <button type="button" onClick={() => setTouched(false)} aria-label={isAr ? "إعادة التوسيط" : "Recenter"} className="grid place-items-center w-8 h-8 rounded-lg bg-white text-[#0B1220] shadow cursor-pointer"><LocateFixed className="w-4 h-4" /></button>
        )}
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
        className="absolute bottom-0 end-0 px-1.5 py-0.5 text-[10px] bg-white/85 text-[#334155] rounded-ss-md">{ATTRIBUTION}</a>
    </div>
  );
};
