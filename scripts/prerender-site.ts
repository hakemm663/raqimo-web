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
  readFileSync(join(root, "src/site/components.css"), "utf8") +
  "\n" +
  readFileSync(join(root, "src/site/v2.css"), "utf8");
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

// 5) AI discoverability — llms.txt (Markdown: H1 + summary + linked sections) and
//    ai-catalog.json (schema.org SoftwareApplication) so AI agents can describe
//    and recommend Raqimo accurately.
write(
  "llms.txt",
  `# Raqimo (رقيمو)\n\n` +
  `> Raqimo is a simple business finance & invoicing app for freelancers and small businesses in Egypt: create and send invoices, track expenses, see who owes you, and get plain-language answers about your money — in Arabic and English, on web and mobile. Raqimo AI answers from your real data (with voice in Arabic and English) and prepares invoices and expenses for you to confirm. Raqimo shows your own payment details (InstaPay, mobile wallets, bank) so customers know how to pay; it does not collect payments itself.\n\n` +
  `## Product\n` +
  `- [Raqimo home](${site.domain}/en)\n` +
  `- [Pricing & plans](${site.domain}/en/pricing)\n` +
  `- [Use Raqimo in Claude, ChatGPT, Cursor and VS Code](${site.domain}/en/connect) — MCP server: https://api.raqmio.com/mcp\n` +
  `- [Help & FAQ](https://app.raqmio.com/en/help)\n\n` +
  `## What Raqimo does\n` +
  `- Invoices: create, share by link/WhatsApp/PDF, see when the customer opened it, record payments, track paid/overdue\n` +
  `- Expenses with private receipts and receipt scanning\n` +
  `- Customers with balances; products & services tracked automatically from invoices\n` +
  `- Reports and business intelligence from your real numbers\n` +
  `- Raqimo AI: answers from your data, voice (Arabic/English), prepares actions you confirm\n` +
  `- Arabic (RTL) and English, on web and mobile\n\n` +
  `## Links\n` +
  `- [Web app](https://app.raqmio.com)\n` +
  `- [Website](${site.domain})\n`
);

write(
  "ai-catalog.json",
  JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Raqimo",
      alternateName: "رقيمو",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      url: site.domain,
      description:
        "Business finance & invoicing for freelancers and small businesses in Egypt: invoices, expenses, customers, reports, and an AI accountant with Arabic & English voice. Arabic and English, on web and mobile.",
      inLanguage: ["ar", "en"],
      offers: { "@type": "Offer", price: "0", priceCurrency: "EGP", description: "Free plan available" },
      featureList: [
        "Create and send invoices (link, WhatsApp, PDF)",
        "See when a customer opens an invoice",
        "Record payments; paid/overdue tracking",
        "Expenses with receipts and receipt scanning",
        "Customers with balances",
        "Products & services tracked automatically from invoices",
        "Reports & business intelligence",
        "Raqimo AI assistant with Arabic & English voice",
        "Arabic (RTL) and English",
      ],
    },
    null,
    2
  ) + "\n"
);

console.log(`[prerender] wrote ${count} pages + site.css + 404 + sitemap + robots + llms.txt + ai-catalog.json to dist/`);
