import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

// Load .env.local with precedence over .env (first file wins), matching Vite's
// own file precedence. Without this, dotenv would put .env's values into
// process.env, which Vite treats as highest priority — silently overriding
// .env.local and making local overrides (e.g. a local VITE_API_URL) a no-op.
dotenv.config({ path: [".env.local", ".env"] });

/**
 * Static host for the Raqimo web SPA. The web has NO backend of its own —
 * all data and AI go through raqimo-backend (VITE_API_URL), which the mobile
 * app shares, so both clients read and write the same database. This server
 * only serves the built single-page app (and Vite middleware in dev).
 */
const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);

app.get("/healthz", (_req, res) => {
  res.json({ status: "ok", app: "raqimo-web", timestamp: new Date().toISOString() });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    // Dev mirrors production: the marketing site (/en, /ar, /en/docs …) is the
    // prerendered static site, rendered on each request so edits show on reload.
    app.get("/", (_req, res) => res.redirect(302, "/en"));
    app.get("/site.css", async (_req, res, next) => {
      try {
        const { readFile } = await import("node:fs/promises");
        const parts = await Promise.all(
          ["tokens.css", "components.css", "v2.css"].map((f) => readFile(path.join(process.cwd(), "src/site", f), "utf8"))
        );
        res.type("text/css").set("Cache-Control", "no-store").send(parts.join("\n"));
      } catch (e) {
        next(e);
      }
    });
    app.get(/^\/(en|ar)(?:\/([a-z-]+))?\/?$/, async (req, res, next) => {
      try {
        const lang = req.params[0] as "en" | "ar";
        const slug = req.params[1] || "";
        const { PAGES } = (await vite.ssrLoadModule("/src/site/content.ts")) as { PAGES: Record<string, string> };
        const page = Object.keys(PAGES).find((k) => PAGES[k] === slug);
        if (!page) return next();
        const { renderPage } = (await vite.ssrLoadModule("/src/site/render.ts")) as {
          renderPage: (p: string, l: "en" | "ar") => string;
        };
        res.type("html").set("Cache-Control", "no-store").send(renderPage(page, lang));
      } catch (e) {
        next(e);
      }
    });
    // Same-origin /api/* like the Vercel rewrite (used by the landing counter).
    app.use("/api", async (req, res) => {
      if (req.method !== "GET") return res.status(405).end();
      const base = (process.env.VITE_API_URL || "https://api.raqmio.com/api/v1").replace(/\/$/, "");
      try {
        const r = await fetch(base + req.url, { headers: { accept: "application/json" } });
        res.status(r.status).type(r.headers.get("content-type") || "application/json").send(await r.text());
      } catch {
        res.status(502).json({ error: "backend unreachable" });
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    // eslint-disable-next-line no-console
    console.log(`Raqimo web on http://0.0.0.0:${PORT}`);
  });
}

startServer();
