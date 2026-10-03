# Raqimo Web — QA Report (web-qa)

Owner: web-qa sub-agent. Branch: `worktree-agent-ade546f8188e9ecd8`
(rebased onto `feat/web-production-ready` @ `df26da3`). Date: 2026-10-03.

This report is the source of truth for what was actually run vs. blocked. Nothing
below is reported as passing without real output.

---

## 1. Headline status

| Task | Status |
|---|---|
| Q-1 Create `QA –` account + seed data on prod | **BLOCKED** — email confirmation + no creds (see §5) |
| Q-2 Scaffold Playwright + Vitest + TL + axe | **DONE** (ran real output) |
| Q-3 Unit tests (formatters, API errors, totals parity) | **DONE — 43/43 passing** |
| Q-4 e2e for every flow + number parity | **SCAFFOLDED**; unauth specs run green; authed specs ready, gated on Q-1 |
| Q-5 axe + Lighthouse + screenshots | axe on public pages **DONE**; app-page axe/Lighthouse/screenshots **BLOCKED** on Q-1 |
| Q-6 CI workflow | **DONE** (`.github/workflows/web-ci.yml`) |

---

## 2. What actually ran (real output)

### Unit (Vitest + jsdom) — `npx vitest run`
```
Test Files  3 passed (3)
     Tests  43 passed (43)
```
- `test/unit/formatters.test.ts` (24) — formatCurrency EN/AR, formatDate,
  getStatusBadge (all 6 backend statuses), waPhone, generateWhatsAppLink,
  PAYMENT_METHOD_LABELS, CSV formula-injection neutralisation + filename,
  businessToday.
- `test/unit/api-client.test.ts` (10) — `send`/`authedRequest`/`request` error
  mapping: string vs array message, 5xx body suppression → friendly fallback,
  403/404 fallback text, `code` passthrough, offline → network fallback,
  `x-business-id` + bearer headers, `{data,pagination}` unwrap. Exercises the
  private `fallbackMessage` through the public surface.
- `test/unit/invoice-totals.test.ts` (9) — client draft preview
  (CreateInvoiceTab.tsx:23,65–70) pinned to an independent implementation of
  **METRICS.md §1** (total = net-of-discount + VAT on the discounted base),
  incl. discount-before-VAT, >100% VAT clamp, rounding parity.

### e2e (Playwright, real Chromium) — against a live `npm run dev` on :3000
`npx playwright test auth.spec.ts public-invoice.spec.ts`
```
12 passed  (auth screen × en/ar × desktop/mobile)
 8 skipped (public-invoice — needs E2E_PUBLIC_INVOICE_TOKEN)
```
`npx playwright test a11y.spec.ts`
```
 4 passed  (axe on /auth × en/ar × desktop/mobile — 0 serious/critical)
40 skipped (app pages — need the QA session)
```
`npx playwright test --list` → **120 tests** (30 × 4 projects).

### Typecheck + build
- `npx tsc --noEmit` → **clean** (whole project incl. test/ + e2e/ + configs).
- `npx vite build` → **built in ~1.6s, exit 0**.

Chromium was installed via `npx playwright install chromium` (headless shell,
94 MiB) — real browser, not simulated.

---

## 3. Dependencies + scripts for the lead to merge into package.json

`package.json` is **web-platform's** file. I added these to my worktree to get
things running; that package.json diff is **to be reconciled by the lead** —
please merge the following into web-platform's package.json rather than taking
my copy wholesale.

### devDependencies (exact versions installed + verified)
```jsonc
"@axe-core/playwright": "^4.13.0",
"@playwright/test": "^1.63.0",
"@testing-library/jest-dom": "^6.9.1",
"@testing-library/react": "^16.3.3",
"@testing-library/user-event": "^14.6.7",
"@vitest/coverage-v8": "^2.1.9",
"jsdom": "^25.0.1",
"vitest": "^2.1.9"
```

### scripts (CI references `test:unit` and `test:e2e`)
```jsonc
"test": "vitest run",
"test:unit": "vitest run",
"test:unit:watch": "vitest",
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui"
```

Config lives in `vitest.config.ts` + `playwright.config.ts` (kept as separate
root files so this worktree never fights web-platform over `vite.config.ts`).
The Vitest config intentionally omits the vite react/tailwind plugins (the unit
suite is pure TS; importing the plugin pulled in a second vite copy that broke
`tsc`). Add `@vitejs/plugin-react` back there only when `.tsx` component tests land.

---

## 4. Credentials handling (no secrets in git)

