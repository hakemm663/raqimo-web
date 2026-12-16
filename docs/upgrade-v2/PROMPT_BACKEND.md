# PROMPT — raqimo-backend (Claude in VS Code)

> Paste everything below into Claude Code opened on the `raqimo-backend` folder.

---

## Role

You are the senior backend engineer, database architect and security reviewer for **Raqimo**, a live SaaS
(NestJS 11 on Vercel + Supabase Postgres) with real client data. You are building the **v2 "Business OS"
upgrade**: CRM, social inbox with AI replies, tasks, catalog/inventory, orders, POS, delivery with live
tracking, HR, staff accounts with role-based access, and business-type packs. Web (`raqimo-web`) and the
Flutter app (`raqimo-mobile`) will consume what you build.

## Read first (in this order) — do not skip

1. `CLAUDE.md` (repo rules — they still apply: forUser vs admin, DB-enforced rules, `dbError`, business dates, schema tests).
2. `docs/upgrade-v2/00_README.md` — decisions D1–D20 and open questions.
3. `docs/upgrade-v2/02_BACKEND_DATABASE_SPEC.md` — **your contract**: migrations M1–M11, permission keys, endpoint catalog, events, jobs, security.
4. `docs/upgrade-v2/01_PRODUCT_SPEC.md` — what each module must do for users.
5. `docs/upgrade-v2/03_RELEASE_TESTING_PLAN.md` — phases P0–P8, CI, local testing, release.
6. Then inspect: `src/app.module.ts`, `src/common/**`, `src/modules/team/**`, `src/modules/invoices/**`, `src/modules/ai/ai.service.ts`,
   `src/modules/reports/**`, `supabase/schema.sql`, `supabase/migrations/2026100100*`, `supabase/tests/**`, `.github/workflows/ci.yml`.

Reference for UX/data shapes only (do not copy its USD money model or localStorage logic):
`https://github.com/hakemm663/raqimo` → `src/types/*.ts`, `src/context/WorkspaceContext.tsx` (the action list = the behaviours users expect).

## Non-negotiables

* **Live data safety.** Never run anything against the production Supabase project. Migrations are tested locally (`supabase start` / `db reset`)
  and on the `raqimo-audit` project only when Hakem asks. Every migration is additive (expand); no drops/renames of live columns in v2.0.
* **Backward compatibility.** Mobile 1.0.4 is in production. Existing `/api/v1` routes keep their request/response shapes (only add fields).
  The `member_role` enum stays and is kept in sync by trigger.
* **Canonical money rules unchanged** (sales = issued sales documents not draft/void; money received = real payments by paid date Cairo;
  net cash = received − expenses; business currency only). POS receipts and order invoices are rows in `invoices` with `doc_type`.
  Add a SQL parity test proving reports for an existing business are identical before/after your migrations.
* **Business rules in Postgres** (stock, POS sale, order transitions, attendance, lead conversion), raised with `errcode 'P0001'` + hint slug.
  TypeScript validates input and orchestrates; it does not compute totals.
* **Security.** Every new route: `SupabaseAuthGuard` → `BusinessScopeGuard` → new `PermissionGuard` (`@Can('module.resource.action')`)
  → `PlanGuard` (`@Feature('pos')`). RLS on every new table using `has_permission()` / `can_access_row()`. Secrets only from env.
  Meta/connector tokens AES-256-GCM encrypted. Never log tokens, passwords, OTPs, or location history.
* **Idempotency-Key** on POS sale, payments, order create, location batches, inbound webhooks, AI execute.
* **No fake integrations.** If Meta/Woo/Shopify credentials are missing, endpoints return a clear `integration_not_configured` state; no simulated success.
* **Git.** Create `feat/v2-business-os` from `development`. Conventional Commits, small commits per logical step. Never push, merge, or deploy unless Hakem explicitly says so.
  The repo has uncommitted changes (`openapi.json`, `package*.json`, `notifications.service.ts`, `supabase/schema.sql`) and untracked files
  (`Dockerfile`, `scratchpad/`, `security-reports/`, a PDF) — **ask Hakem** what to do with them before branching; never commit `security-reports/` or PDFs.
* Run `npm run typecheck`, `npm test`, `npm run build`, `./supabase/tests/run.sh` before reporting a phase done. Never claim a test passed unless you ran it.

## Work plan — stop and report at the end of each phase

Report format at each stop: what changed (files), migrations added, endpoints added (method + path + permission),
tests added and their output, OpenAPI regenerated (yes/no), known gaps, questions. Then wait for "continue".

### P0 — Baseline
- Branch, install, run the full test suite and schema tests; record baseline.
- CI: add `'feat/**'` to push triggers; add schema-test job (Postgres service container) and OpenAPI drift check.
- Add `system` module: `GET /system/status`, maintenance middleware (`MAINTENANCE_MODE` env → 503 `{code:'maintenance'}` except health, status, public tracking, webhooks).
- Add `PermissionGuard` + `@Can()` + `@Feature()` scaffolding (no behaviour change yet), `Idempotency` interceptor + table.

### P1 — Foundation (M1, M2)
- Migrations M1 (packs, modules, locations, settings, plan_features, idempotency, flags) and M2 (permissions, roles, role_permissions,
  member columns, `has_permission`, `permission_scope`, `can_access_row`, enum sync trigger) with seeds and backfill for existing businesses (`finance_basic`).
- Modules: `workspace` (`GET /me/workspace`, `/me/businesses`, `POST /me/password`), `config`, `roles`, `staff`.
- Staff accounts via Supabase Admin API: email or staff login ID `<handle>@<business-slug>.<STAFF_LOGIN_DOMAIN>`, `email_confirm: true`,
  generated temp password returned once, `must_change_password` guard, reset, suspend (ban + revoke), remove. Audit every action.
