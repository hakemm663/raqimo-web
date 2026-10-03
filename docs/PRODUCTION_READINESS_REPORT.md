# Raqimo Web — Production Readiness Report

**Branch:** `feat/web-production-ready` → PR into `development`
**Date:** 2026-10-03
**Team:** lead + 3 sub-agents in isolated worktrees (`web-platform`, `web-ux`, `web-qa`).
**Backend target for live tests:** prod `api.raqmio.com` + a throwaway **`QA – Raqimo Web`** business (owner-authorized).

> Honesty note: this is **wave-1 + integration**, verified where verifiable. It
> is **not** a fully green DoD. Section 7 lists exactly what is not done. The PR
> is opened as a **draft**.

---

## 1. What changed and why

Discovery corrected the brief's premise: the app already **ran, built and
typechecked**. The work became hardening + finishing a working app.

**web-platform** (lib/context/types/build/shell)
- Single API transport: `send()` with AbortController 30s timeout + one
  retry/backoff for transient failures (network/timeout/429/5xx) on idempotent
  methods only; `resolveBusinessId`/`ensureBusinessId` no longer use raw `fetch`.
- `tsconfig` **`strict: true`**; mappers typed off `ApiRow` (no `any`), killing
  NaN/undefined at the source.
- `HomeReport` aligned to the **live** `/reports/home`: canonical `invoiced`,
  `net_cash`, `collection_rate: number | null`, `*_change_pct: number | null`
  (+ `revenue`/`net_profit` kept `@deprecated`).
- Bundle perf: firebase + recharts made lazy → **eager JS ~214 KB gzip (<250)**.
- Sign-in cooldown; confetti + CSS gated on `prefers-reduced-motion`; Arabic
  leads with Cairo; `.env.local` + `dev:web` documented.

**web-ux** (components)
- **The metric bug fixed (item 3):** Home/Reports now read canonical fields via
  a shared `homeMetrics` accessor; `collection_rate` renders **"—"** when null
  (was `Math.round(null)` → `0%`); change chips hide on null (never `+0.0%`).
- Reads the `*_change_pct` delta fields (the live wire names).
- Dialog a11y (role/aria-modal/labelled/Esc/backdrop) on modals; invoice
  activity collapses repeat events ("N times · last …"); reduced-motion in the
  receipt viewer.

**web-qa** (tests/CI)
- Vitest unit suite (formatters, API error mapping, totals-vs-METRICS parity);
  Playwright scaffold (EN/AR × desktop-1440/mobile-390 = 4 projects, 120 tests);
  axe integration; CI workflow (lint, typecheck, unit, build, e2e).

**lead** — grounded audit + plan; routed the cross-domain metric fix with exact
lines; provisioned + verified the QA account; integrated all three branches;
ran the live suite; this report.

## 2. Bug table

| Found | Root cause | Fix | Test / evidence |
|---|---|---|---|
| Home `collection_rate` could render **`0%`** for "no data" | `collection_rate: number` + `Math.round(home.collection_rate)`; backend sends **`null`** when no invoices issued | nullable type + `homeCollectionRateLabel()` → "—" | **Live:** QA business `/reports/home` returns `collection_rate: null`; e2e dashboard asserts non-broken tiles ✓ |
| Deprecated metric names (`revenue`/`net_profit`) | pre-canonical `HomeReport` | canonical `invoiced`/`net_cash` (+ `@deprecated` aliases) | `tsc` strict ✓; number-parity e2e ✓ |
| Change chips risked `+0.0%` for null delta | delta rendered unconditionally | hide/"—" on null; read `*_change_pct` | unit + build ✓ |
| No single error/retry/timeout policy | `resolveBusinessId`/`ensureBusinessId` raw `fetch` | routed through `send()` | unit: API error mapping 10/10 ✓ |
| No request timeout | — | AbortController 30s | code + unit ✓ |
| Eager bundle carried recharts/firebase | explicit `manualChunks` + eager imports | lazy | build: eager ~214 KB gz ✓ |

## 3. Test results

