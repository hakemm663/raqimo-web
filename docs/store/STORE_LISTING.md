# Raqimo — App Store & Google Play Listing (Phase 6)

Everything below is derived from `docs/landing/FEATURE_TRUTH_TABLE.md` and
`docs/landing/DATA_INVENTORY.md`. No invented claims, ratings, or user counts.
Trust-page URLs point at the new site (live once this branch deploys).

## Shared

- **App name (≤30):** `Raqimo: Invoices & Expenses` · AR: `رقيمو: فواتير ومصروفات`
- **Category:** Business (not Finance — Raqimo records and requests payment; it
  provides no financial services and moves no money).
- **URLs:**
  - Marketing: `https://raqmio.com/en`
  - Privacy: `https://raqmio.com/en/privacy`
  - Terms: `https://raqmio.com/en/terms`
  - Support / Help: `https://raqmio.com/en/help` · Contact: `https://raqmio.com/en/contact`
  - Account deletion: `https://raqmio.com/en/delete-account`
- **Support email:** raqimosupport@gmail.com · **Phone:** +20 102 435 3182
- **Screenshots (6–8 per platform):** capture from the **real app** on a seeded
  demo account (neutral business/user, no personal email, self-consistent
  numbers). Suggested shots, each with EN + AR captions:
  1. Dashboard / "money coming in" · 2. Invoice list · 3. Create invoice ·
  4. Public invoice + pay link · 5. Expenses + receipt · 6. AI assistant Q&A ·
  7. Reports / receivables aging · 8. Arabic (RTL) home. **No mocked or
  AI-generated screens.**
- **Reviewer/demo account:** provide a pre-seeded email+password login that works
  without an Egyptian phone/SMS. Review notes: "The app records invoices and
  expenses and shows reports. Payment links open the customer's own payment
  method; Raqimo does not hold or transfer funds. The AI assistant answers
  from the user's own data."

## Short marketing copy

- **Short description (Play, ≤80):**
  - EN: `Invoices, expenses, and clear insights for your business — Arabic & English.`
  - AR: `فواتير ومصروفات ورؤية واضحة لأعمالك — بالعربية والإنجليزية.`
- **Subtitle (Apple, ≤30):** EN `Invoices & expenses, clearly` · AR `فواتير ومصروفات بوضوح`
- **Promotional text (Apple, ≤170):**
  - EN: `Send invoices, record expenses, see who owes you, and ask plain-language questions about your money — on web and mobile, in Arabic and English.`

## Full description (EN, ≤4000 — trim per store)

```
Raqimo helps business owners and freelancers keep their money clear — without
needing to be an accountant.

• Send invoices in a minute, export a clean PDF, and share a link so your
  customer can view it online.
• Record expenses, sort them by category, and attach a photo of the receipt.
• See who owes you, and what's due or overdue.
• Ask plain-language questions about your money and let the assistant draft
  invoices and expenses for you to approve.
• Open WhatsApp with a polite, ready-written payment reminder — you press send.
• Work in Arabic or English, on web and mobile, always in sync.

Raqimo is a record-keeping and insights tool. It does not provide financial,
legal, or tax advice, and it does not hold or move money — when your customer
pays, they use their own payment method.

Free plan: up to 10 invoices per month. Paid plans remove the limit.
```

AR full description: mirror the above in natural Arabic (see the site copy in
`src/site/content.ts`).

## Google Play Console

- **Financial features declaration:** No financial features (no loans, wallets,
  money transfers, or crypto). Raqimo records and requests payment only.
- **Data safety form** (from DATA_INVENTORY):

  | Data type | Collected | Shared | Purpose | Required | Encrypted in transit |
  |---|---|---|---|---|---|
  | Name, email, phone | Yes | No | Account, app functionality | Required | Yes |
  | Business & customer info | Yes | No | App functionality | Required | Yes |
  | Financial records (invoices/expenses) | Yes | No | App functionality | Required | Yes |
  | Photos (receipts) | Yes | No | App functionality | Optional | Yes |
  | App interactions / analytics | Yes | No | Analytics | Optional | Yes |
  | Contacts | Yes (on device pick) | No | App functionality | Optional | Yes |
  | Audio (voice input) | No (transcribed, not stored) | No | App functionality | Optional | Yes |

  - Assistant text is processed by a third-party AI provider (Groq) to answer
    questions — disclose as "shared with service provider for app functionality."
  - Data deletion available: **Yes** (in-app + `/delete-account`).
- **Content rating:** business/productivity, no objectionable content. Target
  audience **18+**. **No ads.**
- **Account deletion URL:** `https://raqmio.com/en/delete-account`
- **Owner note:** an organization developer account + **D-U-N-S** number are
  expected; developer details must match the D-U-N-S profile.

## Apple App Store Connect

- **Keywords (≤100, comma-separated, no competitor names):**
  `invoice,invoices,expenses,receipts,billing,small business,freelancer,accounting,finance,arabic`
- **App Privacy (nutrition label):** Data linked to the user — Contact info
  (name, email, phone), User content (invoices, expenses, receipts, customer
  info), Identifiers, Usage data. Purposes: App Functionality, Analytics. Not
  used for tracking/ads.
- **Subscriptions:** currently sold via Paymob web checkout (not store IAP).
  **Owner note / risk:** Apple (and Google) generally require their own in-app
  purchase for digital subscriptions. Decide before submitting: (a) launch as a
  free app and keep paid upgrades on the web, or (b) add store IAP. Today billing
  isn't live, so the app can ship as free.
- **Age rating:** 17+/18+ business tool, no restricted content.
- **Owner note:** finance-adjacent apps are expected to be submitted by an
  organization account, not an individual.
```
