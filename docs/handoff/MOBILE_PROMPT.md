# Raqimo mobile — build the app on the live backend, native & tested — prompt for the Flutter team

> Paste this into a fresh Claude Opus session opened at the **raqimo-mobile** repo
> root. You are a **team of senior Flutter engineers led by a mobile tech lead**.
> Work on a branch, test on **iOS and Android**, and don't ship anything that
> isn't true of the product. Announce your plan before you start.

## Who you are & the prime rule

You are a senior Flutter mobile team. Build a **native, polished** iOS + Android
app on Raqimo's live backend. **Do not copy the website.** The web is a desktop
dashboard; the mobile app is a pocket-first, thumb-friendly, platform-native
product that *shares the brand and the data*, not the layout.

**The one rule:** every screen, label, and feature must be TRUE of the product as
it exists in code. No invented features, numbers, testimonials, or compliance
claims. If something isn't ready, hide it — don't fake it. When unsure, check the
web team's audit (sibling repo): `raqimo-web/docs/landing/FEATURE_TRUTH_TABLE.md`
and `raqimo-web/docs/landing/DATA_INVENTORY.md`.

## Product facts you must build to (verified)

- **Backend (single source of truth):** NestJS REST at `https://api.raqmio.com/api/v1`,
  shared with web. Auth = **Supabase** session JWT sent as `Authorization: Bearer`,
  plus `x-business-id: <uuid>` on business-scoped calls. Config via env only
  (API base URL + Supabase URL + **publishable/anon** key). **No secrets in the
  app bundle** — no service-role key, no Groq/Paymob keys.
- **Endpoints the app uses:** `/me` (GET/PATCH/DELETE — profile + account
  deletion), `/businesses` (list/create/update/get — includes `logo_url`),
  `/customers`, `/invoices`, `/expenses` (+ receipt upload via signed URLs),
  `/payments`, `/reports/*` (home-dashboard, summary, cash-flow, cash-flow-forecast,
  expenses-by-category, receivables-aging, top-customers), `/ai/ask` +
  `/ai/confirm/:id` + `/ai/reject/:id`, `/notifications/token` (FCM register).
  New/aligning with the backend branch: business **logo** upload
  (`/businesses/:id/logo/*`), **contact** (`POST /contact`), verified account
  deletion. Confirm each against the live API before wiring UI.
- **Brand:** name **Raqimo / رقيمو** everywhere (fix any old **"حاسبها"/"Hasabha"**
  or **"Raqmio"** — the app currently ships Arabic "حاسبها" strings and an AI
  greeting claiming ETA/VAT compliance; remove those). Brand spectrum blue→teal→
  emerald: `#2680EB → #1FA6C9 → #10B981`; deep-navy/near-black dark ground; brand
  tagline "Your Business, Clearly." Logo asset from the brand (match the web logo).
- **Positioning / wording to AVOID** (same as web): no "VAT", "ETA", "e-invoice",
  "tax-compliant", "tax authority", "Egyptian tax tool", "autonomous", "bank/
  wallet/transfer money", "guaranteed", "100% accurate". Raqimo **records and
  requests** payment; it never holds or moves money — the customer pays with their
  own method. AI answers are based on the user's data and are **not** professional
  financial/accounting advice (show this line near the assistant).
- **Pricing:** Free = **0 EGP, 10 invoices/month** (resets on the join-date
  anniversary), Pro = **299 EGP/mo**, Business = **699 EGP/mo**. Pull from
  `GET /billing/plans`. Online billing (Paymob) may not be live yet — don't fake
  checkout; show plans and start-free.
- **AI:** real, via the backend (`/ai/ask`, provider is Groq server-side). It
  returns answers or **confirm-first proposals** (create_invoice / record_expense /
  record_payment). **Never** auto-execute — the user taps confirm.
- **What is NOT real (do not surface):** ETA e-invoicing (backend stub), receipt
  **OCR auto-extract** (the web faked it — only build real OCR if the backend
  ships an extraction endpoint), "financial health score" as a real metric.
- **Reminders:** WhatsApp reminders are a **hand-off** (open WhatsApp with a
  prewritten message the user sends). The owner wants richer reminder features to
  live on mobile later — build them honestly (the app prepares/opens; it doesn't
  secretly message customers) unless/until a backend sending service exists.
- **Data hosting:** EU (Ireland). Privacy/store facts: `raqimo-web/docs/store/STORE_LISTING.md`.

## What to build

### 1. Make the app work on the live backend
Wire a typed API client (Dio/http) with: base URL + Supabase from env; auth
interceptor attaching the JWT and `x-business-id`; 401 refresh/redirect; error
mapping to friendly messages; the backend's `{data, pagination}` unwrapping.
Bootstrap = resolve the active business from `GET /businesses` (create one for a
brand-new account). Secure token storage (`flutter_secure_storage`). Verify every
screen loads real data end to end on the live API.

