# Raqimo Web — Production Readiness Audit

**Branch:** `feat/web-production-ready` (from `feat/production-completion`)
**Date:** 2026-10-03
**Auditor:** web lead (discovery pass, section 3 step 1)
**Method:** Clean checkout inspected; `npm run dev`, `npm run build`, `tsc --noEmit`
run and captured; core architecture (`App.tsx`, `AppContext.tsx`, `lib/api.ts`,
`vite.config.ts`, `tsconfig.json`) read; backend contract located.

> Status markers: ✅ verified working · ⚠️ works but needs hardening ·
> ❌ broken/missing · ❓ needs live verification against the backend.

---

## 0. Correcting the brief's premises (evidence)

The brief states "nobody has run it in a browser" and "the app can't be run
locally." The evidence says otherwise:

| Claim in brief | Reality (evidence) |
| --- | --- |
| App can't be run locally | ✅ `npm run dev` boots `tsx server.ts`; `/`, `/app`, `/src/main.tsx` all return **HTTP 200**. The "site can't be reached" screenshot was taken with **no server running**. |
| Unverified rewrite, likely broken build | ✅ `npm run build` exits **0** (Vite + prerender 18 pages + esbuild server). `tsc --noEmit` exits **0**. |
| — | ⚠️ `tsconfig.json` has **no `"strict": true`** — a clean typecheck today does not mean strict-clean. |

So the real job is **hardening and finishing a working app**, not resurrecting a
dead one. That changes task ordering: item 1 ("get it running") is already met;
reproducibility-from-clean-clone + the `.env.local`/README polish remain.

---

## P0 — Blocking / correctness (fix first)

1. **❌ No test infrastructure exists at all.** No Playwright, Vitest, Testing
   Library, or axe in `package.json`; no `e2e/`, no `test/`, no
   `playwright.config.*`, no CI test job. The entire `web-qa` mandate is
   greenfield. *Owner: web-qa.*
2. **❌ Metric contract VIOLATED — confirmed in code (not just suspected).**
   The client calls canonical `GET /reports/home`, but `src/types.ts:78`
   `HomeReport` still declares the deprecated v2 names, and components read them:
   - `home.revenue` (`InsightsTab.tsx:202`, `DashboardTab.tsx:251`) — canonical
     field is **`invoiced`**; no `revenue` alias documented → likely `undefined`
     at runtime → `money(undefined)`/NaN risk.
   - `home.net_profit` (`InsightsTab.tsx:205`) — canonical is **`net_cash`**
     (`net_profit` is only a deprecated alias).
   - `collection_rate: number` (non-nullable) + `${Math.round(home.collection_rate)}%`
     (`InsightsTab.tsx:241`) — contract says `collection_rate` is **`null`** when
     no invoices were issued; `Math.round(null)` → **`0%`**, the exact
     null-vs-zero bug `METRICS.md §6-pre` "exists to kill".

   Fix: `types.ts` → canonical names + `collection_rate: number | null` +
   nullable `*_change` (web-platform); component reads + null-safe rendering,
   hide change-chips on `null` (web-ux). Then web-qa asserts web == backend
   `/reports/home` for the test business. Canonical defs: `METRICS.md` §1–§6.
   *Owner: web-platform (types) + web-ux (render) + web-qa (assert). Routed to
   both agents with exact line numbers.*
3. **⚠️ No single API request wrapper.** `lib/api.ts` has a typed `ApiResponse`
   + `fallbackMessage`, but `resolveBusinessId` and `ensureBusinessId` each do
   their own raw `fetch` with ad-hoc retry — so "one error shape + one
   retry/timeout policy" is not actually enforced everywhere. No request
   timeout (AbortController) anywhere. *Owner: web-platform.*
4. **❓ Backend has no `GET /me`** (comment in `api.ts:133` says it 404s live);
   bootstrap relies on `GET /businesses`. Confirm against
   `feat/backend-production-ready` `openapi.json`; if truly absent, log in
   `docs/BACKEND_REQUESTS.md`. *Owner: web-platform.*

