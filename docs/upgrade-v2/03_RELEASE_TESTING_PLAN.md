# 03 — Raqimo v2 Release, Testing & Rollout Plan

## 1. Branches

| Repo | v2 branch | Base | Merge path |
|---|---|---|---|
| raqimo-backend | `feat/v2-business-os` | `development` | → `development` (PR, CI green, audit DB verified) → `main` (prod) |
| raqimo-web | `feat/UI-motion-glassy` (existing; first commit the 22-file WIP checkpoint) | `development` | → `development` → `main` |
| raqimo-mobile | `feat/v2-business-os` | `development` | → `development` → `main` → Play internal → closed → production staged rollout |

Agents never push to `development`/`main`, never merge, never deploy, never run migrations on production.
Pushing the feature branch to GitHub is done by Hakem (or by the agent only when Hakem says so).

## 2. Phases (same numbering in all three prompts)

| Phase | Backend | Web | Mobile | Exit gate |
|---|---|---|---|---|
| P0 | Branch, baseline tests green, CI triggers | Commit WIP, router + query + shadcn foundation, design tokens, CI Node 24 | Branch, dependency plan, theme v2 tokens, maintenance screen | All CI green on branch |
| P1 Foundation | M1, M2: config, packs, locations, RBAC, staff accounts, `/me/workspace`, `/system/status` | Shells by experience, nav from manifest, onboarding business type, staff management UI, maintenance page | Workspace bootstrap, role-based home routing, must-change-password, staff login | Owner creates a cashier + courier; each signs in and sees only their shell (web + mobile) |
| P2 CRM + Tasks | M3, M4 + endpoints | CRM + Tasks pages (port demo UX to real API) | Leads/follow-ups, my tasks | Lead → convert → deal won → invoice draft → project, all persisted, reload-safe |
| P3 Catalog/Inventory/Orders/POS | M5, M6 | Catalog, inventory, orders, POS screen + receipts | Stock lookup/scan, receive, stocktake, orders | POS sale reduces stock once, appears in reports; return restores; Z-report balances |
| P4 Delivery | M7 + realtime + public tracking | Dispatch, fleet map, public `/t/:token` page | Courier app: verify → start trip → live → proof; owner live map | Live dot moves on owner map and customer page; tracking stops at delivered |
| P5 HR | M8 | Employees, shifts, attendance, leave, roles matrix | Check-in/out geofence, leave, approvals | Check-in rejected outside radius; late computed; leave approval updates balance |
| P6 Inbox + Marketing + AI | M9, M10 (+ Meta app in dev mode with test numbers) | Inbox, templates, AI settings, marketing, automations, AI assistant v2 | Inbox + push, AI chat context | WhatsApp test number: inbound → AI suggestion → human send; outside window only templates |
| P7 Docs + Landing + Dashboard polish | Reports for new doc types, Today aggregates | Today dashboard, Reports redesign, Raqimo Docs, landing rebuild | Today home, premium polish pass | Lighthouse/axe gates; numbers match backend |
| P8 Hardening | Load test POS + positions, security review | Full e2e, RTL/theme/responsive matrix | Release builds, store declarations | Release checklist §6 all ticked |

## 3. Local testing setup

1. **Database**: `supabase start` (local Docker) and `supabase db reset` applies all migrations + seeds; or push to the
   `raqimo-audit` project with `push-to-audit.sh` (never prod). Schema tests: `./supabase/tests/run.sh`.
2. **Backend**: `.env.local` → local Supabase (or audit) keys; `npm run start:dev` on :3001; Swagger at `/api/docs`.
3. **Web**: `.env.local` `VITE_API_URL=http://localhost:3001/api/v1`, local Supabase URL/key; add `http://localhost:3000` to backend CORS for dev only.
4. **Mobile**: `dart_defines.dev.json` → `API_BASE_URL=http://<mac-LAN-IP>:3001/api/v1` (Android emulator: `10.0.2.2`);
   test location with emulator routes (Android Studio GPX / Xcode simulated location "City Run/Freeway Drive").
5. **Seed accounts** (local/audit only, created by a seed script, never committed passwords): owner (retail_clothing pack),
   cashier, courier, warehouse, sales, hr_manager, employee; owner (online_store); owner (pharmacy); owner (freelancer).
6. **Meta**: a Meta developer app in Development mode + WhatsApp test phone number; webhooks via a tunnel
   (`cloudflared` / ngrok) to local backend.

## 4. CI changes (do in P0)

* **web-ci.yml**: `on.push.branches: [development, 'feat/**']`, `pull_request: [development, main]`; Node **24**; keep lint → unit → build → e2e smoke + axe.
  Add a job that runs Playwright authed flows against a backend preview **only** when `E2E_*` secrets exist.
