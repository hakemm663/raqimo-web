import type { StyleSpecification } from "maplibre-gl";

type Rgb = { r: number; g: number; b: number; a: number };

function parse(c: string): Rgb | null {
  let m = /^#([0-9a-f]{3,8})$/i.exec(c);
  if (m) {
    const h = m[1].length <= 4 ? [...m[1]].map((x) => x + x).join("") : m[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  m = /^(rgb|hsl)a?\(([^)]+)\)$/i.exec(c);
  if (!m) return c === "white" ? { r: 255, g: 255, b: 255, a: 1 } : c === "black" ? { r: 0, g: 0, b: 0, a: 1 } : null;
  const v = m[2].split(/[\s,/]+/).filter(Boolean).map((x) => parseFloat(x));
  if (m[1].toLowerCase() === "rgb") return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 };
  const [h, s, l] = [v[0], v[1] / 100, v[2] / 100];
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))));
  return { r: f(0), g: f(8), b: f(4), a: v[3] ?? 1 };
}

/** Light map colour → its place on Raqimo's navy: lightness flips, a little of the hue stays. */
export function toNight(c: string): string {
  const p = parse(c);
  if (!p) return c;
  const l = (0.299 * p.r + 0.587 * p.g + 0.114 * p.b) / 255;
  const n = 0.09 + (1 - l) * 0.85; // white land → navy, black text → near white
  const base = [n * 235 - 6, n * 245 + 2, n * 250 + 16];
  const mix = [p.r - l * 255, p.g - l * 255, p.b - l * 255].map((d, i) => Math.round(Math.min(255, Math.max(0, base[i] + d * 0.28))));
  return `rgba(${mix.join(",")},${+p.a.toFixed(3)})`;
}
const night = (v: unknown): unknown => typeof v === "string" ? toNight(v) : Array.isArray(v) ? v.map(night)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, night(x)])) : v;

/** Labels in the person's language, buildings always on, and a night version for dark mode. */
export function brandStyle(style: StyleSpecification, o: { dark: boolean; lang: "ar" | "en" }): StyleSpecification {
  const s: any = structuredClone(style);
  const name = o.lang === "ar" ? ["coalesce", ["get", "name:ar"], ["get", "name:nonlatin"], ["get", "name"]]
    : ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
  // The night version also drops fill patterns: they are pictures drawn for a white map.
  s.layers = s.layers.filter((l: any) => l.type !== "raster" && !(o.dark && l.paint?.["fill-pattern"]));
  for (const l of s.layers) {
    if (JSON.stringify(l.layout?.["text-field"] ?? "").includes("name")) l.layout["text-field"] = name;
    if (o.dark && l.paint) for (const k of Object.keys(l.paint)) if (k.endsWith("-color")) l.paint[k] = night(l.paint[k]);
    if (o.dark && l.type === "fill-extrusion") { l.paint["fill-extrusion-color"] = "#2b3f63"; l.paint["fill-extrusion-opacity"] = 0.85; }
    if (o.dark && l.id.startsWith("water") && l.type === "fill") l.paint["fill-color"] = "#0f3457";
    if (o.dark && l.type === "symbol" && l.layout?.["text-field"]) Object.assign(l.paint ??= {}, { "text-color": "#d5e0f2", "text-halo-color": "#0b1526", "text-halo-width": 1.6, "text-halo-blur": 0 });
    if (o.dark && l.id === "building") { l.paint["fill-color"] = "#22324f"; l.paint["fill-outline-color"] = "#3a527f"; }
  }
  return s;
}