## P1 — Production hardening

5. **⚠️ Strict TypeScript is off.** Turning on `strict` will surface real nulls
   (the code is littered with `any` in `mapApiInvoice`/`mapApiExpense`/
   `mapApiCustomer`). *Owner: web-platform.*
6. **⚠️ CSP is build-only and unverified in a live browser.** `vite.config.ts`
   injects CSP at build. `connect-src` = `'self' <api> <supabase> <wss> *.googleapis.com www.gstatic.com`.
   Needs live console verification that it does **not** block: Supabase Auth +
   Realtime WSS, Firebase messaging (`*.googleapis.com` likely OK), Google
   sign-in redirect, and **Vercel Analytics beacons** (verify
   `vitals.vercel-insights.com` / `/_vercel/insights` are allowed). 0 CSP
   violations required on every route. *Owner: web-platform + web-qa.*
7. **⚠️ i18n is inline bilingual ternaries**, no library. ~27 files use
   `isAr ? ar : en` / `language === 'ar' ? …`. `PublicInvoiceView` defines its
   own local `t(en, ar)`. Needs a single typed dictionary / i18next layer; no
   untranslated keys; Arabic number/date formatting decided once. *Owner: web-ux.*
8. **⚠️ `AppContext.tsx` is a 1,186-line god-object** holding auth, business,
   invoices, expenses, customers, products, AI, notifications, modals, language,
   theme. Split into focused providers/hooks (TanStack Query for server state)
   so screens don't re-render the world. *Owner: web-platform.*
9. **❓ Bundle budget.** Build chunks (gzip): `index` 113 KB, `supabase` 59 KB,
   `motion` 43 KB, `charts` 125 KB (lazy via Insights), `firebase` 17 KB (lazy).
   Initial eager JS is likely `index + supabase (+ motion)` ≈ 170–215 KB gzip —
   under the 250 KB target, but confirm what's actually eager and keep it there.
   *Owner: web-platform.*

## P2 — UX / a11y / content (needs live screens to confirm)

10. **❓ Loading/empty/error/offline states** on every data screen — brief
    requires all four, with retry, no blank screens, no `undefined`/`NaN`/
    `Invalid Date`. `App.tsx` has a global loading spinner and a `ScreenFallback`;
    per-screen states need a screen-by-screen pass. *Owner: web-ux + web-qa.*
11. **❓ Invoice activity labels** — must render backend localized event labels,
    never raw `pdf_downloaded`; collapse repeated views ("Opened 5 times · last
    2h ago"). Verify in `InvoiceDetailDrawer`. *Owner: web-ux.*
12. **❓ RTL correctness** — `App.tsx` uses some `rtl:` utilities; needs a full
    logical-properties / mirrored-icon pass and screenshots of every screen in
    AR. *Owner: web-ux.*
13. **⚠️ "Coming soon" surfaces** (e.g. `MobileAppModal`) — allowed as honest
    states, but audit that no CTA leads nowhere and no marketing claim exceeds
    reality (no payment collection, no ETA e-invoicing, no "unlimited" on Free).
    *Owner: web-ux.*
14. **⚠️ a11y** — dialogs (`QuickActionModal`, `ShareInvoiceModal`,
    `InvoiceDetailDrawer`, modals) need focus-trap + Esc + roles verified;
    axe 0 serious/critical on every page. *Owner: web-ux + web-qa.*

## Constraints carried from the brief

- Prod + a clearly-named **`QA – …`** throwaway business only; **never** touch
  the owner's real data; list everything created; delete or clearly mark at end.
- No secrets in bundle/git/logs/screenshots (only `VITE_*` public values).
- No fake data, no simulated features, no overstated marketing claims.
- Branch `feat/web-production-ready` → single PR into `development`.

## Open prerequisites before full DoD is reachable

- A **QA test account + business** on prod (to be created, clearly named `QA –`).
- Confirmation of the backend branch actually serving prod (`api.raqmio.com`)
  vs. the `feat/backend-production-ready` contract.
- Live-browser verification tooling (Playwright) — does not yet exist.
