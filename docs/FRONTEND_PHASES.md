# Raqimo v2 frontend — phases (web + mobile together)

One product, two clients. Every phase finishes the **same features on web and
mobile** so both feel like the same Raqimo. Each phase follows
`docs/QUALITY_GATES.md`; a phase is closed only when its exit checks pass.

**How to start a phase (one session = one phase, or half of one):**
> "Start Phase N from docs/FRONTEND_PHASES.md."

Legend: **W** = raqimo-web, **M** = raqimo-mobile, **You** = what Hakem must
provide or run, **BE** = backend dependency.

---

## Phase 0 — Foundation and verification (1 session)

Goal: one design system, two implementations, and a way to *see* every screen.

Steps
1. **W** Run `npm run ui:audit` → baseline report of every page (4 combos).
2. **W** Turn the shared look into real components (not only CSS overrides):
   `GlassCard`, `PageHeader`, `StatCard`, `ListRow`, `EmptyState`,
   `FilterChips`, `PrimaryButton` (gradient), `Field`, `Drawer/Sheet`,
   `StatusBadge`. Light + dark, RTL-safe.
3. **M** Same set in Flutter under `lib/core/widgets/` with the same tokens
   (colors, radii, blur, gradient, spacing) from one `app_tokens.dart`.
4. **M** Screen-capture test: `integration_test/screens_test.dart` opens every
   route in dark/light × EN/AR and saves screenshots — the mobile twin of the
   web audit.
5. **M** Fix the sign-in bidi bug (English laid out RTL: "?Forgot password").
6. **M** Commit your current mobile work-in-progress first, on its own branch,
   so redesign commits stay clean.

You
- A **test account** (raqimo-audit project preferred) in env for the audit:
  `RAQIMO_AUDIT_EMAIL` / `RAQIMO_AUDIT_PASSWORD` (typed by you, never sent).
- Run `npm run ui:audit` and `flutter test integration_test` when asked.
- Decide: mobile branch name for the redesign (suggest `feat/mobile-v2-ui`).

Exit: audit baseline saved; component library used by at least Home on both
clients; mobile screenshot test runs; `flutter analyze` = 0.

---

## Phase 1 — Money core: Home + Invoices (1–2 sessions)

| Feature | Web | Mobile |
|---|---|---|
| Home / dashboard | `home` | `home_page` |
| Invoices list + filters + search | `invoices` | `invoices_list_page` |
| Create invoice (customer, items, VAT, discount, dates) | `new-invoice` | `create_invoice_page` |
| Invoice detail: status timeline, payments, share, PDF, WhatsApp | `InvoiceDetailDrawer` | `invoice_detail_page` |
| Record payment | `RecordPaymentModal` | payments sheet |
| Public invoice link (what the customer sees) | `PublicInvoiceView` | — |

Steps: rebuild each screen on the Phase-0 components → empty/loading/error
states → AR/RTL pass → audit + simulator screenshots → commit per screen.

You: one real-looking test business with invoices in every status (draft,
sent, viewed, partly paid, paid, overdue, void).
BE: none (endpoints exist).
Exit: audit 0 problems on these pages; mobile screenshots reviewed by you.

---

## Phase 2 — Expenses, Customers, Products (1–2 sessions)

| Feature | Web | Mobile |
|---|---|---|
| Expenses list, categories, receipt scan | `expenses` | `expenses_page`, `create_expense_page` |
| Customers list, owes-most sort, detail, add | `customers` | `customers_list_page`, `customer_detail_page`, `create_customer_page` |
| Products & services | `products` | `products_page` |

You: a few receipts (photos) to test scanning.
BE: none.
Exit: same as Phase 1.

---

## Phase 3 — Insights + Raqimo AI (1–2 sessions)

| Feature | Web | Mobile |
|---|---|---|
| Reports (period, money in/out, top products/customers, where money goes) | `reports` | `reports_page` |
| Business analytics — retired 2026-12-16, merged into Reports (`/app/finance-analytics` redirects) | `reports` | `reports_page` |
| Raqimo AI chat (premium, proposals you confirm, voice) | `ai` + AI dock on every page | `ai_chat_page` + floating AI button |
| AI automations, AI history | `ai-automations`, `ai-history` | — (later) |

