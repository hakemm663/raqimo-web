# Raqimo Web — e2e (Playwright)

Owned by web-qa. Matrix: **EN + AR × desktop 1440 + mobile 390** (4 projects).

## Run

```bash
# 1. Install the browser once
npx playwright install chromium

# 2a. Against an already-running app (default http://localhost:3000)
E2E_BASE_URL=http://localhost:3000 npx playwright test

# 2b. Let Playwright boot the dev server (needs a working .env)
E2E_START_SERVER=1 npx playwright test
```

## Credentials (never committed)

Authenticated specs sign in through the real `/auth` flow in `global-setup.ts`,
using env vars only:

| Var | Purpose |
|---|---|
| `E2E_EMAIL` / `E2E_PASSWORD` | the throwaway **`QA –`** account |
| `E2E_BASE_URL` | app under test (default `http://localhost:3000`) |
| `E2E_PUBLIC_INVOICE_TOKEN` | a shared-invoice token for `/i/:token` |
| `E2E_START_SERVER=1` | boot `npm run dev` from Playwright |

When `E2E_EMAIL`/`E2E_PASSWORD` are absent, `global-setup` writes an
`unauthenticated` marker and every authenticated spec **skips** — the suite
never reports a false pass.

## Layout

- `fixtures.ts` — per-project language/theme, `requireAuth()`, `NAV` labels.
- `global-setup.ts` — sign-in + `storageState`.
- `auth.spec.ts`, `public-invoice.spec.ts` — run without a session.
- `dashboard / invoices / screens / number-parity / a11y` — need the QA session.
- Screenshots land in `docs/screens/`.
