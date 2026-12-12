# Raqimo v2 — "Business OS" upgrade: start here

Owner: Hakem · Written: 12 Dec 2026 · Status: **proposed, needs Hakem's sign-off on §4 Open questions**

This folder is the single source of truth for the v2 upgrade. The same folder is copied into
`raqimo-backend/docs/upgrade-v2/`, `raqimo-web/docs/upgrade-v2/` and `raqimo-mobile/docs/upgrade-v2/`.
If you edit it, edit it in all three (or treat the backend copy as canonical).

| File | What it is | Who reads it |
|---|---|---|
| `00_README.md` | Decisions, critical findings, release order, open questions | Everyone, first |
| `01_PRODUCT_SPEC.md` | Business types, roles and their experiences, every module (demo → real), web vs mobile split, dashboard, docs, landing | Product, web, mobile |
| `02_BACKEND_DATABASE_SPEC.md` | Architecture, database schema, RLS/permissions, full endpoint catalog, events/webhooks, security | Backend first, then web + mobile |
| `03_RELEASE_TESTING_PLAN.md` | Branches, CI, local testing, audit DB, maintenance mode, merge and rollback | Everyone |
| `PROMPT_BACKEND.md` | Paste into Claude (VS Code) opened on `raqimo-backend` | Backend |
| `PROMPT_WEB.md` | Paste into Claude (VS Code) opened on `raqimo-web` | Web |
| `PROMPT_MOBILE.md` | Paste into Claude (VS Code) opened on `raqimo-mobile` | Mobile |

**Build order:** backend phase B1 (foundation: workspace, roles, staff accounts, business types) → web and
mobile can start their shells in parallel against it → each later backend phase unlocks the matching
web/mobile phase. The prompts are written so each agent stops at the end of every phase for review.

---

## 1. What was audited (12 Dec 2026)

| Source | State found |
|---|---|
| `raqimo-backend` (`development`, d41d9df) | NestJS 11 on Vercel (dub1), Supabase Postgres with strong RLS + DB-enforced invoice rules, 16 modules (ai, billing, businesses, customers, eta, health, invoices, jobs, me, notifications, payments, products, public, reports, support, team). Roles = enum `owner/admin/accountant/viewer` as a rank ladder. AI = Groq with pending-proposal → confirm flow. 1 daily cron. Uncommitted changes in `openapi.json`, `package*.json`, `notifications.service.ts`, `schema.sql`, plus untracked `Dockerfile`, `scratchpad/`, `security-reports/`, a PDF. |
| `raqimo-web` (`feat/UI-motion-glassy`, == development + **22 uncommitted files**) | Vite 6 + React 19 + Tailwind 4 + Express `server.ts`, tab state (no URL router), one 1,275-line `AppContext`, `src/modernization/` started (CrmPage/TasksPage with empty arrays), prerendered marketing site in `src/site/`, shadcn `components.json` present, Vitest + Playwright + axe. CI runs only on `development` pushes/PRs, Node 20. |
| `raqimo-mobile` (`development`, 1.0.4+5, on Play) | Flutter Clean Architecture, BLoC/Cubit, go_router, get_it, `http`, Supabase auth, FCM, fl_chart. 16 features (finance-only). No maps, no location, no barcode. Brand tokens already match web. |
| `hakemm663/raqimo` (AI Studio demo, public) | Vite + React, 80 files / 29k lines. Everything lives in `WorkspaceContext.tsx` (3,136 lines) + `demoDataService.ts` (2,697 lines) with localStorage. Very good **type models and UX flows** for CRM, Tasks, Social, Ops, HR, Intelligence, Integrations, Docs — these are the reference for v2. Money stored in **USD** and converted on screen. |

## 2. Critical findings (fix before anything else)

1. **🔴 Credential leak in a public repo.** `hakemm663/raqimo/src/lib/api.ts` hardcodes the production Supabase
   URL, a real user email `testprod12@gmail.com` **and its password**, and a production `business_id`, and calls the
   production API. Actions for Hakem today: change that account's password (or delete the account), make the repo
   private, and remove the file from git history (or delete and recreate the repo). The publishable key itself
   is meant to be public; the password is not.
2. **🟠 Web WIP is uncommitted.** `feat/UI-motion-glassy` has 22 modified files and no commits. Commit them as a
   checkpoint (`chore(ui): checkpoint glass WIP before v2`) before any agent starts, or they can be lost.
