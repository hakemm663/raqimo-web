# Wireframes (Phase 2)

ASCII layouts for every page. Each block notes the truth-table row (#) or
`site.config` field it draws from. Blocks with nothing true to say are dropped.
Every page exists at `/en/...` and `/ar/...` (RTL mirrors the layout via logical
properties). Header + footer are shared. Default theme dark; light supported.

## Shared header (all pages)

```
┌───────────────────────────────────────────────────────────────────────┐
│ [R] Raqimo رقيمو            Features  Pricing  Help   [العربية] [Sign in]│
│     Your Business, Clearly.                                    [Start free]│
└───────────────────────────────────────────────────────────────────────┘
```
- Logo → RaqimoLogo (`/raqimo_logo.png`). Brand name from config.
- Nav: Features (#anchor), Pricing (only if `pricing.published`), Help.
- Language switch keeps the same page (`/en/x` ↔ `/ar/x`).
- "Sign in" → `/auth`; "Start free" → `/auth?mode=signup` (real app routes).

## Shared footer (all pages)

```
┌───────────────────────────────────────────────────────────────────────┐
│ [R] Raqimo — Your Business, Clearly.                                    │
│                                                                         │
│ Product          Company         Legal                Contact          │
│ · Features       · About         · Privacy Policy      raqimosupport@…  │
│ · Pricing*       · Contact       · Terms               +20 102 435 3182 │
│ · Help / FAQ     · Security      · Refunds & Cancel.   Raqimo           │
│ · Web app login                  · Delete account      <address if set> │
│ [Store badges — only if playStoreUrl/appStoreUrl set]                   │
│ ─────────────────────────────────────────────────────────────────────  │
│ [العربية/English]                        © 2026 Raqimo                   │
└───────────────────────────────────────────────────────────────────────┘
```
`*Pricing` shown only if `pricing.published`. Email=mailto, phone=tel (not
labelled WhatsApp). Address only if `registeredAddress` set. © uses current year.

## 1. Landing `/en`, `/ar`

```
┌── HERO ────────────────────────────────────────────────────────────────┐
│  • On your phone and on your desk — your business in one place           │
│                                                                         │
│         Your Business, Clearly.                                         │
│  Invoices, expenses, collections, and AI-powered insights — one place.  │
│                                                                         │
│         [ Start free ]   [ See how it works ↓ ]                         │
│                                                                         │
│   ┌─────────── laptop screenshot ───────────┐   ┌── phone ──┐          │
│   │  (real dashboard, seeded demo data)      │   │ (mobile)  │          │
│   └──────────────────────────────────────────┘   └───────────┘         │
│   Web dashboard   ·   Mobile app   ·   AI business assistant            │
└─────────────────────────────────────────────────────────────────────────┘
```
Tagline (config). Hero device frames = real screenshots (POSTER_AUDIT), not the
poster. Pillars mirror the poster's three.

```
┌── WHAT YOU CAN DO TODAY (4–6 cards, each = one truth-table row) ────────┐
│  [Receipt] Send invoices        [Wallet] Record expenses + receipts     │
│   (#1,#2,#3)                      (#7,#8)                                │
│  [Users] See who owes you       [Sparkles] Ask about your money          │
│   (#5,#13,#14 receivables)        (#10,#11 — AI, confirm-first)          │
│  [Globe] Web + mobile, in sync  [Languages] Arabic & English            │
│   (#25)                           (#22,#23,#24)                          │
└─────────────────────────────────────────────────────────────────────────┘
```
Each card: icon + one plain-verb sentence from the truth table's "safe sentence"
+ (Phase 5) a real screenshot. **No** OCR, forecasting-as-score, ETA, or
"autonomous" cards.

```
┌── HOW IT WORKS (real sequence) ─────────────────────────────────────────┐
│  1 Sign up   →   2 Add a customer   →   3 Send an invoice   →   4 Get paid│
└─────────────────────────────────────────────────────────────────────────┘
┌── AI ASSISTANT ─────────────────────────────────────────────────────────┐
│  Ask in plain words. Example chips:                                      │
│   “Who owes me money?”  “How much did I make this month?”  “What should  │
│   I focus on?”                                                           │
│  Note: answers are based on the data you enter and are not professional  │
│  financial or accounting advice.                (#10, #11)               │
└─────────────────────────────────────────────────────────────────────────┘
┌── WEB + MOBILE ─────────────────────────────────────────────────────────┐
│  Same account, in sync. [App Store] [Google Play]  ← only if URLs set    │
└─────────────────────────────────────────────────────────────────────────┘
┌── PRICING (only if pricing.published) ──────────────────────────────────┐
│   Free            Pro (Most popular)        Business                     │
│   0 EGP/mo        299 EGP/mo                 699 EGP/mo                   │
│   10 invoices/mo  Unlimited invoices         Everything in Pro           │
│   PDF + links     AI assistant (voice+text)  Multi-currency, dedicated   │
│   Expense track   WhatsApp reminders         support                     │
│   [Start free]    [Start free]               [Start free]                │
│   Online checkout is coming soon — start free today.  (billingLive=false)│
└─────────────────────────────────────────────────────────────────────────┘
┌── FAQ (accordion, every answer true) ───────────────────────────────────┐
│  Who makes Raqimo? · Where is my data stored & who sees it? (EU/Ireland) │
│  Does Raqimo hold/move my money? (No) · Can I export/delete my data?     │
│  Free plan & limits? · Arabic & English? Devices? · Contacting support?  │
└─────────────────────────────────────────────────────────────────────────┘
┌── FINAL CTA ──────────  Ready to get started?  [Create account] [Sign in]┘
```

## 2. About `/about`
```
H1 About Raqimo
Lead: what Raqimo is (record-keeping + insights tool), who it's for.
"Who makes Raqimo?" → operated by Raqimo (config.legalEntityName). No founder/
year lines unless config set. Mission (true, non-hype). Link: Contact, Security.
```

## 3. Contact `/contact`
```
H1 Contact   |  Email (mailto) · Phone (tel) · Response time (config)
Form: Name · Email · Topic[support|sales|privacy request|account deletion|other]
      · Message · [ ] I agree to the Privacy Policy (link)
      + hidden honeypot field. Client validation. Submit → typed stub (Phase 8).
Success / error states in product voice.
```

## 4. Privacy Policy `/privacy`   (legal — must name entity)
```
H1 Privacy Policy   (Effective: config.policyEffectiveDate)
Controller: legalEntityName + registeredAddress + supportEmail
Data we collect (DATA_INVENTORY) · Why / legal basis · Processors named
(Supabase, Groq, Paymob, Firebase/Google, Vercel) · Data stored in EU (Ireland)
— cross-border note · Retention · Your rights (access/correct/delete/object/
withdraw/complain) + how · Security (verified only) · Children (not for <18) ·
Changes · Contact.  [Draft — lawyer review before release]
```

## 5. Terms `/terms`   (legal)
```
H1 Terms of Service
Account · Acceptable use · Subscriptions & billing · "Raqimo is a record-keeping
& insights tool — not financial/legal/tax advice" · AI output disclaimer ·
Liability limits · Termination · You own your data · Governing law
(config.governingLaw) · Contact.  [Draft — lawyer review]
```

## 6. Refund & Cancellation `/refunds`
```
H1 Refunds & Cancellation
Cancel on web · Cancel via Google Play · Cancel via App Store (store subs are
cancelled in the store) · What happens to your data after cancellation.
```

## 7. Security `/security`   (verified facts ONLY)
```
H1 Security
HTTPS/TLS · Supabase Auth (email + Google), JWT, password policy · Tenant
isolation (RLS + x-business-id) · Private receipt storage (signed URLs) ·
Hosting: Supabase, EU/Ireland · Secrets server-side only · Responsible
disclosure: security@raqmio.com.  (No certifications; at-rest/backup only if
owner confirms.)
```

## 8. Help / FAQ `/help`
```
H1 Help   | Search-less accordion grouped: Getting started · Invoices & payments
· Expenses · The AI assistant · Account & data · Billing. Every answer true.
Link to Contact for anything else.
```

## 9. Delete account `/delete-account`   (public, no install needed)
```
H1 Delete your Raqimo account
In-app path (Settings → delete) · Web request via the contact form (topic
"account deletion") or email · Identity verified before deletion · What's deleted
vs retained (per Privacy) · Timeline · Confirmation email.
```

## 10. 404 (bilingual)
```
[R]  404 — Page not found / الصفحة غير موجودة
[ Go to homepage ]   [ Help ]   language-aware.
```
