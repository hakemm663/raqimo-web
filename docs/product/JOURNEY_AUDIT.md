# Raqimo Web — Product journey audit

| | |
|---|---|
| Date | 2026-12-21 (21:05–21:45 Africa/Cairo) |
| Branch / base | `docs/product-journey-audit` from `fix/production-journey` @ `7d5f23c` |
| Environment | Web `localhost:4104` (`npm run dev`) → owner's local NestJS `localhost:3001` → prod Supabase. AI agent URL in the local backend points at a remote deployment |
| Account | QA business `QA – Raqimo Web` (`7031393b…`), role **owner**, **business type `null`** (never onboarded, `canSwitchType: true`), plan **free** |
| Method | Playwright (Chromium headless) crawl of all 53 routed sections + scripted journeys + `npm run ui:audit` (54 pages × 4 combos) + code reading for areas the QA account cannot reach |
| Evidence | Screenshots and JSON in `/private/tmp/claude-501/s/826630778306/scratchpad/pm-shots/` (shown below as `shots/…`); UI audit in `ui-audit/` (git-ignored) |
| Labels | **Observed** (seen in the browser or API response), **Executed** (a command I ran), **Inferred** (from code or reasoning, not reproduced), **Unknown** |

## 0. Headline

1. **The automated gate is green while journeys are broken.** `ui:audit` reports 5 problems out of 216 screens. All 5 come from a backend restart during the run (Observed: `ERR_CONNECTION_REFUSED`). The audit only checks that a page renders. It never clicks anything, so it misses every finding below. "Dead features" get through because no gate exercises them.
2. **Invoice → PDF is broken here** (HTTP 503). **Free accounts see a nonsense subscription card** ("—", "Active · renews —", "Stop automatic renewal"). **Deal → invoice adds 14 % VAT on top of the agreed deal value** (5,000 → 5,700).
3. Most pages are wired to the real API. No page showed fake data, and 0 page-level 4xx/5xx came back with a healthy backend (Executed: crawl). The "dead" feeling comes from:
   - an untyped business seeing all ~50 sections;
   - developer screens shown to SME owners;
   - mislabelled or duplicate pages;
   - dead-end buttons;
   - AI, PDF and Meta depending on services that were unavailable in this environment.
4. The local backend was unstable during the audit: it restarted twice (process uptime reset), `/me` hung for more than 24 s once, and `/workspace/context` took about 5 s (Executed: `curl` timing). This is environment, not product. It did expose a product weakness (F-12).

## 1. Section inventory per business type

Source: `src/features/verticals/sections.ts` (53 routed sections), `registry.ts` (per-type nav), `nav.ts` (`canSee`), backend `workspace.presets.ts` `TYPE_PRESETS`. `src/os/OsApp.tsx` `switch(section)` also has `conn-rest` and `conn-sync`. Neither is in `SECTION_DEFS`, so their URLs are not routable (F-15).

Legend: ● in the vertical's own menu · ○ reachable under "More tools" (module on, not placed) · – hidden (module off for the type). Shared tail for every typed vertical: Channels (inbox, publishing, channels\*, usage\*), Raqimo AI (ai, automations, history), Settings (profile, workspace, notifications, security, plan, integrations, webhooks). \* = owner/admin only.

| Area / sections | freelancer | agency | services | retail | pharmacy | furniture | restaurant | ecommerce | other / untyped (QA) |
|---|---|---|---|---|---|---|---|---|---|
| home (overview) | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| customers | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| crm-leads / deals / followups | ● | ● | ● | – | – | ● | – | leads ●, rest ○ | ● |
| crm-overview / contacts / companies / activities | ○ | activities ●, rest ○ | ○ | – | – | ○ | – | ○ | ● |
| proposals | ● | ● | ● | – | – | ● ("Quotations") | – | – | ● |
| products | ● (Services) | ● | ● | ● | ● (Medicines) | ● (Catalog) | ● (Menu) | ● | ● |
| tasks-projects | ● | ● | – | – | – | ● | – | – | ● |
| tasks-my / boards / calendar / timeline / workload / overview / work | my+calendar ●, rest ○ | my, boards, timeline, workload ●, rest ○ | my, boards, calendar ●, rest ○ | ○ | ○ | my ●, rest ○ | ○ | ○ | ● |
| pos (full-screen till) | – | – | – | ● | ● | – | ● | – | ● |
| ops-orders / fulfillment | – | – | – | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● |
| ops-inventory / movements | – | – | – | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● |
| ops-deliveries / tracking | – | – | – | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● / ○ | ● |
| hr-* (8 pages) | – (no attendance module) | ● | ● | ● | ● | ● | ● | – | ● |
| invoices, new-invoice, expenses, reports | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| docs | header only | ← | ← | ← | ← | ← | ← | ← | ← |