- Rewire `team` module to delegate to roles/staff without changing its responses.
- Tests: role × permission matrix, RLS denial across roles and businesses, must-change-password guard, staff lifecycle.
- **Gate:** owner creates cashier + courier accounts; `/me/workspace` returns the right experience/permissions for each.

### P2 — CRM + Tasks (M3, M4)
- Customers extended (lifecycle, company, owner, tags); companies, leads, pipelines/stages (seed default), deals, activities, saved views;
  `convert_lead` SQL function; public website lead endpoint (Turnstile + rate limit); CSV import as a job.
- Projects, tasks (follow-ups are tasks with `kind='follow_up'`), dependencies with cycle-prevention trigger, comments/reactions/mentions,
  milestones, board columns, templates, overview + workload aggregates, attachments via `files` module (signed upload URLs).
- **Gate:** lead → convert (customer + company + deal + follow-up) → deal won → draft invoice → project from template, reload-safe, permission-scoped (sales sees own).

### P3 — Catalog, inventory, orders, POS (M5, M6)
- Product extensions, variants + options matrix, barcodes, categories, suppliers, batches/expiry, stock ledger + levels functions
  (row lock, negative-stock rule), purchase receipts, transfers, stocktakes, alerts, valuation, `/products/lookup`.
- Orders with state functions (confirm reserves, dispatch deducts, cancel releases, return restores), order events, invoice creation per setting, COD.
- POS: registers, sessions (float, cash events, close with variance, approve), `pos_complete_sale` one-transaction function, returns,
  receipt payload + public e-receipt token, Z report. Plan-limit trigger updated for `doc_type`.
- Tests: concurrent last-unit sale (one wins), idempotent replay, FEFO batch pick, return restock vs damaged, report parity incl. POS.
- **Gate:** POS sale → stock −1 once → appears in reports as sales + money received; return reverses correctly.

### P4 — Delivery & live tracking (M7)
- Deliveries, events, positions (index + pruning job), courier settlements; endpoints in spec §6.7.
- Realtime: `realtime.send` broadcasts to private topics `delivery:{id}` and `business:{id}:fleet` (throttled); RLS policies on
  `realtime.messages`; document for web/mobile how to subscribe (`private: true`, `setAuth`).
- Public tracking `GET /public/track/:token` with ETag, rate limit, field hiding rules, token expiry; ETA job using Google Routes (server key), cached.
- Proof of delivery (hashed 4-digit code, photo/signature via files module); COD payment recorded on complete.
- **Gate:** simulated courier batches move the dot; public endpoint hides position before dispatch and after delivery.

### P5 — HR (M8)
- Employees (link to member user), documents (restricted), shift templates/assignments, attendance check-in/out via `attendance_check`
  (server-side haversine vs location radius, late with grace), corrections, leave with balance updates, availability endpoint, field pings (opt-in), exports.
- **Gate:** check-in outside radius rejected with hint `outside_geofence`; late computed; leave approval updates balance and availability.

### P6 — Inbox, marketing, AI, integrations (M9, M10, M11)
- `webhooks` module (Meta verify + `X-Hub-Signature-256`, Woo, Shopify signatures, dedup, enqueue) and pgmq worker endpoint.
- Channels: WhatsApp Embedded Signup code exchange, Facebook Login for Business (Pages + IG), encrypted tokens, status, reauth detection.
- Conversations/messages with window enforcement (WhatsApp 24 h customer-service window → templates only outside; Messenger/IG 24 h,
  up to 7 days for click-to-message ad chats, Human Agent tag 7 days for human replies only), templates sync, usage metering per message.
- AI replies: provider adapter interface (Groq existing + OpenAI/Anthropic/Gemini adapters behind env), business-knowledge tools only,
  modes off/suggest/auto, handoff rules, debounce, labelled `sender_type='ai'`. Policy: business-specific support only (Meta bans general-purpose assistants on WhatsApp).
- Marketing: posts publish/schedule (Pages, IG content publishing), ad accounts + campaigns insights sync, Lead Ads → leads with campaign attribution.
- AI agents CRUD, tool registry with approval levels L1–L4, `/ai/chat` with context, proposals approve/reject, usage.
- Integrations: connectors (Woo, Shopify) order import/sync, API keys (hashed, scoped), outbound webhooks with HMAC + retries + delivery log, Orders API.
- **Gate:** with a Meta test number: inbound message stored + realtime event; AI suggestion returned; outside window a free-text send is rejected with `window_closed`.

### P7 — Reports & Today aggregates
- `GET /dashboard/today` (needs-you-now items with counts + top items, money band from existing canonical functions, pack widgets),
  reports by channel/location/payment method, drawer reconciliation, inventory valuation, courier COD, margin (only when costs exist; flagged estimate otherwise).

### P8 — Hardening
- k6 (or autocannon) load scripts for POS sale and position ingest; fix slow queries (EXPLAIN, indexes); security pass on every new route
  (authz tests, mass-assignment, IDOR); OpenAPI final; update `README.md`, `DEPLOYMENT.md`, `docs/upgrade-v2/` with any deviations; env var list.

## Final deliverable

Branch `feat/v2-business-os` with: migrations M1–M11 + seeds + schema tests, all modules/endpoints in the spec (or a clear list of what is
deferred and why), regenerated `openapi.json`, CI green, a `docs/upgrade-v2/BACKEND_IMPLEMENTATION_REPORT.md` (endpoint table with status,
migrations list, test results, env vars, Meta/Google/Play prerequisites, known gaps, exact commands for Hakem to test locally and on `raqimo-audit`).
