# 01 — Raqimo v2 Product Spec

> Promise: **"Run your whole business from Raqimo — sell, deliver, get paid, manage your team, and know what to do next."**
> Rule from the project brief: nothing ships as fake. If a feature isn't wired end-to-end it shows an honest
> "not connected yet" state, never sample numbers.

## 1. The product model

```
Account (Supabase user)
 └─ belongs to 1..n Businesses (business_members)
      Business
       ├─ business_type  → Pack (template)  → enabled Modules + nav + dashboard + default roles + terms
       ├─ plan           → plan_features (gates modules/limits)
       ├─ Locations      (branches/stores/warehouses; geofence)
       ├─ Members        (owner + staff) → Role → Permissions (+ scope all/team/own)
       │                                  → Experience shell (what UI they get)
       └─ Data: customers, leads, companies, deals, tasks, projects, catalog, stock,
                orders, POS sales, deliveries, invoices, payments, expenses,
                conversations, campaigns, employees/HR, AI agents, integrations
```

Two kinds of people sign in:

| Kind | How the account is created | Sign-in | Can create a business? |
|---|---|---|---|
| **Business owner** (Raqimo client) | Self sign-up: email+password with Mailjet OTP, Google, Apple (existing flows — keep) | Same | Yes |
| **Staff member** | Created by owner/admin inside Raqimo (email + temp password, or staff login ID) | Email/login ID + password; must change password on first sign-in. Google sign-in works only if the staff email is a Google account and owner allowed it. | No (unless they also sign up separately as an owner of their own business) |

## 2. Onboarding (new owner)

1. Sign up (existing) → verify OTP.
2. **"What kind of business do you run?"** — big visual cards (icon + 1-line description), search, "Other".
3. Pack questions (≤ 5, skippable): business name, country/currency (default EGP), number of branches, do you
   sell online (Woo/Shopify/no), do you deliver yourself, team size.
4. Raqimo shows **"Here's your workspace"**: the modules it turned on, with toggles ("You can change this anytime").
5. Setup checklist on the dashboard (pack-specific): add logo, add first product (or import CSV), add a staff
   member, connect WhatsApp, open first POS register, create first invoice, invite accountant…
6. Existing businesses (live clients) get a one-time **"Choose your business type"** prompt; until they choose,
   they stay on the `finance_basic` pack = exactly what they have today (nothing disappears).

## 3. Business type packs

Modules: `finance` (invoices, payments, expenses, reports — always on) · `crm` · `inbox` (social + AI replies) ·
`marketing` · `tasks` · `catalog` · `inventory` · `orders` · `pos` · `delivery` · `hr` · `intelligence` ·
`integrations` · `bookings` (v2.1).

| Pack key | Who | Modules on by default | Pack-specific features | Default roles offered |
|---|---|---|---|---|
| `freelancer` | Freelancer / personal business | finance, crm (light), tasks, inbox, intelligence | Simple client list, projects with time estimates, quotes→invoice | owner only (+ accountant) |
| `service_company` | Small service company / agency | finance, crm, inbox, tasks, hr, intelligence | Deal → project template, retainer invoices, team workload | admin, manager, sales, support_agent, employee, accountant |
| `tech_company` | Small software/tech company | finance, crm, tasks (software board template), hr, intelligence, integrations | Sprints-style boards, milestones billing, API/webhooks | admin, manager, sales, employee, accountant |
| `photographer` | Photographer / studio / creative | finance, crm, inbox, tasks, intelligence (+ bookings v2.1) | Shoot packages as services, deposit + balance invoices, delivery-of-files checklist | owner, assistant(employee), accountant |
| `online_store` | Online-only store | finance, crm, inbox, catalog, inventory, orders, delivery, marketing, integrations, intelligence | Woo/Shopify connector, order inbox, courier tracking link, abandoned-chat follow-up | admin, store_manager, support_agent, warehouse, courier, accountant |
| `retail_clothing` | Clothes / fashion store (e.g. Zara/Town Team style, one or many branches, maybe online too) | finance, crm, inbox, catalog (variants size/colour), inventory (multi-location), pos, orders, delivery, marketing, hr, integrations, intelligence | POS with barcode, size/colour matrix, tag/label printing (v2.1), exchanges & returns, branch transfers, cashier shifts, loyalty phone lookup | admin, store_manager, cashier, warehouse, courier, sales, hr_manager, accountant |
| `pharmacy` | Pharmacy | finance, crm, catalog, inventory (batch + expiry), pos, orders, delivery, inbox, hr, intelligence | Batch/expiry tracking + near-expiry alerts, FEFO picking, "prescription required" flag (cashier must confirm), supplier purchase receipts | admin, store_manager, pharmacist(cashier template), warehouse, courier, accountant |
| `furniture_store` | Furniture / home store (IKEA-style, showroom + delivery) | finance, crm, inbox, catalog (variants), inventory, pos, orders, delivery, tasks, hr, intelligence | Made-to-order / back-order items, deposits + installments (existing `invoice_installments`), delivery + assembly scheduling (task per order), large-item delivery slots | admin, store_manager, sales, cashier, warehouse, courier, installer(employee), accountant |
| `finance_basic` | Existing clients until they choose | finance, intelligence | Today's Raqimo | owner, admin, accountant, viewer |
| `other` | Anything else | finance + owner chooses | — | owner + chosen |

