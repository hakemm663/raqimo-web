# Raqimo Web — Implementation gap analysis (Phase 0)

Date: 2026-12-15 · Branch: `feat/UI-motion-glassy` (clean) · Scope: the
"Complete frontend product engineering & UX rebuild" brief (eight verticals).

This is a **read-only audit**. No source code was changed to write it.
Everything marked *verified* was checked in source. Anything not checked is
marked as an assumption.

---

## 1. Workspace discovered

| Item | Finding |
|---|---|
| Repository | `raqimo-web` (single repo, not a monorepo). Siblings in `~/Developer`: `raqimo-backend` (NestJS), `raqimo-mobile` (Flutter), `raqimo-demo-—-real-time-analytics-&-reports` |
| Web branch | `feat/UI-motion-glassy`, working tree clean. Default PR base: `development` |
| Backend branch | `feat/v2-business-os`, **42 commits ahead of `origin/development`**. The remote copy of that branch is behind local, at `9983616`. Uncommitted: `openapi.json`, `package*.json`, plus untracked research note `# Raqimo should be designed around eight.md` (1,500 lines) and `docs/upgrade-v2/` |
| Deployed API | **Not verified.** The backend owner docs say the migrations for phases A–C2 were applied to production. Whether the matching API build is live was not checked. Treat every `feat/v2-business-os` endpoint as "exists in source, deployment unverified" |
| Stack | React 19, Vite 6, Tailwind 4, TypeScript 5.8, `motion` 12, `recharts` 3, `lucide-react`, `@supabase/supabase-js` (auth only), `firebase` (push), `leaflet`. Tests: Vitest 3 + Testing Library + jsdom; Playwright e2e + axe |
| Not installed | shadcn/ui components (`components.json` exists, no components generated), Radix, TanStack Table, TanStack Query, a router library (routing is hand-written path matching in `App.tsx` / `OsApp.tsx`) |
| Baseline checks (run 2026-12-15) | `npm run lint` (tsc) **clean**. `vitest run` **54/54 pass** (4 files, all under `test/unit`) |

---

## 2. How the app works today (verified)

```
App.tsx ── public routes (/i/:token invoice, /t/:token tracking, /auth/*)
        └─ signed in ─▶ OsApp.tsx  (/app/<section>, 52 sections)
              ├─ Finance screens ── AppContext ── src/lib/api.ts ──▶ NestJS API  (REAL)
              ├─ os/crm, os/social, os/hr, os/ai ── osApi / crmApi / socialApi / hrApi ──▶ NestJS API (REAL)
              └─ tasks, ops, intelligence, integrations, settings-workspace ── WorkspaceContext (3,269 lines)
                     └─ workspaceRepository: localStorage `raqimo_os_v3:<businessId>`
                        + server blob sync GET /workspace/state, PUT /workspace/state/:collection
```

Standing rules in the repo that this brief collides with:

* `CLAUDE.md`: the web app calls the NestJS API. Supabase-js is for auth only.
* `docs/QUALITY_GATES.md` §2: **"Only real data. No fake numbers, no demo
  names, no placeholder logic."**
* Earlier owner rule (brand-rebuilding mission): never fake functionality. If
  the backend isn't ready, show an honest unavailable state.

The brief asks for "deterministic mock data" and says "the frontend must work
without a backend". Both can be true only if demo data lives in a **separate,
clearly labelled demo mode** that never touches real accounts. See §7, decision D1.

---

## 3. Business types: frontend vs backend (verified)

| Brief vertical | Backend `BUSINESS_TYPES` (`workspace.presets.ts`) | Status |
|---|---|---|
| Freelancer | `freelancer` | ✅ exists |
| Agency / service company | `agency` (+ separate `services`) | ✅ exists. Two keys for one brief vertical |
| **Technology company** | — | ❌ missing |
| **Photographer / studio** | — | ❌ missing |
| Online store | `ecommerce` | ✅ exists |
| Clothing / retail | `retail` | ✅ exists (generic retail, no variants) |
| Pharmacy | `pharmacy` | ✅ exists (no batches/expiry) |
| Furniture / home | `furniture` | ✅ exists (no specs/production) |
| *(not in brief)* | `restaurant`, `other` | Backend-only extras |

The backend also defines `TYPE_PRESETS` (modules per type), `ROLE_MODULES`,
`ROLE_CAN_WRITE` and `ONBOARDING_STEPS` per type. These are good foundations to
mirror on the frontend. The web reads them only in an **unrouted** page
(`WorkspaceSetupPage`).

---

## 4. Feature classification

Legend: **1** implemented & reusable · **2** implemented, needs improvement ·
**3** partial · **4** missing · **5** incorrect business logic · **6** needs
backend later (no endpoint/table exists)

### 4.1 Shared foundation

