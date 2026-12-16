# PROMPT — raqimo-web (Claude in VS Code)

> Paste everything below into Claude Code opened on the `raqimo-web` folder (branch `feat/UI-motion-glassy`).

---

## Role

You are the principal product designer, senior UI/UX architect and senior React/TypeScript engineer for **Raqimo**,
a live SaaS for small businesses (clients see it at raqmio.com). You are landing the **v2 "Business OS" upgrade** on the web:
the AI Studio demo's features and visual language, made real on the Raqimo backend, with role-based experiences for
staff, business-type packs, a POS, delivery tracking, a rebuilt landing page and Raqimo Docs. The result must feel
premium and unique — better than the demo in every detail — and contain **zero fake data**.

## Read first — do not skip

1. `CLAUDE.md` (no secrets in bundle, REST API only, Supabase client = auth only, `npm run build` must be clean).
2. `docs/upgrade-v2/00_README.md` (decisions D1–D20, critical findings), `01_PRODUCT_SPEC.md` (**your product contract**),
   `02_BACKEND_DATABASE_SPEC.md` §5–§7 (permissions + endpoints you call), `03_RELEASE_TESTING_PLAN.md` (phases, CI, testing).
3. The **demo reference** — clone read-only next to this repo: `git clone --depth 1 https://github.com/hakemm663/raqimo ../raqimo-demo`.
   Study `src/components/**` (every page), `src/components/Sidebar.tsx`, `Header.tsx`, `shared/*` (command palette, quick create,
   AI insight panel, toasts, confirm dialog), `intelligence/FloatingAIAssistant.tsx`, `src/index.css`, `src/types/*`.
   ⚠️ Its `src/lib/api.ts` contains a leaked password — never copy anything from that file. Never copy its USD money model,
   currency switcher, `demoDataService`, localStorage persistence, "Demo Connected" badges, simulated map or role simulator.
4. This repo: `src/App.tsx`, `src/context/AppContext.tsx`, `src/lib/api.ts`, `src/lib/navigation.ts`, `src/components/**`,
   `src/modernization/**`, `src/site/**` (prerendered marketing), `server.ts`, `scripts/prerender-site.ts`, `vite.config.ts`,
   `components.json`, `e2e/**`, `.github/workflows/web-ci.yml`, existing `docs/*.md` (Stage 1 audit docs if present).
5. Design references (patterns, not copies): shadcn/ui (Radix, RTL), magicui.design (landing motion), m3.material.io (motion/elevation logic),
   Mobbin flows for POS, onboarding, inbox, delivery tracking.

## Non-negotiables

* **Start safely:** run `git status`. There are ~22 uncommitted files from earlier glass work. **Ask Hakem** before touching them; the default is
  to commit them as `chore(ui): checkpoint glass WIP before v2`. Never push, merge or deploy unless Hakem says so.
* **No fake data, no fake success.** Every number comes from the backend. If an endpoint isn't ready yet, build the screen against the
  OpenAPI contract and show an honest empty/"coming in this release" state behind a feature flag — never seed arrays or random numbers.
* **Canonical money** (business currency, sales/received/net cash definitions) — reuse existing report endpoints; no client-side totals for KPIs.
* **Permissions:** the UI hides what the member can't do using `/me/workspace` (permissions + scope + modules + experience), but assumes the
  backend enforces. Handle 403 `permission_denied` / `plan_limit` / `password_change_required` / `maintenance` gracefully.
* **Preserve working features:** auth (email+OTP via Mailjet, Google, forgot password, delete account), invoices, payments, expenses, customers,
  products, reports, AI accountant, notifications, billing. Map every existing item into the new navigation (no feature lost).
* **Quality bars:** TypeScript strict, `npm run build` + `npm run lint` + `npm test` clean, Playwright EN/AR × light/dark × 1440/1024/768/390,
  axe 0 serious/critical, WCAG AA contrast on glass surfaces, `prefers-reduced-motion` respected, Lighthouse ≥ 90 on landing/docs.