Packs are **data** (`business_type_packs` seed table, JSON config: modules, nav order, dashboard widget list,
default roles, terminology overrides e.g. "Client" vs "Customer" vs "Patient-free: Customer", catalog fields,
setup checklist). Adding a pack = a seed row + translations, no code.

## 4. Roles, permissions and experiences

### 4.1 System role templates

| Role key | Purpose | Scope default | Experience shell |
|---|---|---|---|
| `owner` | Business owner; cannot be removed/locked out | all | Workspace (full) |
| `admin` | Runs the business with owner | all | Workspace (full minus billing/ownership) |
| `manager` | Department/branch manager | team (their location/department) | Workspace (filtered) |
| `store_manager` | Runs a branch: POS oversight, stock, staff shifts | location | Workspace (store) |
| `accountant` | Money: invoices, payments, expenses, reports | all | Finance |
| `sales` | Leads, deals, quotes, own customers | own | Sales |
| `support_agent` | Social inbox, order questions | team | Inbox |
| `cashier` | POS only | location | POS (full-screen) |
| `warehouse` | Receive stock, pick/pack orders, transfers, stocktake | location | Warehouse |
| `courier` | Assigned deliveries, live trip, proof of delivery | own | Courier (mobile app; web shows "open the Raqimo app") |
| `hr_manager` | Employees, shifts, attendance, leave approvals | all | HR |
| `employee` | Self-service: my tasks, attendance, leave, my profile | own | Self-service |
| `viewer` | Read-only (old role, kept) | all | Workspace read-only |

Custom roles = clone a template and toggle permissions in the matrix (owner/admin only). Permission keys
are listed in `02_BACKEND_DATABASE_SPEC.md §5`.

### 4.2 What each experience looks like

| Experience | Web | Mobile app |
|---|---|---|
| **Workspace** (owner/admin/manager) | Full sidebar filtered by modules + permissions, Today dashboard, command palette, AI assistant, all modules | Home "Today", quick actions (invoice, expense, order, POS lookup), approvals, inbox, live deliveries map, reports, AI chat |
| **POS** (cashier) | `/pos` full-screen: product grid + search + barcode field always focused, cart, customer phone lookup, discount (permission-gated), split payment cash/card/wallet, print/WhatsApp receipt, returns by receipt number, open/close drawer session. No sidebar. | Optional "Mobile POS" for small shops (camera barcode scan) — v2.1 |
| **Warehouse** | Receive purchase (scan), stock levels, transfers, stocktake, pick lists, pack & label | Scan-to-receive, pick list with scan confirmation, stocktake counting |
| **Courier** | Read-only list + "use the app" | **Courier home**: today's assigned deliveries (map + list) → open delivery → *Verify order* (scan package QR or check items) → *Start trip* (live tracking on, foreground notification) → navigate (open Google Maps/Waze) → *Arrived* → proof (customer OTP code / photo / signature) → *Delivered* or *Failed* (reason). Trip history, earnings field (delivery fee only, if owner enables). |
| **Sales** | CRM pipeline, leads, contacts, follow-ups, quotes→invoice, inbox (assigned) | Leads + follow-ups, call/WhatsApp from lead, log activity, quick quote |
| **Inbox** (support agent) | Unified inbox WhatsApp/Messenger/IG with AI suggestions, order lookup, send tracking link | Inbox with push for new/assigned messages |
| **Finance** (accountant) | Invoices, payments, expenses, reports, cash drawer reconciliation, exports | Existing finance app |
| **HR** | Employees, staff accounts, shifts, attendance, leave approvals, roles | Approvals, attendance log |
| **Self-service** (employee) | My tasks, my schedule, leave requests, profile | **Check-in/out** with geofence, my shift, my tasks, leave request, notifications |