Notes:
- The QA account is untyped, so it gets `GENERIC_NAV`: 52 menu items in 9 groups (Observed, `ui-audit/desktop-light-en/home.png`). The per-type menus were checked only by **code reading** (Inferred). The type is locked once chosen, so it could not be switched.
- Pages render with real data or honest empty states for every section (Executed: `shots/crawl-d-light-en.json`, 53/53 load, 0 API errors outside the outage window).

## 2. Findings

Severity: **P0** blocks a core journey for everyone · **P1** breaks a core step or misstates money or billing · **P2** material defect with a workaround, or a misleading page · **P3** polish.
Type: Dead page · Dead feature · Broken journey step · UX bug · Copy/i18n · Visual · Process.

| ID | Sev | Type | Title | Evidence | Suspected file(s) |
|---|---|---|---|---|---|
| F-01 | P1 | Broken journey step | Invoice PDF download returns 503 | Observed: `503 GET /invoices/:id/pdf`, body `"PDF generation is temporarily unavailable"`; UI alert "We could not create the PDF right now" — `shots/j1-06-pdf-click.png` | backend `src/modules/invoices/invoice-pdf.service.ts:36-41` (Chromium launch failed); web `src/components/invoices/InvoiceDetailDrawer.tsx:105-120` |
| F-02 | P1 | Broken journey step | Subscription page is wrong for Free accounts: plan "—", "Active · renews —", and a **Stop automatic renewal** button for a plan never bought; Free tier and its 10-invoice limit are never shown | Observed: `/billing/access` = `{plan:"free",isActive:true,isTrial:false,periodEnd:null}`; `shots/j10-01-plan.png` | `src/features/billing/SubscriptionPage.tsx:63` (`currentPaid` treats `free` as paid), `:153`, `:178`, `:187-195` |
| F-03 | P1 | Broken journey step | Deal → invoice adds VAT on top of the deal value: won deal EGP 5,000 → draft invoice INV-2026-0009 **EGP 5,700**. The owner quoted 5,000 | Observed: invoice list after `POST /crm/deals/:id/invoice` — `shots/j3-11-invoice-from-deal.png`, invoices list text | backend `crm` deal→invoice conversion; web `src/os/crm/DealsPage.tsx:58` area. Needs a product decision: deal value gross or net |
| F-04 | P1 | Process | `ui:audit` and the authed e2e only render pages. No gate creates an invoice, records a payment, downloads a PDF or opens billing, so F-01–F-03 ship green | Executed: `ui-audit/report.md`: 5/216 problems, all outage | `scripts/ui-audit.ts`, `e2e/*.spec.ts` |
| F-05 | P1 | Dead feature | Entitlement data contradicts itself: `/billing/access` says `availableModules: []`, `invoiceLimit: 0`, `teamMembersLimit: 0`; `/invoices/quota` says free limit **10**. `/workspace/context` enables 12 modules, and the UI lets a free user reach CRM, HR, POS and orders, which plan cards sell as Pro/Business only | Observed: API payloads captured in this run | backend billing access + quota services; web `SubscriptionPage.tsx`, `CreateInvoiceTab.tsx:169-175`, `features/verticals/nav.ts` `canSee` |
| F-06 | P2 | Broken journey step | Raqimo AI answers nothing: `POST /ai/ask` → 503 "Raqimo AI is busy". Integrations page still says **"Raqimo AI agent — Connected"** | Observed: `shots/j8-02-ai-answer-en.png`; `dump-conn-integrations-en-1440.png` | backend `src/modules/ai/agent.client.ts:26-37` (agent at remote URL not ok); web `src/os/components/integrations/IntegrationsPage.tsx` status card |
| F-07 | P2 | Broken journey step | Untyped business: wizard can be dismissed forever ("Set up later" is stored in localStorage). The account then lives in the 52-item generic menu with no prompt to choose a type, which goes against the vision's "nothing irrelevant is shown". Only a small "Change business type or tools" button on Home remains | Observed: QA account `type:null, onboarded:false`; `ui-audit/desktop-light-en/home.png` | `src/os/OsApp.tsx:169-195`, `src/features/verticals/registry.ts` `GENERIC_NAV` |
| F-08 | P2 | Dead page | **Settings › Security & Access** renders the same `SettingsTab` as Business Profile. It has no security content (no password change, sessions or roles) | Observed: identical dumps `settings-profile` = `settings-security`; code `OsApp.tsx:265-266` | `src/os/OsApp.tsx:265`, `src/components/tabs/SettingsTab.tsx` |
| F-09 | P2 | Dead feature | Integrations › **ETA e-invoicing "Set up"** goes to Currency & tax, which has no ETA settings | Observed: `shots/j11-02-eta-setup.png` | `src/os/components/integrations/IntegrationsPage.tsx` (ETA card target) |
| F-10 | P2 | UX bug | Webhooks / REST tester / Sync rules show developer material to SME owners: `META_VERIFY_TOKEN`, "Meta app → Webhooks" setup, a curl with `<YOUR_TOKEN>`, Paymob platform webhook URL, "Paymob Test mode" | Observed: `dump-conn-webhooks-en-1440.png`, `shots/j11-01-rest-tester.png` | `src/os/components/integrations/IntegrationsPage.tsx` |
| F-11 | P2 | Dead feature | HR leave/approval journey can't start without creating a real login: **Add employee** requires an e-mail and always sends a sign-in. There is no "record only" staff option, so leave and attendance for staff without a login can't be tracked | Observed: `shots/j6-04-add-employee.png`. The rest of the HR journey was not exercised, to avoid creating accounts (Unknown) | `src/os/components/hr/TeamOverviewEmployees.tsx` |
| F-12 | P2 | UX bug | If `/me` or `/workspace/context` is slow or hangs, the sidebar stays a skeleton indefinitely. Deal-drawer actions (Move to / Edit / Delete) are missing until the role loads. There is no timeout, retry or message | Observed: `shots/j3-07b-deal-reopen.png`; diag: `/me` pending > 24 s, sidebar `aria-busy` | `src/os/context/WorkspaceContext.tsx:426-449`, `src/features/verticals/useVerticalNav.ts` |
| F-13 | P2 | Copy/i18n | AI-written summaries contradict the numbers on the same page: "cash flow is healthy… collection rate 100 %… on track with VAT and tax registration" next to EGP 2,000 owed for 111 days, plus "add your tax registration number". It also tells the owner to "file the Q4 VAT return", which Raqimo can't do | Observed: `dump-reports-en-1440.png`, `ui-audit/desktop-light-en/home.png` | backend reports/insights prompt (`intelligence` module); web `src/os/components/finance/ReportsHub.tsx` |
| F-14 | P2 | Visual | Mobile 390 px AR: invoice cards truncate the customer name to "…e Co" | Observed: `ui-audit/mobile-dark-ar/invoices.png` | `src/components/tabs/InvoicesTab.tsx` (row layout) |
| F-15 | P2 | Dead page | `/app/conn-rest` and `/app/conn-sync` work only from the in-page tab. A reload or shared link drops the user on Home | Observed: `rest.mjs` run: URL `/app/conn-rest` → reload → `/app` | `src/features/verticals/sections.ts` (missing ids) vs `src/os/OsApp.tsx:259-260` |
| F-16 | P2 | Copy/i18n | Automations says "Trial and account e-mails — **Active**". The owner memo says production has no Mailjet keys, so e-mails are dropped | Observed (copy) + Inferred (prod e-mail state) — `dump-ai-automations-en-1440.png` | `src/os/components/intelligence/AutomationsPages.tsx` |
| F-17 | P3 | UX bug | Invoice timeline shows "Shared with customer — Not yet" right after **Create & share** activated the link | Observed: `shots/j1-03-detail.png` | `InvoiceDetailDrawer.tsx:305-335` |
| F-18 | P3 | UX bug | After "Create invoice" on a won deal, the drawer offers "Open invoices" (the list), not the new draft that still has to be sent. Deal history stays "Nothing logged yet" after stage change and invoicing | Observed: `shots/j3-11-invoice-from-deal.png` | `src/os/crm/DealsPage.tsx:38-60` |
| F-19 | P3 | UX bug | Lists keep stale rows while reloading after a mutation (add lead, qualify), with no "updating" cue. With a 3–5 s API this looks like the save failed | Observed: `shots/j3-02-lead-saved.png`, `j3-05-after-qualify.png`. Inferred cause: `useLoad` keeps old data (`src/os/hr/ui.tsx:16-28`). `onSaved` does call `reload` (`CrmPages.tsx:102`) | `src/os/hr/ui.tsx` `useLoad`, `src/os/crm/CrmPages.tsx` |
| F-20 | P3 | Copy/i18n | Raw keys and unformatted numbers: expense category `rent`, deal source `instagram`, roles matrix `proposals`/`team`, "1 deals", "invoice(s)", toasts/notifications "1710 EGP", "11.4 EGP", "2000.00 EGP" | Observed: expenses, deal drawer, `hr-roles`, notifications dumps | `InvoicesTab.tsx` (expense mode), `DealsPage.tsx`, `LeaveRolesPerformancePage.tsx`, backend notification templates |
| F-21 | P3 | Copy/i18n | AR mixes digit systems and currency labels: public invoice qty "1" and "14%" in Latin digits next to Arabic-Indic amounts; Home shows "EGP" while invoices show "ج.م" | Observed: `shots/j1-07-public-invoice-ar-390.png`, `ui-audit/mobile-dark-ar/home.png` | public invoice page, `src/os/overview/BusinessOverviewPage.tsx`, `src/lib/formatters` |
| F-22 | P3 | UX bug | Form validation uses the browser's native English bubble ("Please fill out this field.") in the bilingual app | Observed: `shots/j2-02-empty-submit.png` | expense/invoice forms (`required` attributes) |
| F-23 | P3 | UX bug (a11y) | Icon-only controls with no accessible name: 2 buttons on Geofenced attendance; reminder on/off checkbox on Automations | Observed: element dumps (`""` names) | `src/os/components/hr/LocationAttendancePanel.tsx`, `AutomationsPages.tsx` |
| F-24 | P3 | Copy/i18n | Realistic fake values used as placeholders (IBAN `EG38 0010…`, phone `+20 100 293 8471`, account `1000 4829 3847`), which goes against QUALITY_GATES "no fake numbers" | Observed: `settings-profile` dump | `src/components/tabs/SettingsTab.tsx` |
| F-25 | P3 | Copy/i18n | Owner's own check-in is logged as "Team member" (owner has no employee row) | Observed: `shots/j6-02-checkin.png` | `src/os/components/hr/AttendanceShiftsPage.tsx` |
| F-26 | P3 | Dead code | Legacy `src/components/Sidebar.tsx` still imported by `App.tsx` with "Frontend-only for now" TODOs; unreachable `conn-rest/conn-sync` cases | Inferred (code) | `src/App.tsx:5`, `src/components/Sidebar.tsx:137-146` |