3. **🟠 CI will not run on your feature branches.** `web-ci.yml` triggers on `development` only; backend `ci.yml`
   on `main/development` pushes + PRs. Add `feat/**` to `push.branches` so you can see green checks before
   opening the PR (see `03_RELEASE_TESTING_PLAN.md`).
4. **🟠 Node 20 in web CI.** Vercel deprecated Node 20 on 1 Oct 2026; backend already uses 24.x. Move web CI +
   `engines` to Node 24.
5. **🟠 The demo's money model must not be ported.** It stores USD and converts with a currency switch. Raqimo's
   canonical rules (business currency only, sales = issued invoices, money received = real payments, net cash =
   received − expenses) stay. Every new money column is in the business currency.
6. **🟡 Demo screens that should not ship to customers as-is:** "AI Providers", "REST API Tester", "Sync Rules",
   "Demo Connected / Verify Demo Sync" badges, "All OS modules synced", fake simulated map grid, fake
   `approved_executed` history, the role simulator (`Select a role below to immediately simulate…`). They become
   either real features (below) or developer/admin-only screens.
7. **🟡 Bugs visible in the demo screenshots** (do not copy): mixed `$` and `EGP` on the same page (Leads/CRM vs
   header), "Hello, QA Engineer" with job title "Founder & Lead Architect", tracking timeline showing *Delayed* and
   *Delivered* at the same minute, check-in at 05:34 counted as on time, net cash in header (574,200) unrelated to
   the ledger cards, Roles matrix "Command Center" with disabled create/edit cells that look broken, a sidebar of
   60+ items with no filtering by role or business type, repeated page subtitle on all four Connections tabs.

## 3. The 20 decisions this spec makes

