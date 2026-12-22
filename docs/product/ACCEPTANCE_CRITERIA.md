# Raqimo Web — Definition of done per core journey

Companion to `docs/product/JOURNEY_AUDIT.md` (finding IDs `F-xx`). A journey is **done** only when every criterion below passes on the QA business, with evidence tied to a commit SHA (governance `05-QUALITY-GATES.md`). Each criterion has to be **measurable** and **automated** where marked `[e2e]`. A rendered page is not a pass.

## Global (every journey, every touched screen)

- G1 `npm run build`, `npm test` green; `ui:audit` 0 problems for touched pages with a healthy backend; screenshots reviewed in dark/light, EN/AR, 390 px.
- G2 Every visible button either does what its label says or is absent. There are no buttons that lead nowhere: `[e2e]` click-through of every primary action on the page ends in a state change, a navigation to a page that contains the promised feature, or a toast.
- G3 Every route in `SECTION_DEFS` and every in-page tab has a deep link that survives a reload (`/app/<id>` renders the same view).
- G4 Loading, empty and error states exist. A request that takes longer than 10 s shows a retryable error, never an endless skeleton (F-12).
- G5 Money is formatted with `formatCurrency` everywhere, including toasts, notifications and AI text. No raw enum keys (`rent`, `instagram`, `team`) reach the UI (F-20).
- G6 AR: one digit system per screen and the ج.م label in AR. Field validation messages are bilingual, not native browser bubbles (F-21, F-22).
- G7 Every interactive element has an accessible name (axe: 0 serious or critical) (F-23).
- G8 Status shown about an integration (Connected, Active, Test mode) matches a live health check (F-06, F-16).

## J0 Sign-up and onboarding

- Given a new owner with no business type, when they first open `/app`, then the setup wizard opens. Choosing "Set up later" hides it for the session only, and Home keeps a visible "Choose your business type" card until a type is set (F-07).
- Given an untyped business, then the menu has at most 12 top-level items and offers to choose a type. The 52-item generic menu is not the default experience.
- Given the owner picks a type and finishes, then `PATCH /workspace/profile` succeeds, the menu matches `registry.ts` for that type, and the checklist shows only steps whose target exists (no "coming soon").
- `[e2e]` On a disposable test tenant (not the shared QA business): wizard in EN and AR/390, type persisted, menu matches the snapshot per type.

## J1 Invoice → paid → PDF / share

- Given a customer and a saved item, when the owner creates and shares an invoice, then the preview total equals the saved total, the share modal shows a working link, and the timeline marks "Shared" (F-17).
- Given the public link, when it is opened logged-out, then the page renders in EN and AR/390 and the owner sees "Link opened / Viewed" within 60 s.
- Given an open invoice, when "Record payment → Full balance" is saved, then the status is Paid, Still due is 0.00, and Home and Reports "Collected" increase by the same amount.
- Given a sent or paid invoice, when PDF is clicked, then a file `<invoice-number>.pdf` (> 10 KB, Arabic glyphs shaped) downloads within 10 s, on local **and** production. A failure shows a bilingual retry message and is logged server-side with the real cause (F-01).
- Given a paid invoice, void is blocked until payments are removed, and the UI explains it (already true; keep it).
- `[e2e]` create → share → public view → pay → PDF → remove payment → void, on the QA business, cleaned up after.

## J2 Expense

- Given the New expense form, an empty amount shows a bilingual inline error. A saved expense appears in the list and changes "Total shown", Home Expenses and Reports by the exact amount.
- Category chips and rows show localized labels for every stored category, legacy lowercase ones included (F-20).
- Delete asks for confirmation and removes the row and its totals.
- `[e2e]` add → verify totals → delete.

## J3 Lead → deal → invoice

- Given a new lead is saved, then it is visible in Leads within 1 s of the API response, and the list shows an "updating" cue while it reloads (F-19).
- Given Qualify with "Open a deal", then the lead leaves "New", the deal appears in Qualified with the entered value and owner, and deal history logs "Created / Stage changed" (F-18).
- Given a deal is marked Won and "Create invoice" is clicked, then a draft invoice opens directly. Its total follows the agreed rule (decision required, F-03): **deal value = amount the customer pays (VAT-inclusive)** or **net + VAT shown on the deal card before conversion**. Under either rule, the number shown on the deal equals the number on the invoice or is explicitly labelled "+ VAT".
- `[e2e]` lead → qualify → won → invoice, asserting the total rule; cleanup.

## J4 Social inbox → reply / AI

- Given no channel, then the inbox, publishing and channels pages show one "Connect" CTA that opens the Meta flow (already true).
- Given a connected WhatsApp, Messenger or Instagram tester channel, when a test message arrives, then it appears in the inbox within 10 s, creates or updates a lead, a manual reply is delivered, and an AI-drafted reply needs a human confirm before sending.
- Blocked until Meta App Review or tester roles are in place (owner action). Until then the journey is **not done**.

## J5 Automations and reminder rules

- Given reminders on with at least one offset and channel, when saved, then `GET /invoice-reminders/settings` returns the same values after a reload.
- The next daily run writes a row to "Payment reminders sent" for each eligible invoice, with status and a reason on failure. Paid and void invoices never get one.
- "Trial and account e-mails — Active" shows only when the e-mail provider is configured. Otherwise it shows "Off — e-mail not configured" (F-16).

## J6 HR (employee, attendance with geofence, leave)

- Given Add employee, the owner can choose "Send a login" or "Record only (no login)". Record-only creates no auth user and sends no e-mail (F-11).
- Given a company pin and radius, a check-in inside the radius is "inside" and one outside is "outside", with distance shown. Late status follows shift start plus grace.
- Given an employee leave request, approving it deducts the balance once, and cancelling it restores the balance.
- Icon-only map controls have accessible names (F-23). The owner's own check-in shows the owner's name (F-25).

## J7 Reports

- Home and Reports KPIs are equal for the same period (invoiced, collected, expenses, net, outstanding) `[e2e number-parity]`.
- The AI summary never contradicts a KPI on the same page: overdue > 0 ⇒ no "healthy / on track" wording. It recommends only actions Raqimo can perform or link to (F-13). Verified with 3 fixtures: no overdue, overdue > 90 days, negative net.

## J8 AI assistant

- Given a question in AR or EN, an answer grounded in real numbers arrives within 15 s, p95, on local and prod. On failure, the bilingual message names the next step (F-06).
- A create-invoice request shows a proposal card. Nothing is written until Confirm, and Reject leaves no record. Both appear in Audit & AI history.

## J9 Settings and team

- Each settings entry opens distinct content. Security & Access contains at least password change, sign-in methods and active sessions, or the entry is removed (F-08).
- Integrations "Set up" buttons land on a page that contains that integration's setup. Otherwise the card says "Not available yet" with no button (F-09).
- Developer pages (webhook verify tokens, REST tester, sync rules, Paymob webhook) are hidden from tenant owners or moved behind a staff flag (F-10). Their deep links follow G3.

## J10 Subscription

- Given a Free account, the card shows "Free", its real limits (for example "10 invoices a month") and an upgrade CTA. It never shows "renews —" or "Stop automatic renewal" (F-02).
- One source of truth for limits: the `/billing/access` limits equal `/invoices/quota` and what plan cards advertise. Gated modules are hidden or upsold for plans that exclude them (F-05).
- Given Paymob test mode, checkout → success → card shows the plan and the renewal date. Cancel renewal → "Ends <date> · won't renew". Tested on Paymob sandbox only.
