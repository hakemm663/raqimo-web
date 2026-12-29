/**
 * The picture of a post Raqimo AI wrote: a headline and a few short lines, drawn here as real text with the
 * business's own logo and name. An image model can not write Arabic; a canvas can.
 */
import { socialApi, type Post } from "./socialApi";

export interface PostCard { headline: string; rows: [string, string][] }
export interface CardBrand { name: string; logoUrl?: string | null; site?: string | null }
export const CARD_W = 1080;
export const CARD_H = 1350;
const THEMES = [
  { bg: ["#0b1220", "#0b1220"], ink: "#ffffff", soft: "#9fd8ee" },
  { bg: ["#2680EB", "#0f9f74"], ink: "#ffffff", soft: "#eafff8" },
  { bg: ["#ffffff", "#ffffff"], ink: "#0b1220", soft: "#33506b" },
] as const;

/** Reads the card out of AI arguments or a saved draft; null when there is nothing to draw. */
export function readCard(headline: unknown, rows: unknown): PostCard | null {
  const h = typeof headline === "string" ? headline.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  if (!h) return null;
  const pairs = (Array.isArray(rows) ? rows : [])
    .filter((r): r is [unknown, unknown] => Array.isArray(r) && r.length >= 2)
    .map((r): [string, string] => [String(r[0] ?? "").trim().slice(0, 40), String(r[1] ?? "").trim().slice(0, 30)])
    .filter(([a, b]) => a && b).slice(0, 4);
  return { headline: h, rows: pairs };
}

/** "raqmio.com" from the last link in the text, for the foot of the picture. */
export function siteIn(caption: unknown): string | null {
  const links = String(caption ?? "").match(/https:\/\/[^\s]+/g);
  if (!links) return null;
  try { return new URL(links[links.length - 1]).hostname.replace(/^(www|app)\./, ""); } catch { return null; }
}

