import React, { useEffect, useRef, useState } from "react";
// The CSP build: its worker is a file on our own site, not a blob, so `worker-src 'self'` stays strict.
import maplibregl from "maplibre-gl/dist/maplibre-gl-csp";
import workerUrl from "maplibre-gl/dist/maplibre-gl-csp-worker.js?url";
import type { GeoJSONSource, LngLatBoundsLike, Map as GlMap, Marker, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// By path: the package hides its browser file from normal imports.
import rtlPlugin from "../../../node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js?url";
import { Box, LocateFixed, Minus, Plus } from "lucide-react";
import { MAP_COLOR, type MapProps, type TileCircle, type TilePin } from "./TileMap";
import { MAP_STYLE_URL } from "./mapHosts";
import { brandStyle } from "./mapStyle";

/**
 * Raqimo's street map: vector tiles with streets, places and 3D buildings.
 * OpenFreeMap serves OpenStreetMap data free, with no key and no usage bill.
 * VITE_MAP_STYLE_URL points it at another MapLibre style if that ever changes.
 */
const STYLE_URL: string = (import.meta as any).env?.VITE_MAP_STYLE_URL || MAP_STYLE_URL;
const CREDITS = [["OpenFreeMap", "https://openfreemap.org"], ["© OpenMapTiles", "https://www.openmaptiles.org/"], ["© OpenStreetMap", "https://www.openstreetmap.org/copyright"]];
const CAIRO: [number, number] = [31.2357, 30.0444];
let source: Promise<StyleSpecification> | null = null;
const loadStyle = () => (source ??= fetch(STYLE_URL).then((r) => { if (!r.ok) throw new Error("style"); return r.json(); }).catch((e) => { source = null; throw e; }));

maplibregl.setWorkerUrl(workerUrl);
if (maplibregl.getRTLTextPluginStatus() === "unavailable") void maplibregl.setRTLTextPlugin(rtlPlugin, true).catch(() => undefined);

function ring(c: TileCircle): [number, number][] {
  const dLat = c.radiusM / 111_320, dLng = dLat / Math.cos((c.lat * Math.PI) / 180);
  return Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * 2 * Math.PI; return [c.lng + dLng * Math.cos(a), c.lat + dLat * Math.sin(a)]; });
}
function boundsOf(pins: TilePin[], circles: TileCircle[]): LngLatBoundsLike | null {
  const pts = [...pins.map((p) => [p.lng, p.lat] as [number, number]), ...circles.flatMap(ring)];
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}
const GLYPH = {
  shop: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6"/>',
  courier: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 6h2l2 8M12 17V13L8 10l4-3 2 3h3"/>',
  dest: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
};
/** Built with DOM calls, never HTML from data: labels are people's names. */
function pinElement(p: TilePin): HTMLElement {
  const color = MAP_COLOR[p.tone ?? (p.kind === "courier" ? "ok" : p.kind === "dest" ? "late" : "hub")];
  const el = document.createElement("div");
  el.className = `rq-pin ${p.kind ? "has-icon" : ""} ${p.kind === "courier" ? "is-live" : ""} ${p.kind === "shop" ? "is-top" : ""}`;
  el.style.setProperty("--pin", color);
  const dot = document.createElement("span");
  if (p.kind) dot.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLYPH[p.kind]}</svg>`;
  el.append(dot);
  if (p.label) { const b = document.createElement("b"); b.textContent = p.label; el.append(b); }
  return el;
}

const VectorMap: React.FC<MapProps & { onFail: () => void }> = ({ pins, circles = [], route = [], isAr, isDark = true, className = "h-72", onPick, onFail }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<GlMap | null>(null);
  const markers = useRef(new Map<string, { m: Marker; look: string }>());
  const pick = useRef(onPick); pick.current = onPick;
  const touched = useRef(false);
  const [ready, setReady] = useState(0);
  const [tilted, setTilted] = useState(false);

  useEffect(() => {
    let gone = false;
    let m: GlMap | null = null;
    loadStyle().then((style) => {
      if (gone || !box.current) return;
      m = new maplibregl.Map({
        container: box.current, style: brandStyle(style, { dark: isDark, lang: isAr ? "ar" : "en" }),
        center: CAIRO, zoom: 11, maxPitch: 60, attributionControl: false,
      });
      m.on("load", () => {
        if (gone || !m) return;
        m.addSource("rq-area", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addSource("rq-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "rq-area", type: "fill", source: "rq-area", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.16 } });
        m.addLayer({ id: "rq-area-line", type: "line", source: "rq-area", paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-dasharray": [2, 1.5] } });
        m.addLayer({ id: "rq-route", type: "line", source: "rq-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": MAP_COLOR.hub, "line-width": 5 } });
        map.current = m;
        setReady((n) => n + 1);
      });
      for (const e of ["dragstart", "wheel", "touchstart"] as const) m.on(e, () => { touched.current = true; });
      m.on("click", (e) => { if (pick.current) { touched.current = true; pick.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }); } });
    }).catch(() => { if (!gone) onFail(); });
    return () => { gone = true; markers.current.clear(); map.current = null; m?.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark, isAr]);

  const fit = (animate: boolean) => {
    const b = boundsOf(pins, circles);
    if (b) map.current?.fitBounds(b, { padding: { top: 48, bottom: 48, left: 48, right: 64 }, maxZoom: 17.2, duration: animate ? 700 : 0 });
  };

  const key = JSON.stringify([pins, circles, route]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const fc = (features: any[]) => ({ type: "FeatureCollection" as const, features });
    (m.getSource("rq-area") as GeoJSONSource).setData(fc(circles.map((c) => ({ type: "Feature", properties: { color: MAP_COLOR[c.tone ?? "hub"] }, geometry: { type: "Polygon", coordinates: [ring(c)] } }))));
    (m.getSource("rq-route") as GeoJSONSource).setData(fc(route.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.map((p) => [p.lng, p.lat]) } }] : []));
    const seen = new Set<string>();
    for (const p of pins) {
      seen.add(p.id);
      const look = `${p.kind}|${p.tone}|${p.label}`;
      const old = markers.current.get(p.id);
      if (old && old.look === look) { old.m.setLngLat([p.lng, p.lat]); continue; }
      old?.m.remove();
      markers.current.set(p.id, { look, m: new maplibregl.Marker({ element: pinElement(p) }).setLngLat([p.lng, p.lat]).addTo(m) });
    }
    for (const [id, { m: mk }] of markers.current) if (!seen.has(id)) { mk.remove(); markers.current.delete(id); }
    // Follow until the person moves the map; after that, only when the area leaves the screen.
    const main = circles[0] ?? pins[0];
    if (!touched.current || (main && !m.getBounds().contains([main.lng, main.lat]))) fit(ready > 0 && m.loaded());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  const t = (en: string, ar: string) => (isAr ? ar : en);
  const tool = "grid size-9 place-items-center rounded-xl bg-white text-[#0B1220] shadow-md cursor-pointer hover:bg-slate-100";
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl ${onPick ? "[&_.maplibregl-canvas]:!cursor-crosshair" : ""} ${isDark ? "bg-[#0d1626]" : "bg-[#eef2f6]"} ${className}`} role="region" aria-label={t("Map", "خريطة")}>
      <div ref={box} className="!absolute inset-0" dir="ltr" />
      {/* Our own credit line: the library's control renders HTML sent by the map server (see CVE-2026-85061). */}
      <p dir="ltr" className="absolute bottom-0 right-0 rounded-tl-lg bg-white/85 px-2 py-0.5 text-[10px] leading-4 text-[#0B1220]">
        {CREDITS.map(([name, url], i) => <React.Fragment key={name}>{i > 0 && " · "}<a href={url} target="_blank" rel="noopener noreferrer" className="hover:underline">{name}</a></React.Fragment>)}
      </p>
      <div className="absolute top-3 end-3 flex flex-col gap-1.5">
        <button type="button" className={tool} aria-label={t("Zoom in", "تكبير")} onClick={() => { touched.current = true; map.current?.zoomIn(); }}><Plus className="size-4" /></button>
        <button type="button" className={tool} aria-label={t("Zoom out", "تصغير")} onClick={() => { touched.current = true; map.current?.zoomOut(); }}><Minus className="size-4" /></button>
        <button type="button" className={`${tool} ${tilted ? "!bg-[#2680eb] !text-white" : ""}`} aria-pressed={tilted} aria-label={t("3D buildings", "مبانٍ ثلاثية الأبعاد")} title={t("3D buildings", "مبانٍ ثلاثية الأبعاد")}
          onClick={() => { const on = !tilted; setTilted(on); touched.current = true; map.current?.easeTo({ pitch: on ? 55 : 0, bearing: on ? -20 : 0, zoom: Math.max(map.current.getZoom(), on ? 16 : 0) }); }}><Box className="size-4" /></button>
        <button type="button" className={tool} aria-label={t("Recenter", "إعادة التوسيط")} title={t("Recenter", "إعادة التوسيط")} onClick={() => { touched.current = false; fit(true); }}><LocateFixed className="size-4" /></button>
      </div>
    </div>
  );
};
export default VectorMap;
