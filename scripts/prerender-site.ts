/**
 * Prerenders Raqimo's marketing & trust pages to static, crawlable HTML.
 * Runs AFTER `vite build` (which produces dist/index.html = the SPA shell).
 * Writes dist/{lang}/… pages, dist/site.css, dist/404.html, sitemap, robots.
 * Never overwrites dist/index.html (the app shell is served for app routes).
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderPage, render404, ALL_PAGES, pagePath } from "../src/site/render";
import { LANGS, PAGES } from "../src/site/content";
import { site } from "../src/site.config";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
if (!existsSync(dist)) {
  console.error("[prerender] dist/ not found — run `vite build` first.");
  process.exit(1);
}

const write = (rel: string, content: string) => {
  const abs = join(dist, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, "utf8");
  return rel;
};

// 1) Combined stylesheet (tokens + components).
const css =
  readFileSync(join(root, "src/site/tokens.css"), "utf8") +
  "\n" +
  readFileSync(join(root, "src/site/components.css"), "utf8");
write("site.css", css);

// 2) Every page × language → clean-URL file.
let count = 0;
for (const lang of LANGS) {
  for (const page of ALL_PAGES) {
    const slug = PAGES[page];
    const rel = slug ? `${lang}/${slug}/index.html` : `${lang}/index.html`;
    write(rel, renderPage(page, lang));
    count++;
  }
}

// 3) Bilingual 404 (Vercel serves dist/404.html on not-found).
write("404.html", render404());

// 4) sitemap.xml + robots.txt (both languages).
const urls: string[] = [];
for (const lang of LANGS) {
  for (const page of ALL_PAGES) {
    urls.push(`  <url><loc>${site.domain}${pagePath(page, lang)}</loc><changefreq>weekly</changefreq><priority>${page === "home" ? "1.0" : "0.7"}</priority></url>`);
  }
}
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.domain}/sitemap.xml\n`);

console.log(`[prerender] wrote ${count} pages + site.css + 404 + sitemap + robots to dist/`);