- **Unit (Vitest): 43/43 PASS** (formatters 24, API error mapping 10, totals
  parity 9). *Note: suite currently runs slow (~15 min) — the API retry test
  hits real backoff delays; needs fake timers before CI (logged §7).*
- **Typecheck (strict `tsc --noEmit`): 0 errors.**
- **Build (`npm run build`): exit 0** (Vite + prerender 18 pages + server bundle).
- **e2e (live, prod + QA business, en-desktop):**
  - number-parity: **PASS** (Home == backend `/reports/home`).
  - dashboard "renders KPI tiles with real, non-broken values": **PASS**.
  - auth + public-invoice (earlier run): 12 PASS; axe on `/auth`: **0 serious/critical**.
- **axe on authenticated app pages: 20 FAIL (EN+AR)** — see §7. All failures are
  **one systematic cause: `color-contrast` (serious)** — muted gray text
  (`#535353`, `#6c6c6c` on `#0a0a0a`) at 2.57–3.77:1 vs required 4.5:1.
- **Lighthouse: NOT RUN** (needs stable preview URL + session) — not faked.

## 4. Screenshot gallery

`docs/screens/` — **14 real screenshots**, 7 screens (ai, customers, expenses,
notifications, products, reports, settings) × **EN + AR**, desktop, dark theme,
captured live against prod as the QA business. **Deferred:** home/invoices
captures, light theme, mobile viewport (see §7).

## 5. Exact local run steps

```bash
git clone https://github.com/hakemm663/raqimo-web.git && cd raqimo-web
git checkout feat/web-production-ready
cp .env.example .env.local        # fill VITE_API_URL + Supabase public values
npm ci
npm run dev                       # http://localhost:3000  (Express + Vite)
#   or: npm run dev:web            # plain Vite
npm run build                     # vite build + prerender + server bundle
npm run test:unit                 # Vitest
# e2e (needs a QA account; creds via env, never committed):
E2E_EMAIL=… E2E_PASSWORD=… npx playwright test --project=en-desktop
```

Verified: clean clone + `npm ci` + `npm run build` is green using only
`.env.example` values.

## 6. Backend requests still open (`docs/BACKEND_REQUESTS.md`)

1. Publish an `openapi.json` matching the live `/reports/home` (nullable
   `collection_rate`/`*_change_pct`; document both canonical + alias names).
2. `GET /me` 404s live — a profile+businesses endpoint would drop a bootstrap hop.
3. Public-invoice pay: `PublicInvoiceView` is optimistic-only — need
   `POST /public/invoices/:token/pay` or confirm out of scope.
4. Realtime channel for invoice events/notifications (FCM payload vs. polling).

## 7. Not done / risks (honest)

- **a11y axe NOT passing on app pages** — systematic `color-contrast` on dark-
  theme muted text. One-root-cause fix (bump muted foreground tokens) but needs
  visual review + re-verify across 10 screens × 2 langs. **Top follow-up.**
- **U-1 i18n dictionary: deferred.** web-ux's i18n pass stalled mid-migration;
  only "app chrome" was migrated and was **not** integrated. The app remains
  bilingual via consistent inline `isAr ? ar : en` (functional, not refactored).
- **P-4: AppContext (1,186 lines) not split** — deferred (high merge risk during
  parallel work); `any` removed and types hardened in place instead.
- **P-5 realtime not implemented** — CLAUDE.md mandates Supabase = auth-only;
  needs a backend decision (request #4).
- **Live CSP "0 violations" not browser-verified**; Lighthouse not run;
  full e2e matrix (authed flows × 4 projects), seeded number-parity, light-theme
  + mobile screenshots: **scaffolded/ready, not fully executed**.
- **Slow unit suite (~15 min)** — add fake timers to the API retry test.
- **QA data on prod:** account `raqimo.web.qa@gmail.com`, business
  **"QA – Raqimo Web"** (`7031393b-e9f7-4512-9d3e-35ba4f8f9cd9`). No invoices/
  expenses were seeded (business is empty). Delete the user to clean up.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
