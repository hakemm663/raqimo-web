import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Dev only: serve the marketing site (/, /en, /ar, /en/docs …) exactly like
 * production, rendered on every request from src/site so edits show on reload.
 * Works for `vite`, `vite --port …` and `tsx server.ts` (middleware mode).
 * The React app keeps every other route (/auth, /app, /i/:token …).
 */
export function raqimoSiteDev(apiBase?: string): Plugin {
  return {
    name: "raqimo-site-dev",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || "/").split("?")[0];
        try {
          if (req.method !== "GET" && req.method !== "HEAD") return next();

          if (url === "/") {
            res.statusCode = 302;
            res.setHeader("Location", "/en");
            return res.end();
          }

          if (url === "/site.css") {
            const dir = path.join(server.config.root, "src/site");
            const parts = await Promise.all(["tokens.css", "components.css", "v2.css"].map((f) => readFile(path.join(dir, f), "utf8")));
            res.setHeader("Content-Type", "text/css; charset=utf-8");
            res.setHeader("Cache-Control", "no-store");
            return res.end(parts.join("\n"));
          }

          const m = /^\/(en|ar)(?:\/([a-z-]+))?\/?$/.exec(url);
          if (m) {
            const lang = m[1] as "en" | "ar";
            const slug = m[2] || "";
            const { PAGES } = (await server.ssrLoadModule("/src/site/content.ts")) as { PAGES: Record<string, string> };
            const page = Object.keys(PAGES).find((k) => PAGES[k] === slug);
            if (!page) return next();
            const { renderPage } = (await server.ssrLoadModule("/src/site/render.ts")) as {
              renderPage: (p: string, l: "en" | "ar") => string;
            };
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.setHeader("Cache-Control", "no-store");
            return res.end(renderPage(page, lang));
          }

          // Same-origin /api/* like the Vercel rewrite (landing client counter).
          if (url.startsWith("/api/")) {
            const base = (apiBase || "https://api.raqmio.com/api/v1").replace(/\/$/, "");
            const r = await fetch(base + (req.url || "").slice(4), { headers: { accept: "application/json" } });
            res.statusCode = r.status;
            res.setHeader("Content-Type", r.headers.get("content-type") || "application/json");
            return res.end(await r.text());
          }
        } catch (e) {
          return next(e as Error);
        }
        next();
      });
    },
  };
}
