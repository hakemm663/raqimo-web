---
paths:
  - "src/components/ui/**"
  - "src/index.css"
  - "src/os/os.css"
  - "src/os/future.css"
  - "src/modernization/styles.css"
  - "components.json"
  - "src/components/ConfirmHost.tsx"
  - "src/components/ConfirmDialog.tsx"
  - "scripts/ui-audit.ts"
  - "docs/QUALITY_GATES.md"
---

UI system: Tailwind 4 + shadcn (`components.json`: style `base-luma` on Base UI, `rtl: true`, lucide icons, aliases `@/src/components`, `@/src/components/ui`, `@/src/lib/utils`). Quality bar: `docs/QUALITY_GATES.md`.

- Tokens live in `src/index.css`: `@theme` brand colours, shadcn variables (`--primary`, …) mapped per theme under `:root[data-theme="dark"]` / `:root[data-theme="light"]`. The theme is the `data-theme` attribute on `<html>` set by AppContext, and `dark:` is a custom variant on that attribute (not the OS setting). Light mode also remaps legacy dark hex surfaces (`.bg-[#0F0F0F]` …) with `!important` rules; new code uses tokens, not hex.
- shadcn parts in `src/components/ui/` (alert-dialog, avatar, bubble, button, marker, message, message-scroller, tooltip). Adding one: `npx shadcn@4.24.1 add <name>`; the CLI writes `import { cn } from "cn"` and installs the `cn` package: rewrite to `@/src/lib/utils` and `npm uninstall cn`. Diff before letting it overwrite an existing file.
- Before adding a CSS class, grep for it across `src/` and the CSS files: a clash (`.rq-page`) once painted every page black in light mode.
- Every string is bilingual (`t("English", "العربية")` / `isAr`) and RTL-correct: logical `start`/`end`, `ms`/`me`, `ps`/`pe`, `rtl:` variants for direction-bound icons. Numbers and currency keep their own direction.
- Confirmations use `confirmDialog()` (`src/components/ConfirmHost.tsx`, on the shadcn alert-dialog), never `window.confirm`.
- Visual language: space background, glass cards, brand gradient (blue → teal → green) on primary actions; no purple/indigo leftovers. Mobile 390px: nothing cut off, tap targets at least 44px.
- Test (required for any UI change): `npm run build`, `npm test`, then `AUDIT_URL=http://localhost:<port> RAQIMO_AUDIT_EMAIL=… RAQIMO_AUDIT_PASSWORD=… AUDIT_ONLY=<sections> npm run ui:audit` must list 0 problems (`ui-audit/report.md`), and look at every screenshot: desktop dark EN, desktop light EN, desktop light AR, mobile 390px dark AR. Section ids come from `src/features/verticals/sections.ts`.