| Feature | Class | Evidence / note |
|---|---|---|
| Auth (sign in/up, Google, OTP, reset, first-password) | 1 | `components/auth/*`. Out of scope to modify |
| App shell, sidebar, header, command palette, quick create | 2 | `os/components/*`. One fixed nav for everyone. Only role-based hiding, no per-vertical nav |
| Theme dark/light | 2 | Light mode is an override layer over ~800 hardcoded dark utilities (`index.css`). Works but fragile |
| EN/AR + RTL | 2 | Inline `t(en, ar)` / `isAr ? :` everywhere. No dictionary, so there is no single place to translate vertical terminology |
| Design kit | 3 | `components/v2/ui.tsx` (`rqx-*`) plus duplicates: `os/components/shared/{PageHeader,EmptyState,ConfirmDialog}`, `components/ConfirmDialog`, `modernization/components/*` |
| Routing | 2 | Hand-written section switch. 52 sections, flat, vertical-unaware |
| Data access layer | 3 | Three patterns side by side: AppContext+api.ts, per-module `*Api.ts` + `useLoad`, and the WorkspaceContext god-store. No repository interface |
| Loading / error / empty states | 2 | Good in `os/v2/shared` (`Body`, `ActionError`) and the finance tabs. The WorkspaceContext pages don't need loading (local), so they won't surface API failure once wired |
| Demo / mock mode | 4 | None. Seed is intentionally empty (`workspaceSeed.ts`: "There is no sample data") |
| Vertical configuration registry | 4 | None on the web |

### 4.2 Signup & onboarding

| Screen (brief §6) | Class | Note |
|---|---|---|
| 1 Welcome | 4 | Marketing site is static. No in-app welcome |
| 2 Account registration | 1 | `AuthScreen` collects email, password, owner name, business name |
| 3 Business type | 3 | `WorkspaceSetupPage` (9 chips) exists but is **not routed**. Lacks technology and photography |
| 4 Business profile | 2 | `SettingsTab` profile (API). Not part of a flow |
| 5 Business model config | 4 | — |
| 6 Team config | 3 | Team invite exists (`/team/*`), not part of onboarding |
| 7 Workspace preview | 4 | — |
| 8 Channel connections | 3 | `SocialChannelsPage` (real Meta). Not part of onboarding, no simulated mode |
| 9 Data import | 4 / 6 | Backend has `POST /work/import` only |
| 10 First workflow | 4 | Backend has `GET /workspace/onboarding-steps` (per-type checklist). Web doesn't use it |
| 11 Completion | 4 | `ProductTour` exists (generic tour) |
| Progress persistence / skip | 4 (web) | Backend skip endpoints exist |

### 4.3 Shared business systems

| System | Class | Note |
|---|---|---|
| Invoices, payments, partial payments, void | 1 | Real API. Totals tested (`invoice-totals.test.ts`). Status recalculated server-side |
| Expenses, receipt scan, budgets | 1 / 3 | Budgets endpoint exists, web UI unverified |
| Recurring invoices, payment reminders | 6→exists | Backend endpoints exist (`/recurring-invoices`, `/invoice-reminders`). **No web UI** |
| Customers | 1 | Real API |
| CRM: leads, contacts, companies, deals, pipeline, activities, follow-ups | 1 / 2 | Real API (`os/crm/*`). **Duplicate** WorkspaceContext CRM pages in `os/components/crm/*` (6 of them unrouted; drawers still imported) |
| Proposals / quotations | 6→exists | Full lifecycle in backend (`/proposals` create/send/accept/reject/convert). **No web UI** |
| Social inbox (WhatsApp/IG/Messenger), quick replies, assignment | 1 | Real Meta integration. No simulated mode, as the brief requires |
| Social publishing / ads | 2 | `os/social/PublishingAdsPage` routed. `os/components/social/SocialPublishingPage` is a dead duplicate |
| Tasks: boards, calendar, timeline, workload, dependencies | 2 | Rich UI, but on the **local** WorkspaceContext store + blob sync, while the backend has real `/work/*` tables (Phase A). Not migrated |
| Projects & milestones | 2 | Local store. Backend has `/work/projects`, `/projects/:id/milestones` |
| Orders, fulfilment, inventory, deliveries | 3 | **Routed pages are local-only** (`os/components/operations/*`). The **API-backed** `CommercePage` (orders + POS + stock) and `DeliveriesPage` exist but are **unrouted** |
| POS | 3 | Only in the unrouted `CommercePage`. Single price list. No variants, branches, shifts or returns |
| HR: employees, attendance, shifts, leave, roles, performance | 1 / 2 | Real API in `os/components/hr/*`. Unrouted duplicate `os/v2/pages/TeamPage` |
| Reports | 2 | `ReportsHub` (local store) + `DashboardTab`/`InsightsTab` (API). Backend has 17 report endpoints. Only some are wired |
| Raqimo AI | 2 | Real `/ai/ask` with propose → confirm/reject (`AppContext`). Confirmation exists. Not demo-capable |

### 4.4 Vertical-specific capability (brief §7)

None of the vertical-specific entities exist in the backend schema (searched all
2026 migrations). The web has none either.

