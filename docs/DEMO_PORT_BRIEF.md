# Raqimo Web — Porting the AI Studio demo (brief for Claude in VS Code)

Read this together with `CLAUDE.md` and `docs/IMPLEMENTATION_GAP_ANALYSIS.md`.
This brief explains how the AI Studio "eight business types" demo becomes part of
the real raqimo-web.

## 1. Where the demo is

`reference/ai-studio-demo/` is a full copy of the AI Studio app (about 45k
lines, downloaded 2026-12-15). Git ignores it.

- It is **reference material only**. Never `import` from it, never copy its
  `package.json`, and never run it as part of this app.
- It is a fork of an *older* raqimo-web (around Nov 23) that was rewired to run
  on local mock data. raqimo-web has moved on since then: real auth, real
  `osApi`, CRM, the social inbox, quick replies, and agents. **When a page
  exists in both, raqimo-web's data wiring wins. Take only the demo's UX.**
- Useful material:
  - the demo's screenshots in `.aistudio/` (if present)
  - its docs in `reference/ai-studio-demo/docs/`, especially
    `DATABASE_SCHEMA_HANDOFF.md`, `API_HANDOFF.md`, `BUSINESS_TYPES.md` and
    `SCREEN_INVENTORY.md`

## 2. The one rule

The demo shows *what the product should look and behave like*. raqimo-web must
deliver it with **real data from the NestJS API only** (CLAUDE.md).

**Do not port** any of these:

| Demo file | What it is |
|---|---|
| `services/demoDataService.ts` (2.7k lines) | mock data |
| `data/verticals/verticalSeeds.ts` | mock data |
| mock state in `context/WorkspaceContext.tsx` (5k lines) | local-only state |
| `FALLBACK_REPORTS` in `lib/api.ts` | fake numbers |
| local rule-based AI answers | fake AI |
| simulated Meta "Connected (Demo)" states | fake connections |

If a screen needs data the backend does not serve yet, do one of these:

- **(a)** Add the endpoint in `raqimo-backend` first, following its
  `docs/AGENT_BRIEF.md`.
- **(b)** Ship the screen with the existing honest "not available yet" or empty
  state.

Never fall back to sample numbers.

> **Owner decision (D1 in the gap analysis).** The recommended default is
> *no separate demo mode for now*. Building a mock adapter for every feature
> doubles the work, and production needs real data. If Hakem later wants a
> "Try a demo business" mode for sales, add it as one isolated adapter at the
> end, not page by page.

## 3. What to take, and where it goes

| Demo source | Take | Target in raqimo-web |
|---|---|---|
| `data/verticals/verticalConfig.ts`, `types/verticals.ts` | Nav per vertical, terminology (EN/AR), dashboard widget lists, onboarding questions | `src/features/verticals/registry.ts`, keyed to the backend `BUSINESS_TYPES` / `TYPE_PRESETS` (gap analysis D2) |
| `features/onboarding/OnboardingExperience.tsx` | The 11-step wizard UX | `src/features/onboarding/`. It runs after real signup and saves through `PATCH /workspace/profile` and the onboarding-steps endpoints. Channel and import steps use the real connect and import flows, or are skippable |
| `features/verticals/overviews/*Dashboards.tsx`, `VerticalOverviewPage.tsx` | Per-vertical dashboard layouts | `src/os/` overview, fed by `/reports/*`, `/crm/overview`, `/ai/hub` and similar endpoints |
| `features/verticals/*Views.tsx` | Vertical modules (proposals, bookings, POS, variants, batches, production…) | `src/features/verticals/<vertical>/`, **one module at a time, only when its endpoints exist** |
| `components/Header.tsx`, `Sidebar.tsx`, `shared/GlobalCommandPalette`, `GlobalQuickCreate`, `PageHeader`, `EmptyState`, `ToastHost` | Shell polish, command palette, quick-create | Merge into the existing `src/os/components/*`. Keep the real notifications, auth and business switcher |
| `components/crm/*`, `tasks/*`, `social/*`, `hr/*`, `operations/*` | Visual and UX improvements only (drawers, conversion modal, layouts) | Same pages under `src/os/`. Keep the current API calls |
| `utils/verticalMetrics.ts`, `operationsMetrics.ts`, and other `*Metrics.ts` files plus their tests | Pure display helpers (formatting, grouping) | `src/os/utils/` if the logic is presentation only. **Money totals, balances and status rules stay in Postgres.** Never compute them in TS |
| `components/ds/DesignSystem.tsx`, `index.css` tokens | Design tokens | Reconcile with the existing `rqx-*` kit. Do not add a second system |

## 4. Order of work

Commit locally after each item. Never push without asking Hakem.

1. **Registry and shell.** Build the vertical registry and a vertical-aware
   sidebar from the business's real `business_type`. Port the header and
   command-palette polish.
2. **Onboarding.** Port the wizard onto the real profile and onboarding
   endpoints.
3. **Dashboards.** Build one overview per vertical on existing report
   endpoints. Show an empty or "connect X" state where there is no data.
4. **Vertical modules, gated by the backend.**
   - Freelancer / Agency first, because proposals, projects, tasks, invoices
     and payments exist.
   - Online store next, because orders and deliveries exist (check which ones).
   - Each other vertical starts only after its backend slice lands.
5. **CRM / Tasks / Social / HR UX pass.** Bring each page up to the demo's
   layouts on the existing data.

## 5. Backend gaps to hand to `raqimo-backend`

Verify each one against the backend before building:

| Vertical | Backend work needed |
|---|---|
| Technology | `technology` business type; plans; subscriptions (trial → active → past_due → cancelled); renewals; support tickets; MRR kept separate from one-time revenue |
| Photography | `photography` business type; packages and add-ons; bookings with DB-enforced no-overlap; deposits; editing and delivery stages |
| Retail | Variants (size × colour, SKU, barcode); stock per branch; transfers; POS sales; cashier shifts; returns and exchanges that restore the exact variant |
| Pharmacy | Batches with expiry; FEFO allocation; expiry alerts; suppliers and purchasing; stock adjustments. No dispensing or regulatory claims |
| Furniture | Specifications frozen at quote approval; deposits; production stages; materials; QC; delivery and installation; warranty |
| Agency | Contracts; change requests (approval gate before billable); deliverable approvals and revisions; time entries; retainers |
| Online store | COD settlement, independent of delivery; returns and refunds; abandoned carts; promotions |

The demo's `docs/DATABASE_SCHEMA_HANDOFF.md` is a starting point for these.
Re-check it against the existing migrations; do not copy it blindly.

## 6. Definition of done (per screen)

- Every number comes from the API, and the screen has loading, empty and error
  states.
- Writes go through the API. Role limits match the backend.
- EN/AR and RTL, dark and light, desktop and mobile were checked in the
  browser.
- `npm run build` (vite + tsc) and `npm test` pass.
- Add a progress line to `docs/IMPLEMENTATION_GAP_ANALYSIS.md` → Progress log.