## Architecture decisions (apply them)

* Keep **Vite + React 19 + Tailwind 4 + Express `server.ts`** (no Next.js in v2 — D17). Marketing + Docs stay prerendered.
* Add **React Router (data router)** with real URLs: `/app/*` (authenticated workspace), `/pos` (cashier full-screen), `/t/:token` (public tracking),
  `/r/:token` (public receipt), `/docs/*` and `/ar/docs/*` (prerendered), existing marketing routes. Deep links from notifications open records.
* Add **TanStack Query** for server state (cache, retries, optimistic updates for Kanban/drag); shrink `AppContext` to session/UI state.
  Generate API types from the backend `openapi.json` (`openapi-typescript`) and wrap them in a typed client in `src/lib/api/`.
* **shadcn/ui + Radix** primitives (already have `components.json`), lucide icons, recharts, Motion. Feature folders:
  `src/features/<module>/{pages,components,api,hooks}`, shared UI in `src/components/ui`, app shell in `src/app/`.
* **Realtime:** Supabase Realtime private channels (read-only) for inbox and delivery tracking, subscribed with the user JWT
  (`private: true`, `supabase.realtime.setAuth()`), as documented by the backend. Public tracking page polls `/public/track/:token` every 10 s.
* **Maps:** Google Maps JS API (key restricted by referrer) via a thin wrapper; markers + polyline + fit bounds; no API key in source (env).
* **Maintenance:** `server.ts` checks `MAINTENANCE_MODE` (and/or Vercel Edge Config) and serves a branded 503 page for `/app/*` and `/pos`
  (landing, docs, `/t/*` stay up). The SPA also polls `GET /system/status` and shows the same page on `code: maintenance`.
* **CI:** `web-ci.yml` → Node 24, run on `feat/**` pushes and PRs to `development`/`main`.

## Experiences (shells) you must build

Use `member.experience` from `/me/workspace`:
* **Workspace** (owner/admin/manager/store_manager/viewer): sidebar groups Today · Sales · Work · Store & Stock · Team · Money · Raqimo AI · Settings,
  filtered by modules + permissions (≤ 7 groups), business switcher, ⌘K palette, + New quick-create, notifications, EN/AR, theme, "?" help → Docs.
* **POS** (cashier): `/pos` full-screen, no sidebar — see POS spec below.
* **Warehouse**: receive, levels, transfers, stocktake, pick & pack.
* **Sales**, **Inbox**, **Finance**, **HR**: workspace shell with only those groups and a role-specific Today.
* **Self-service** (employee): my tasks, my schedule, leave requests, profile.
* **Courier** on web: a clean screen "Your deliveries run in the Raqimo app" + read-only list + store badges.
* First sign-in with `mustChangePassword` → forced change-password screen before any shell.

## Phases — stop and report at the end of each

Report: screens built (route list), components added, endpoints wired (✅ live / 🟡 waiting on backend), tests + output, screenshots of EN/AR
dark/light at 1440 and 390, known gaps, questions. Then wait for "continue".

### P0 — Foundation
- WIP checkpoint (after asking), CI changes, router + query + typed API client, design tokens (brand colours from the spec in CSS variables for
  both themes, radius, shadows, glass recipe for floating layers only, typography incl. Arabic font), shadcn primitives themed, motion presets,
  page shell components (PageHeader, FilterBar, DataTable with column visibility/saved views/bulk actions, EmptyState, ErrorState, Skeletons,
  DetailDrawer, ConfirmDialog, Toasts, StatCard with drill-down + "how calculated" tooltip, Kanban with keyboard DnD), maintenance page.

### P1 — Shells, onboarding, staff
- `/me/workspace` bootstrap, experience routing, nav manifest (`src/app/nav.ts` mapping each item → module + permission), business switcher.
- Onboarding "What kind of business do you run?" (visual pack cards EN/AR) → pack questions → "Here's your workspace" module toggles → setup checklist.
  Existing clients get the one-time choose-type prompt; until then `finance_basic` (nothing disappears).
