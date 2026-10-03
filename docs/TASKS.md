# Raqimo Web — Production Readiness Task Plan

Lead-owned plan. Derived from `docs/AUDIT.md`. Each teammate works in an
**isolated git worktree** off `feat/web-production-ready`; the lead integrates.

## Decisions (from the owner)

- **Backend target:** prod `api.raqmio.com` with a clearly-named **`QA – …`**
  throwaway business. Never write to the owner's real data; list everything
  created; delete or clearly mark `QA –` at the end.
- **Execution:** 3 sub-agents in isolated worktrees; lead integrates + reviews.

## Dependencies / ordering

1. **web-qa** creates the QA account+business first (unblocks number-parity).
2. **web-platform** API-wrapper + types land before deep screen work relies on them.
3. **web-ux** i18n layer lands before mass string migration.
4. Lead integrates each worktree branch, runs `tsc`/`build`, resolves conflicts.

---

## web-platform (owns `src/lib`, `src/context`, `src/hooks`, `src/types.ts`, `src/utils`, `vite.config.ts`, `server.ts`, `package.json`, `vercel.json`, `tsconfig.json`, env files, `src/main.tsx`/`App.tsx` routing)

- P-1. Local-run DX: `.env.example` → `.env.local` support, add `dev:web`
  (plain Vite), README run steps verified from a clean clone.
- P-2. Single API wrapper: one `request()` with AbortController timeout + one
  retry/backoff policy + one error shape; route `resolveBusinessId`/
  `ensureBusinessId` through it. Full pagination helpers.
- P-3. Turn on `strict` TS; fix every error (replace `any` in the `mapApi*`).
- P-4. Split `AppContext` into focused providers/hooks (server state → a query
  layer); stop whole-app re-renders.
- P-5. Auth flows: email, Google, password reset, session-expiry → sign-in,
  account deletion. Realtime: invoice events + notifications.
- P-6. Security/perf: verify CSP in a live browser (0 violations), grep built
  bundle for secrets, initial JS < 250 KB gzip, sign-in cooldown, safe CSV.

## web-ux (owns `src/components`, `src/site`)

- U-1. i18n layer: one typed dictionary (or i18next); migrate inline
  `isAr ? … : …`; no untranslated keys; Arabic number/date format decided once.
- U-2. Design-system pass: spacing/type (Cairo/Plus Jakarta)/color, light+dark,
  focus states, `prefers-reduced-motion`.
- U-3. RTL everywhere: logical properties, mirrored icons; AR screenshots.
- U-4. Per-screen loading/empty/error(retry)/offline states; no blank screens,
  no `undefined`/`NaN`/`Invalid Date`.
- U-5. Invoice activity: localized event labels, collapsed repeat views.
- U-6. a11y WCAG 2.2 AA: dialog focus-trap+Esc, roles, keyboard flows, contrast;
  responsive 360→1920, tap targets ≥44px. Honest marketing (no payment
  collection / no ETA / no "unlimited" Free / no "autonomous").

## web-qa (owns `e2e`, `playwright.config.ts`, `test`, `*.test.ts(x)`, `docs/QA_REPORT.md`, `.github/workflows`)

- Q-1. Create the `QA –` account+business on prod; document creds handling
  (never commit secrets). Seed a known set of invoices/payments/expenses.
- Q-2. Scaffold Playwright (EN+AR × desktop 1440 + mobile 390) + Vitest +
  Testing Library + `@axe-core/playwright`.
- Q-3. Unit tests: formatters, API error mapping, totals-preview = backend formula.
- Q-4. e2e for every flow in the brief; assert Home/Reports == backend
  `/reports/home` for the test business.
- Q-5. axe (0 serious/critical) + Lighthouse (Home/Invoices/public invoice:
  Perf ≥85, A11y ≥95, BP ≥95); screenshots → `docs/screens/` (EN/AR×light/dark×
  desktop/mobile).
- Q-6. CI workflow: lint, typecheck, unit, build, e2e on preview.

## Lead (integration)

Integrate worktree branches, keep `tsc`/`build` green, run cross-review, write
README run steps + final report, open the single PR into `development`.
