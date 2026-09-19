# Raqimo Web — Premium UI Refactor Brief (Intelligence Engine)

> Master spec for the `feat/intelligence-engine-ui` branch. Backend contracts are on
> `raqimo-backend@feat/raqimo-intelligence-engine`. The web talks to the Raqimo REST
> API only (never Supabase for data); the one exception is **Supabase Realtime** for
> live updates (`invoice_events`, `notifications`) using the user's JWT so RLS applies.

## Design principles (non-negotiable)
- Premium and calm; a "CFO for someone who knows nothing about accounting".
- Bilingual AR/EN with full RTL; charts follow the `dataviz` skill.
- Money is computed server-side — never recompute totals in the browser.
- The customer never sees anything internal (cost/margin) — owner-only.
- Every "smart" number is explained in one plain sentence.

## Global API contract
- Base `${API_BASE}/api/v1`; business-scoped calls send `Authorization: Bearer <jwt>` + `X-Business-Id: <uuid>`.
- Errors `{ statusCode, message }`. Canonical shared invoice URL: `${APP_PUBLIC_URL}/i/<share_token>`.

## Endpoints (all exist on the backend branch)
### Invoices
- `POST /invoices` — body has no totals; items may carry `productId?`, **`costPrice?`** (PRIVATE). `status` defaults to `sent` (pass `draft` for save-for-later). Server clamps future issueDate to today (Cairo).
- `POST /invoices/:id/send` — draft→sent, returns `{ url, token, invoiceNumber, total, currency }`.
- `POST /invoices/:id/share` — same shape for already-sent.
- `GET /invoices`, `GET /invoices/:id` — full record incl. `public_share_token`, nested `customer`, `items`.
- `GET /invoices/:id/pdf` (auth), `GET /public/invoices/:token/pdf` (customer).
- `GET /invoices/:id/timeline` — `{ data:[{id,type,channel,meta,created_at}] }` newest first; type: `sent→delivered→link_opened→viewed→pdf_downloaded→paid`.
- `POST /invoices/:id/pay` — `{ amount, method(cash|instapay|mobile_wallet|bank_transfer|card|cheque|other), currency?, reference?, paidAt?, remainderDueDate?, remainderNote? }` → `{ payment, invoice, remainder }`.

### Installments
- `GET /installments?invoiceId=<uuid>` — `{ data:[{id,invoice_id,seq,due_date,amount,status(pending|paid|overdue|cancelled),note,invoice}] }`.

### Products intelligence
- `GET /products/insights` — `{ totals:{products,sold,revenue}, bestSellers[], marginLeaders[], slowMovers[], missingCost[] }`; rows carry `times_sold,total_qty,total_revenue,last_sold_at,unit_margin,margin_pct`.
- CRUD `GET/POST/PATCH/DELETE /products` (create/update accept `costPrice`).

### CFO dashboard
- `GET /reports/cash-flow-forecast?days=90` → `{ expected_total, from_installments, from_open_invoices, overdue_amount }`.
- `GET /reports/burn-rate` → `{ monthly_revenue, monthly_expenses, monthly_net, burning, monthly_burn, runway_months, expected_inflow_90d }`.
- `GET`/`PUT /reports/fiscal-settings` → `{ fiscal_year_start_month, monthly_budget, currency }`.
- Existing: `summary, series, home-dashboard, receivables-aging, cash-flow, vat-summary, top-customers, expenses-by-category, dashboard`.

### Notifications + FCM
- `GET /notifications` → `{ data:[{id,type,title_en,title_ar,body_en,body_ar,data,read_at,created_at}], unread }`.
- `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- `POST /notifications/token { fcmToken, platform:"web" }`, `DELETE /notifications/token { fcmToken }`.
- `GET /notifications/account-health` → `{ percent, completed, total, missing:[{key,labelEn,labelAr}] }`.
- Realtime badge via `notifications` table (`filter: user_id=eq.<uid>`).
- Types: `account_health, invoice_created, invoice_voided, invoice_viewed, payment_received, installment_due, overdue_alert, subscription_activated`.

## Realtime (the only browser-side Supabase use)
```js
supabase.channel('inv-'+invoiceId)
  .on('postgres_changes', { event:'INSERT', schema:'public', table:'invoice_events', filter:`invoice_id=eq.${invoiceId}` }, cb)
  .subscribe();
```
Public `/i/:token` page logs `viewed` server-side on load. Open-tracking pixel: `${API_BASE}/api/v1/public/invoices/:token/pixel.gif` embedded in the message body.

## Screens (checklist / build order)
1. **Invoice create** — live-by-default, private cost-price field, method-aware.
2. **Invoice detail** — live timeline stepper (Realtime), Mark-Paid card, installments, share to `/i/:token`.
3. **Public invoice page** (`/i/:token`) — premium customer view; redirect old `/pay/:number` → `/i/:token`.
4. **Notifications** — bell, panel, realtime badge, web push opt-in.
5. **Products Intelligence** — insights screen + cost nudges.
6. **CFO Dashboard** — cash-flow forecast, burn-rate, fiscal-year onboarding, storytelling KPI cards.
7. **Home** — account-health ring + smart summary.

## Guardrails (Reviewer enforces)
- Never display `costPrice` / `unit_margin` / `margin_pct` on any customer-facing/shared surface.
- No Supabase data reads from the browser — REST only; Realtime only for `invoice_events` + `notifications` with the user JWT.
- Full RTL + Arabic; pick `title_ar/body_ar` when locale is `ar`.
- Charts follow `dataviz`; no jargon without a one-tap explanation.