/** Splits into lines that fit. A single word longer than the line stays whole; the caller makes the type smaller. */
export function wrap(text: string, max: number, width: (s: string) => number): string[] {
  const out: string[] = [];
  for (const w of text.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && width(`${last} ${w}`) <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}

const loadLogo = (url?: string | null) => new Promise<HTMLImageElement | null>((done) => {
  if (!url) return done(null);
  const img = new Image();
  const stop = setTimeout(() => done(null), 6000);
  img.crossOrigin = "anonymous";
  img.onload = () => { clearTimeout(stop); done(img); };
  img.onerror = () => { clearTimeout(stop); done(null); };
  img.src = url;
});

const FONT = "Cairo, 'Plus Jakarta Sans', system-ui, sans-serif";

export async function drawPostCard(canvas: HTMLCanvasElement, card: PostCard, brand: CardBrand, theme = 0): Promise<void> {
  const g = canvas.getContext("2d");
  if (!g) throw new Error("This browser cannot draw the picture.");
  canvas.width = CARD_W; canvas.height = CARD_H;
  await Promise.all([600, 800].map((w) => document.fonts?.load(`${w} 40px Cairo`, `${card.headline}أ`).catch(() => [])));
  const logo = await loadLogo(brand.logoUrl);
  const ar = /[\u0600-\u06ff]/.test(card.headline);
  const c = THEMES[Math.abs(theme) % THEMES.length];
  const pad = 72, start = ar ? CARD_W - pad : pad, end = ar ? pad : CARD_W - pad, dir = ar ? -1 : 1;
  const fill = g.createLinearGradient(0, 0, CARD_W, CARD_H);
  fill.addColorStop(0, c.bg[0]); fill.addColorStop(1, c.bg[1]);
  g.fillStyle = fill; g.fillRect(0, 0, CARD_W, CARD_H);
  // Two soft lights in the brand colours, so a flat background has depth
  for (const [gx, gy, r, rgb] of [[ar ? 120 : CARD_W - 120, 260, 620, "38,128,235"], [ar ? CARD_W - 80 : 80, CARD_H - 120, 560, "24,195,126"]] as const) {
    const light = g.createRadialGradient(gx, gy, 0, gx, gy, r);
    light.addColorStop(0, `rgba(${rgb},.34)`); light.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = light; g.fillRect(0, 0, CARD_W, CARD_H);
  }
  g.direction = ar ? "rtl" : "ltr"; g.textBaseline = "middle"; g.textAlign = "start";
  const font = (w: number, px: number) => { g.font = `${w} ${px}px ${FONT}`; };
  const fit = (text: string, weight: number, px: number, max: number) => { font(weight, px); while (px > 22 && g.measureText(text).width > max) font(weight, (px -= 2)); };

  // Logo and name
  let x = start;
  if (logo && logo.width && logo.height) {
    const k = Math.min(200 / logo.width, 88 / logo.height), w = logo.width * k, h = logo.height * k;
    g.drawImage(logo, ar ? x - w : x, 116 - h / 2, w, h);
    x += dir * (w + 20);
  }
  g.fillStyle = c.ink; fit(brand.name, 800, 42, Math.abs(end - x)); g.fillText(brand.name, x, 116);

  // Headline: as large as fits in three lines
  let px = 132, lines: string[] = [];
  for (; px >= 60; px -= 6) {
    font(800, px);
    lines = wrap(card.headline, CARD_W - pad * 2, (s) => g.measureText(s).width);
    if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= CARD_W - pad * 2)) break;
  }
  lines = lines.slice(0, 3);
  // Headline and card sit together in the middle of the free space, never at the top of an empty picture
  const rowH = 136, line = px * 1.28, cardH = card.rows.length ? card.rows.length * rowH + 44 : 0;
  const block = lines.length * line + (cardH ? 36 + cardH + 70 : 0);
  let y = Math.max(210, 210 + (CARD_H - 180 - 210 - block) / 2) + line / 2;
  for (const l of lines) { g.fillText(l, start, y); y += line; }

  // The lines, like a screen of the business
  if (card.rows.length) {
    const top = y - line / 2 + 36, h = cardH, inner = 44;
    g.save(); g.shadowColor = "rgba(11,18,32,.28)"; g.shadowBlur = 60; g.shadowOffsetY = 26; g.fillStyle = "#fff";
    g.beginPath(); g.roundRect(pad, top, CARD_W - pad * 2, h, 44); g.fill(); g.restore();
    card.rows.forEach(([a, b], i) => {
      const mid = top + 22 + rowH * (i + 0.5);
      if (i) { g.fillStyle = "#e8eef4"; g.fillRect(pad + inner, mid - rowH / 2, CARD_W - (pad + inner) * 2, 2); }
      fit(b, 800, 46, 380);
      const w = g.measureText(b).width + 64, left = ar ? pad + inner : CARD_W - pad - inner - w;
      g.fillStyle = "#e6f7f1"; g.beginPath(); g.roundRect(left, mid - 41, w, 82, 41); g.fill();
      g.fillStyle = "#04634a"; g.textAlign = "center"; g.fillText(b, left + w / 2, mid + 2); g.textAlign = "start";
      g.fillStyle = "#0b1220"; fit(a, 600, 46, CARD_W - (pad + inner) * 2 - w - 24); g.fillText(a, start + dir * inner, mid + 2);
    });
    g.fillStyle = c.soft; font(600, 30); g.fillText(ar ? "الأرقام والأسماء للتوضيح" : "Numbers and names are examples", start, top + h + 46);
  }
  if (brand.site) { g.fillStyle = c.ink; g.direction = "ltr"; g.textAlign = ar ? "left" : "right"; fit(brand.site, 800, 46, 700); g.fillText(brand.site, end, CARD_H - 96); }
}

/** Draws the picture, uploads it and puts it on the saved draft. */
export async function addPicture(post: Pick<Post, "id">, card: PostCard, brand: CardBrand, theme = 0): Promise<string> {
  const canvas = document.createElement("canvas");
  await drawPostCard(canvas, card, brand, theme);
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("The picture could not be made."))), "image/png"));
  const url = await socialApi.uploadPostImage(new File([blob], "post.png", { type: "image/png" }));
  await socialApi.updatePost(post.id, { mediaUrl: url });
  return url;
}

/** After a post card was approved: puts its drawn picture on the draft. False when the draft was saved without one. */
export async function pictureAfterSave(result: unknown, args: Record<string, any>, brand: Omit<CardBrand, "site">, theme = 0): Promise<boolean> {
  const card = args.image_url ? null : readCard(args.headline, args.card_rows);
  const saved = (result ?? null) as { id?: string; status?: string } | null;
  if (!card || !saved?.id || saved.status !== "draft") return true;
  try { await addPicture({ id: saved.id }, card, { ...brand, site: siteIn(args.message ?? args.caption) }, theme); return true; } catch { return false; }
}