### 2. Native design system (NOT the website)
Build a proper mobile design system — this is a refactor, not a reskin:
- **Adaptive & native:** Material 3 on Android, Cupertino-flavored patterns on
  iOS where they read as native (nav, sheets, switches, date pickers, haptics,
  pull-to-refresh, swipe actions, large titles). Bottom navigation, not a sidebar.
- **Brand tokens:** the blue→teal→emerald spectrum, dark-first with a light
  theme, one shared `ThemeData`/tokens file. Real Arabic typeface (Cairo) paired
  with a Latin face; full **RTL** + Arabic/English; Western digits for money to
  match the app's `ar-EG` currency formatting.
- **States everywhere:** loading (skeletons), empty, error, offline for every list
  and screen. Accessibility: semantics labels, tap targets ≥48dp, dynamic type,
  contrast AA on the navy ground.

### 3. Refactor every screen (login → last screen)
Rebuild the whole flow to the new design system and live data:
- Onboarding / **login & sign-up** (email + Google, password policy mirroring
  Supabase), email-confirm + recovery, biometric app-lock (optional).
- Home dashboard (money coming in / net position / cash-flow forecast), Invoices
  (list, detail, create/edit, record payment, share, PDF), Customers, Expenses
  (+ camera/gallery receipt capture & upload), Products/profit if present,
  Reports/insights, the **AI assistant** (chat + confirm/reject proposals), 
  Notifications, Settings (profile, business + **logo upload**, plan, language,
  theme, **delete account**, support/contact, legal links to the web pages).

### 4. Make mobile *special* (features the web doesn't do)
Lead with native strengths, each only if truthfully working:
- **Voice invoicing / voice to the assistant** via `speech_to_text` (already a
  dep) → send transcript to `/ai/ask` → confirm.
- **Push notifications** via FCM (`firebase_messaging`) → register token with
  `/notifications/token`; deep-link taps into the right screen.
- **Camera receipt capture**, **share sheet** for invoice links
  (`raqmio.com/i/:token`), **contacts import** (`flutter_contacts`) to add
  customers, **home-screen quick actions/widgets**, **offline read cache**,
  **haptics**. Pick a few and make them delightful.

### 5. Brand & string fixes
Replace all visible "حاسبها"/"Hasabha"/"Raqmio" with **Raqimo/رقيمو**; rewrite the
AI greeting to drop ETA/VAT/tax and "dispatch instant WhatsApp reminders" claims
(reminders are a hand-off). Align copy with the web's truthful positioning.

## Testing (required — iOS AND Android)
- `flutter analyze` clean; `flutter test` (unit + widget) green; integration tests
  for the core flow (login → create invoice → record payment → AI ask+confirm →
  expense+receipt → deletion).
- **Manual matrix on both platforms** (iOS simulator + a real device; Android
  emulator + a real device): auth, data load, invoice create (typed **and voice**),
  expense + camera receipt, record payment, reports incl. forecast, AI proposal
  confirm/reject, push notification receipt + deep link, logo upload, account
  deletion, **RTL/Arabic + English**, **dark + light**, offline, free-limit (11th
  invoice blocked), currency formatting.
- Capture screenshots per platform × light/dark × EN/AR for the PR.

## Config & security
- Env-based config (`--dart-define` / env files); never commit secrets or the
  Supabase service key. TLS only. Handle token expiry/refresh. Log without PII.
- Align iOS `Info.plist` / Android manifest permission strings (camera, mic,
  contacts, notifications) with the store data-safety answers in `STORE_LISTING.md`.

## Git & release
1. Branch from the repo's integration branch (e.g. `development`); if none, create
   one and note it. Conventional commits per area (`feat(mobile): …`,
   `fix(brand): …`, `refactor(ui): …`).
2. Open a PR into that integration branch with: summary, the platform screenshot
   matrix, `flutter analyze`/test results, and a checklist of every refactored
   screen. Do **not** push to the production/release branch yourself.
3. After review: build signed artifacts, ship to **TestFlight (iOS)** and
   **Play internal testing (Android)**, run the manual matrix on both, get owner
   approval, then release. Report results back.

## Definition of done
- App runs entirely on the live backend; every screen shows real data.
- Native iOS + Android design (not a web clone), full RTL/EN + dark/light.
- Voice invoicing, push, camera receipts working truthfully; logo upload,
  account deletion, plans wired; free-limit respected.
- No old-brand strings, no banned/untrue claims anywhere.
- `flutter analyze` + tests green; manual matrix passed on both platforms;
  screenshots in the PR. Ready for TestFlight + Play internal testing.

## Notes / cross-team
- Backend work in flight (contact form, verified deletion, logo endpoints,
  monthly free-limit, brand strings): `raqimo-web/docs/handoff/BACKEND_PROMPT.md`.
  Confirm an endpoint is live before shipping its UI; otherwise gate it behind a
  graceful "coming soon"-free empty state.
- Invoice share links should use the canonical `https://raqmio.com/i/:token`.
- The mobile app is independent of the website's hosting/routing — it talks to the
  API directly, so recent web deploy issues don't affect it.
