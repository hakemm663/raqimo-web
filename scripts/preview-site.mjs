/**
 * Local preview that mirrors the production (Vercel) routing so you can test the
 * built site + app exactly as it will behave live:
 *   /            -> 302 redirect to /en
 *   /en, /ar ... -> static, crawlable pages (clean URLs)
 *   /auth /app /i /pay -> the React SPA shell (dist/index.html)
 *   /api/*       -> PROXIED to the real backend (api.raqmio.com/api/v1)
 *                   so the contact form / logo tell you if the backend is live
 *   anything else -> the bilingual 404
 *
 * Run:  npm run build && npm run serve   (defaults to http://localhost:4180)
 */
import express from "express";
import path from "node:path";
import { existsSync } from "node:fs";

const dist = path.resolve(process.cwd(), "dist");
const PORT = parseInt(process.env.PREVIEW_PORT || "4180", 10);
const BACKEND = process.env.PREVIEW_API || "https://api.raqmio.com/api/v1";
const app = express();

// Root -> default language.
app.get("/", (_req, res) => res.redirect(302, "/en"));

// Proxy API to the real backend (reveals whether backend endpoints are live).
app.use("/api", express.raw({ type: "*/*", limit: "12mb" }), async (req, res) => {
  const target = BACKEND + req.url;
  const headers = { ...req.headers };
  delete headers.host;
  delete headers["content-length"];
  const init = { method: req.method, headers };
  if (!["GET", "HEAD"].includes(req.method) && req.body && req.body.length) init.body = req.body;
  try {
    const r = await fetch(target, init);
    res.status(r.status);
    r.headers.forEach((v, k) => {
      if (!["content-encoding", "transfer-encoding", "connection"].includes(k)) res.setHeader(k, v);
    });
    const buf = Buffer.from(await r.arrayBuffer());
    res.send(buf);
  } catch (e) {
    res.status(502).json({ error: `Backend not reachable: ${e.message}` });
  }
});

// App shell routes -> the SPA.
const spa = (_req, res) => res.sendFile(path.join(dist, "index.html"));
for (const r of ["/auth", "/app", "/i", "/pay"]) {
  app.get(r, spa);
  app.get(r + "/{*splat}", spa);
}

// Static files (clean URLs: /en -> /en/index.html).
app.use(express.static(dist, { extensions: ["html"], redirect: false }));
app.use((req, res, next) => {
  const p = path.join(dist, decodeURIComponent(req.path), "index.html");
  if (existsSync(p)) return res.sendFile(p);
  next();
});

// Bilingual 404.
app.use((_req, res) => res.status(404).sendFile(path.join(dist, "404.html")));

app.listen(PORT, () => {
  console.log(`\nRaqimo preview → http://localhost:${PORT}`);
  console.log(`  Marketing:  http://localhost:${PORT}/en   http://localhost:${PORT}/ar`);
  console.log(`  App:        http://localhost:${PORT}/app`);
  console.log(`  API proxy:  ${BACKEND}  (contact form / logo test backend readiness)\n`);
});
