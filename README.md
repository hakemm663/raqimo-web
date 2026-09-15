# Raqimo Web | احسبها

The web dashboard for Raqimo — a business finance & invoicing SaaS for Egyptian
businesses, with an AI Accountant. Invoices, customers, expenses, insights, and
a live financial dashboard, in Arabic and English (RTL) with dark/light themes.

## Architecture

The web is a **pure client**. It has no backend of its own — it talks only to
[`raqimo-backend`](https://github.com/hakemm663/raqimo-backend) over REST, which
it shares with the mobile app. Both clients read and write the **same Supabase/
Postgres database**, so web and mobile stay in sync.

```
raqimo-web (Vite + React 19)  ─┐
                               ├─►  raqimo-backend  ─►  Supabase / Postgres
raqimo-mobile (Flutter)       ─┘        (REST API)         (single source)
```

- **No secrets in the browser.** The client holds only public config: the API
  base URL and the Supabase URL + publishable key (used for sign-in only, RLS
  scoped). AI keys, the service-role key, and payment secrets live in the backend.
- **Auth:** Supabase Auth issues the session JWT; every API call sends it as a
  Bearer token plus the active `x-business-id`.

## Tech stack

- Vite 6 + React 19 + TypeScript
- Tailwind CSS 4
- Recharts (charts), jsPDF (invoice PDFs)
- Deployed as a static SPA on **Vercel** (`vercel.json`); `server.ts` is a thin
  Express host for local/self-hosted serving.

## Getting started

```bash
cp .env.example .env      # fill in VITE_API_URL + Supabase public values
npm ci
npm run dev               # http://localhost:3000 (needs raqimo-backend on :3001)
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + SPA |
| `npm run build` | Type-check + production build (`dist/`) |
| `npm run preview` | Preview the production build |
| `npm run lint` | `tsc --noEmit` |

## Environment

See `.env.example`. All values are public client config — never put secrets here.

| Var | Purpose |
| --- | --- |
| `VITE_API_URL` | raqimo-backend REST base URL — prod `https://api.raqmio.com/api/v1`, local `http://localhost:3001/api/v1` |
| `VITE_SUPABASE_URL` | Supabase project URL (sign-in) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY` | Supabase public key (RLS-scoped) |

## Deployment

Hosted on **Vercel** (static Vite build). Set the three `VITE_*` env vars in the
Vercel project (Production **and** Preview), then push — Vercel builds `dist/` and
serves it. Env changes require a redeploy.

### Domains (production)

| Domain | Serves |
| --- | --- |
| `raqmio.com` | Marketing / landing |
| `www.raqmio.com` | 308 redirect → `raqmio.com` |
| `app.raqmio.com` | This web app |
| `api.raqmio.com` | `raqimo-backend` API (separate project) |

### Branch & release flow

`feat/<scope>` → PR into `development` (integration) → merge `development` → `main`
(production). CI (typecheck + build) runs on every PR; `main` is protected.

## Status

Live. Auth, theming (dark/light), the typed API client (`src/lib/api.ts`), and the
core dashboard/invoices/customers/expenses/insights flows run against the live
`raqimo-backend`. Backend-dependent features that aren't ready show honest
"coming soon"/"unavailable" states rather than fake data.
