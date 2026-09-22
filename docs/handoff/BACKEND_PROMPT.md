# Backend work to make `feat/landing-trust-pages` fully work — prompt for Raqimo backend

> Paste this into a fresh Claude Opus session opened at the **raqimo-backend**
> repo root. It is self-contained. Do the work on a branch off `development`,
> test it on **staging** against the web preview, and only then open a PR to
> `main`. The web branch must not merge to `main` until this is done and tested.

## Context

The Raqimo web team built a new, crawlable marketing + trust site and some UI
that needs backend endpoints. Repo: **raqimo-web**, branch
`feat/landing-trust-pages`. The site is static HTML at `/en/*` and `/ar/*`; the
React app lives at `/app`, `/auth`, `/i/:token`, `/pay/:token`. Web talks to this
backend at `https://api.raqmio.com/api/v1` (Bearer JWT + `x-business-id`).

**The one rule:** everything the site and app say must be TRUE of the product.
See `raqimo-web/docs/landing/FEATURE_TRUTH_TABLE.md` and `DATA_INVENTORY.md`.
Do not add features the site claims but code lacks; if you can't finish one, tell
the owner rather than faking it.

Facts already settled (don't re-litigate): pricing **Free 0 / Pro 299 / Business
699 EGP**, free = **10 invoices/month reset on the join-date anniversary**; data
hosting **EU/Ireland (eu-west-1)**; AI provider **Groq**; ETA e-invoicing is a
**stub** and must not be surfaced; brand is **Raqimo / رقيمو** everywhere.

## What to build

### 1. Contact form — `POST /contact` (public)
The site posts here (proxied same-origin via Vercel `/api/contact` →
`api.raqmio.com/api/v1/contact`).
- **Request JSON:** `{ name, email, topic, message, locale }` where
  `topic ∈ {Support, Sales, Privacy request, Account deletion, Other}` (accept the
  Arabic labels too), `locale ∈ {en, ar}`.
- **Validation:** name 1–120, email valid, message 1–4000, topic in the set.
  Reject with `400 { message }` (array or string) — the web surfaces a generic
  error. There is also a **honeypot** field `company_website` the web strips; if
  the backend ever receives it non-empty, silently accept (200) and drop.
- **On success (200 `{ ok: true }`):** store the submission (table
  `contact_messages`: id, name, email, topic, message, locale, ip, user_agent,
  created_at; retention e.g. 24 months), **email `raqimosupport@gmail.com`** with
  the details, and send the sender a short **auto-reply in their `locale`**.
- **Abuse controls:** rate-limit per IP and per email (e.g. 5/hour), max body
  size, server-side validation, basic spam heuristics. No secrets in logs.

### 2. Account deletion (web-initiated) — verified
The app already deletes via `DELETE /me` (authenticated). Add a **web request**
path for people who can't sign in (the `/delete-account` page + contact form
topic "Account deletion"):
- Accept a deletion request tied to an email. **Never delete on an unverified
  request** — send an email link or OTP to the account email and require
  confirmation.
- On confirmation, run the same deletion as `DELETE /me` (profile + owned
  businesses + their customers/invoices/expenses/receipts). Keep only what law
  requires (e.g. completed-payment records); remove from backups on the normal
  cycle. Send a confirmation email. Write an audit-log entry.
- Timeline and "what's kept vs deleted" must match
  `raqimo-web/src/site/legal.ts` (delete-account + privacy).

### 3. Privacy / data requests
For contact `topic = "Privacy request"`, route to a handler/queue for
access/export/correction, and acknowledge to the sender. Log who handled it.

### 4. Business logo upload (web Settings uses this)
The web calls, mirroring the expense-receipt signed-upload flow:
- `POST /businesses/:id/logo/upload-url` `{ fileName, contentType, fileSizeBytes }`
  → `{ signedUrl, storagePath }` (short-lived signed PUT to a **private** bucket).
- `POST /businesses/:id/logo/complete` `{ storagePath }` → `{ logoUrl }`
  (persist `logo_url`/`logo_path` on the business; return a served URL —
  signed or public-read as you prefer, but consistent).
- `DELETE /businesses/:id/logo` → removes the file + clears the column.
- `GET /businesses/:id` must include `logo_url`.
- Accept png/jpeg/webp/svg, ≤5MB. Scope by `x-business-id` + role (owner/admin).
- Use the logo on backend-generated invoice PDFs where a business logo applies.

### 5. Free-plan limit = monthly reset
Today `invoices.service.ts` enforces a flat 10. Change to **10 per calendar month
measured from the account/business join date** (rolling monthly window), matching
the site's Free-plan copy. Keep the clear `403`/`400` message the web shows.

### 6. Pricing as one source of truth
`GET /billing/plans` already returns Free/Pro/Business (0/299/699 EGP). Ensure the
web, mobile, and site never disagree. When online billing goes live, the site's
`site.config.ts` `pricing.billingLive` flips to `true` and the app's subscribe
flow uses Paymob (`/billing/checkout` + `/billing/webhook/paymob`). Verify that
flow end-to-end before enabling.

### 7. Brand-string fix (backend-generated content)
Replace any old brand strings in backend output — emails, invoice PDFs, the AI
assistant system prompt/greeting, push notifications — with **Raqimo / رقيمو**.
Remove any "Egyptian ETA/VAT/tax-compliant" or "autonomous WhatsApp" claims from
AI system prompts and templates (WhatsApp reminders are a hand-off the user
sends). The web already fixed its side (the old Arabic name "حاسبها"/Hasabha and
the AI greeting).

### 8. Security & config
- Secrets in env only (Groq, Paymob, service-role, SMTP). None in responses/logs.
- **CORS:** allow only `https://raqmio.com` (and the Vercel preview origin) for
  browser-facing endpoints; the contact form arrives server-side via the Vercel
  proxy, so also accept that path.
- Log without personal data; wire error monitoring.

## Tests (required before staging → main)
Unit + integration for every endpoint above, including abuse cases:
- contact: valid submit emails support + auto-replies; invalid email → 400;
  oversized message → 400; missing consent handled client-side but server still
  validates; honeypot filled → silently dropped; rate-limit trips after N.
- deletion: unverified request never deletes; verified request deletes the right
  rows and writes an audit entry; confirmation email sent.
- logo: upload-url + complete round-trip stores `logo_url`; wrong type/size → 400;
  cross-business access → 403; delete clears it.
- free-limit: 11th invoice in a month → blocked; new month → allowed.

## Git & release (do not skip)
1. Branch from `development` (e.g. `feat/web-support-endpoints`).
2. Conventional commits; open PR into **`development`**.
3. Deploy to **staging**; point a web preview at staging and run end-to-end:
   submit the contact form (receive the support email + auto-reply), upload a
   logo from Settings, run a web deletion request on a test account.
4. Owner approval → PR `development → main` → production deploy → smoke test on
   production → report results back.

## Definition of done (whole project)
- `curl https://raqmio.com/en` and `/ar` return full HTML content.
- Footer on every page with the correct email + phone; all legal pages live.
- Contact form delivers to the support inbox and auto-replies.
- Account deletion works end to end (in-app and web-verified).
- Business logo upload works from web Settings and shows on invoices.
- Store-listing URLs all resolve. No invented claims anywhere.
