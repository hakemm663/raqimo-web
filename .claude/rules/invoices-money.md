---
paths:
  - "src/components/invoices/**"
  - "src/components/expenses/**"
  - "src/components/PublicInvoiceView.tsx"
  - "src/features/billing/**"
  - "src/lib/vat.ts"
  - "src/utils/formatters.ts"
  - "src/utils/reportsMetrics.ts"
  - "test/unit/invoice-totals.test.ts"
  - "test/unit/formatters.test.ts"
  - "e2e/invoices.spec.ts"
  - "e2e/public-invoice.spec.ts"
  - "e2e/number-parity.spec.ts"
---

Money in the web app: invoices, payments, expenses, the public invoice page, reports numbers and the subscription page. The backend and Postgres are the source of truth for every amount.

- Key files: `src/components/invoices/InvoiceDetailDrawer.tsx`, `RecordPaymentModal.tsx`, `src/components/expenses/ExpenseFormModal.tsx`, `src/components/PublicInvoiceView.tsx` (public `/i/...` link), `src/features/billing/SubscriptionPage.tsx`, `src/lib/vat.ts`, `src/utils/formatters.ts`, `src/utils/reportsMetrics.ts`; API calls in `src/lib/api.ts` (`/invoices`, `/payments`, `/invoices/:id/pdf|send|share|shared|timeline|pay`, `/invoices/quota`, `/billing/*`).
- Invariant: totals, VAT, balances and statuses are computed by the backend (Postgres triggers/views). The UI displays them; it never recomputes a stored total and sends it back. Preview math in a form is display-only.
- VAT label: `vatPercent(subtotal, discount, rate, amount)` returns the rate only when the amount equals (subtotal − discount) × rate, else `null` (mixed-rate bill, show "VAT" alone). Same rule as the backend PDF (`invoice-pdf.service` `vatPercent`); change both together.
- Deleting an invoice is a void on the backend (`DELETE /invoices/:id` → `status: 'void'`), not a hard delete. The backend allows it only while nothing is paid (`can_void`); use the `can_*` flags the API returns (`can_edit_items`, `can_void`, `can_record_payment`) instead of re-deriving rules from `status`.
- PDF comes from the backend (`GET /invoices/:id/pdf`, fetched with the bearer token). There is no client-side PDF renderer in `package.json` (CLAUDE.md's "PDF via jspdf" is out of date).
- Dates: "today" is the business date in Cairo, `businessToday()` in `formatters.ts` (`Africa/Cairo`), the same calendar as the backend. Never `new Date().toISOString().slice(0, 10)`.
- Currency: `formatCurrency(amount, currency, isArabic)` (EGP default; Arabic suffixes ج.م / ر.س / د.إ). Arabic formats with `ar-EG`. `e2e/number-parity.spec.ts` asserts Home shows exactly the `collected`/`outstanding` that `GET /reports/home` returns (the client never recomputes financial figures; the backend's METRICS.md defines them).
- Billing: `startCheckout(plan)` returns a Paymob `checkoutUrl`; after redirect the page polls `getCheckoutStatus(merchantOrderId)`. The subscription becomes paid only via the backend's HMAC-verified webhook, never from the redirect.
- Test: `npm test` (`invoice-totals`, `formatters`, `reportTrend`, `dashboard` unit tests), `npm run build`, e2e `invoices.spec.ts` / `public-invoice.spec.ts` / `number-parity.spec.ts` against a local backend with the QA account; UI `AUDIT_ONLY=invoices,expenses,reports npm run ui:audit`.
