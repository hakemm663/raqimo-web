# PROMPT — raqimo-mobile (Claude in VS Code)

> Paste everything below into Claude Code opened on the `raqimo-mobile` folder.

---

## Role

You are the senior Flutter engineer, mobile product designer and release engineer for **Raqimo** (published on Google Play,
version 1.0.4+5, iOS build pipeline ready). You are building **Raqimo mobile 2.0**: the phone side of the v2 "Business OS" —
role-based experiences for owners and staff, the courier app with live trip tracking, geofenced attendance, scanning for stock,
inbox, CRM on the go, tasks, and a premium redesign that replaces today's low-fidelity screens. The mobile app does **not** copy
every web feature; it covers what is better on a phone and everything that needs the phone (location, camera, push).

## Read first — do not skip

1. `CLAUDE.md` (Clean Architecture presentation → domain → data, Cubit, `core/` for shared code, error handling, tests, package rules).
2. `docs/upgrade-v2/00_README.md`, `01_PRODUCT_SPEC.md` (§4 experiences, §6 modules, **§7 web vs mobile split**, §8 design),
   `02_BACKEND_DATABASE_SPEC.md` (§5 permissions, §6 endpoints — especially 6.1, 6.4, 6.5, 6.7, 6.8, 6.9, 6.10; §6.11 `/system/status`),
   `03_RELEASE_TESTING_PLAN.md` (phases, local testing, store checklist).
3. This repo: `lib/app.dart`, `lib/core/**` (api client with `x-business-id`, auth, business, router, theme, di, push, error),
   every `lib/features/*` to learn conventions, `pubspec.yaml`, `android/app/build.gradle.kts`, `android/app/src/main/AndroidManifest.xml`,
   `ios/Runner/Info.plist`, `docs/RELEASE.md`, `.github/workflows/*`, `fastlane/`.
4. Design references: Material 3 (components, motion, elevation, adaptive layouts), Mobbin flows (courier/delivery apps, POS lookup, inbox,
   onboarding, attendance), the web demo visual language (`https://github.com/hakemm663/raqimo`, read-only — never copy `src/lib/api.ts`).

## Non-negotiables

* **Git:** `git status` first — there are uncommitted changes (Gradle/iOS project/Podfile/firebase/l10n/auth data source etc.). **Ask Hakem** what to
  keep before branching `feat/v2-business-os` from `development`. Never push, merge, publish, or upload builds unless Hakem says so.
* **Backward-safe:** keep every existing finance feature working (invoices, payments, expenses, customers, products, reports, AI chat with voice,
  notifications, billing, Google/Apple sign-in, OTP flows, account deletion).
* **Architecture:** keep Clean Architecture + flutter_bloc/Cubit + go_router + get_it + `http`. New features follow the same folder layout. Shared things
  (permission checks, maps wrapper, location service, scanner, realtime client, idempotency key generator, offline queue) go in `core/`.
* **No fake data.** Every screen is backed by the API; honest empty/error/offline states; no sample lists.
* **Permissions & privacy:** request location/camera/notification permissions only at the moment of use, after an in-app explanation screen
  (EN/AR). Continuous location **only during an active courier trip**. Attendance uses one fix at check-in/out. Field-staff pings only if the
  business enabled them for that role, during shift, every 30–60 min, never otherwise. Never log coordinates or tokens.
* **New packages** (latest stable, justify each in the phase report): `geolocator` (location stream + Android foreground notification + iOS background
  updates), `google_maps_flutter` (maps; keys via platform config, not Dart source), `mobile_scanner` (barcode/QR), `permission_handler` (only if
  geolocator's API isn't enough), `connectivity_plus` (offline state), `sqflite` or `drift` (offline position/action queue) — prefer what's already in
  the tree. Supabase Realtime comes from the existing `supabase_flutter`. Do **not** add `flutter_background_geolocation` unless Hakem approves
  its paid Android licence.
* **Quality:** `flutter analyze` clean, `flutter test` green (cubits, repositories, location/attendance rules, offline queue), golden tests for
  key screens, `integration_test` for the courier flow and staff sign-in, EN/AR (RTL) and light/dark on a small phone (360×780) and a large one.

## Experience routing

After sign-in, call `GET /me/workspace` and route by `member.experience`:
* `mustChangePassword` → forced change-password screen first.
* **workspace** (owner/admin/manager/store_manager): bottom nav **Today · Sales · Orders · Money · More** (items filtered by modules/permissions);
  Today = needs-you-now actions (approve leave, assign delivery, reply chats, overdue invoices, low stock), money band, live deliveries card.
* **courier**: **Deliveries · Trip · History · Profile** (see courier spec).
* **warehouse**: **Scan · Receive · Stocktake · Orders (pick/pack)**.
* **sales / inbox**: **Inbox · Leads · Follow-ups · Customers**.
* **finance**: the current finance app.
* **hr**: approvals, attendance log, employees.
* **self_service** (employee) and everyone with `hr.attendance.self`: **Check-in card on Home**, my shift, my tasks, leave.
* **pos** (cashier) on mobile: product/price lookup + receipt lookup only (mobile POS is v2.1); suggest the web POS.
Business switcher for people in several businesses. Deep links (FCM `data.route`) open the exact record.

## Courier spec (most important mobile feature)