| Capability | Verticals | Web | Backend |
|---|---|---|---|
| Proposal lifecycle + convert | Freelancer, Agency, Tech, Furniture | 4 | exists |
| Project milestones | Freelancer, Agency | 2 (local) | exists |
| Contracts, change requests, approvals, revisions | Agency | 4 | 6 |
| Time tracking, retainers | Agency | 4 | 6 |
| Products/plans, customer subscriptions, trials, renewals, MRR | Tech | 4 | 6 (the `subscriptions` table is Raqimo's own billing) |
| Support tickets | Tech | 4 | 6 |
| Packages, add-ons, availability, bookings + conflict check, deposits, editing stages, deliveries | Photography | 4 | 6 |
| Variants (SKU per size/colour), branches, transfers, cashier shifts, returns/exchanges | Retail | 4 | 6 |
| COD, courier settlement, returns/refunds, abandoned carts, promotions | E-commerce | 4 | 6 (orders + deliveries exist; no settlement/returns) |
| Medicines (generic/brand), batches, expiry, purchasing, suppliers | Pharmacy | 4 | 6 |
| Specifications, custom quotes, deposits, production stages, materials, installation, warranty | Furniture | 4 | 6 |
| Suppliers & purchase orders | Retail, Pharmacy, Furniture | 4 | 6 |

---

## 5. Defects and debt found

### Incorrect business logic (class 5)

1. **Fabricated data written into real records.** Converting a social
   conversation to a lead (`WorkspaceContext.tsx` ~L1596) invents
   `"<name>@prospect.demo"`, phone `"+20 100 000 0000"`, `score: 82`,
   `estimatedValue: 3500`. These values look real and are saved.
2. **Status strings mutated ad hoc.** The WorkspaceContext pages set `status`
   directly in ~40 updater functions. There are no transition guards, so for
   example any order status can jump to any other. There is no state-machine
   layer anywhere in the web app.
3. **Order, payment and fulfilment status are coupled.** The local `Order`
   type (`os/types/operations.ts`) has a single `OrderStatus`. The brief
   requires them to be independent.
4. `toDemoInvoice` maps API `void` → `cancelled`, so the local and API
   vocabularies diverge (minor, but it leaks into reports).

### Tests

5. **Five test files never run.** `src/os/utils/*.test.ts` use `node:test`,
   but `vitest.config.ts` only includes `test/**`. Run manually with
   `tsx --test`, **2 fail**: `canAgentExecuteTool …RBAC` and
   `buildAgentProposalsForPrompt …`.
6. No component tests. `vitest.config.ts` deliberately omits
   `@vitejs/plugin-react`. No tests for onboarding, navigation, RTL or theme.

### Dead / duplicate code (verified: nothing imports or routes them)

7. `src/modernization/**` (whole folder). `App.tsx` declares lazy `CrmPage` /
   `TasksPage` from it but never renders them.
8. `os/v2/pages/{CommercePage, DeliveriesPage, TeamPage, MyDayPage(+WorkspaceSetupPage), CrmPage, TasksPage}`.
   These are **API-backed and useful**: they should be routed or merged, not deleted.
9. `os/components/crm/{LeadsPage, CRMOverview, ContactsPage, FollowUpsPage, CompaniesPage, ActivitiesPage}`,
   `os/components/command-center/CommandCenterPage`,
   `os/components/social/SocialPublishingPage`,
   `os/components/intelligence/FloatingAIAssistant`, `lib/publicUrl.ts`.
10. Duplicates: two `Header`/`Sidebar`/`RaqimoLogo`/`ConfirmDialog`, two
    `PageHeader`/`EmptyState`. `App.tsx` imports `Header`, `Sidebar`,
    `InvoicesTab`, `QuickActionModal`, … that it no longer renders.
11. `src.zip` (265 KB) is **tracked in git** at the repo root.

### Architecture

12. `WorkspaceContext.tsx` is a 3,269-line store holding ~45 collections and
    all their mutations. It can't be tested in isolation and is the main
    obstacle to a repository/adapter design.
13. The `/workspace/state` blob sync stores whole collections as JSON per
    business. That's fine as a stopgap, but it is not a contract the
    vertical modules should build on.
14. Direct `localStorage` in components: `App.tsx`, `AuthScreen`, `OsApp`,
    `os/components/Sidebar`, `AppContext` (UI preferences only, which is
    acceptable, but the brief asks that no UI touch storage directly).
15. Copy is inline (`t("…","…")`), so vertical terminology ("Client" vs
    "Patient" vs "Customer") has no single place to live.

---

## 6. Existing documentation to update, not duplicate

Present: `docs/QA_REPORT.md`, `QUALITY_GATES.md`, `FRONTEND_PHASES.md`,
`RAQIMO_V2_VISION.md`, `BACKEND_REQUESTS.md`, `AUDIT.md`, `upgrade-v2/*`,
`landing/*`. Root `openapi.json` is **stale** (Oct 4; predates CRM/work/
proposals). The authoritative endpoint list is the backend controllers.

Not present (to be created in the phases that own them): PRODUCT_OVERVIEW,
BUSINESS_TYPES, ONBOARDING_SPECIFICATION, USER_JOURNEY, FRONTEND_ARCHITECTURE,
MOCK_DATA_MODEL, INTERACTION_SPECIFICATION, SCREEN_INVENTORY, API_HANDOFF,
ACCEPTANCE_CRITERIA, DESIGN_SYSTEM, BUSINESS_PROBLEM_RESEARCH,
BACKEND_INTEGRATION_STRATEGY, API_ENDPOINT_MATRIX, DATABASE_ENTITY_MAP,
AUTHORIZATION_MATRIX, BUSINESS_STATE_MACHINES.

**Primary research input already exists:** the owner's research note in
`raqimo-backend/# Raqimo should be designed around eight.md`. It covers the
eight journeys, first-value events, onboarding screens ONB-001…013,
vertical entity extensions and six database rules. It cites sources (MCIT/
CAPMAS, OECD 2025, WIRED ME, Meta docs). BUSINESS_PROBLEM_RESEARCH.md will
build on it and mark which claims are sourced and which are hypotheses.

---

## 7. Decisions that need the owner (proposed answers)

| # | Decision | Recommendation |
|---|---|---|
| **D1** | How mock data coexists with the "real data only" rule | **Separate Demo mode.** Entered from `/demo` (and a "Try a demo business" choice in onboarding). Gets its own storage namespace (`raqimo_demo_v1:<vertical>:*`), a permanent "Demo — sample data" banner and a reset button. Real accounts keep using the API and are never seeded. The UI talks to repository interfaces. `MockRepository` serves demo, `ApiRepository` serves real accounts and wraps only **verified** endpoints. Features with no endpoint show the existing honest "not available yet" state in real mode |
| **D2** | Vertical keys | Frontend ids: `freelancer, agency, technology, photography, ecommerce, retail, pharmacy, furniture`. Propose `technology` + `photography` to the backend (documented, not implemented). Until then, real-mode mapping is `technology→services`, `photography→freelancer`, flagged. `restaurant`/`other` stay valid in real mode but get no new vertical work |
| **D3** | Server state library | Add **`@tanstack/react-query`** (one dependency, about 13 KB gzipped). It gives one cache, invalidation after mutations and retry for both adapters. The alternative is extending the in-house `useLoad`, but invalidation would have to be hand-built. **Do not** add TanStack Table, shadcn or Radix now: the `rqx-*` kit already covers the need. Revisit Radix only for accessible dialog/popover primitives if the audit flags them |
| **D4** | Signup in demo | The real signup (`AuthScreen`) stays untouched. The onboarding wizard runs *after* auth for real users and saves type/modules via the existing `PATCH /workspace/profile`. In demo, screen 2 (account) is a local form only and creates no account |
| **D5** | Existing local-only module pages (tasks, ops) | Leave them working. New vertical screens are built on the repository layer. Shared modules move from WorkspaceContext to repositories one at a time (tasks first, since its backend is real), not in one big rewrite |
| **D6** | Branch | Start `feat/eight-verticals` from `development` (or from this branch if its unmerged UI work should be kept). Commit per phase |

---

## 8. Proposed implementation plan

Each phase ends with: `npm run lint`, `npm test`, `npm run build`, diff
review, `npm run ui:audit` for touched pages (the demo mode lets the audit run
**without** a test account), and a progress note at the end of this file.

### Phase 1 — Foundation (no visible vertical work yet)

* `src/domain/` holds pure TypeScript and is unit-tested: money (integer
  piastres, EGP default), invoice/payment allocation, and **state machines**
  as transition tables + `canTransition` / `transition` functions for
  proposal, invoice, order / payment / fulfilment (three independent
  machines), booking, change request, subscription, production order, and
  return/exchange.
* `src/data/repositories/`: interfaces (`CustomerRepository`,
  `InvoiceRepository`, …). `mock/` adapter on a namespaced storage driver,
  the only module allowed to touch `localStorage`. `api/` adapter wrapping
  existing `api.ts` / `osApi` calls.
* `src/features/verticals/registry.ts` lists, per vertical: nav, terminology
  dictionary (EN/AR), enabled modules (aligned with the backend
  `TYPE_PRESETS`), dashboard widgets, onboarding questions and first-value
  workflow.
* Vertical-aware sidebar and routing (`/app/<section>` and `/demo/<section>`).
* Test infrastructure: include `src/**/*.test.ts(x)`, convert the five
  `node:test` files to Vitest, fix or justify the 2 failing tests, and enable
  component tests.
* Cleanup with low risk: remove `src/modernization`, the dead CRM duplicates,
  unused `App.tsx` imports and the tracked `src.zip`. Route the API-backed
  `CommercePage` / `DeliveriesPage` (decide merge vs replace in this phase).
* Docs: FRONTEND_ARCHITECTURE, DESIGN_SYSTEM, MOCK_DATA_MODEL (skeleton),
  BUSINESS_STATE_MACHINES.

### Phase 2 — Signup & onboarding

The 11-screen conditional wizard (`src/features/onboarding/`). Per-vertical
questions come from the registry. Progress is persisted through
`OnboardingRepository` (mock + API using the existing `/workspace/profile` and
`/workspace/onboarding-steps`). Every step is skippable and nothing blocks
entry. Docs: ONBOARDING_SPECIFICATION, USER_JOURNEY.

### Phase 3 — Freelancer + Agency

Proposals UI (lifecycle + convert; the API adapter targets the existing
`/proposals`), milestones, partial payments, reminder preparation, contracts,
change requests (approval gate before billable), deliverable
approval/revisions, time entries, retainers, workload. Two dashboards. Seeds.

### Phase 4 — Technology + Photography

Products/plans, subscriptions (trial → active → past_due → cancelled), MRR
kept separate from one-time revenue, renewals, support tickets. Packages,
add-ons, availability calendar, booking **overlap prevention**, deposits,
editing pipeline, delivery.

### Phase 5 — Online store + Clothing/retail

Variants matrix (SKU/barcode per size × colour), per-branch stock, POS cart
with discounts and payment methods, cashier shifts, transfers, returns and
exchanges that restore the **exact variant**, COD + courier settlement,
refund simulation, abandoned carts, promotions.

### Phase 6 — Pharmacy + Furniture

Medicine catalogue (generic/brand), batches with expiry, FEFO sale allocation,
expiry alerts, suppliers and purchasing, stock adjustments. No regulatory or
dispensing logic. Furniture: specifications frozen at quote approval,
deposits, production stages, material allocation, QC, delivery, installation,
warranty.

### Phase 7 — Shared systems on the repository layer

CRM, finance, social inbox (simulated in demo), tasks/projects, HR, reports
and a demo-capable AI assistant. The assistant computes answers from the
active repository, and every action needs a confirm card.

### Phase 8 — Backend contract handoff

BACKEND_INTEGRATION_STRATEGY, API_ENDPOINT_MATRIX (verified vs incomplete vs
proposed vs demo-only), API_HANDOFF, DATABASE_ENTITY_MAP,
AUTHORIZATION_MATRIX (from `ROLE_MODULES` / `ROLE_CAN_WRITE` + proposals).
Everything is checked against controllers/DTOs at that time.

### Phase 9 — QA & polish

All eight verticals × dark/light × EN/AR × mobile. Data-isolation tests (switch
vertical → no leaked records). Update QA_REPORT, ACCEPTANCE_CRITERIA.

### Honest sizing

This is roughly 100+ screens (many shared) plus about 15 state machines and
8 seed datasets. Expect **several sessions per phase**, not one session
overall. Phases 3–6 are the bulk. Phase-by-phase approval keeps each diff
reviewable.

---

## Progress log

* 2026-12-15 — Phase 0 audit written. Awaiting decisions D1–D6.
* 2026-12-15 — D1 decided: no demo mode, real API only. Registry keyed to the
  backend's 9 business types (technology/photography wait for the backend).
* 2026-12-15 — Step 1 (`4b20e92`): `src/features/verticals` (section catalogue,
  registry, `buildNav`). Vertical-aware sidebar, palette and tour from
  `/workspace/context`. Header polish; removed seeded plan modal/"Trial" card and
  the palette's one-key "Reset Demo Data". Screenshot review pending (no test sign-in).
* 2026-12-15 — Step 2: `src/features/onboarding` wizard (type → profile → tools →
  preview → first steps) on `/workspace/presets`, `PATCH /businesses/:id`,
  `PATCH /workspace/profile`, `/workspace/onboarding-steps` (+skip). Steps whose
  web page doesn't write to the API yet (orders, projects, stock, deliveries,
  proposals) are shown as "not on the web yet", skippable. Screenshot review pending.
