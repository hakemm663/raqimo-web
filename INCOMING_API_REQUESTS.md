# INCOMING API REQUESTS

This file is the communication channel between the **mobile** (Flutter) and **web** teams and the backend team.  
File a request here when you need a new endpoint, a shape change, or a clarification.  
The backend team replies inline under each request with the final endpoint and exact response shape.

> **Authoritative contract:** always defer to the live OpenAPI doc at  
> `GET /api/v1/docs` (Swagger UI) · `GET /api/v1/docs-json` (raw JSON) · `openapi.json` in the repo root (dev only).

---

## How to file a request

Copy the template below, fill it in, and open a PR that adds the entry to the **Pending Requests** section.

```
### REQ-XXX — <Short title>

| Field        | Value |
|--------------|-------|
| Client       | mobile / web |
| Date         | YYYY-MM-DD |
| Endpoint     | METHOD /api/v1/path |
| Need         | What data do you need and why? |
| Proposed shape | (paste a JSON example of what you expect) |
```

---

## Pending Requests

### REQ-003 — Payment recording endpoint shape

| Field | Value |
|-------|-------|
| Client | web |
| Date | 2026-09-11 |
| Endpoint | POST /api/v1/payments |
| Need | Web currently calls `POST /payments` with `{ invoiceId, amount, paymentMethod, reference?, notes? }` to record a payment and mark an invoice paid. Need confirmation that this is the correct endpoint and body shape, or whether it should be `POST /invoices/:id/payments`. |
| Proposed shape | `{ "invoiceId": "uuid", "amount": 11400, "paymentMethod": "InstaPay", "notes": "Paid via app" }` |

### REQ-004 — Business profile PATCH body shape

| Field | Value |
|-------|-------|
| Client | web |
| Date | 2026-09-11 |
| Endpoint | PATCH /api/v1/businesses/:id |
| Need | Web sends camelCase keys (`name`, `nameAr`, `ownerName`, `taxNumber`, `defaultCurrency`, `defaultVatRate`, `bankDetails`) when updating the business profile from Settings. Please confirm the accepted field names match the NestJS DTO, or provide the exact field list. |
| Proposed shape | `{ "name": "Raqimo Tech", "nameAr": "رقيمو", "ownerName": "Mohamed", "defaultCurrency": "EGP", "defaultVatRate": 14, "bankDetails": { "bankName": "CIB", "iban": "EG..." } }` |

---

## Responses to Requests

| REQ # | Title | Final endpoint | Response shape summary | Resolved |
|-------|-------|---------------|------------------------|----------|
| REQ-001 | Swagger / OpenAPI contract | `GET /api/v1/docs` (UI) · `GET /api/v1/docs-json` (JSON) · `openapi.json` in repo root | Full OpenAPI 3 document auto-generated from all controllers and DTOs | ✅ 2026-09-10 |
| REQ-002 | Invoice PDF download | `GET /api/v1/invoices/:id/pdf` (auth+X-Business-Id) · `GET /api/v1/public/invoices/:token/pdf` (public) | `application/pdf`, `Content-Disposition: attachment; filename="<invoice_number>.pdf"`. Raqimo-branded, A4, RTL-aware. Issuer = business details. Includes payment instructions (bank, InstaPay, wallet) when set. | ✅ 2026-09-11 |

---

## Current Contract (auto-generated summary — 2026-09-10)

All routes are prefixed `/api/v1`. Auth: `Authorization: Bearer <supabase-jwt>`.  
Business-scoped routes additionally require the `X-Business-Id: <uuid>` header.

### health
| Method | Path | Summary |
|--------|------|---------|
| GET | `/health` | Liveness / readiness probe (public) |

### businesses
| Method | Path | Summary |
|--------|------|---------|
| GET | `/businesses` | List businesses the caller belongs to |
| POST | `/businesses` | Create a new business |
| GET | `/businesses/:id` | Get a business by ID |
| PATCH | `/businesses/:id` | Update business details |
| GET | `/businesses/:id/members` | List business members |

### customers _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/customers` | List customers (search, pagination) |
| POST | `/customers` | Create a customer |
| GET | `/customers/:id` | Get a customer |
| GET | `/customers/:id/statement` | Customer statement + outstanding balance |
| PATCH | `/customers/:id` | Update a customer |
| DELETE | `/customers/:id` | Delete a customer (blocked if has invoices) |

### invoices _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/invoices` | List invoices (status/customer/date filter, pagination) |
| POST | `/invoices` | Create an invoice |
| GET | `/invoices/:id` | Get a full invoice with items + customer |
| GET | `/invoices/:id/pdf` | **Download branded PDF** (auth + X-Business-Id) |
| PATCH | `/invoices/:id` | Update invoice / replace items |
| DELETE | `/invoices/:id` | Void an invoice |
| POST | `/invoices/:id/share` | Get or create a public share link |