Not a defect (checked): invoice create → share link → public page (EN and AR/390) works. Record payment updates status to Paid live. Void requires removing payments first, and this is explained in the UI. Lead → qualify → deal → won → invoice chain works end to end. Geofence check-in/out works with location permission (`within_geofence: null` when no company pin). Reminder rules load real settings. Error state on backend outage is clear ("We couldn't load this… Try again", `shots/d-light-en--invoices.png`).

## 3. Journey narratives

**J0 Sign-up / onboarding** (read-only). The wizard (type → profile → tools → preview → checklist) renders in EN and AR/390 (`shots/j0-onboarding-step1-*.png`) and warns that the type is permanent. No write was made. Gap: it can be dismissed for good, and the untyped account then gets the full generic workspace (F-07). Sign-up itself was not run (no account creation): Unknown.

**J1 Invoice → paid → PDF/share.** New invoice with a saved item, 7-day due and 14 % VAT gives a correct preview (1,500 + 210 = 1,710). Create & share → share modal with link, WhatsApp, and Email (Email is disabled because the customer has no e-mail, with no hint why). Public page is correct in EN and AR. Record payment (Full balance) → Paid. **PDF → 503 (F-01).** Timeline misses the share (F-17). Quota line reads "2 of 10" while billing says limit 0 (F-05).