* 2026-12-15 — Screen review of steps 1–2 on the owner's account (dark/light,
  EN/AR, phone width 500 px = Chrome minimum, writes blocked in the page).
  Fixes in `b973666`. Not reviewed: the wizard's first-steps checklist and
  done screens (reaching them saves the business type) and exactly 390 px.
* 2026-12-15 — Step 3: per-vertical overview. Each vertical lists its panels
  (`registry.ts` → `dashboard`, gated by module + role in `dashboard.ts`):
  sales, team, AI summary, top customers/services, best sellers, receivables
  aging, low stock (`/commerce/stock/low`), operations (`/workspace/today`).
  Overdue alert uses the server's exact count (`pagination.total`). Reviewed
  freelancer + pharmacy (type switched via the wizard, then restored), dark/
  light, EN/AR, 500 px. Backend gaps found on prod DB: migrations
  `20261230000100_proposals` and `20261231000100_onboarding_billing_v2` not
  applied (`/proposals` and `/workspace/onboarding-steps` → 400); `/work`,
  `/commerce/orders`, `/deliveries` empty while the routed web Orders/Tasks
  pages use the local store (D5 / step 4).
* 2026-12-15 — Migrations `proposals` and `onboarding_billing_v2` applied to prod
  (owner-approved); all 31 existing businesses backfilled with a free/active
  subscription. Caveats: `invoice_quota` treats `expired` as unlimited; the
  `next_proposal_number` RPC is executable by any signed-in user for any
  business id; Dec 12–15 migrations are missing from the migration history.
