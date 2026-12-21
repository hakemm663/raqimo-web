/**
 * The business-health verdict the backend computes from the numbers for /ai/audit and
 * /ai/analyze?scope=cashflow (net cash, how long money has been unpaid, collection rate).
 * The AI text may only phrase it, so the badge always shows the computed one.
 */
export type Verdict = "healthy" | "needs_attention" | "at_risk";
export interface VerdictReason { code: string; severity: Exclude<Verdict, "healthy">; en: string; ar: string }

export type VerdictTone = "good" | "warn" | "bad";

const META: Record<Verdict, { en: string; ar: string; tone: VerdictTone }> = {
  healthy: { en: "Healthy", ar: "وضع سليم", tone: "good" },
  needs_attention: { en: "Needs attention", ar: "يحتاج انتباه", tone: "warn" },
  at_risk: { en: "At risk", ar: "في خطر", tone: "bad" },
};

export function isVerdict(v: unknown): v is Verdict {
  return v === "healthy" || v === "needs_attention" || v === "at_risk";
}

/** Label, tone and the reasons in the reader's language; null when the response has no (known) verdict. */
export function verdictView(verdict: unknown, reasons: unknown, isAr: boolean) {
  if (!isVerdict(verdict)) return null;
  const m = META[verdict];
  const list = (Array.isArray(reasons) ? reasons : [])
    .filter((r): r is VerdictReason => !!r && typeof r === "object" && typeof (r as VerdictReason).en === "string" && typeof (r as VerdictReason).ar === "string")
    .map((r) => ({ code: r.code, tone: (r.severity === "at_risk" ? "bad" : "warn") as VerdictTone, text: isAr ? r.ar : r.en }));
  return { verdict, tone: m.tone, label: isAr ? m.ar : m.en, reasons: list };
}
