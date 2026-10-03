# Backend requests (from web-platform)

Things the web needs from `raqimo-backend` that are missing, ambiguous, or where
the published contract disagrees with the deployed code. Logged here instead of
inventing endpoints or guessing field names in the client.

Verified against `raqimo-backend` on branch **`development`** (the branch that
repo is currently checked out on, NOT `feat/backend-production-ready`) unless
noted.

---

## 1. `/reports/home` field names — docs vs. live code vs. web `openapi.json`

**Status:** resolved in the client; docs/spec need reconciling on the backend side.

The web `HomeReport` type (`src/types.ts`) and the home load (`AppContext` →
`raqimoApi.getHome()` → `GET /reports/home`) were aligned to the **actual builder**:
`raqimo-backend/src/modules/reports/reports.service.ts` → `home()`.

That method returns BOTH field sets on the wire:

- Canonical (contract E): `invoiced`, `invoiced_change_pct`, `collected`,
  `collected_change_pct`, `expenses`, `expenses_change_pct`, `net_cash`,
  `net_cash_change_pct`, `collection_rate`, `invoice_count`,
  `other_currency_invoice_count`, `outstanding`, `outstanding_invoice_count`, `trend`.
- Deprecated aliases (contract F, same values): `revenue`, `revenue_change_pct`,
  `net_profit`, `net_profit_change_pct`.

Two important nuances the surrounding docs/notes got wrong:

1. **The change fields are suffixed `_change_pct`, NOT `_change`.** The brief and
   `docs/AUDIT.md` asked for `invoiced_change` / `net_cash_change`; the live
   endpoint emits `invoiced_change_pct` / `net_cash_change_pct`. A field named
   `*_change` (no `_pct`) is `undefined` at runtime. Any defensive accessor on
   the web side (e.g. web-ux's `src/components/lib/homeMetrics.ts`) MUST read the
   `_pct` names.
2. **`revenue` / `net_profit` are present**, so they are NOT `undefined`/NaN today
   (contrary to the audit's runtime-NaN concern). Renaming blindly to
   `invoiced`/`net_cash` is still correct (canonical-first) because those are
   emitted too — but keep the legacy aliases readable until every client migrates.

`signedChange(curr, prev)` returns `null` when `prev === 0`, and
`collection_rate` is `null` when there is no collectible basis — so **every
`*_change_pct` and `collection_rate` are `number | null`** on `/reports/home`.
(`/reports/home-dashboard` v1 runs them through `zeroIfNull`, so it never returns
null — do not use v1 for canonical numbers.)

**Request:** the web-repo-root `openapi.json` is **stale** for `/reports/home` — its
example shows only the legacy names and a non-null `collection_rate: 75`. Please
regenerate/publish an `openapi.json` whose `/reports/home` schema documents the
canonical + alias fields and marks `collection_rate` and every `*_change_pct` as
nullable, so the web type can be generated rather than hand-maintained.

## 2. No `GET /me`

The backend has no `GET /me`; it 404s on the live API. The web bootstraps identity
+ businesses via `GET /businesses` (see `resolveBusinessId`/`ensureBusinessId`).

**Request:** a lightweight `GET /me` returning `{ id, email, full_name, phone,
locale, businesses[] }` would remove the 404 noise and a round-trip on first load.
(The client already has a `MeResponse` type and `getMe()` ready for it.)

## 3. Public invoice payment

`PublicInvoiceView` (the shared `/i/:token` page) currently shows an **optimistic,
local-only** "paid" state — there is no endpoint for a customer to actually pay
from the public link (marked REQ-005 in code).

**Request:** a public, unauthenticated `POST /public/invoices/:token/pay`
(amount + method) so the share link can record a real payment, or explicit
confirmation that public payment is out of scope and the optimistic UI should be
replaced with "ask the business to record it".

## 4. Realtime invoice events + notifications

Task P-5 asks for realtime invoice events + notifications. Per `CLAUDE.md` the web
uses Supabase for **auth only** and all data via REST, so the client cannot (and
should not) subscribe to Postgres changes directly.

**Request:** confirm the intended channel. Either (a) document the FCM push payload
shape for invoice/notification events (the web already registers a token via
`POST /notifications/token` and listens with `onForegroundMessage`), or (b) bless
polling `GET /invoices/:id/timeline` + `GET /notifications`. Until then the web
does best-effort FCM + on-demand refresh; it does not open any realtime data
socket.

## 5. CORS: allow localhost origins for local development (BLOCKER for run-locally)

The browser app on `http://localhost:3000` cannot call the prod API —
`api.raqmio.com` returns no `Access-Control-Allow-Origin` for `localhost`, so
every fetch is blocked (`/me`, `/businesses`, `/reports/home`, …) and the app
falls back to its Offline state. This is why a local run against prod shows no
data and the data-driven home cards (CfoSnapshot) don't render.

Requests (pick per environment):
- Add `http://localhost:3000` (and the Vercel preview origins) to the backend
  CORS allow-list for non-production environments, OR
- Document that local dev must run the local backend (`raqimo-backend npm run
  start:dev`, CORS open to localhost) with `VITE_API_URL=http://localhost:3001/api/v1`,
  OR
- Point local dev at the backend's Vercel preview URL (with localhost allowed).

Until one of these is in place, `npm run dev` against prod only exercises the UI
shell + offline/empty/error states, not real data.

## 6. Invoice creation: gen_random_bytes must be schema-qualified (FIXED in DB, needs migration)

Invoice INSERT failed with `42883: function gen_random_bytes(integer) does not
exist` whenever the DB connection's search_path lacked `extensions` (reproduced
via the local NestJS backend). The `invoices_guard` trigger function and the
`invoices.public_share_token` column default called `gen_random_bytes`
unqualified. Applied migration `fix_gen_random_bytes_search_path` on the prod
project: `alter function public.invoices_guard() set search_path = public,
extensions, pg_temp;` and `alter column public_share_token set default
encode(extensions.gen_random_bytes(18),'hex')`. Please commit this into
raqimo-backend's migrations so fresh environments get it.
