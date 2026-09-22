# Raqimo — Open Questions & Decisions

Updated after Gate 1 (owner answers 2026-09-22). Nothing is invented; blank
config fields render nothing.

## ✅ Resolved at Gate 1

1. **Free-plan limit** → **10 invoices per month**, the counter resetting each
   month on the join-date anniversary. (Backend currently enforces a flat 10 —
   see task T-2 below to make it a monthly reset.)
2. **Pricing** → **Pro 299 EGP/mo, Business ("Enterprise") 699 EGP/mo**, publish
   on the site. Free = 10/mo. Monthly only (no annual — annual toggle dropped).
3. **Billing** → going live via **Paymob** (verification in progress). The site
   must look like a real, complete business so Paymob can review it. Checkout is
   **not yet live to users** (`pricing.billingLive = false`) → the pricing
   section shows real plans; the CTA leads to sign-up, not a fake charge.
4. **Legal name** → **"Raqimo" / "رقيمو"** for everything. No personal identity,
   no separate tech-company name, no founder name shown.
5. **Governing law** → owner said "senior option" → set to **Arab Republic of
   Egypt** (business, customers, and Paymob are Egyptian). Change if desired.
6. **Data hosting region** → verified from Supabase: **EU (Ireland, eu-west-1)**.
   (Note for Privacy Policy: data is stored in the EU, i.e. outside Egypt.)
7. **Support** → email `raqimosupport@gmail.com` confirmed; phone
   `+20 102 435 3182` confirmed; **not WhatsApp** (`phoneIsWhatsApp = false`).
   Security disclosures stay at `security@raqmio.com`.
8. **Support response time** → not specified; "senior option" → assumed
   **"within 2 business days"** (safe/keepable). Tell me to change it.

## 📌 Owner-requested product work (beyond landing/trust pages)

These are real features the owner asked to build. **None will be marketed until
truly shipped.** Recommended sequencing so the Paymob-review website ships first:

- **T-1 — Real receipt OCR.** Replace the faked `processOcr()` with a real
  server-side extraction endpoint (image → total/date/category), then wire the
  web modal to it. Needs a provider decision (OCR service vs. vision LLM). This
  is a backend feature → I'll spec it in the Phase 8 backend prompt and can
  implement once the provider is chosen. **Not** in the landing branch.
- **T-2 — Free limit = monthly reset** (currently flat 10). Backend change.
- **T-3 — Logo upload (web).** Feasible: add a logo field to the business +
  Supabase Storage + `SettingsTab` UI. Backend needs a business-logo column/route.
- **T-4 — Custom brand domain & payment portal.** Large infrastructure feature
  (per-customer domain mapping). Recommend a dedicated branch after the site &
  billing are live. Not marketed until real.
- **T-5 — Automated quarterly VAT report.** Depends on the `feat/eta` backend
  branch and touches banned tax wording — **hold until ETA is done** (owner #6).
- **T-6 — Autonomous WhatsApp reminders** → owner says mobile app, later. Not now.
- **T-7 — Brand string fix (see below).**

> Recommendation: land `feat/landing-trust-pages` (site + trust pages + store
> readiness) first — that's what unblocks Paymob. Do T-1/T-3/T-4 as follow-up
> branches so they don't block or bloat the review site. Confirm this ordering.

## 🐛 Brand-string bugs (fix under `fix(brand)` — bigger than expected)

The Arabic UI still uses the **old brand "حاسبها" (Hasabha) / "احسبها"** in many
places while English says "Raqimo" — a different retired name, worse than the
"Raqmio" typo. Occurrences: `formatters.ts:346`, `PublicInvoiceView.tsx:199`,
`QuickActionModal.tsx:211`, `LandingPage.tsx:164`, `InsightsTab.tsx:464`,
`AiAccountantTab.tsx:164,416`, `pdfGenerator.ts:209`, `metadata.json`, `README.md`.
Also `formatters.ts:346` claims Egyptian ETA/VAT compliance + auto WhatsApp send.
→ Fix all visible names to **Raqimo / رقيمو** and remove tax/auto-send wording.
Backend-generated strings (emails, PDFs, AI greeting) go in the Phase 8 prompt.

## ⏳ Still needed from owner (non-blocking for Gate 2)

- `playStoreUrl` / `appStoreUrl` — store badges hidden until provided.
- Confirm the **registered address** may appear publicly (Privacy/Terms/footer).
  Currently included (needed for Paymob/legal); say the word to omit it.
- Encryption **at rest** / **backup** claims for the Security page — Supabase
  provides these by default, but confirm before we state them.
- `policyEffectiveDate` — set on the day the legal pages go live (Phase 5).
- Apple/Google: subscriptions run through **Paymob web checkout**, not store IAP —
  the stores usually require their own billing for digital subscriptions
  (Phase 6 store note).

## Regulatory note

Egypt's PDPL (Law 151/2020) executive regulations carry a compliance deadline of
**1 November 2026**. All legal pages are drafts until reviewed by a qualified
lawyer.