Rule: **the shell only hides; the backend decides.** Every endpoint checks permission + scope; hidden UI
is a convenience, not security.

## 5. Navigation

* Sidebar groups (owner view): **Today** · Sales (CRM, Inbox, Marketing) · Work (Tasks & Projects) ·
  Store & Stock (POS, Catalog, Inventory, Orders, Deliveries) · Team (HR) · Money (Invoices, Payments,
  Expenses, Reports) · Raqimo AI · Settings. Only enabled modules + permitted items appear.
  Target: ≤ 7 groups, ≤ 30 visible items for the biggest pack.
* Developer-only items (API keys, webhooks, sync rules) live under **Settings → Developers**, visible when
  `integrations` is on and the member has `integrations.manage`.
* "AI Providers" is **not** a customer screen. Settings → Raqimo AI shows usage, credits, agent settings.
* Global: command palette (Ctrl/⌘K), quick-create (+ New), notifications, language EN/AR (RTL), theme,
  business switcher, help "?" → Raqimo Docs for the current page.
* Every page has a real URL (`/app/crm/leads/:id`), so links from notifications, emails and AI open the record.

## 6. Modules — demo → real

For each module: what to keep from the AI Studio demo, what changes, what is real in v2.

### 6.1 Today dashboard (replaces "Business Overview / Command Center")
Three bands, all from backend aggregates (no client math):
1. **Needs you now** (action list, ranked): overdue invoices (amount + customer), orders waiting to be prepared,
   delayed/failed deliveries, unanswered chats > 15 min, leave/expense approvals, low/near-expiry stock, deals
   stuck > N days, AI proposals awaiting approval. Each item has a one-click action.
2. **Money** (canonical): sales issued, money received, outstanding, expenses, net cash — period selector,
   comparison vs previous period, each card drills into the filtered list. Header "Net cash this month" uses the
   same endpoint.
3. **Your business** (pack-specific widgets): retail → today's POS sales by branch/payment method, top SKUs,
   stock alerts; online store → orders funnel, delivery on-time %; agency → pipeline, project progress,
   workload; freelancer → unpaid invoices, active projects.
Every KPI documents: source endpoint, formula, date range, empty state (kept from Stage 1 rule).