**J2 Expense.** Form validates the amount (native bubble, F-22). Save → list and totals update (3,000 → 3,250). Legacy category `rent` shows raw (F-20). The vision promises linking an expense to a deal, project or employee; the form has no such field (Inferred gap, not scored).

**J3 Lead → deal.** Add lead (it is stored as a customer, `POST /customers`) → qualify with "Open a deal" → deal in Qualified (25 %) → Won → "Create invoice" makes a draft **with VAT added** (F-03). Lists look stale under latency (F-19). Drawer actions vanish while the role loads (F-12).

**J4 Social inbox → reply / AI.** No channel is connected, and connecting Meta is out of bounds for this audit. The inbox, publishing and channels pages show honest "connect first" states with working CTAs. Reply and AI reply: **Unknown (blocked)**. Meta messaging is still at Standard access, so App Review or tester roles are needed (owner action).

**J5 Automations & reminders.** Real `/invoice-reminders/settings`, offsets, channels, language and minimum balance; AI action history and reminder log are real and empty. Not saved, to avoid real sends. Copy risk F-16.

**J6 HR.** Attendance check-in and check-out works with geolocation. Shifts and leave show empty states. The employee → leave → approval chain is blocked by F-11.

**J7 Reports.** Real numbers, consistent with Home (invoiced 1,710 · collected 1,710 · expenses 250 · net 1,460 this month). The AI summary contradicts them (F-13).