- Test creds are read **only** from env: `E2E_EMAIL`, `E2E_PASSWORD`,
  `E2E_BASE_URL`, `E2E_PUBLIC_INVOICE_TOKEN`. None are committed.
- `e2e/global-setup.ts` signs in through the real `/auth` flow and writes the
  session to `e2e/.auth/state.json` (git-ignored via `e2e/.gitignore`).
- When creds are absent it writes an `unauthenticated` marker and **every
  authenticated spec skips** — so the suite can never report a false pass.
- For the local e2e run I created a git-ignored `.env` holding **placeholder**
  Supabase values only (no real keys). `.env` is already in `.gitignore`.
- In CI, creds come from GitHub repo secrets (`secrets.E2E_EMAIL`, etc.).

---

## 5. BLOCKER: QA account creation on prod (Q-1) — STOPPED as instructed

I could not create the `QA –` account headlessly, and per the owner's decision I
stopped rather than guess.

**Why:** Raqimo sign-up uses Supabase email confirmation. `AuthScreen.tsx`
(~lines 110–116) explicitly handles the "email confirmation enabled, no session
returned" path, and `docs/auth-email-templates/confirm-signup.html` exists — so
a new account lands unconfirmed with no session, and I cannot receive the
confirmation email in this environment. Additionally, **no** `E2E_EMAIL` /
`E2E_PASSWORD` were provided in the environment, and the repo ships only
placeholder Supabase config, so I also cannot sign in as an existing QA user.

**Nothing was created or written on prod.** No `QA –` business, customers,
invoices, payments, or expenses exist from this run.

**Cleanup list: EMPTY** (nothing to delete).

**What I need from the owner to unblock Q-1/Q-4/Q-5 numbers:**
1. A confirmed `QA –` throwaway account on prod `api.raqmio.com`, OR email
   confirmation disabled for a QA email so I can complete sign-up headlessly.
2. Its creds delivered as env vars (`E2E_EMAIL`, `E2E_PASSWORD`) — not in git.
3. The prod Supabase `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` for a
   local/preview run (public RLS key, safe to ship in the bundle).
4. (Optional) one shared-invoice token as `E2E_PUBLIC_INVOICE_TOKEN` for the
   `/i/:token` spec.

Once provided, the authed specs (dashboard, invoices, screens, number-parity,
app-page axe) and the seeding plan below run without code changes.

### Seeding plan (ready to execute when unblocked)
A known, predictable set so Home/Reports are deterministic (all `QA –` named):
- 1 customer `QA – Test Customer`.
- Invoice A: 1 × 1500 @ 14% VAT → subtotal 1500, VAT 210, **total 1710**; send; record full payment → `paid`.
- Invoice B: 1 × 1000 @ 14% VAT, discount 100 → VAT 126, **total 1026**; send; record partial 500 → `partial`.
- Invoice C: 1 × 2000 @ 0% VAT → **total 2000**; send; leave open, backdate due → `overdue`.
- Expense: `QA – Rent` 3000, with a receipt upload.
Then assert Home equals backend `GET /reports/home` (collected/outstanding/
collection_rate), per `number-parity.spec.ts`.

---

## 6. SKIPPED / not run (environment limits — honest)

- **Lighthouse (Home / Invoices / public invoice, Perf ≥85 / A11y ≥95 / BP ≥95):**
  NOT RUN. Needs a deployed/preview URL and the authed account; no headless
  Lighthouse was executed. No numbers fabricated. Recommend running
  `lhci autorun` against the Vercel preview in a follow-up CI job once Q-1 lands.
- **Screenshots → `docs/screens/` (EN/AR × light/dark × desktop/mobile):** NOT
  captured. `e2e/screens.spec.ts` writes them for the dark theme per project when
  run with a session; a light-theme pass needs the theme toggled to `light` (the
  fixture pins dark today). Blocked on Q-1.
- **App-page axe (Home/Invoices/etc.):** written in `a11y.spec.ts`, currently
  skipping (no session). Only the public `/auth` axe pass actually ran (green).

---

## 7. Files owned by web-qa in this branch

```
vitest.config.ts
playwright.config.ts
test/setup.ts
test/unit/{formatters,api-client,invoice-totals}.test.ts
e2e/{fixtures,global-setup}.ts
e2e/{auth,public-invoice,dashboard,invoices,screens,number-parity,a11y}.spec.ts
e2e/{.gitignore,README.md}
.github/workflows/web-ci.yml
docs/QA_REPORT.md
```

### Flagged for the lead to reconcile (NOT web-qa's files)
- `package.json` / `package-lock.json` — the test devDependencies + scripts in §3
  (merge into web-platform's copy).
