import express from "express";
import http from "http";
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
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const hmrEnabled = process.env.DISABLE_HMR !== "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Share the app's HTTP server for the HMR WebSocket. Otherwise Vite opens
        // a separate port (24678) that proxied previews and tunnels can't reach,
        // and the client logs "WebSocket closed without opened".
        hmr: hmrEnabled ? { server: httpServer } : false,
      },
      appType: "spa",
    });

    // The marketing site (/en, /ar, docs…) is served in dev by the
    // raqimo-site-dev Vite plugin (scripts/site-dev-plugin.ts).
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    // eslint-disable-next-line no-console
    console.log(`Raqimo web on http://0.0.0.0:${PORT}`);
  });
}

startServer();
