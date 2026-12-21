/**
 * Raqimo UI audit — signs in, opens EVERY app page in every theme/language/
 * viewport combo, screenshots it and flags real problems automatically:
 *   • JS errors and console errors
 *   • unreadable text (contrast < 3:1 against its real background)
 *   • dark blocks in light mode (the "black page" class of bug)
 *   • horizontal overflow (layout breaking on narrow screens)
 *
 * Usage (dev server running on :4000, use a TEST account, never a real one):
 *   RAQIMO_AUDIT_EMAIL=you@test.com RAQIMO_AUDIT_PASSWORD=... npm run ui:audit
 * Options: AUDIT_URL (default http://localhost:4000), AUDIT_ONLY=invoices,reports,
 *          AUDIT_AI_DOCK=1 (also open the floating Raqimo AI panel on each page and audit it)
 * Output:  ui-audit/report.md + ui-audit/<combo>/<page>.png  (git-ignored)
 *
 * Credentials are read from env only and are never printed or written.
 */
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.AUDIT_URL || "http://localhost:4000").replace(/\/$/, "");
const EMAIL = process.env.RAQIMO_AUDIT_EMAIL;
const PASSWORD = process.env.RAQIMO_AUDIT_PASSWORD;
const OUT = "ui-audit";

type Combo = { id: string; theme: "dark" | "light"; lang: "en" | "ar"; width: number; height: number };
const COMBOS: Combo[] = [
  { id: "desktop-dark-en", theme: "dark", lang: "en", width: 1440, height: 900 },
  { id: "desktop-light-en", theme: "light", lang: "en", width: 1440, height: 900 },
  { id: "desktop-light-ar", theme: "light", lang: "ar", width: 1440, height: 900 },
  { id: "mobile-dark-ar", theme: "dark", lang: "ar", width: 390, height: 844 },
];

/** Every page the app routes to — read from the router so new pages are audited automatically. */
function sections(): string[] {
  const src = readFileSync("src/os/OsApp.tsx", "utf8");
  // The section list moved to features/verticals; the router's case labels are what users can reach.
  const all = [...new Set([...src.matchAll(/case "([a-z0-9-]+)":/g)].map((x) => x[1]))];
  if (!all.length) throw new Error("Could not find any routed section (case \"…\":) in src/os/OsApp.tsx");
  const only = process.env.AUDIT_ONLY?.split(",").map((s) => s.trim()).filter(Boolean);
  return only?.length ? all.filter((s) => only.includes(s)) : all;
}

type Finding = { combo: string; page: string; errors: string[]; lowContrast: string[]; darkBlocks: string[]; overflow: boolean };

