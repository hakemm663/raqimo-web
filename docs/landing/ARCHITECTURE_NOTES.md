# Raqimo — Architecture Notes (Phase 1, Product Analyst)

_Written for: the owner and the web/backend teams. Everything here is read from
the code in the three local repos on 2026-09-22, not from the old landing page._

Repos inspected (siblings of this one under `~/Developer/`):

| Repo | Stack | Role |
| --- | --- | --- |
| `raqimo-web` | Vite 6 + React 19 + TS + Tailwind 4 | The web dashboard (this repo). Pure client. |
| `raqimo-backend` | NestJS + Supabase/Postgres | The one REST API. Shared by web + mobile. Holds all secrets. |
| `raqimo-mobile` | Flutter (`name: raqimo`, `v0.1.0+1`) | iOS/Android app. Same backend. |

## How the pieces talk

```
raqimo-web (React)   ─┐
                      ├─►  raqimo-backend (NestJS REST)  ─►  Supabase (Auth + Postgres + Storage)
raqimo-mobile (Flutter) ─┘         │
                                   ├─► Groq (LLM, AI assistant)      [only if GROQ_API_KEY set]
                                   ├─► Paymob (card/wallet checkout) [only if Paymob keys set]
                                   ├─► Firebase Admin / FCM (push)
                                   └─► ETA e-invoicing               [STUB — not implemented]
```

- **The web has no backend of its own.** `src/backend/` referenced in `CLAUDE.md`
  no longer exists — that migration is done. `server.ts` is only a thin static
  host (Express + Vite middleware). All data goes through `VITE_API_URL`
  (`https://api.raqmio.com/api/v1`).
- **Auth:** Supabase Auth issues a JWT. Every API call sends
  `Authorization: Bearer <jwt>` and, for business-scoped calls,
  `x-business-id: <uuid>`. Supabase-js in the client is **auth only**.
- **Reports are backend-computed.** The web never recomputes financial figures;
  it displays what `/reports/*` returns (single source of truth). Exceptions
  where the *web* fabricates numbers locally are called out in the truth table.

## Web client surface (what the web actually calls)

From `src/lib/api.ts` — the only endpoints the web uses:

- `/me` (GET/PATCH/DELETE — profile + **account deletion**)
- `/businesses` (list/create/update/get)
- `/customers`, `/invoices`, `/expenses` (+ expense receipt upload via signed URLs)
- `/payments` (record a payment against an invoice)
- `/reports/*` (home-dashboard, summary, cash-flow, expenses-by-category,
  receivables-aging, top-customers, vat-summary)
- `/ai/ask`, `/ai/confirm/:id`, `/ai/reject/:id`
- `/notifications/token` (DELETE only — de-register on sign-out)

**The web does NOT call** `/billing/*`, `/team/*`, `/eta/*`, `/products/*`,
`/notifications` (list), or `/reports/cash-flow-forecast` and `/reports/burn-rate`,
even though the backend exposes them. This matters for the site: a capability
that exists on the backend but is not reachable by a real web user does **not**
go on the web marketing page as a web feature (see the "no-invention" rule).

## Backend modules present (raqimo-backend/src/modules)

`ai, billing, businesses, customers, eta, health, invoices, jobs, me,
notifications, payments, products, reports, team, public`

Notable truths (verified in code, not inferred):

- **AI provider = Groq** (`ai.service.ts`: `GROQ_API_KEY`, `GROQ_MODEL`,
  `${GROQ_BASE_URL}/chat/completions`). The web's `metadata.json` mentions
  "Gemini" — that is stale AI-Studio scaffolding, **not** the live provider.
  AI is only enabled when `GROQ_API_KEY` is set; otherwise `/ai/ask` returns
  503 and the web silently falls back to a local regex parser
  (`parseAccountingPrompt` in `src/utils/formatters.ts`).
- **Billing = Paymob, implemented but gated.** `paymob.service.ts` has a real
  checkout-intention + HMAC-verified webhook flow. `billing.service.ts` holds
  the authoritative prices (see truth table / OPEN_QUESTIONS). The **web
  deliberately shows an honest "online billing is being prepared" state** and
  never collects card details or activates a plan
  (`SubscriptionModal.tsx`, `PaymobCheckoutModal.tsx`).
- **ETA e-invoicing = STUB.** `eta/unavailable.signer.ts` throws
  `ServiceUnavailableException`; `eta.service.ts` has `TODO: POST to
  api.preprod.invoicing.eta.gov.eg`. Nothing is submitted to the tax authority.
  The web's `generateTaxQrData()` produces a **cosmetic text string**, not a
  compliant e-invoice. → **No ETA/e-invoice/"tax-compliant" claim is true.**
- **Team/staff seats = real on backend** (list members, invite by email via
  Supabase invitation, change role, remove; roles owner/admin). **Not exposed in
  the web client.** Mobile exposure not confirmed.
- **Push = FCM** via `firebase-admin`; `/notifications/token` accepts
  android|ios|web. The web only *de-registers*; it never registers a web push
  token, so web push is effectively not wired.
- **Free-plan limit is enforced**: `invoices.service.ts:94` — 10 invoices, else
  `ForbiddenException`.

## Hosting / infra (from config)

- Web: static SPA on **Vercel** (`vercel.json`, framework `vite`), SPA rewrite
  of everything to `index.html`. Also a `Dockerfile` + `cloudbuild.yaml` (Google
  Cloud Build) for the Express host.
- Data: **Supabase** (Postgres + Auth + Storage for receipts). Region not stated
  in any config file in these repos → `dataHostingRegion` must be filled by the
  owner, not guessed.
- Web analytics: **Firebase Analytics** is initialized in the web
  (`src/lib/firebase.ts`, `measurementId: G-ZZ6ECQG36K`). The Firebase config is
  hard-coded in the client (public by design, but note it).

## Crawlability (Phase 5 will need this)

The web is a client-rendered Vite SPA: `index.html` ships only meta tags + a
root div + the JS bundle. Fetching the site without JS returns no page content —
consistent with the master prompt's finding. Marketing/trust pages will need
static generation or SSR/pre-rendering.

## Things that will bite later (pointers)

- Two support/contact identities exist in the repo: `SECURITY.md` uses
  `security@raqmio.com`; the master prompt/config uses `raqimosupport@gmail.com`
  and phone `+201024353182`. Reconcile in `site.config`.
- `index.html` current metadata is full of banned framing ("Egyptian
  businesses", "ETA e-invoice", "VAT") — to be rewritten in Phase 5.
- Brand string bugs ("Raqmio AI", "حاسبها AI"/Hasabha) live in the app, not just
  the site — see truth table + OPEN_QUESTIONS.
