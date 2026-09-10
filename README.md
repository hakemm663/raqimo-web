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
- Served in production by a thin Express static host (`server.ts`)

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
| `VITE_API_URL` | raqimo-backend REST base URL (e.g. `http://localhost:3001/api/v1`) |
| `VITE_SUPABASE_URL` | Supabase project URL (sign-in) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key (RLS-scoped) |

## Status

Foundation. The app shell, auth, theming, and the typed API client
(`src/lib/api.ts`) are in place. Per-feature data is being migrated from demo
data to live `raqimo-backend` calls.