/** Runs inside the page. Returns readable descriptions of problems. */
const inspect = ({ theme, root }: { theme: string; root: string }) => {
  const lum = (r: number, g: number, b: number) => {
    const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const parse = (s: string): [number, number, number, number] | null => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  // null = drawn on a gradient (e.g. the brand buttons): its colour can't be measured, so it isn't judged.
  const bgOf = (el: Element | null): [number, number, number] | null => {
    const stack: [number, number, number, number][] = [];
    for (let e = el; e; e = e.parentElement) {
      const st = getComputedStyle(e);
      if (st.backgroundImage.includes("gradient") && !stack.some((x) => x[3] >= 0.98)) return null;
      const c = parse(st.backgroundColor);
      if (c && c[3] > 0) { stack.push(c); if (c[3] >= 0.98) break; }
    }
    let rgb: [number, number, number] = theme === "light" ? [244, 246, 248] : [4, 7, 12];
    for (let i = stack.length - 1; i >= 0; i--) {
      const [r, g, b, a] = stack[i];
      rgb = [r * a + rgb[0] * (1 - a), g * a + rgb[1] * (1 - a), b * a + rgb[2] * (1 - a)];
    }
    return rgb;
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && Number(s.opacity) > 0.15 && s.display !== "none";
  };
  const lowContrast: string[] = [];
  const walker = document.createTreeWalker(document.querySelector(root) ?? document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent || "").trim();
    const el = n.parentElement;
    if (!el || text.length < 2 || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    if (s.backgroundClip === "text" || (s as any).webkitBackgroundClip === "text") continue; // gradient text
    const fg = parse(s.color);
    if (!fg) continue;
    const bg = bgOf(el);
    if (!bg) continue;
    const a = fg[3];
    const f: [number, number, number] = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
    const l1 = lum(...f), l2 = lum(...bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < 3) lowContrast.push(`${ratio.toFixed(1)}:1 "${text.slice(0, 40)}"`);
  }
  const darkBlocks: string[] = [];
  if (theme === "light") {
    document.querySelectorAll(`${root} *`).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 280 || r.height < 120 || !visible(el)) return;
      const c = parse(getComputedStyle(el).backgroundColor);
      if (c && c[3] > 0.6 && lum(c[0], c[1], c[2]) < 0.05) {
        darkBlocks.push(`${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).split(" ").slice(0, 3).join(".")} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    });
  }
  const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
  return { lowContrast: lowContrast.slice(0, 12), lowContrastCount: lowContrast.length, darkBlocks: darkBlocks.slice(0, 6), overflow };
};

async function signIn(page: Page) {
  await page.goto(`${BASE}/auth`);
  await page.locator('input[type="email"]').first().fill(EMAIL!);
  await page.locator('input[type="password"]').first().fill(PASSWORD!);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/\/app/, { timeout: 30_000 });
}

async function main() {
  if (!EMAIL || !PASSWORD) {
    console.error("Set RAQIMO_AUDIT_EMAIL and RAQIMO_AUDIT_PASSWORD (a test account).");
    process.exit(1);
  }
  const pages = sections();
  const browser = await chromium.launch();
  const findings: Finding[] = [];
  mkdirSync(OUT, { recursive: true });

  for (const combo of COMBOS) {
    const ctx = await browser.newContext({ viewport: { width: combo.width, height: combo.height }, reducedMotion: "reduce", deviceScaleFactor: 1 });
    // tsx (esbuild keepNames) wraps functions in __name(); define it in the page so page.evaluate(inspect) runs.
    await ctx.addInitScript({ content: "globalThis.__name = globalThis.__name || ((f) => f);" });
    await ctx.addInitScript(({ theme, lang }) => {
      try {
        localStorage.setItem("raqimo_theme", theme);
        localStorage.setItem("raqimo_lang", lang);
        const get = Storage.prototype.getItem;
        Storage.prototype.getItem = function (k: string) { return k.startsWith("raqimo_tour_v2_done") || k.startsWith("raqimo_setup_later:") ? "1" : get.call(this, k); };
      } catch { /* ignore */ }
    }, { theme: combo.theme, lang: combo.lang });
    // The cookie banner sits over the floating AI launcher; when auditing the panel, answer it up front.
    if (process.env.AUDIT_AI_DOCK === "1") {
      await ctx.addInitScript(() => {
        try { localStorage.setItem("raqimo_cookie_consent", JSON.stringify({ v: 1, analytics: false, at: new Date().toISOString() })); } catch { /* ignore */ }
      });
    }
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 160)}`); });
    await signIn(page);
    mkdirSync(join(OUT, combo.id), { recursive: true });

    for (const s of pages) {
      errors.length = 0;
      await page.goto(`${BASE}${s === "home" ? "/app" : `/app/${s}`}`);
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      await page.waitForTimeout(800);
      const r = await page.evaluate(inspect, { theme: combo.theme, root: "main" });
      await page.screenshot({ path: join(OUT, combo.id, `${s}.png`), fullPage: true });
      findings.push({
        combo: combo.id, page: s, errors: [...new Set(errors)].slice(0, 6),
        lowContrast: r.lowContrastCount ? [`${r.lowContrastCount} items`, ...r.lowContrast] : [],
        darkBlocks: r.darkBlocks, overflow: r.overflow,
      });
      // The floating Raqimo AI panel lives outside <main>; audit it open on top of the page.
      const launcher = page.getByTestId("ai-floating-launcher");
      if (process.env.AUDIT_AI_DOCK === "1" && (await launcher.count())) {
        errors.length = 0;
        await page.keyboard.press("Control+j");
        await page.getByTestId("ai-floating-panel").waitFor({ timeout: 5_000 }).catch(() => {});
        await page.waitForTimeout(800);
        const d = await page.evaluate(inspect, { theme: combo.theme, root: '[data-testid="ai-floating-panel"]' });
        await page.screenshot({ path: join(OUT, combo.id, `${s}+ai-dock.png`) });
        findings.push({
          combo: combo.id, page: `${s}+ai-dock`, errors: [...new Set(errors)].slice(0, 6),
          lowContrast: d.lowContrastCount ? [`${d.lowContrastCount} items`, ...d.lowContrast] : [],
          darkBlocks: [], overflow: d.overflow,
        });
        await page.keyboard.press("Escape");
      }
      process.stdout.write(".");
    }
    await ctx.close();
  }
  await browser.close();

  const bad = findings.filter((f) => f.errors.length || f.lowContrast.length || f.darkBlocks.length || f.overflow);
  const lines = [
    `# Raqimo UI audit — ${new Date().toISOString()}`,
    ``,
    `${pages.length} pages × ${COMBOS.length} combos = ${findings.length} screens. **${bad.length} with problems.**`,
    ``,
    `| Page | Combo | JS/console errors | Unreadable text | Dark blocks (light) | Overflow |`,
    `|---|---|---|---|---|---|`,
    ...bad.map((f) => `| ${f.page} | ${f.combo} | ${f.errors.join("<br>") || "—"} | ${f.lowContrast.join("<br>") || "—"} | ${f.darkBlocks.join("<br>") || "—"} | ${f.overflow ? "YES" : "—"} |`),
  ];
  writeFileSync(join(OUT, "report.md"), lines.join("\n"));
  writeFileSync(join(OUT, "report.json"), JSON.stringify(findings, null, 2));
  console.log(`\n${bad.length}/${findings.length} screens need attention → ${OUT}/report.md`);
}

main().catch((e) => { console.error(e); process.exit(1); });