* 2026-12-15 — Step 4 (freelancer/agency): proposals page (draft → sent →
  accepted → invoice) and editable catalog (`8b5edd6`); deep links keep the open
  page (`29fdb06`); overview setup card from `/workspace/onboarding-steps`,
  clients page uses the vertical's words (`8502586`); projects/tasks/milestones/
  comments on `/work` with one-time `/work/import` of the old blob (`870389a`,
  D5 tasks first). Journey run on a fresh agency account: service → client →
  PRO-2026-0001 → INV-2026-0001 (19,380 incl. VAT) → 10,000 payment → project,
  milestone, task, subtask, comment, budget — all verified via the API after
  reload. Backend gaps: proposals list returns `{items,total,page,limit}`
  (others use `{data,pagination}`); convert sets no invoice due date; invoices
  have no `project_id` and expenses' `project_id` isn't in the API, so a
  project can't show billed/spent yet.
* 2026-12-15 — Step 4 (online store): inventory/orders/deliveries routed to the
  API pages (`1b4ab11`); stores without POS get "New order" (customer + channel,
  invoice created, stock follows); movements/fulfilment/tracking dropped from
  menus as duplicates; onboarding order/stock/delivery steps now link there.
  Shell shows the real business and owner names. Reports' second tab uses the
  server panels (`3b505e1`). Journey on the test account (switched to Online
  store): product → +20 stock → ORD-2026-0001 (WhatsApp, Nile Foods) →
  INV-2026-0002 → delivery → picked up → on the way → delivered (order marked
  delivered, public tracking page OK). CRM pages were already on `/crm` +
  `/customers`; only 1 business had old local CRM rows, so no import needed.
  Backend gaps: commerce checkout invoices get 0% VAT although the business
  default is 14% (proposal-converted invoices get 14%).
