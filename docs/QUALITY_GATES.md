# Raqimo quality gates — "done" means all of this is true

A change is **not done** because it builds. It is done when every box below is
checked for every screen it touches. No exceptions for "small" UI changes.

## 1. Automatic checks (must pass)

| Check | Command | Pass = |
|---|---|---|
| Types | `npm run lint` | 0 errors |
| Unit tests | `npm test` | all green |
| Build + prerender | `npm run build` | clean |
| **UI audit** | `RAQIMO_AUDIT_EMAIL=… RAQIMO_AUDIT_PASSWORD=… npm run ui:audit` | `ui-audit/report.md` lists **0 problems** for touched pages |

The UI audit signs in with a **test** account and opens every page from
`SECTIONS` in `src/os/OsApp.tsx` in 4 combos (desktop dark EN, desktop light
EN, desktop light AR/RTL, mobile 390 px dark AR). It flags JS/console errors,
unreadable text (contrast < 3:1), dark blocks in light mode and horizontal
overflow, and saves a full-page screenshot of each.

## 2. Human review of the screenshots (must look right)

For each touched page, open its 4 screenshots in `ui-audit/` and confirm:

- [ ] Uses the v2 language: space background, glass cards, brand gradient
      (blue → teal → green) on primary actions — no leftover flat grey/white
      blocks, no purple/indigo accents from the old palette.
- [ ] Light **and** dark both readable; Arabic is right-to-left and nothing is
      mirrored wrongly (numbers, currency, icons with direction).
- [ ] Mobile 390 px: nothing cut off, tap targets ≥ 44 px.
- [ ] Empty, loading and error states exist and say what to do next.
- [ ] Only real data. No fake numbers, no demo names, no placeholder logic.

## 3. CSS rules (the "black page" bug came from breaking these)

- Before adding a class name, search for it:
  `grep -rn "\.my-class\b" src --include=*.css` — must return nothing.
- New app-wide styles live in `src/os/future.css`; new marketing styles in
  `src/site/v2.css`. Never in component files as globals.
- Every visual rule is written for **both** themes
  (`:root[data-theme="light"] …`).

## 4. Mobile (Flutter) gates

| Check | Command |
|---|---|
| Static analysis | `flutter analyze` → 0 issues |
| Tests | `flutter test` |
| Run on iOS simulator **and** Android emulator (API 31+ and one older) | `flutter run` |

Review in both themes, both languages, small (iPhone SE) and large screens.

## 5. Order of work for a redesign

1. Run the audit → read `report.md` → list every failing page.
2. Fix shared layers first (theme, header, cards, inputs), re-run the audit.
3. Then redesign page by page, highest-traffic first:
   Home → Invoices (list, create, detail) → Expenses → Customers →
   Reports/Analytics → Products → AI → everything else.
4. After each page: audit that page (`AUDIT_ONLY=invoices,new-invoice`) and
   look at its screenshots before moving on.

## 3. One design, live data

- Surfaces are `rq-panel` (card), `rq-inset` (tile or field) and `rq-canvas` (page). Filters are `rqx-chip`, views are
  `rqx-seg`, people and companies are `<Avatar>`. `test/unit/design-system.test.ts` fails the build on hand-made ones.
- Colour has a job: brand gradient = primary action or active, amber = cost or warning, red = problem. Money in and out
  in charts use `FLOW` (blue / amber), which colour-blind readers can tell apart.
- Pages load through `useLiveLoad` (or `useLive`). Never call `location.reload()` to show new data: `src/lib/live.ts`
  re-reads the parts a change touches, and quietly keeps the page when nothing changed.