**J8 AI assistant.** UI, history and voice button render. Every ask → 503 (F-06).

**J9 Settings / team invite.** Profile saves to the API (not submitted). "Security & Access" duplicates Profile (F-08). Team invite = HR › Add employee, which always e-mails (F-11).

**J10 Subscription.** Plans come from the API and Paymob card payments are available. The current-plan card is broken for Free (F-02). Checkout was not started (no payments allowed).

**J11 Connections.** Integrations status cards are real but partly misleading (F-06, F-09). Developer tooling is exposed (F-10). Deep links are dead (F-15).

## 4. Top-10 prioritized backlog

| # | Finding | Why first | Owner (suggested) |
|---|---|---|---|
| 1 | F-01 PDF 503: verify prod `/invoices/:id/pdf`, fix the local Chromium launch, log the real launch error | Core "get paid" artifact; owner's main complaint | Backend |
| 2 | F-02 + F-05 Free plan card and one entitlement source | Billing trust; RQ-009 | Web + Backend billing |
| 3 | F-03 Deal value vs invoice VAT decision, then implement | Money correctness | PM decision → Backend |
| 4 | F-04 Journey e2e gate (create invoice → pay → PDF → void; plan page; deal → invoice) on the QA business | Stops regressions shipping green | QA |
| 5 | F-06 AI availability + truthful Integrations status | Headline feature dead locally; status lies | Backend/AI + Web |
| 6 | F-07 Untyped-business path: re-prompt the type, compact menu | First-run experience | Web |
| 7 | F-12 Workspace-context timeout/retry + visible error | Whole navigation can disappear | Web |
| 8 | F-08 / F-09 / F-15 Remove or fill dead pages and buttons | Direct "dead pages" complaint | Web |
| 9 | F-10 Hide developer tooling behind a Raqimo-staff flag | Wrong audience, support load | Web |
| 10 | F-11 "Record only" employee option (no login) | Unblocks HR journey | Backend + Web |

## 5. Test data created and cleanup (QA business only)

| Record | Action taken | State now |
|---|---|---|
| Invoice INV-2026-0004 (EGP 1,710, "QA – PM journey audit") + payment 1,710 | Payment removed, invoice voided | **Void** (invoices can't be deleted by design) |
| Draft invoice INV-2026-0009 (EGP 5,700, from deal) | Voided | **Void** |
| Deal "QA – PM Audit Deal" | `DELETE /crm/deals/3b82401d…` → deleted | Gone |
| Expense "QA – PM audit expense (throwaway)" EGP 250 | `DELETE /expenses/9da1ab74…` → deleted | Gone |
| Lead/customer "QA – PM Audit Lead" (+201000000999) | Delete refused: "customer has invoices" | **Remains** (linked to void INV-0009) |
| Attendance 2026-12-21 for the QA owner (clock-in/out, lat 30.0444 lng 31.2357) | No delete in UI | **Remains** |

No e-mails or messages were sent, no accounts were created, nothing was paid and no settings were saved. The public link view of INV-0004 created an "Invoice viewed" notification on the QA business. Other agents were creating and voiding invoices on the same QA business during this run (INV-0005…0014, "Created by t…"). Those are not mine.
