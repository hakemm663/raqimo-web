# Raqimo — Feature Truth Table (Phase 1)

_The single source of truth for every claim the site may make. Rule: a marketing
sentence may only be used if its row is **shipped** and reachable by a normal
user on the stated platform. Verified from code on 2026-09-22._

Status legend: **shipped** (works for a real user) · **partial** (works but with
a real caveat, or partly faked in the UI) · **flagged** (behind a key/flag or
"coming soon") · **absent** (not implemented). Web/Mobile: ✅ reachable · ⚠️
caveated · ❌ not on that platform · ? unverified.

| # | Feature | Where in code | Web | Mobile | Plan | Status | Safe marketing sentence (EN) | (AR) |
|---|---|---|---|---|---|---|---|---|
| 1 | Create & send invoices | web `CreateInvoiceTab.tsx`, `api.createInvoice`; backend `invoices` | ✅ | ✅ | free (≤10) / paid (unlimited) | shipped | Create an invoice in a minute and send it to your customer. | أنشئ فاتورة في دقيقة وأرسلها لعميلك. |
| 2 | PDF invoice generation | `utils/pdfGenerator.ts`, `jspdf` | ✅ | ? | all | shipped (web) | Download any invoice as a clean PDF. | نزّل أي فاتورة كملف PDF أنيق. |
| 3 | Public invoice link + view | `PublicInvoiceView.tsx`, route `/i/:token` (`/pay/:token` legacy); backend `public` | ✅ | ✅ | all | shipped | Share a link so your customer can view the invoice online. | شارك رابطًا ليطّلع عميلك على الفاتورة أونلاين. |
| 4 | Record a payment against an invoice | `api.recordInvoicePayment` → `/payments` | ✅ | ✅ | all | shipped | Mark invoices paid and keep a record of every payment. | سجّل المدفوعات واحتفظ بسجل لكل عملية دفع. |
| 5 | Customers list / CRM-lite | `CustomersTab.tsx`, `/customers` | ✅ | ✅ | all | shipped | Keep all your customers and what they owe in one place. | احتفظ بكل عملائك وما لهم عليك في مكان واحد. |
| 6 | Import customer from device contacts | `PhoneContactPickerModal.tsx`; mobile `flutter_contacts` | ⚠️ | ✅ | all | partial | Add a customer straight from your phone contacts. | أضف عميلًا مباشرة من جهات اتصال هاتفك. |
| 7 | Record expenses | `api.createExpense`, `/expenses` | ✅ | ✅ | all | shipped | Log what you spend and sort it by category. | سجّل مصروفاتك وصنّفها حسب النوع. |
| 8 | Attach a receipt image to an expense | `api.getExpenseReceiptUploadUrl` + Supabase Storage signed URLs | ✅ | ✅ | all | shipped | Attach a photo of the receipt to any expense, stored privately. | أرفق صورة الإيصال بأي مصروف، محفوظة بشكل خاص. |
| 9 | **Receipt OCR / auto-extract amount** | `ReceiptScanModal.tsx` `processOcr()` | ⚠️ | ? | — | **absent (faked in web)** | — DO NOT MARKET — the web "scan" returns hard-coded numbers via `setTimeout`; it does not read the image. | — |
| 10 | AI assistant (ask + act) | web `AiAccountantTab.tsx`/`AiCopilotPanel.tsx` → `/ai/ask`; backend Groq | ✅ | ✅ | paid (per plans) | flagged→shipped | Ask about your money in plain words; it can also draft invoices and expenses for you to approve. | اسأل عن أموالك بلغة بسيطة؛ ويمكنه أيضًا تجهيز فواتير ومصروفات لتوافق عليها. |
| 11 | AI proposals need explicit confirm | `/ai/confirm`,`/ai/reject`; `executeAiAction` | ✅ | ? | paid | shipped | Nothing is saved until you tap confirm. | لا يُحفظ أي شيء حتى تضغط تأكيد. |
| 12 | Voice input to the assistant | `AiAccountantTab.tsx` Web Speech API; mobile `speech_to_text` | ⚠️ (Chrome only; has a simulated demo fallback) | ✅ | paid | partial | Speak your request instead of typing (browser support varies; best on Chrome). | تحدّث بطلبك بدل الكتابة (يعتمد على المتصفح؛ الأفضل على كروم). |
| 13 | Reports: dashboard, summary, cash-flow, expenses-by-category, receivables aging, top customers | `/reports/*`; `DashboardTab`,`InsightsTab` | ✅ | ✅ | all | shipped | See your income, spending, and who owes you — updated from your data. | اطّلع على دخلك ومصروفاتك ومن يدين لك — محسوبة من بياناتك. |
| 14 | Cash-flow forecast (expected money-in, next 90 days) | backend `reports/cash-flow-forecast` (`cashflow_forecast` RPC); shown on home-dashboard | ✅ (via home-dashboard) | ? | all | shipped | See roughly how much money is expected to come in over the next 90 days. | اطّلع على المبلغ المتوقع دخوله خلال التسعين يومًا القادمة تقريبًا. |
| 15 | "Financial health score" | `InsightsTab.tsx` `aiReport.healthScore \|\| 88` | ⚠️ | ? | — | **partial/unverified** | — DO NOT MARKET as a score — web renders a placeholder (88/"Strong") when no data is returned. | — |
| 16 | "Profit trend" weekly chart | `InsightsTab.tsx` `profitTrendData` | ⚠️ | ? | — | **absent (faked)** | — DO NOT MARKET — the curve is `netProfit × 0.3/0.55/0.8/1.0`, not real weekly data. | — |
| 17 | Payment reminder via WhatsApp | `ShareInvoiceModal`,`AiCopilotPanel` → `generateWhatsAppLink` (wa.me) | ✅ | ✅ | all | shipped | Open WhatsApp with a ready-written, polite payment reminder — **you** press send. | افتح واتساب برسالة تذكير مهذبة جاهزة — وأنت من يضغط إرسال. |
| 18 | "Autonomous"/system-sent reminders | — | ❌ | ❌ | — | absent | — DO NOT MARKET — reminders are a hand-off to WhatsApp; the app never sends messages by itself. | — |
| 19 | Payment links to InstaPay / wallets | `PublicInvoiceView`, business bank/InstaPay/Vodafone fields in `SettingsTab` | ✅ | ✅ | all | partial | Show your InstaPay handle and wallet on the invoice so customers can pay you directly. | اعرض إنستاباي ومحفظتك على الفاتورة ليدفع لك العملاء مباشرة. |
| 20 | Raqimo holds/moves money | — | ❌ | ❌ | — | absent | — Raqimo records and requests payment; it never holds or transfers funds. Payment happens through the customer's own method. | رقيمو يسجّل ويطلب الدفع فقط؛ لا يحتفظ بالأموال ولا يحوّلها. |
| 21 | Online subscription billing (Paymob) | backend `billing` (real); web `SubscriptionModal`/`PaymobCheckoutModal` show "being prepared" | ⚠️ (not live to users) | ? | — | flagged | — Do not tell users they can pay online yet. Plans may be *shown*, checkout is not live on web. | — |
| 22 | Multi-currency (EGP/USD/SAR/AED/EUR) | `types.ts`, `formatCurrency` | ✅ | ✅ | all | shipped | Work in EGP, USD, SAR, AED, or EUR. | اعمل بالجنيه أو الدولار أو الريال أو الدرهم أو اليورو. |
| 23 | Arabic + English, full RTL | throughout; `dir`/`lang`, per-string `isAr` | ✅ | ✅ | all | shipped | Fully in Arabic and English, right-to-left done properly. | بالعربية والإنجليزية بالكامل، ودعم صحيح للكتابة من اليمين لليسار. |
| 24 | Dark / light theme | `AppContext` `raqimo_theme` | ✅ | ? | all | shipped | Dark and light modes. | الوضع الداكن والفاتح. |
| 25 | Web + mobile shared account / cloud sync | shared backend + DB (README) | ✅ | ✅ | all | shipped | Use the same account on web and mobile — your data stays in sync. | استخدم نفس الحساب على الويب والموبايل — بياناتك متزامنة. |
| 26 | Export invoices/expenses to CSV | `formatters.ts` `exportInvoicesToCsv`/`exportExpensesToCsv` | ✅ | ? | all | shipped | Export your invoices and expenses to a spreadsheet (CSV). | صدّر فواتيرك ومصروفاتك إلى ملف CSV. |
| 27 | Delete my account (self-serve) | `api.deleteAccount` → `DELETE /me` (`delete_own_account()`) | ✅ | ? | all | shipped | Delete your account and the businesses you own, from the app. | احذف حسابك والأنشطة التي تملكها من داخل التطبيق. |
| 28 | Sign in with Email / Google | `AuthScreen`, `authSettings` (shows Google only if enabled) | ✅ | ✅ | all | shipped | Sign in with email or Google. | سجّل الدخول بالبريد الإلكتروني أو Google. |
| 29 | Push notifications | backend FCM (`firebase_messaging` on mobile) | ❌ (web only de-registers) | ✅ | all | partial | Get push notifications on the mobile app. | تنبيهات فورية على تطبيق الموبايل. |
| 30 | In-app notifications feed | web `NotificationsTab`; state is client-side | ⚠️ | ? | all | partial | (Web feed is currently local/session — verify before marketing.) | — |
| 31 | Staff seats / team members | backend `team` (invite, roles) | ❌ (not in web client) | ? | (business plan claims it) | flagged | — Do not market on web until a client exposes it; confirm mobile. | — |
| 32 | ETA e-invoicing / tax QR / VAT export | backend `eta` STUB; web `generateTaxQrData` cosmetic | ❌ | ❌ | — | absent | — DO NOT MARKET (also banned wording). Nothing is submitted to the tax authority. | — |
| 33 | Custom brand domain & payment portal | — | ❌ | ❌ | (business plan claims it) | absent | — DO NOT MARKET. | — |
| 34 | Automated quarterly VAT tax report | — | ❌ | ❌ | (business plan claims it) | absent | — DO NOT MARKET (also banned wording). | — |
| 35 | Upload business logo (branding) | not found in web `SettingsTab` | ❌ | ? | — | absent (web) | — Poster onboarding says "Upload your logo"; not present in web settings. Confirm mobile before marketing. | — |

