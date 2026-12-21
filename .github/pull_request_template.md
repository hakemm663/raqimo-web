## Summary

<!-- What changes for the person using Raqimo? One topic per PR. Link the issue: "Closes #123". -->

## Why

<!-- The problem or decision behind it. Link docs, Figma, the backend PR it depends on. -->

## How it was tested

<!-- Paste the real tail of each command's output. Evidence labels: Executed / Observed / Inferred. -->

- [ ] `npm run build` (vite build + prerender + server bundle) is clean
- [ ] `npm run lint` (tsc --noEmit) is clean
- [ ] `npm test` is green
- [ ] `npm run ui:audit` reports **0 problems** for every touched page (`AUDIT_ONLY=<sections>`) — UI changes only
- [ ] Manually exercised the flow against a local backend with the QA test account (never a real customer's)

```text
<!-- gate output tails here -->
```

## Screenshots (UI changes)

<!-- Required for any visual change: the ui-audit shots or your own. Drag images in. -->

| | English (LTR) | Arabic (RTL) |
|---|---|---|
| Dark, desktop | | |
| Light, desktop | | |
| Mobile 390px | | |

## Risk and rollback

<!-- What could break, for whom? How do we undo it (revert this PR / Vercel "Promote previous deployment")?
     Does it depend on a backend deploy or a migration being live first? -->

- Risk:
- Rollback:
- Depends on:

## Checklist

- [ ] No secrets, tokens or `.env` values in code, tests, fixtures or screenshots; only public `VITE_*` config reaches the bundle
- [ ] Data goes through the REST API (`src/lib/api.ts` / `osApi.ts`), not new direct Supabase table calls
- [ ] Every new UI string is bilingual (`t("English", "العربية")`) and RTL-correct (logical `start`/`end`, `ms`/`me`)
- [ ] New CSS class names were grepped for clashes; existing tokens in `src/index.css` used
- [ ] New dependencies pinned to an exact version published at least 3 days ago (`npm view <pkg> time`)
- [ ] Backend contract / migrations this relies on are reviewed and merged (link)
- [ ] Docs updated (`docs/`, `.claude/rules/`, `CLAUDE.md`) where behaviour or rules changed
- [ ] Commits follow Conventional Commits (`feat(scope): …`)
