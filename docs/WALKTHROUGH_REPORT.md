# Raqimo Web — Full UX Walkthrough (driven E2E against local backend)

**Date:** 2026-10-03 · **Branch:** `feat/web-production-ready`
**Setup:** web `localhost:3000` → **local backend** `localhost:3001` (NestJS,
`development`, Groq AI on) → **prod Supabase** (QA business `7031393b…`).
**Method:** Playwright drove sign-in + every screen + the AI chat, capturing
screenshots, all browser console errors, and all failed/≥400 API calls, with the
backend log watched in parallel. Screens: `docs/screens/walkthrough/`.

## Headline result

- **0 browser console errors, 0 failed/≥400 API calls** across the whole app
  with real data.
- Every screen renders **premium, in Arabic RTL**, with real numbers that are
  **consistent** (Home KPIs == Reports KPIs: invoiced 5,990 · collected 2,710 ·
  expenses 3,000 · net cash −290 · collection rate 45% · outstanding 3,280).
- The things the owner thought were missing/broken were **environment, not the
  app** — see below.

## Root-cause of the owner's localhost complaints

| Complaint | Root cause | Status |
|---|---|---|
| Home "5 cards" missing; home looks different from live | **CORS** blocked the browser from loading prod data on localhost, so the app fell back to Offline and the data-driven CfoSnapshot cards (Account readiness, Money coming in, Monthly position) couldn't render. With the local backend they **all render**. Nothing was deleted. | ✅ explained + verified |
| Local run shows old landing / wrong API | `server.ts` loaded `.env` into `process.env`, which Vite treats as highest priority, silently overriding `.env.local`. | ✅ fixed (`.env.local` now wins) |
| AI chat "only text, low UI" | Assistant text rendered as plain text. Now renders **markdown + emoji + structure**, grounded in real numbers; Download-PDF on create-invoice proposals. | ✅ fixed + verified (screenshot `13-ai-markdown`) |
| AI greeting English in Arabic | Welcome seeded at init before locale switch. | ✅ fixed (re-seeds in active language) |
| Sign-out needs double-click | `signOut()` awaited a 30 s network call before clearing state. | ✅ fixed (instant) + confirm dialog |
| Google sign-in needs 2 tries | Redirect landed on site root, not `/auth/callback`. | ✅ fixed (root redirects complete the login) |

## Backend bug found + fixed (shared prod DB)

**Invoice creation failed** with Postgres `42883: function gen_random_bytes
(integer) does not exist`. The invoices share-token trigger (`invoices_guard`)
and the `public_share_token` column default called `gen_random_bytes`
**unqualified**, which only resolves when the connection's `search_path`
includes `extensions` — the deployed backend happens to, the local one does not.
Applied a tracked migration (`fix_gen_random_bytes_search_path`): pinned the
function's `search_path` to include `extensions` and schema-qualified the default
to `extensions.gen_random_bytes`. Invoice creation then worked end-to-end.
**The backend team should fold this into their migrations** (logged in
`docs/BACKEND_REQUESTS.md`).

## Per-screen verification (all ✅ unless noted)

- **Home** — CfoSnapshot cards (readiness gauge + checklist, money coming in,
  monthly position), KPI tiles, money-in/out chart, needs-follow-up, recent
  invoices (paid/partial/overdue badges), recent expenses. `collection_rate`
  null → "—" confirmed earlier on the empty business.
- **Invoices** — list with status badges; **detail drawer** with remaining/paid/
  total, Share / Record-payment / WhatsApp / **PDF**, items, payments, and an
  **activity timeline with localized labels** (sent / shared / link opened /
  viewed / PDF downloaded — never raw types).
- **Create invoice** — customer picker, line items with private cost, VAT /
  discount, due-date presets, live totals, save-draft / create-&-share.
- **Expenses / Customers / Products / Notifications / Settings** — render with
  real data, premium, RTL.
- **Reports** — month summary, KPIs (match Home), in/out bar chart, outstanding
  aging, collection speed, best customers, top earners, where-money-goes donut.
- **AI chat** — markdown + emoji + bullet lists, grounded in real figures;
  Arabic greeting after the i18n fix.

## Remaining (tracked)

- CI checks (Security/Dependency/License + Playwright e2e on preview).
- Full screenshot matrix (light theme + mobile viewport) + Lighthouse.
- Landing-in-dev (serve the static premium landing locally) — deprioritized.
- Native date inputs show the browser-locale date format (minor).