## Pricing — RESOLVED at Gate 1 (source: `billing.service.ts` + owner)

```
free:     0 EGP/mo,  10 invoices / month  (resets on join-date anniversary)
pro:      299 EGP/mo,  unlimited invoices
business: 699 EGP/mo,  unlimited invoices   (labelled "Enterprise")
```

- **Publish these on the site** (`site.config.ts` → `pricing.published = true`).
  Monthly only — **no annual** (backend defines no annual price; the annual
  toggle/figures in `SubscriptionModal` were invented and are dropped).
- **Online checkout is NOT live to users yet** (`pricing.billingLive = false`) —
  Paymob verification in progress. The pricing section shows real plans; its CTA
  goes to sign-up, never a fake charge.
- **Stale in-app bugs to fix** (not published, but wrong today):
  `SubscriptionModal.tsx` (199/499) and `PaymobCheckoutModal.tsx` (399/899)
  disagree with the backend 299/699. Free limit shown three ways in-app: backend
  10, landing "15/month", poster "Unlimited" → correct all to **10/month**.
- Backend currently enforces a **flat 10** (`invoices.service.ts:94`); making it
  a monthly reset is task **T-2** in OPEN_QUESTIONS.

## New feature found on latest `development` (post brand/intelligence merge)

| # | Feature | Where | Web | Mobile | Plan | Status | Safe sentence (EN) | (AR) |
|---|---|---|---|---|---|---|---|---|
| 36 | Products with cost vs. price → real profit | `ProductsTab.tsx`, backend `products` | ✅ | ? | all | shipped (verify) | Save your products with their cost and price to see real profit per item. | احفظ منتجاتك بسعر التكلفة والبيع لرؤية الربح الحقيقي لكل صنف. |

## ⚠️ Brand-name bug (must fix before/with launch)

The **Arabic UI shows the OLD brand "حاسبها" (Hasabha)** while English shows
"Raqimo" — see `formatters.ts:346`, `PublicInvoiceView.tsx:199`,
`QuickActionModal.tsx:211`, `LandingPage.tsx:164`, `InsightsTab.tsx:464`,
`AiAccountantTab.tsx:164,416`, `pdfGenerator.ts:209`, `metadata.json`, `README`.
Fix all visible names to **Raqimo / رقيمو**. Details in OPEN_QUESTIONS.md.

## AI assistant — the 3 example questions it genuinely handles

Backend `/ai/ask` answers questions over the user's own data and can return
confirm-first *proposals* (create_invoice / record_expense / record_payment).
Safe examples for the site: **"Who owes me money?" · "How much did I make this
month?" · "What should I focus on?"** Required honesty line: _its answers are
based on the data you enter and are not professional financial or accounting
advice._