- 2026-12-16 — Lifecycle emails (backend f45d808): welcome / daily trial countdown / trial ended, branded + bilingual, idempotent via `lifecycle_emails`; `POST /jobs/run-lifecycle`. Migration `lifecycle_emails` applied 2026-12-16; welcome sent to the owner by the real job, trial-day / trial-ended sent as previews.
- 2026-12-16 — Notifications (backend 505321f): alerts reach solo owners (`os_alert*`), proposal accepted/rejected/expired + daily `proposals_daily_sweep`, trial + plan activation in the bell; 1298f94 extends `notifications_type_check` (new types were rejected silently). Migration `notification_alerts` applied 2026-12-16 (owner approved). Web bell routes for proposals/expenses/billing (web e816829).
- 2026-12-16 — Landing pricing = backend catalog (trial 7d, 799/1,199/2,999 EGP); 503 messages surfaced; branded Supabase "Password changed" template (paste into dashboard). Paymob checkout 404 = wrong `PAYMOB_CARD_INTEGRATION_ID` for the test account (config, not code).
- Gap: no public proposal link — clients can't accept/decline online yet.
- 2026-12-16 — Live delivery tracking (backend 5443975, web 1e3e1b7): built-in OSM tile map (no key) with shop/courier/drop-off, geofence circles, route, gliding courier; customer page shows ETA/arrival and can share exact location; owner-as-courier pings GPS; dispatch board live-refreshes; New delivery takes a pin. DB computes ETA, auto in_transit on leaving the shop geofence, arrived_at within 150 m + alert. Migration `live_delivery_tracking` applied 2026-12-16 (owner approved) and verified live: auto in_transit, ETA 8→1 min, arrived_at at the door. Follow-up `live_tracking_fixes` applied 2026-12-16 and verified: "Courier arriving — Nile Foods" reached the bell; tracking link shows courier "Mohamed".
- 2026-12-16 — UI (web 1e3e1b7, 69f8995): dialogs portal to <body> (Order-saved overlay was clipped by the glass card); tracking page readable in light mode; Business analytics → Reports (old homepage removed from nav); New invoice page header; FAB no longer covers bottom actions.
- 2026-12-16 — Owner chose: keep Reports, delete Business analytics (web d-commit): DashboardTab + CfoSnapshot removed (−700 lines), `/app/finance-analytics` redirects to Reports.
- 2026-12-16 — All 9 business types swept end to end (every nav page: no failed API call, console error, redirect or bad text). Fixed: overlapping workspace saves raced to 409 and lost the newer change (now serialized, bell not synced); POS panel pushed 96px down (.rqx-glass beat `sticky`); "1 sales" plural; a paid counter sale stayed "waiting to be prepared" (backend 686bcb6 closes it).
- 2026-12-16 — Cashier register (web 5edf820, 0b24b9a; backend 3da9cc5, 8a276fc): scan-to-sell (USB scanner/camera, F2/F9), stock guard, held sales, cash → change, 80 mm receipt preview + print; products get barcode/stock settings (API had no sku field); full-screen `/app/pos` Cashier screen; `cashier` role (= staff rights, kept on the register); cash-drawer shifts with manager alert on short/over; receipts with invoice no. + VAT + shop header. Needs migration 20270101000500_cashier_register (not applied yet). POS invoices now bill the business VAT rate on top (was 0%).
- Gap: returns/exchanges against the original invoice, size/colour variants, pharmacy batch/expiry, invoice discount at the till.
- 2026-12-16 — Migration 0500 cashier_register applied to prod and verified live: shift opened (200), cash sale 900+VAT 126=1,026 (INV-2026-0008, change 74), card sale 513 (INV-2026-0009), close counted 1,200 vs expected 1,226 → −26, owner got bilingual "Cash drawer short" alert; stock 13→10; orders delivered. Close dialog: method labels + full-width expected cash.
- 2026-12-16 — Returns/exchanges built (backend 61a9919, web 62a607b): lookup by invoice/order no., refund (credit note, restock, return receipt, manager alert) or exchange (credit pays new sale first, due/give-back). Shifts subtract cash refunds; reports net of returns. Migration 20270101000600_pos_returns NOT applied yet.
- 2026-12-16 — Migration 0600 pos_returns applied and verified live: refund RET-2026-0001 (513 cash, alert sent, return receipt), exchange RET-2026-0002 → INV-2026-0010 (credit 513 + 513 cash, change 87). Reports net: revenue/collected/VAT unchanged for sell-2-return-2; stock 10→12→10; shift expected 1000 = 1000 + 513 cash sales − 513 cash refunds. AR/light/390px checked. UI fixes b9eb366.
- 2026-12-16 — Till customer search by name/phone + quick add (web 659a7c8, backend 792af6e). Migration 20270101000700_cashier_customers (cashier may insert customers) NOT applied yet. Open: invoice discount at till, variants, pharmacy batch/expiry, cashier-role live test with a second account.
- 2026-12-16 — Migration 0700 cashier_customers applied. Till sale discount (% or amount; VAT after discount; receipt line; manager alert ≥10% by non-managers) built: backend 6613dff, web 6e38a45. Migration 20270101000800_till_discount (order_checkout gains p_discount; 4-arg version replaced) NOT applied yet — API omits p_discount when 0 so checkout works meanwhile.
- 2026-12-16 · Sizes & colours (variants): each size/colour is its own product (parent_id + variant_label, migration 20270101000900 — NOT yet applied). Backend POST /products/:id/variants (owner/admin, opening stock, style stops counting stock; rename/remove cascade) — 42ed8a3. Web: till shows one tile per style + size picker, scanning a size's barcode adds it directly; catalog groups sizes under the style and builds sizes × colours with barcode/price/stock — fa18e30, +fix. Web build ok, vitest 104/104; backend jest 331/331, tsc + nest build ok.
- 2026-12-16 · 0900 product_variants APPLIED (columns, trigger, indexes verified). Product import + photos + collections: backend 09b965f (POST /products/import, /products/:id/image/*, list limit 500 + collection filter; migration 20270101001000_product_images_collections NOT yet applied — until then photo upload and any create/import that writes image_url/collection fail), web 5a885f7 (Excel/CSV import with per-row report + fix CSV, sheet-embedded photos, default glyph pictures, till photos + collection chips + full catalogue paging). Decision: Excel/CSV only, PDF refused (no column structure). Web vitest 119/119, build ok; backend jest 345/345, tsc + build ok.
- 2026-12-16 · 1000 product_images_collections APPLIED (3 columns, public 5 MB bucket png/jpeg/webp/avif, 3 write policies). Live test: CSV of 7 rows → 5 added (Linen shirt style + M/L/XL with stock 6/4/2 via ledger, belt, scarf), 2 refused with row reasons (bad price, repeated barcode), 2 photos uploaded (style got the photo too), missing-photo note. Till: chips filter, size picker with photos, scan of L barcode adds directly. PDF refused with explanation. Checked EN/AR, dark/light, 390 px. Fix commit: tiles top-aligned, cart names wrap.
- 2026-12-16 · Pharmacy batches & expiry + Rx + care categories: backend 4f0bd89 (migration 20270101001100_pharmacy_batches NOT yet applied — until then the product import and any product save that sends trackBatches/rxOnly fail), web b0a57e5. FEFO + expired-sale block live in os_apply_stock_movement; batch_receive/batch_write_off RPCs; batches_expiry_sweep in the daily job (30/7/0/-1 days). Web vitest 123/123, build ok; backend jest 349/349, tsc + build ok. Live test plan: switch account to pharmacy, receive two batches (one near expiry), sell → earliest batch drops; write off; Rx confirm at till.
- 2026-12-16 · 1100 pharmacy_batches APPLIED + verified (table with RLS, 3 product columns, stock_movements.batch_id, 4 functions + sync trigger, batch_* notification types; anon can't call batch_receive, sweep is service-role only). Live test on the account (temporarily pharmacy, back to retail after): Rx medicine created, 2 batches received (A1 exp 30 Dec, B2 exp Jun 2027) → −3 correction came out of A1 (FEFO); in a rolled-back transaction an expired-only sale was refused (batch_expired), a 5-unit sale skipped the expired batch, a return refilled the fresh one; write-off 2 from A1 via the UI; till showed Rx badge + "Expires in 14 days" and Charge stayed locked until "Prescription checked" (cart cleared, no sale). Pharmacy CSV import: 3 added with batches (03/2027 → 31 Mar), expired row added with 0 stock + warning, bad date refused. Checked EN/AR, dark/light, 390 px. Fix commit 9996a84 (Rx badge spacing in RTL, Rx in import preview, stock hint). Web vitest 124/124, build ok.
- 2026-12-16 · VAT per item (owner asked medicines at 0%): found products.vat_rate was stored but never billed (invoices had one rate). Backend b988786 + migration 20270101001200_line_vat (NOT yet applied): order_items/invoice_items.vat_rate, invoices.vat_mixed; order_checkout copies a product's rate when it differs from the business rate; recalc_invoice sums line VAT only when rates mix (unchanged otherwise); returns refund each line's own VAT; receipts/PDF print "VAT" without % on mixed bills; import VAT column. Web ef3f2e4: Medicines at a pharmacy start at 0% in the product form and import, till bill/returns/receipts per item, invoice views label rule. No product in prod has its own rate yet, so nothing changes until one is set. Web vitest 132/132, build ok; backend jest 352/352, tsc + build ok.
- 2026-12-16 · 1200 line_vat APPLIED + verified (3 columns, 6 functions, one order_checkout, grants unchanged). Rolled-back end-to-end as the owner: Augmentin 0% + cream 14% with 10% off → invoice 770 / −77 / VAT 81.90 / 774.90, mixed; receipt lines carry rates; returning the medicine refunds 108.00 with 0 VAT, the cream 666.90 (sum = invoice). Regression: recalc of all 40 live non-void invoices unchanged. UI (account temporarily pharmacy): Medicines chip fills VAT 0 with the exemption hint, list shows "VAT 0%", till shows 861 → 774.90 with "VAT" (no %) exactly matching the server; checked AR/light/390 px. Fix b83c37e: catalog rows wrap on phones, dates/VAT don't break in RTL. Augmentin (QA) now has VAT 0% (test product). Web vitest 132/132, build ok.

### 2026-12-16 — Type lock, receipt footer, clearer expired-stock message (committed, migration 1300 NOT yet applied)
- backend 0680e82 / web 318c0f6. Migration 20270101001300_type_lock_receipt_footer.sql: businesses_type_lock + businesses_one_per_account triggers (exempt: business_type_switchers allowlist), can_switch_business_type(), businesses.receipt_footer, reworded batch_expired.
- Web: type picker disabled once chosen (wizard step 1 + Business setup), receipt footer in Settings → printed on sale/return receipts.
- Pending: apply 1300, add the owner's user id to business_type_switchers, live-test lock for a non-listed user (rolled back) + UI EN/AR/light/390px.
- 2026-12-16 later: migration 1300 APPLIED + verified (5 triggers, footer col + check, allowlist RLS/no client grants, new message). Owner's user id seeded in business_type_switchers. Rolled-back tests 11/11 (switcher can switch; normal user: can_switch=false, type change/null refused, same type ok, 2nd business refused, footer >300 refused, partial-expired "Only 2 … 4 more are expired"). Chrome: locked wizard EN/AR/dark/light/390px, API 403 business_type_locked, same-type save keeps modules, footer saves → context. Test footer cleared.
- Local `development` fast-forwarded in both repos (web 318c0f6, backend 0680e82). Not pushed. Web origin/development has 3 Dependabot merges not in the branch → merge before pushing.

## 2026-12-16 — Subscription page, landing & docs refresh

- Web 2a2423f: Settings → Subscription & plan is a full page (Choose → Review → Secure payment → Confirmed). All 3 paid plans from GET /billing/plans; Paymob checkout via POST /billing/checkout; Paymob return (`?billing=` or `merchant_order_id`) lands back on the page and polls GET /billing/checkout/:id. Old SubscriptionModal removed (it showed only 2 plans because of a free/starter id mismatch, and closing it left you on Settings).
- Landing/pricing/FAQ/docs updated for cashier, pharmacy, 9 business types, imports, VAT per item, type lock; pricing colours now use the Raqimo gradient.
- Backend a4c4d7e (feat/v2-business-os): checkout status + payments endpoints; bilingual Raqimo receipt email on paid checkout.
- Not yet tested end to end: a real Paymob card payment (auto mode blocked starting a live checkout). Check PAYMOB_REDIRECT_URL points at <app>/app/settings-plan?billing=done (or /app?billing=done).