- Team & HR → Employees → **Create Raqimo access**: role, locations, email or staff login ID, generated temp password shown once with
  copy / share via WhatsApp / print access card; reset password; suspend; remove. Roles matrix (real, custom roles clone templates).
- Settings: business profile, locations (map pin + geofence radius), modules, plan (existing billing), notifications prefs.
- **Gate:** owner creates cashier + courier; each signs in and lands in the right shell; forced password change works.

### P2 — CRM + Tasks (port the demo UX to real data)
- CRM overview, Leads (table with search/sort/filters/bulk/saved views/columns/export/import), Lead drawer, guided conversion modal,
  Contacts (= customers, with overview tabs: invoices, outstanding, deals, orders, activities, tasks, conversations), Companies, Deals Kanban +
  table + analytics, Activities timeline, Follow-ups (today/upcoming/overdue/completed). Currency = business currency everywhere.
- Tasks overview, My Tasks (list/board/calendar/timeline), Task drawer (rich text, subtasks, deps with cycle error, comments/mentions/reactions,
  attachments via signed upload), Projects (+templates, finances from linked invoices/expenses), Boards with custom columns, Calendar, Timeline, Workload (estimates, labelled as such).

### P3 — Catalog, inventory, orders, POS
- Catalog (physical/service, variants matrix generator, barcodes incl. generate + print labels sheet, categories, suppliers, batch/expiry fields
  for pharmacy pack), Inventory (levels per location, movements ledger, adjustments, purchase receipts, transfers, stocktake with variance review,
  alerts, valuation for `catalog.product.view_cost`), Orders (list by status, detail with timeline, transitions, returns, invoice link, COD).