| # | Decision | Why / trade-off |
|---|---|---|
| D1 | **Additive, backward-compatible API** under `/api/v1`. No breaking change to existing routes. | Mobile 1.0.4 on Play keeps working during and after rollout. |
| D2 | **Expand → migrate → contract** database migrations; contract steps only after mobile 2.x adoption. | Zero data loss on live Supabase; each step tested on `raqimo-audit` first. |
| D3 | **Permission-based RBAC** (`module.resource.action` keys + scope all/team/own) with system role templates and custom roles. The old `member_role` enum stays and is kept in sync. | Needed for cashier/courier/warehouse/etc. Enum kept so old code + RLS helpers keep working. |
| D4 | **Owner-created staff accounts** via Supabase Admin API: email + temporary password, `must_change_password`, owner can reset. Optional **staff login ID** (`ahmed.d@<slug>.staff.raqmio.com`) for staff without email. | Couriers and cashiers often have no email. Resets for login-ID staff are owner-only. |
| D5 | **Business type = a "pack" (template), not hard code.** The pack enables modules, nav, dashboard widgets, default roles, terminology and setup checklist. Owner can toggle modules later. | One codebase serves freelancer → clothing store → pharmacy. |
| D6 | **Experience shells** chosen from the member's role: Owner/Manager workspace, Cashier (POS), Courier (mobile), Warehouse, Sales & Inbox, Accountant, HR, Self-service. Backend returns the shell + permissions in `GET /me/workspace`. | The UI matches each job; the backend still enforces every permission. |
| D7 | **Customers stay the one person record.** CRM "contacts" = `customers` extended (lifecycle stage, company). Leads are a separate pre-customer table and convert into a customer. | No duplicate person records; existing invoices keep working. |
| D8 | **Every sale is a sales document in `invoices`** with `doc_type` (`invoice`, `pos_receipt`, `order_invoice`). Reports keep reading one table. | Canonical numbers don't fork. Plan limits move from "10 invoices" to per-doc-type limits. |
| D9 | **Stock is a ledger** (`stock_movements`) + a materialized balance (`stock_levels`) updated only by Postgres functions in the same transaction as the sale/order. | No negative stock or double deduction; auditable. |
| D10 | **Live courier tracking via Supabase Realtime private Broadcast channels** (RLS on `realtime.messages`), breadcrumbs stored in Postgres. Public customer page polls a backend endpoint every 10 s. | Vercel WebSockets are beta and cut at ~5 min; Supabase Realtime is already in the stack. Explicit, read-only exception to "clients never reach Supabase for data". |
| D11 | **Location policy:** continuous GPS only while a courier has an active trip (Android foreground service type `location` + iOS background mode). HR attendance = geofence check at check-in/out only; optional field-staff pings every 30–60 min during shift, opt-in, off by default. | Battery, Play/App Store review, and Egypt PDPL (Law 151/2020) consent + purpose limitation. |
| D12 | **Social = Meta official APIs only**: WhatsApp Cloud API via Embedded Signup (each business owns its WABA and pays Meta), Messenger + Instagram via Facebook Login for Business. Tokens encrypted at rest. | No grey-market WhatsApp libraries (ban risk). |
| D13 | **Raqimo AI replies to customers only as a business-specific support agent** (catalog, prices, stock, order status, hours, FAQ) with human handoff, confidence threshold, and per-business message metering. | Meta bans general-purpose AI assistants on WhatsApp since 15 Jan 2026; business support bots are allowed. Since 1 Oct 2026 WhatsApp service replies are billed per message. |
| D14 | **AI provider adapter layer** (Groq today; OpenAI/Anthropic/Gemini adapters) managed by Raqimo, not a customer-facing "AI Providers" page. All AI writes stay proposal → approve → execute → audit. | Small business owners shouldn't manage API keys; safety model already exists. |
| D15 | **Ads in v2 = read + attribute**: campaign insights (`ads_read`), Lead Ads ingestion (`leads_retrieval`), and FB/IG post publishing. Creating/editing ads in-app is v2.1. | App Review scope and risk; delivers the "leads from ads → CRM → sale" value first. |
| D16 | **Online stores connect via connectors** (WooCommerce, Shopify) + a public Orders API with API keys and signed outbound webhooks. A hosted Raqimo storefront is out of scope for v2. | Most target stores already have a site. |
| D17 | **Web stays on Vite + React** (no Next.js migration in v2). Add React Router (URL routes), TanStack Query (server state), shadcn/ui + Radix (app), Magic UI-style motion (landing only), recharts, lucide. Marketing + Docs stay prerendered for SEO. | A framework migration now would double the risk; prerendering already gives SEO. Revisit Next.js after v2. |
| D18 | **POS = web first** (cashier screen, HID barcode scanners, 80/58 mm receipt print, cash drawer sessions); offline queue designed now (idempotency keys) and shipped in v2.1. Card payments = external terminal, Raqimo stores only the reference. | No card data in Raqimo (no PCI scope). |
| D19 | **Raqimo Docs** = bilingual MDX/Markdown in `raqimo-web/content/docs`, prerendered at `raqmio.com/docs`, opened in-app from a "?" on each page. | One source for public docs and in-app help, SEO for new leads. |
| D20 | **Maintenance mode** via env/Edge Config flags in web `server.ts` and backend middleware, returning 503 + `code: "maintenance"`; mobile shows a maintenance screen. Ship the mobile handling in the first mobile update. | Clients see "Raqimo is upgrading", not a crash. |

## 4. Open questions for Hakem (defaults apply if you don't answer)

| # | Question | Default if no answer |
|---|---|---|
| Q1 | Staff without email: allow login IDs (`name@slug.staff.raqmio.com`)? | Yes |
| Q2 | Which business types at launch? | Freelancer/personal, service company/agency, tech company, photographer/studio, online store, clothing/retail store, pharmacy, furniture/home store. Restaurant/café = v2.1. |
| Q3 | Pharmacy: track batch + expiry + "prescription required" flag only (no medical content)? | Yes |
| Q4 | Pricing/plans: which modules per plan (POS, Inbox+AI, HR, Delivery tracking)? | Spec ships plan gating as data (`plan_features`); you fill the matrix. |
| Q5 | Maps provider: Google Maps (web JS + Flutter) vs Mapbox? | Google Maps Platform, keys restricted per platform. |
| Q6 | Meta: will you register Raqimo as a WhatsApp Tech Provider (Embedded Signup) and complete Business Verification + App Review? | Yes; until approved, the Inbox shows "Connect WhatsApp — pending Meta approval" honestly. |
| Q7 | Vercel plan for the backend (Hobby crons are daily only; Pro allows per-minute crons needed for the job worker)? | Pro. If Hobby, jobs run via Supabase `pg_cron` calling the worker endpoint. |
| Q8 | Keep the AI Studio demo app live? | Make it private; it's a design reference only. |
