# Raqimo Web (رقيمو) — Vite + React dashboard

Web client for Raqimo. Vite + React 19 + Tailwind, served by a thin Express
server (`server.ts` → `dist/server.cjs`).

## IMPORTANT rules

- **No secrets in the browser bundle.** The React app (`src/`, excluding
  `src/backend/`) may hold only public config: the backend API base URL and the
  Supabase URL + publishable/anon key (RLS-scoped, used for login only). Never
  import `@google/genai`, a Supabase **service/secret** key, or any Paymob/ETA
  secret into client code — those belong on the server.
- **UI work is done only when `docs/QUALITY_GATES.md` passes**: `npm run ui:audit`
  reports 0 problems for every touched page AND its screenshots (dark/light,
  EN/AR, mobile) were reviewed. Before adding a CSS class, grep for it — a name
  clash (`.rq-page`) once painted every page black in light mode.
- **Run `npm run build` before you finish.** It runs `vite build` +
  `tsc --noEmit` (`npm run lint`). Must be clean.

## Architecture (current + target)

- `src/` — the React app. `src/backend/` is a legacy Express API that talks to
  Supabase directly and duplicates the NestJS `raqimo-backend`. **Target:** the
  web app calls the NestJS backend's REST API (same endpoints mobile uses) and
  `src/backend/` is retired. Until that migration, do not add new logic to
  `src/backend/` — add it to the NestJS backend instead.
- Data fetching should go through the shared REST API, not new direct Supabase
  data calls. Supabase-js in the client is for Auth only.
- Connections (`src/os/connect`, `src/components/connect`, `src/site/connect.ts`, `plugins/raqimo`, `plugins/raqimo-chatgpt`): what they say a
  connected app can do must match `src/modules/connect/mcp.tools.ts` in raqimo-backend. Change them together.
- State via React context (`src/context/`). PDF via jspdf, charts via recharts.

## Run

```
npm ci
npm run dev          # tsx server.ts (Vite middleware + API)
npm run build && npm run preview
```

Config comes from `.env` (see `.env.example`) — never hardcode keys.