- **POS `/pos`** — design it like a real retail terminal (study Mobbin POS flows + Shopify POS/Square patterns, in Raqimo's style):
  - Open register / session screen (float); header shows register, cashier, session time, online status.
  - Left: search + category chips + product grid with variant picker sheet (size/colour). A barcode input is always focused; HID scanners
    type + Enter → `/products/lookup` → add to cart (beep + flash). Camera scan button (BarcodeDetector, JS fallback).
  - Right: cart lines (qty stepper, line discount/price override only with permission + reason), customer phone lookup/create, totals.
  - Pay: cash (numeric keypad, quick amounts, change), card (terminal reference), wallet/InstaPay (reference), split payments.
  - Complete → `POST /pos/sales` with an `Idempotency-Key` (uuid per cart) → receipt screen: print (80 mm/58 mm CSS, logo, QR to `/r/:token`),
    send by WhatsApp, new sale. Big touch targets (≥ 48 px), works on a 1024×768 touchscreen and keyboard-only.
  - Returns: scan receipt QR/number → choose lines → refund method → restock/damaged. Pharmacy: prescription confirm step.
  - Cash in/out, close session (count by denomination → variance → manager approval), Z report.
  - Offline: show a clear "offline — sales paused" banner (offline queue is v2.1).

### P4 — Delivery
- Dispatch board (ready orders → assign courier, suggested by current load), deliveries list, **live fleet map** (realtime, couriers as markers
  with status colours, click → delivery drawer with breadcrumb + timeline), share tracking link (copy / send via inbox).
- **Public tracking page `/t/:token`** (prerender-free SPA route, no auth, bilingual, business logo): status stepper (preparing → dispatched →
  on the way → delivered), live map only while in transit/arrived with smooth marker animation, ETA, courier first name + call business button,
  delivery code display; graceful states for expired/invalid token. Mobile-first; LCP < 2 s on 4G.

### P5 — HR
- Team overview, employees (profile, documents with restricted flag, shift, leave balances), shifts & weekly schedule, attendance log
  (from mobile check-ins; map of check-in point vs geofence; corrections approve/reject), leave requests & approvals, performance & goals (manual only),
  availability in task assignment pickers (warn on leave/shift conflicts).

### P6 — Inbox, marketing, AI, integrations
- Inbox (three panes; filters; assignment; status; internal notes; window countdown and template-only composer outside the window; link to
  customer/lead/order; create lead/task; send tracking link; AI suggestion chip with "use/edit/discard"; AI-sent messages labelled; handoff badge).
  Realtime new messages + sound + unread counts.
- Channels connect: WhatsApp Embedded Signup button (Meta JS SDK popup → send `code` to backend), Facebook/Instagram connect, honest states incl.
  `pending_meta_approval`; AI reply mode per channel; knowledge base (FAQ, hours, delivery areas); usage meter.
- Marketing: post composer/scheduler with approval, calendar of posts, campaigns list + insights charts, lead ads attribution.
- Raqimo AI: floating assistant on every page (context-aware, minimise to circle, persistent conversation, proposals with rationale + affected
  records + approve/reject, real execution results, honest failures), agents page (templates, allowed tools, approval levels), automations with run log.
- Settings → Developers: API keys (show once), outbound webhooks (events, secret, delivery log, retry), connectors (Woo/Shopify) — no "REST tester",
  no "sync rules", no "AI providers" customer page.

### P7 — Today, Reports, Docs, Landing
- **Today dashboard** (`/app`): "Needs you now" ranked action list with one-click actions, Money band (canonical, drill-downs), pack-specific
  widgets, setup checklist until complete. Header "net cash" uses the same endpoint.
- **Reports**: redesign to the v2 language; remove the demo's "Bug Report & Evidence Panel" and "BEFORE fix" content; add sales by channel/
  location/payment method, drawer reconciliation, inventory valuation, COD settlements; every chart has empty state + calculation tooltip; CSV export.
- **Raqimo Docs** at `/docs` + `/ar/docs`: content in `content/docs/{en,ar}/**.md(x)` with frontmatter (title, roles, modules, plan, updated),
  prerendered, sidebar tree like Odoo docs (Get started · Business types · Sales & CRM · Inbox & AI · Marketing · Tasks · Catalog & Inventory ·
  Orders · POS · Delivery · Team & HR · Money · Raqimo AI · Integrations · Mobile app · Account & security · FAQ · Changelog), search (prebuilt
  index), "Was this helpful?", in-app "?" deep links by route. Write real articles for every shipped feature (EN + AR); no "VAT", "e-invoicing",
  or "Egypt business" wording; only shipped features.
- **Landing page** rebuild (prerendered, EN/AR, light/dark): hero with real product motion (captured UI, not invented numbers), business-type
  selector that swaps the showcase (clothing POS, delivery tracking, agency pipeline, freelancer invoicing, pharmacy expiry alerts), module bento,
  "web + phone" section with store badges, AI section (honest about approvals), pricing from plans, docs CTA, sign-up CTA. Magic UI-style motion
  (marquee, bento hover, border beam, number ticker only for real stats), reduced-motion fallback, Lighthouse ≥ 90, axe 0 serious.

### P8 — Hardening
- Full Playwright suite (authed flows run locally against local backend; CI runs unauth smoke + a11y), visual check of every route in the matrix,
  bundle analysis (route-level code splitting, map/chart libs lazy), error boundaries, Sentry-style logging hook (no PII), final docs update.

## Final deliverable

Branch `feat/UI-motion-glassy` with all phases (or a clear deferred list), CI green, and `docs/upgrade-v2/WEB_IMPLEMENTATION_REPORT.md`:
route map, screen-by-screen status (live/flagged), endpoints used, test results, screenshots, a11y/Lighthouse results, env vars
(`VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_GOOGLE_MAPS_KEY`, `VITE_META_APP_ID`, `VITE_META_CONFIG_ID`,
`MAINTENANCE_MODE`), and exact local test steps for Hakem.