### 6.2 CRM
Keep from demo: Leads table (search/sort/filter/bulk/saved views/columns), lead drawer, guided conversion
modal, contacts & companies drawers, Deals Kanban with drag + column totals, activities timeline, follow-ups
(today/upcoming/overdue/completed), CRM overview.
Real in v2: leads from Website form (public endpoint + embed snippet), Meta Lead Ads, social inbox, manual,
import CSV. Lead score = rule-based (source, recency, engagement, value) computed in backend — no fake ML.
Conversion creates/links a `customer` (+company), optional deal, optional project, follow-up task — in one
backend transaction. Won deal → "Create invoice" (prefilled, owner confirms) and "Create project from template".
Currency = business currency (fix the demo's `$`).

### 6.3 Inbox (WhatsApp, Messenger, Instagram) + Raqimo AI replies
Keep: three-pane inbox, filters, assignment, status (open/waiting/resolved), internal notes, opt-in status,
window countdown, link to contact/lead/order, create lead/task from chat, templates.
Real in v2:
* Connect: WhatsApp via Embedded Signup; Facebook Page + Instagram via Facebook Login for Business.
* Webhooks → messages stored → realtime push to agents (Supabase Realtime) → push notification.
* 24-hour window enforced in UI and backend; outside the window only approved templates (WhatsApp) or the Human
  Agent tag within 7 days (Messenger/IG, only for human replies). Click-to-message ad chats can have up to 7 days.
* **AI auto-reply per channel** (off by default): answers from the business knowledge base only — catalog,
  prices, stock availability, order status by order number/phone, hours/locations, FAQ, delivery areas. Can
  create a lead, draft an order (status `draft`, needs staff confirm), send tracking link. Never invents prices,
  never promises discounts outside rules, never handles payment card data. Hands off to a human on low
  confidence, complaint, or customer request ("agent"); always shows "Raqimo AI" label in the inbox; reply
  modes: *suggest only* / *auto-send in business hours* / *auto-send always*.
* Metering: every outbound message counted per business (Meta bills service replies since 1 Oct 2026); plan
  limits + owner-visible counter.
* Send tracking link: one click in an order chat → `order_shipped` utility template with button URL
  `https://raqmio.com/t/{token}`.

### 6.4 Marketing (Publishing & Ads)
v2: publish/schedule posts to FB Page + IG (approval flow kept), campaign list from Meta Marketing API with
spend/leads/clicks insights (read-only), Lead Ads → CRM leads with campaign attribution, revenue attributed =
invoices of customers whose first lead came from that campaign (documented formula). v2.1: create/edit ads.

### 6.5 Tasks & Projects
Keep almost all demo UX: overview, My Tasks (list/board/calendar/timeline), task drawer (subtasks, deps with
cycle prevention, comments, mentions, reactions, attachments, activity), projects with board templates, custom
columns, calendar, timeline, workload, milestones.
Real: tasks linked to any entity (lead, customer, deal, order, delivery, conversation, employee, invoice);
follow-ups ARE tasks (`kind='follow_up'`) so they show everywhere once; furniture pack auto-creates
"Delivery & assembly" task per order; service order/won deal → project from template. Attachments in Supabase
Storage via signed upload URLs. Workload = sum of estimates of open tasks in range vs member capacity (shown as
estimate, never "precise").

### 6.6 Catalog & Inventory
Keep: catalog cards (physical vs service), inventory table (on hand / reserved / available), movement form,
movement audit ledger, low-stock alerts, warehouses.
Add for packs: variants (size/colour matrix → SKU per variant), barcodes (multiple per SKU, EAN-13/Code128,
generate internal barcodes), categories/brands, cost price + selling price, tax rate, unit, batch + expiry
(pharmacy) with FEFO, serial numbers (v2.1), suppliers + purchase receipts, transfers between locations,
stocktake sessions (count, variance, approve), CSV import/export. Reorder threshold per location.
Rules (DB): no negative stock unless business setting allows + permission; every change is a movement row.

### 6.7 Orders & Fulfillment
Order sources: manual, inbox (AI draft), POS (channel `pos`, auto-completed), Woo/Shopify, Orders API.
Statuses: `draft → confirmed → processing → ready → dispatched → delivered` (+ `cancelled`, `returned`,
`partially_returned`). Confirm reserves stock; dispatch deducts; cancel releases; return restores (per line,
with reason). Invoice: created on confirm or on delivery (business setting), as `doc_type='order_invoice'`.
COD: courier collects → payment recorded against the invoice when delivered (method `cash`, collected_by =
courier) → reconciled in courier cash settlement.

### 6.8 POS (retail, pharmacy, furniture)
* Registers per location; **cash drawer session**: open float → sales → cash in/out (with reason) → close with
  counted cash → expected vs counted variance → manager approval if variance > threshold.
* Sale: scan/search → cart (qty, line discount with permission, price override with permission) → customer
  phone (optional; creates/links customer) → pay: cash (change calc), card (external terminal ref), wallet/
  InstaPay (ref), split → completes atomically: `invoices(doc_type=pos_receipt, status=paid)` + `invoice_items`
  + `payments` + stock movements. Idempotency key per sale (client UUID) so double-click/retry never doubles.
* Receipt: 80 mm and 58 mm print CSS, QR to e-receipt `raqmio.com/r/{token}`, send by WhatsApp.
* Returns/exchanges: find receipt (scan QR/number) → choose lines → refund method → restock or mark damaged.
* Pharmacy: prescription-required items show a confirm step; batch picked FEFO automatically (cashier can
  override with permission).
* Hardware: USB/Bluetooth HID barcode scanners (keyboard wedge) and browser print; no drivers. Camera scan
  fallback (BarcodeDetector where supported, else a JS decoder).
* Offline (v2.1): IndexedDB queue + same idempotency keys; v2 shows a clear "offline — sales paused" state.

### 6.9 Delivery & live tracking
* Delivery created from order (dispatch) → assigned to courier (manual or suggested by load) → courier app flow
  (see §4.2) → statuses: `pending_assignment, assigned, picked_up, in_transit, arrived, delivered, failed,
  returned_to_store`.
* Live: courier device sends a location every ~5–10 s or 25 m while `in_transit` (batched), backend stores
  breadcrumbs and broadcasts on private channel `delivery:{id}`; owner map shows all active couriers
  (`business:{id}:fleet`).
* **Customer tracking page** `raqmio.com/t/{token}` (no login, bilingual, business logo): timeline from
  preparing → dispatched → on the way (live dot + ETA) → delivered; courier first name + call button only while
  in transit; no internal costs/notes; position hidden before dispatch and after delivery; token expires 72 h
  after delivery. Polls every 10 s.
* ETA: Google Distance Matrix/Routes once per minute while in transit (server-side, cached), fallback "on the way".
* Proof of delivery: 4-digit customer code sent in the tracking message (default), or photo, or signature.

### 6.10 Team & HR
Keep: team overview, employee profiles, geofenced attendance (real GPS, server-side distance check), shifts &
templates, leave requests + approvals, roles matrix (real), performance & goals (manual ratings only — no
fake scores). Staff account creation lives here: **Add employee → create Raqimo access (role, location,
login method) → share credentials** (copy / WhatsApp / print card).
Attendance: check-in/out from mobile only, inside location radius (configurable), late = after shift start +
grace minutes, correction requests with approval. Field staff pings: opt-in setting per role, every 30/60 min
during shift only. No payroll in v2 (export hours CSV).

### 6.11 Money (existing finance)
Unchanged rules. New: doc types (POS receipts, order invoices), courier COD settlement, cash drawer
reconciliation report, sales by channel/location/payment method, inventory valuation (cost × on hand),
gross margin (when cost prices exist, labelled as estimate otherwise). Reports tab redesigned to match v2 UI
(remove the "Bug Report & Evidence Panel" and "BEFORE fix" content from the demo).

### 6.12 Raqimo AI (assistant + agents)
* Floating assistant on every page, context-aware (current module/record), minimises to a circle, keeps the
  conversation. Answers only from real data via backend tools.
* Agents (templates: Business Manager, Accountant, Sales, Support, Inventory, HR, Projects) = presets of
  allowed tools + approval levels + language/style. Tool registry with 4 approval levels kept from demo:
  L1 read, L2 safe write (draft/task), L3 needs approval (send message, stock adjust, invoice), L4 blocked
  (bulk delete, permission change). Execution history = real `ai_tool_calls` + `audit_log`.
* Automations (rules): overdue invoice reminder, order confirmation, delivery update, follow-up due, low stock
  alert — each with channel, template, approval requirement, opt-in requirement, schedule, last run, run log.

### 6.13 Integrations & Developers
Real catalog: WhatsApp, Messenger, Instagram, Meta Ads, WooCommerce, Shopify, Google Maps (platform-level),
Paymob (existing), email (Mailjet existing). Each card: honest state (`not_connected`, `connected`, `needs_reauth`,
`error`, `pending_meta_approval`), permissions, last sync, reconnect, disconnect. Developers: API keys (scoped,
hashed, shown once), outbound webhooks (events list, HMAC secret, delivery log + retry). "REST tester" and
"Sync rules" are removed from customer UI (sync rules become connector settings).

### 6.14 Notifications
In-app + push (FCM) + email for: new order, new chat assigned, delivery delayed/failed, invoice paid/overdue,
leave request, approval needed, stock low/near expiry, AI proposal. Per-member preferences by category.

### 6.15 Raqimo Docs
Public, bilingual, SEO: `raqmio.com/docs` (and `/ar/docs`). Structure like Odoo docs: Get started · Business
types · Sales & CRM · Inbox & AI · Marketing · Tasks · Catalog & Inventory · Orders · POS · Delivery · Team & HR ·
Money · Raqimo AI · Integrations · Mobile app · Account & security · FAQ · Changelog. Each article: purpose,
who can use it (roles), step-by-step with screenshots, tips, limits/plan, related. In-app "?" deep-links.
Only documents shipped features (marketing rule: no "VAT"/"e-invoicing"/"Egypt business" wording).

### 6.16 Landing page
Rebuild `src/site` sections (prerendered, EN/AR, light/dark): hero with product motion (real UI captures, not
fake numbers), "Built for your business" type selector that swaps the showcase (retail POS, delivery tracking,
agency pipeline, freelancer invoices), modules grid, "One app on web + phone", AI section (honest about
approval), testimonials only if real, pricing (from plans), docs link, CTA sign-up. Motion: Motion/Framer +
Magic UI-style patterns (marquee, bento, number tickers only on real figures, border beams), respecting
`prefers-reduced-motion`. Lighthouse ≥ 90 performance, axe 0 serious.

## 7. Web vs mobile split

| Capability | Web | Mobile |
|---|---|---|
| Today dashboard, reports, analytics | ✅ full | ✅ summary + drill-down |
| CRM leads/deals/pipeline | ✅ full | ✅ leads, follow-ups, call/WhatsApp, quick deal update |
| Inbox | ✅ full | ✅ full + push |
| Marketing publish/insights | ✅ | ✅ insights + approve posts |
| Tasks & projects | ✅ full (boards, timeline, workload) | ✅ my tasks, comments, status |
| Catalog / inventory admin | ✅ full | ✅ lookup, scan, stocktake, receive |
| POS | ✅ primary | v2.1 mobile POS |
| Orders | ✅ full | ✅ list, status, create quick order |
| Delivery dispatch & fleet map | ✅ | ✅ owner live map |
| Courier trip + live location + proof | ❌ | ✅ **mobile only** |
| HR admin (employees, roles, shifts) | ✅ | ✅ approvals only |
| Attendance check-in/out (geofence) | ❌ | ✅ **mobile only** |
| Invoices, payments, expenses | ✅ | ✅ (existing) |
| Receipt scan (expense) | ✅ upload | ✅ camera |
| Raqimo AI chat + approvals | ✅ | ✅ + voice (existing) |
| Integrations/developers/settings | ✅ | ❌ (link to web) |
| Docs | ✅ | in-app browser link |

## 8. Design direction (both platforms)

Brand tokens are already shared: blue `#2680EB`, cyan `#1FA6C9`, emerald `#10B981`, dark bg `#050505`, surface
`#0F0F0F`, text `#F0F0F0`, light bg `#F4F6F8`, light text `#0B1220`; CTA gradient blue→cyan→emerald.
Dark default, subtle glass only on floating layers (menus, palette, dialogs, toolbars), solid cards for content,
WCAG AA in both themes, Arabic RTL first-class (logical properties, mirrored icons where directional, Arabic
font), motion 150–250 ms with reduced-motion fallback. References: shadcn/ui + Radix (structure), Magic UI
(landing motion), Material 3 (mobile components/elevation/motion), Mobbin (flow patterns for POS, courier,
inbox, onboarding). Charts: recharts on web, fl_chart on mobile; one palette for series; every chart has an
empty state and a "how this is calculated" tooltip. Icons: lucide (web), lucide/Material Symbols (mobile).