Steps add: one chart style for both clients (same colors, tooltips, empty
states); AI chat identical behaviour on both (suggestions, confirm cards,
copy, voice, thinking state).
BE: AI endpoints exist; automations/history need real storage (backend phase).
Exit: same as Phase 1 + AI confirm flow tested end-to-end on both.

---

## Phase 4 — Account, settings, onboarding, auth (1 session)

| Feature | Web | Mobile |
|---|---|---|
| Sign in / up / forgot / OTP / reset | `AuthScreen` (done, re-audit) | 5 auth pages |
| Onboarding / first-run tour | `ProductTour` | `onboarding_page` |
| Profile, workspace, security, notifications | `settings-*` | `profile`, `account`, `business_profile`, `notification_settings` |
| Plan & billing | `settings-plan`, `SubscriptionModal` | `subscription_page` |
| Notifications feed | `NotificationsTab` | `notifications_page` |
| More menu / docs | `docs` | `more_page`, `privacy_policy_page` |

You: Paymob test keys if billing screens need a live test.
Exit: same as Phase 1; sign-in tested with Google + Apple on devices.

---

## Phase 5 — Business OS modules (3–4 sessions, backend first)

These screens exist on web but their data is **local-only** today. Order per
module: **BE endpoints + tables → web wired to real data → mobile (only what
fits a phone)**.

| Module | Web pages | Mobile (phone-sized parts only) | BE needed |
|---|---|---|---|
| CRM | `crm-*` (7) | leads quick add, follow-ups, deal stage | leads, contacts, companies, deals, activities |
| Social inbox & publishing | `social-*` | inbox replies | Meta app review + webhooks |
| Tasks | `tasks-*` (8) | My tasks, quick add | tasks, projects, boards |
| Operations | `ops-*` (6) incl. Google Maps | **courier mode**: assigned deliveries, live GPS, proof of delivery | orders, stock, deliveries, GPS positions (Realtime) |
| Team & HR | `hr-*` (8) | attendance punch (geofence), leave request | employees, shifts, attendance, leave, roles |

You: Google Cloud project → Maps JavaScript API (web key, referrer-locked) +
Maps SDK Android/iOS keys; Meta developer app for social; decisions on roles
(which employee sees what).
Exit: per module — real data on web, phone parts on mobile, audit 0.

---

## Phase 6 — Polish and release (1 session)

- Performance: Lighthouse ≥ 95 on landing, app bundle split, image sizes.
- Accessibility: axe pass on key pages, focus order, screen-reader labels.
- Motion: one timing scale; reduced-motion respected everywhere.
- Mobile: Android 13 themed (monochrome) icon, store screenshots from the
  screen-capture test, release builds for Play + App Store.
- CI: web audit on a preview deploy; `flutter analyze` + tests in GitHub
  Actions.

You: store listing texts (AR/EN), merge approvals, release go-ahead.

---

## Running total

| Phase | Sessions | Clients |
|---|---|---|
| 0 Foundation | 1 | W + M |
| 1 Home + Invoices | 1–2 | W + M |
| 2 Expenses, Customers, Products | 1–2 | W + M |
| 3 Insights + AI | 1–2 | W + M |
| 4 Account & settings | 1 | W + M |
| 5 Business OS modules | 3–4 | BE → W → M |
| 6 Polish & release | 1 | W + M |

---

## Status

- **Phase 0 — in progress (2026-12-12).** Done: web UI kit `src/components/v2/ui.tsx`
  (GlassCard, PageHeader, StatCard, EmptyState, GradientButton, Chips,
  StatusBadge; styles `rqx-*` in `src/os/future.css`, checked in both themes);
  all 28 OS page headers use it. Mobile: v2 tokens in `app_colors.dart`
  (navy glass surfaces, cyan hairlines, teal instead of indigo), glass
  `PressableCard`, chip theme; sign-in/up/OTP/reset fully translated (fixes
  the RTL "?Forgot password" bug); screen audit `integration_test/screens_test.dart`.
  Left: run both audits with the test account; commit mobile WIP on its own
  branch; use the kit on Home (web + mobile) → then Phase 1.
- **Phase 1 — started (2026-12-12).** Web: Invoices, Expenses, Customers use the v2 kit (headers, gradient actions, chips, glass rows with initial tiles, glass search/empty). Mobile: invoice rows match web. Mobile customer + expense rows match too. Left: invoice detail + create (web + mobile), Home on the kit, both audits.