### products _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/products` | List products / services |
| POST | `/products` | Create a product (roles: owner, admin, accountant) |
| GET | `/products/:id` | Get a product |
| PATCH | `/products/:id` | Update a product (roles: owner, admin, accountant) |
| DELETE | `/products/:id` | Delete a product (roles: owner, admin) |

### payments _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/payments` | List payment records |
| POST | `/payments` | Record a payment |
| PATCH | `/payments/:id` | Update a payment |
| DELETE | `/payments/:id` | Delete a payment |

### expenses _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/expenses` | List expense records (category/date filter) |
| POST | `/expenses` | Record an expense |
| PATCH | `/expenses/:id` | Update an expense |
| DELETE | `/expenses/:id` | Delete an expense |

### reports _(requires X-Business-Id)_
All report endpoints accept optional `?from=YYYY-MM-DD&to=YYYY-MM-DD`. Default: last 30 days.

| Method | Path | Summary |
|--------|------|---------|
| GET | `/reports/home-dashboard` | **Primary home screen endpoint** — KPIs + change %, trend, outstanding |
| GET | `/reports/summary` | Business KPI summary |
| GET | `/reports/series` | Revenue/expense time series |
| GET | `/reports/top-customers` | Top 5 customers by revenue |
| GET | `/reports/expenses-by-category` | Expenses by category |
| GET | `/reports/receivables-aging` | Aging buckets for overdue invoices |
| GET | `/reports/cash-flow` | Cash in vs cash out |
| GET | `/reports/vat-summary` | VAT output / input / net |
| GET | `/reports/dashboard` | Full dashboard summary (RPC) |

### ai _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/ai/status` | Is the AI accountant enabled? |
| POST | `/ai/ask` | Chat with the AI accountant (may return a proposal) |
| POST | `/ai/parse-invoice` | Parse natural language into an invoice draft |
| POST | `/ai/confirm/:id` | Execute a pending AI proposal |
| POST | `/ai/reject/:id` | Discard a pending AI proposal |
| GET | `/ai/alerts` | Smart CFO alerts (pure Postgres, no AI model call) |
| POST | `/ai/whatsapp-reminder` | Generate WhatsApp payment reminder + wa.me link |

### team _(requires X-Business-Id)_
| Method | Path | Summary |
|--------|------|---------|
| GET | `/team` | List team members and roles |
| POST | `/team/invite` | Invite a member by email (roles: owner, admin) |
| PATCH | `/team/:userId/role` | Change a member's role (roles: owner, admin) |
| DELETE | `/team/:userId` | Remove a member (roles: owner, admin) |

### billing
| Method | Path | Summary |
|--------|------|---------|
| GET | `/billing/plans` | List subscription plans (public) |
| GET | `/billing/subscription` | Current subscription (X-Business-Id required) |
| POST | `/billing/checkout` | Start Paymob checkout (X-Business-Id required) |
| POST | `/billing/cancel` | Cancel subscription at period end (X-Business-Id required) |
| POST | `/billing/webhook/paymob` | Paymob callback — HMAC-verified, public |

### notifications
| Method | Path | Summary |
|--------|------|---------|
| POST | `/notifications/token` | Register FCM push-notification token |
| DELETE | `/notifications/token` | Remove FCM token on logout |

### public (no auth)
| Method | Path | Summary |
|--------|------|---------|
| GET | `/public/invoices/:token` | View a shared invoice by its public token (WhatsApp links) |
| GET | `/public/invoices/:token/pdf` | **Download branded PDF** (no auth — same token as share link) |

---

## Pending Requests

### REQ-005 — Public invoice payment recording

| Field        | Value |
|--------------|-------|
| **Requested by** | web team |
| **Date** | 2026-09-11 |
| **Priority** | Medium |

**Problem:** The public invoice page (`/i/:token`) lets customers confirm they have paid (e.g. via InstaPay). Currently the web can only update local state — there is no unauthenticated endpoint to record a payment linked to a share token.

**Proposed endpoint:**
```
POST /api/v1/public/invoices/:token/pay
Body: { amount: number, method: "InstaPay" | "Vodafone Cash" | "bank_transfer" | "cash" }
Response: { success: true, invoiceId: string, status: "paid" | "partial" }
```

**Notes:**
- Must be public (no auth). Rate-limit by IP.
- The amount must not exceed invoice remaining balance (enforce on server).
- Inserts a `payments` row and triggers the existing DB trigger to update `invoices.amount_paid` and `invoices.status`.
- The business owner sees the payment immediately in their dashboard (real-time sync with mobile).