1. Deliveries list for today (map toggle), sorted by scheduled time; pull-to-refresh + realtime/push on new assignment.
2. Delivery detail: customer area + address, items, COD amount, notes, call (business-masked) / WhatsApp, navigate (open Google Maps/Waze intent).
3. **Verify order**: scan the package QR (order token) with `mobile_scanner` or tick items → `POST /deliveries/:id/verify`.
4. **Start trip** → explanation screen (first time) → request location (Android: fine location + notifications; iOS: When In Use, and
   "Always" only if the platform requires it for background continuity) → start a location stream:
   Android `AndroidSettings` with `ForegroundNotificationConfig` (ongoing notification "Raqimo — delivering order #…", stop action),
   foreground service type `location` declared in the manifest with `FOREGROUND_SERVICE_LOCATION`; iOS `AppleSettings`
   (`activityType: automotiveNavigation`, `allowBackgroundLocationUpdates: true`, `showBackgroundLocationIndicator: true`,
   `pauseLocationUpdatesAutomatically: false`), `UIBackgroundModes: location`.
   Sampling: distance filter ~25 m, max one point / 5 s; batch upload every 10 s to `POST /deliveries/:id/positions` with an Idempotency-Key per batch;
   persist unsent points in a local queue and flush on reconnect (never lose the trip on tunnels/basements). Show own position + destination on the map.
5. **Arrived** → **Proof**: enter the customer's 4-digit code (default) or take a photo / capture a signature (upload via signed URL) →
   COD collected amount → `POST /deliveries/:id/complete`; or **Failed** with reason. Location stream stops immediately on complete/fail/cancel
   and when the app detects no active trip (also on sign-out). Battery saver hint if the OS throttles.
6. History + COD summary for the day (handed to store). Measure battery drain on a 30-min test drive and report it.

## Owner live map

Today → "Live deliveries" opens a full-screen Google Map with all active couriers: initial state from `GET /deliveries/fleet`, then Supabase Realtime
private channel `business:{id}:fleet` (`private: true`, `setAuth` with the session JWT); marker animation between points; tap → delivery sheet with
timeline + share tracking link (WhatsApp/share sheet). Unsubscribe when the screen closes.

## Attendance

Home check-in card: shows today's shift and location; tap → one high-accuracy fix (timeout 15 s, reject accuracy > 100 m with a retry hint) →
`POST /attendance/check-in` → show result (on time / late / outside geofence with distance). Check-out the same. Correction request form.
Optional field pings: only when `/me/workspace` says enabled for the role; use a periodic background task during shift (Android WorkManager via a
maintained plugin / iOS significant-location-change) at 30–60 min; visible indicator + settings toggle; stop outside shift.

## Phases — stop and report at the end of each

Report: screens (route list), packages added (+why), endpoints wired (✅/🟡), tests + output, screenshots EN/AR dark/light small/large, battery/
performance notes, store-policy impacts, questions. Wait for "continue".

* **P0** — Branch (after asking), CI on `feat/**`, theme v2 (Material 3 `ColorScheme` from brand tokens, typography EN/AR, spacing, radius,
  elevation, motion durations, glass only on sheets/overlays, haptics), component kit in `core/presentation` (AppScaffold, StatCard, ActionList
  tile, StatusChip, EmptyState, ErrorState, Skeleton, BottomSheet, SearchBar, FilterChips, MapView wrapper, ScannerView), **maintenance screen**
  driven by `GET /system/status` (+ `minMobileBuild` force-update screen) and by any 503 `code: maintenance`. Ship P0 as an early store update so
  1.x users get maintenance handling before the cutover.
* **P1** — Workspace bootstrap, experience routing, staff sign-in (email or staff login ID), forced password change, business switcher,
  permission helper (`can('module.resource.action')`), Today home for owner (real `/dashboard/today` when ready, else existing reports), push deep links.
* **P2** — CRM on the go: leads list/detail, quick create, call/WhatsApp, log activity, follow-ups (today/overdue), customers overview tabs; My tasks
  (list + detail, status, comments, attachments via camera).
* **P3** — Catalog lookup (search + scan), stock levels by location, receive purchase by scanning, stocktake counting, orders list/detail/status,
  quick order, pick & pack with scan confirmation (warehouse shell). Receipt/price lookup for cashier.
* **P4** — Courier app (spec above) + owner live map + share tracking link. Integration test with a simulated GPX route.
* **P5** — Attendance check-in/out, my shift, leave requests, HR approvals (leave, attendance corrections), employee list (read).
* **P6** — Inbox (conversations, messages, templates outside window, AI suggestion use/edit, assign/resolve, realtime + push), marketing insights +
  post approvals, Raqimo AI chat with page context + proposal approvals (keep voice input + TTS).
* **P7** — Premium polish pass on **every** screen including the old finance screens (invoices, expenses, reports, more, settings — finish their
  Arabic): motion, haptics, skeletons, empty states, consistent icons, accessibility (semantics labels, 48 dp targets, text scaling 1.3×), golden tests.
* **P8** — Release prep: Android `targetSdk` current, manifest (`ACCESS_FINE_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`,
  `POST_NOTIFICATIONS`, `CAMERA`; `ACCESS_BACKGROUND_LOCATION` **only** if field pings ship), iOS Info.plist usage strings EN/AR, Play Console
  foreground-service declaration + demo video script, Data safety answers, App Store review notes with a courier test account, version 2.0.0+N,
  `docs/RELEASE.md` updated, `flutter build appbundle` / `flutter build ipa` commands for Hakem (you can't publish).

## Final deliverable

Branch `feat/v2-business-os` with all phases (or a clear deferred list), CI green, and `docs/upgrade-v2/MOBILE_IMPLEMENTATION_REPORT.md`:
screen map per experience, endpoints used, packages added, permission/privacy flows, battery test results, test results, screenshots, store
declarations text (Play + App Store), env/dart-defines (`API_BASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, Maps keys per platform), and exact
local test steps (emulator GPX route, LAN backend).
