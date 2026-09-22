# Poster Audit — `public/Raqimo_poster.png` (Phase 2)

> **Owner decision (2026-09-22):** use the poster as the hero **as-is** for now,
> identity included; a new poster will be made later. So the hero uses the
> original poster (optimized to `raqimo-hero.webp` for performance; `raqimo-og.png`
> for social). The residual issues below still apply to the **next** poster.

**Original assessment (kept for the redo):** the poster leaks personal identity
and shows numbers/claims that aren't true — regenerate before it's the permanent
hero.

## Problems found (each is a real trust/accuracy risk)

1. **Personal identity is exposed** (owner asked to keep identity private):
   - Web mockup sidebar shows the real email **`hakem663@gmail.com`**.
   - Both mockups show a personal first name **"Mohamed"** ("Ahlan, Mohamed" /
     "Good morning, Mohamed") and the business **"Hakem Tech"**.
   → Any public hero must use a **neutral demo identity** (e.g. business
   "Cairo Print House", user "Sara", email hidden or `demo@raqmio.com`).

2. **Phone figures don't reconcile.** Net Profit **EGP 41,270** and Collected
   **EGP 63,270**, but Revenue shows **EGP 0 ↓100.0%** and Outstanding **EGP 0 /
   0 invoices**. Revenue 0 while Collected 63,270 is contradictory; a reviewer
   (or an AI checking the site) will flag it. The demo dataset must be internally
   consistent (Revenue ≈ Collected + Outstanding; Net ≈ Collected − Expenses).

3. **Free-plan claim is false.** The laptop sidebar badge reads **"FREE PLAN ·
   Unlimited Invoices + OCR + AI Copilot"**. Truth: free = **10 invoices/month**,
   and **OCR is not real** (see truth table #9). Remove "Unlimited" and "OCR"
   from any free-plan depiction.

4. **AI greeting / brand string.** Verify the AI panel greeting reads exactly
   **"Raqimo AI"** (not "Raqmio", not the Arabic "حاسبها") at full resolution —
   the app still ships the old "حاسبها"/Hasabha strings (see brand-fix task).

5. **Wordmark lockup** ("RAQIMO" with gradient) is good and on-brand — keep the
   logomark + gradient wordmark for the site header/hero.

## What to regenerate (owner action)

Recreate the two device screens from the **real running app**, signed into a
**seeded demo account** with a neutral, self-consistent dataset:
- Neutral business + user name, **no personal email visible**.
- Consistent numbers (pick one story, e.g. Revenue 85,000 · Collected 63,270 ·
  Outstanding 21,730 · Expenses 22,000 · Net 41,270).
- Free-plan badge showing the **real** limit, or show the Pro plan instead.
- Confirm every visible string is **Raqimo / رقيمو** (no Hasabha, no ETA/VAT).

## Hero build plan (Phase 5, no poster dependency)

Instead of the poster, the hero will place **real screenshots** in CSS/SVG device
frames matching the poster's composition (laptop + phone, navy ground, brand
glow, blue→teal→emerald accents):
- **Web frame:** screenshot of the dashboard on the seeded demo account.
- **Phone frame:** screenshot of the mobile home on the same demo data.
- Falls back to a clean CSS mock if screenshots aren't ready, but **never** an
  AI-generated or number-inconsistent mock.

Deliver the corrected poster (1200×630 safe area) for the Open Graph / Twitter
share image once regenerated.