* **backend ci.yml**: add `'feat/**'` to push; jobs: typecheck, jest, build, **schema tests with a Postgres service
  container** (`run.sh`), OpenAPI drift check (`npm run openapi` then `git diff --exit-code openapi.json`).
* **mobile ci.yml**: `flutter analyze`, `flutter test`, build `apk --debug` on `feat/**`; release builds stay in `distribute.yml` (manual).
* Optional: a GitHub Actions job (manual dispatch) that pushes migrations to `raqimo-audit` with `SUPABASE_ACCESS_TOKEN` + audit DB password secrets.

## 5. Test matrix (what must pass before PR → development)

| Area | Automated | Manual |
|---|---|---|
| Permissions | Jest: guard + `has_permission` per role × key; SQL tests: RLS denies cross-role and cross-business reads | Each seeded role signs in on web + mobile |
| Money parity | SQL test: report outputs for a copied business identical before/after v2 migrations | Compare Today vs Reports vs invoice list |
| Stock | SQL tests: concurrent POS sales on last unit → one succeeds; idempotent replay; return restock; transfer | Scanner at POS |
| POS | Unit: totals/change/split; e2e: open → sell (cash/card/split) → return → close → Z report | Print 80 mm + 58 mm on a real printer |
| Delivery | Unit: position acceptance rules; e2e: assign → start → positions → complete; public page hides data correctly | Real drive with a phone 15 min, battery drain noted |
| HR | Unit: haversine + late calc; SQL: one attendance per day | Check-in inside/outside radius |
| Inbox | Unit: window rules, template-only outside window, signature verify, dedup | WhatsApp test number round trip |
| AI | Unit: tools respect permissions; proposals never auto-execute L3 | Ask "how much am I owed", "draft order for 2 shirts" |
| UI | Vitest components; Playwright: EN/AR, light/dark, 1440/1024/768/390; axe 0 serious | Visual review vs demo |
| Mobile | flutter_test (cubits, repos), golden tests for key screens, integration_test for courier flow | Android 14/15 + iOS 17/18 devices |

## 6. Release checklist (production)

- [ ] Supabase prod on Pro (PITR on) and a fresh backup taken
- [ ] Migrations verified on `raqimo-audit` with a recent prod data copy (anonymised) + parity test green
- [ ] Env vars set in Vercel (backend + web), secrets rotated if they appeared anywhere public
- [ ] Meta: Business Verification, App Review approved for the requested permissions, Tech Provider/Embedded Signup live (or Inbox ships with "pending approval" state)
- [ ] Google Maps keys restricted (Android package + SHA-1, iOS bundle id, web referrer, server IP-less key with API restrictions)
- [ ] Play Console: foreground service type `location` declaration with demo video; background location declaration only if field pings shipped; Data safety form updated (precise location, purpose); store listing updated
- [ ] App Store: `NSLocationWhenInUseUsageDescription` + `NSLocationAlwaysAndWhenInUseUsageDescription` (EN/AR), `UIBackgroundModes: location`, review notes with courier demo account
- [ ] Docs published for every shipped module; marketing copy rules respected
- [ ] Rollback plan rehearsed (below)

## 7. Cutover with maintenance mode

Because migrations are additive (D2), downtime is not strictly required. Use maintenance mode for a calm cutover:

1. T-48h: in-app banner (web + mobile 2.x) "Raqimo upgrade on <date>, 01:00–03:00 Cairo time".
2. T0: set `MAINTENANCE_MODE=true` (Vercel env or Edge Config) on **web app routes** (`/app/*`; landing + docs + `/t/*` stay up) and **backend** (all routes except `/health`, `/system/status`, `/public/track/*`, webhooks — webhooks are queued, not dropped).
   Web shows the branded "Raqimo is upgrading — your data is safe, back by 03:00" page (EN/AR). Mobile 2.x shows the same screen from `code: maintenance`; mobile 1.0.4 shows its generic error (acceptable for 2 h; that's why the mobile update with maintenance handling ships first).
3. Take backup → `supabase db push` (prod) → deploy backend → smoke tests (`/health`, workspace, a report parity check on 3 real businesses) → deploy web → smoke.
4. Turn maintenance off. Monitor logs/Sentry-equivalent for 2 h.
5. Mobile 2.0 → Play staged rollout 10% → 50% → 100% over a week.

## 8. Rollback

* Web/backend: Vercel "promote previous deployment" (instant). Additive migrations don't need reverting; old code ignores new tables/columns.
* If a migration itself fails mid-way: migrations are wrapped in a transaction; fix forward on audit, re-run.
* Data bug after go-live: feature-flag the module off for affected businesses (`business_modules`), fix, re-enable.
