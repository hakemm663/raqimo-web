# Raqimo Web — Wave 2 (premium finish, safe-to-merge)

Driven by owner real-usage feedback. Goal: `feat/web-production-ready` becomes a
genuine **premium upgrade** that is safe to merge development → main with **no
regressions vs. the live site** and every listed bug fixed. Teammates work in
fresh isolated worktrees off the integrated `feat/web-production-ready` HEAD.

## Owner-reported issues (must all be fixed)

1. **Landing on localhost is the stale in-app page**, not the premium live
   static site (`src/site/**`). Make local dev serve/show the real landing.
2. **Google sign-in** lands on the landing page on the first attempt; only the
   second attempt logs in. Fix the OAuth callback → app routing.
3. **Sign-out needs a double-click** (handler awaits a network call before
   clearing state). Make it instant.
4. **Sign-out confirmation**: one click opens a confirm dialog ("Are you sure?")
   with a **red Sign out** button + Cancel — from BOTH the sidebar and Settings.
5. **Sidebar doesn't fill to the bottom** on long/scrolling pages — looks broken
   on a premium site; fix full-height on every page.
6. **Home dashboard** doesn't match the live premium home (CfoSnapshot / Account
   Ready / Money Coming In / Monthly Position / Operational Net Profit). Confirm
   nothing is lost and bring it to parity + premium.
7. **AI chat is plain text** — no markdown, color tokens, emoji, charts, or PDF
   invoices. Make responses premium; render proposals richly; PDF for invoices.
8. **PDF invoices removed** (`pdfGenerator.ts` deleted, `jspdf` dropped). Restore
   PDF generation (invoice drawer, public invoice, AI create-invoice proposal).
9. **a11y color-contrast** (wave-1 carryover): dark-theme muted text fails AA.
10. **No English leaking** / premium i18n consistency.
11. **CI green**: Security (8 vulns), Dependency Quality, License, Playwright e2e
    (preview) all pass or are justified.

## Hard guardrail — NO regressions vs. live

The rewrite intentionally removed *fake* features (no payment collection, no ETA,
no "autonomous"). It must NOT remove *real* ones (PDF, home intelligence). Diff
behavior against production before merge; restore anything real that was lost.

## Assignments

### web-platform (lib/context/types/build/shell/deps)
- P1 OAuth callback redirect → app (issue 2); session-ready routing.
- P2 Instant sign-out: clear session/state first, fire-and-forget token cleanup (issue 3).
- P3 Restore PDF: re-add `jspdf` + a typed `pdfGenerator` util; expose a clean API for UI (issue 8).
- P4 Dev serves the real static landing (issue 1, server/vite side).
- P5 CI: `npm audit` fixes / dep upgrades, license + dependency-quality issues (issue 11).
- P6 Add a markdown renderer dep (safe, XSS-sanitized) for the AI chat (support issue 7).

### web-ux (components/site)
- U1 Sign-out confirm dialog (red Sign out + Cancel), sidebar + Settings (issue 4).
- U2 Sidebar full-height on all pages (issue 5).
- U3 Home dashboard premium parity (issue 6).
- U4 AI chat premium rendering: markdown + emoji + color tokens + charts where the
    data supports it + PDF invoice action on create-invoice proposals (issue 7).
- U5 a11y color-contrast systematic fix (issue 9) — verify with axe.
- U6 No hard-coded English leaking; premium i18n polish (issue 10).
- U7 Landing: ensure local == live premium landing (issue 1, UI side).

### web-qa (tests/CI)
- Q1 Fix Playwright e2e on preview (issue 11) — make CI green; seed QA data.
- Q2 Re-run axe on all app pages → 0 serious/critical after U5.
- Q3 Regression guard: assert no real feature lost vs. live (PDF, home cards, AI).
- Q4 Full screenshot matrix: home+invoices, EN/AR, light+dark, desktop+mobile.
- Q5 Lighthouse on home/invoices/public-invoice.

Lead integrates in order platform → ux → qa, keeps build/tsc/unit green, verifies
live, and only then marks the PR ready for review.
