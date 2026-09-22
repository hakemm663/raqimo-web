# Raqimo — Data Inventory (Phase 1)

_For the Privacy Policy, the Play Data-safety form, and Apple's privacy labels.
Verified from code on 2026-09-22. Anything not provable from code is marked
**[verify]** and listed in `OPEN_QUESTIONS.md` — do not guess it into a policy._

## Personal / business data collected

| Data | Where entered | Stored where | Purpose |
|---|---|---|---|
| Account: email, password (hashed by Supabase), full name, phone, locale | Supabase Auth / `/me` | Supabase Auth + Postgres | Sign-in, account, profile |
| Business profile: name (EN/AR), owner name, address, phone, email, tax number, commercial register | `SettingsTab`, `/businesses` | Postgres | Business identity on invoices |
| Bank / payout details: bank name, account no., IBAN, InstaPay handle, Vodafone Cash number | `SettingsTab` | Postgres | Shown on invoices so customers can pay |
| Customers: name (EN/AR), phone, email, company, address, balances | `/customers` | Postgres | Customer records / invoicing |
| Invoices, items, payments | `/invoices`, `/payments` | Postgres | Core product |
| Expenses + receipt images | `/expenses`, Supabase Storage (signed URLs, private) | Postgres + Storage | Expense tracking |
| AI conversation text (questions + relevant business context) | `/ai/ask` | Processed by **Groq**; conversation/threading stored backend-side **[verify retention]** | AI assistant |
| Device push token (FCM) | mobile `firebase_messaging`; backend `/notifications/token` | Postgres | Push notifications |
| Device contacts | mobile `flutter_contacts`; web contact picker | Read on-device to pick a customer **[verify if any contact data is uploaded/stored]** | Add customer from contacts |
| Voice audio | web Web Speech API; mobile `speech_to_text` (mic) | Transcribed by the browser/OS speech service (e.g. Apple/Google); **not stored by Raqimo** — only the resulting text is sent to `/ai/ask` | Voice input |
| Web usage analytics | `src/lib/firebase.ts` Firebase Analytics (`G-ZZ6ECQG36K`) **and** `@vercel/analytics` (`App.tsx`) | Google + Vercel | Product analytics (**web only**) |

## Third parties that receive data (processors)

| Processor | What it gets | Platform |
|---|---|---|
| **Supabase** (Auth, Postgres, Storage) | All account/business/customer/invoice/expense data + receipts | web + mobile |
| **Groq** (LLM) | AI questions + relevant business context | web + mobile (when `GROQ_API_KEY` set) |
| **Paymob** (payments) | Name, email, phone, amount, business/plan — **only when online billing is enabled** (currently gated on web) | web (gated) |
| **Firebase / Google** — FCM (push) | Device push token | mobile (+ backend `firebase-admin`) |
| **Firebase / Google** — Analytics | Web usage/events | **web only** |
| **Vercel** — Analytics + hosting | Web usage/events; serves the site | **web only** |
| **Apple / Google speech services** | Voice audio during dictation | device speech APIs |

**Not present** (checked, so we can say so truthfully on the data-safety forms):
no Crashlytics, no Sentry, no Facebook/Meta SDK, no Adjust/AppsFlyer/Mixpanel,
no advertising SDK, no in-app-purchase / RevenueCat SDK. Mobile `pubspec.yaml`
uses only `supabase_flutter`, `firebase_core`, `firebase_messaging`,
`speech_to_text`, `flutter_contacts`.

## Security facts (only these are provable → only these may go on the Security page)

- **In transit:** HTTPS/TLS to `api.raqmio.com` and Supabase; the web client
  requires a Bearer JWT + `x-business-id` on API calls.
- **Auth:** Supabase Auth (email + Google), JWT sessions, password policy
  (≥8 chars, upper/lower/digit/symbol — `passwordPolicy.ts`, mirrors Supabase).
- **Tenant isolation:** row-level scoping via `x-business-id` + Supabase RLS
  (client uses the publishable/anon key only; no service key in the browser).
- **Receipts:** stored in a private Supabase Storage bucket, served via
  short-lived signed URLs.
- **Secrets:** kept server-side only (backend `SECURITY.md`); the web bundle
  holds only public config.
- **Responsible disclosure:** `security@raqmio.com` (per backend `SECURITY.md`).

- **Data hosting region:** **EU — Ireland (`eu-west-1`)**, verified via the
  Supabase project (`get_project`). Note for the Privacy Policy: business data is
  stored in the **European Union**, i.e. outside Egypt — a cross-border transfer
  that must be disclosed.

**Cannot claim without proof [verify]:** encryption at rest, backup schedule,
uptime/SLA, any certification (SOC2/ISO), pen-test. (Supabase provides at-rest
encryption and backups by default, but the owner should confirm before we state
them — see OPEN_QUESTIONS.) Leave off the Security page until confirmed.

## Store-form flags

- Subscriptions are sold via **Paymob web checkout**, not store IAP. Apple/Google
  may require their in-app billing for digital subscriptions → flag to owner
  (OPEN_QUESTIONS). Today billing is gated anyway.
- App handles account creation → **Google Play requires a public
  account-deletion URL** (`/delete-account`). Deletion is already implemented
  (`DELETE /me`).
- Recommended store category: **Business** (not Finance) — Raqimo records and
  requests payment; it provides no financial services and moves no money.
