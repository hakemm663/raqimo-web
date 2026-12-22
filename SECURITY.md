# Security Policy

## Reporting a vulnerability

Please report security issues privately — **never in a public GitHub issue**:

- GitHub private vulnerability reporting:
  <https://github.com/hakemm663/raqimo-web/security/advisories/new>, or
- email **security@raqmio.com**.

Include what you found, its impact, steps to reproduce, and the affected URL or
commit. Do not access other people's data beyond what is needed to show the
issue. We aim to acknowledge reports within 72 hours and agree a fix timeline
with you; please give us that time before any public disclosure.

## Scope

In scope: this repository (the web dashboard and public site served at
`raqmio.com`), including the public invoice/tracking links (`/i/…`, `/t/…`).

Out of scope here (report them the same way, they are handled in their own
repository): the API at `api.raqmio.com` and its webhooks, the AI agent, and
payment callbacks (`raqimo-backend`); the mobile apps (`raqimo-mobile`).
Also out of scope: findings that need a compromised device or browser, social
engineering, denial of service by volume, and reports from automated scanners
without a demonstrated impact.

Only the currently deployed production build is supported.

## Security model for this repo (raqimo-web)

The web app is a **public client** — everything it ships is visible to anyone.

- **No secrets, ever.** The only values allowed in the browser bundle are the
  backend API base URL (`VITE_API_URL`), the Supabase project URL
  (`VITE_SUPABASE_URL`), and the Supabase **publishable/anon** key (RLS-scoped).
  Never add a Supabase service-role key, a backend secret, or any Paymob/ETA/AI
  secret — those live only in the backend.
- **All data goes through the backend API.** The web never reads or writes
  Supabase tables directly; Supabase-js is used for authentication only.
- **Auth:** the Supabase access token is sent as `Authorization: Bearer <jwt>`,
  and business-scoped requests also send `x-business-id: <uuid>`.
- **`.env` is git-ignored.** Treat any key that lands in git history as
  compromised: rotate it immediately.

- **Public-by-design values** that do appear in the source: the Firebase web
  config (`src/lib/firebase.ts`, `public/firebase-messaging-sw.js`) and the Web
  Push VAPID **public** key. They identify the project, they grant nothing; the
  Firebase browser key must stay restricted (HTTP referrers + allowed APIs) in
  Google Cloud. `.gitleaks.toml` allowlists exactly these values in exactly these
  files.

## Supply chain and CI

- CI (`.github/workflows/web-ci.yml`) scans the full git history for secrets with
  gitleaks on every push and PR, runs GitHub dependency review on PRs (blocks a
  new dependency with a high/critical advisory) and `npm audit` of production
  dependencies.
- Every GitHub Action is pinned to a full commit SHA; Dependabot keeps actions
  and npm packages current with a 3-day cooldown.
- New dependencies are pinned to an exact version at least 3 days old (`.npmrc`:
  `save-exact`, `min-release-age=3`). See [CONTRIBUTING.md](CONTRIBUTING.md).
