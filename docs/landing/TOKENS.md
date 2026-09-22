# Raqimo — Design Tokens (Phase 2)

Extracted from the existing app theme (`src/index.css` `@theme`, `index.html`
fonts) — the app is the source of truth — then reconciled with the poster. The
new marketing/trust pages must use **only** these tokens (no hard-coded colors).
A clean, page-ready token layer is in `src/site/tokens.css`.

## Brand spectrum (one gradient: blue → teal → emerald)

| Token | Hex | Use |
|---|---|---|
| `--brand` / `--brand-blue` | `#2680EB` | Primary. Buttons, links, focus ring. |
| `--brand-teal` | `#1FA6C9` | Midpoint accent, secondary highlights. |
| `--brand-emerald` | `#10B981` | Success, positive figures, accents. |
| `--brand-hover` | `#1C6FD0` | Primary hover. |
| Brand gradient | `linear-gradient(135deg, #2680EB 0%, #1FA6C9 50%, #10B981 100%)` | Logo/wordmark accent, hero headline span. Use **sparingly**. |

The current site's meta `theme-color` is `#2680EB` — keep it.

## Neutrals & surfaces

| Role | Dark | Light |
|---|---|---|
| Page background | `#050505` | `#F4F6F8` |
| Elevated surface / card | `#0F0F0F` | `#FFFFFF` |
| Sunken / inset | `#0A0A0A` | `#EEF1F4` |
| Primary text | `#F0F0F0` | `#0B1220` |
| Muted text | `rgba(255,255,255,.60)` | `rgba(11,18,32,.60)` |
| Faint text | `rgba(255,255,255,.40)` | `rgba(11,18,32,.46)` |
| Border | `rgba(255,255,255,.10)` | `rgba(11,18,32,.12)` |
| Hairline | `rgba(255,255,255,.05)` | `rgba(11,18,32,.08)` |

Both themes ship. Default = dark (matches the app and poster). `[data-theme]`
overrides + `prefers-color-scheme` fallback (see tokens.css).

### ⚠️ Accessibility note (WCAG AA — Phase 5 hard requirement)
- Brand blue `#2680EB` on `#050505`: contrast ≈ **4.7:1** → OK for large text and
  UI, **borderline for body text**. For small/body copy on dark, use
  `#F0F0F0`/muted-white, not brand blue. For links on dark, prefer `--brand-teal`
  `#1FA6C9` (≈ 6.5:1) or underline + brand.
- Brand emerald `#10B981` on dark ≈ 6.9:1 (good). On **light** `#F4F6F8`, emerald
  text ≈ 2.3:1 → **fails**; use emerald only for fills/icons on light, with dark
  text, never emerald text on light.
- Cyan/teal small text on navy (the poster's style) is the classic failure — all
  small text must be verified with a contrast checker in Phase 5.

## Typography

Already loaded in `index.html` (Google Fonts) — keep:
- **Latin:** `Plus Jakarta Sans` (400/500/600/700/800). Geometric, friendly, high
  x-height. Display + body.
- **Arabic:** `Cairo` (400/500/600/700/800/900). A **real Arabic typeface**
  (not a Latin fallback), pairs well with Jakarta — similar x-height and weight
  range, both support 400/600/700. Use for all Arabic UI.
- `font-family` order: `'Plus Jakarta Sans', 'Cairo', system-ui, sans-serif`.
  On `[lang="ar"]`/`[dir="rtl"]`, lead with `'Cairo'`.
- The app also uses a mono style (`font-mono`) for small labels/eyebrows; on the
  marketing pages use mono sparingly (eyebrows/badges only), not for body.

### Type scale (rem, fluid with `clamp` in tokens.css)
| Token | Size | Use |
|---|---|---|
| `--fs-display` | clamp 2.25→3.75 | Hero H1 |
| `--fs-h2` | clamp 1.5→2.25 | Section titles |
| `--fs-h3` | 1.25 | Card titles |
| `--fs-lead` | 1.0625–1.125 | Hero subline, intros |
| `--fs-body` | 1 (16px) | Body |
| `--fs-small` | .875 | Captions |
| `--fs-eyebrow` | .75 | Badges/eyebrows (mono, uppercase, tracked) |

Line-height: 1.15 display, 1.3 headings, 1.6 body. No layout shift from fonts
(`font-display: swap`, preconnect already set).

## Spacing, radius, elevation, motion

- **Spacing scale** (`--space-*`): 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Section
  vertical rhythm: 80–96px desktop, 48–64px mobile. Page gutter: **16px** min on
  phones (hard requirement), 24px ≥ sm, centered `max-width: 1152px` content.
- **Radius** (`--radius-*`): sm 12px, md 16px, lg 24px, xl 32px (cards use lg;
  pills fully rounded). Matches the app's `rounded-2xl/3xl` language.
- **Elevation:** flat by default; cards use a 1px border + faint inner tint, not
  heavy shadows. One soft glow allowed behind the hero (`--brand` at ~10%,
  blurred). Shadows: `--shadow-card` subtle, `--shadow-pop` for the primary CTA.
- **Motion:** one deliberate moment only — the hero device composition settles in
  on load (fade + 8px rise, ~500ms, ease-out). Everything else static or a
  ≤150ms hover. **All motion wrapped in `@media (prefers-reduced-motion: reduce)`**
  → no transform/opacity animation when reduced.

## Directionality
- Use **logical properties** (`margin-inline-start`, `padding-inline`, `inset-inline`)
  everywhere — never `margin-left`/`right`. Mirror directional icons (arrows,
  chevrons) in RTL; **do not** mirror the logo or charts. Western digits for
  money (the app uses `ar-EG` `Intl.NumberFormat`, which renders Western digits
  in these locales — match the app exactly).
