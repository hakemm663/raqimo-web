/**
 * What a visitor picked before signing up, e.g. the AI salesperson's trial link
 * `/auth?mode=signup&plan=pro&addon=social_setup&ref=ai`. Kept in localStorage
 * (it survives the e-mail confirmation and Google redirects in the same
 * browser) so the plans page can pre-select it after the trial starts.
 *
 * Only known values are kept: the URL is untrusted input. Nothing here is a
 * purchase — the plan is only bought through the normal checkout.
 */
import type { PaidPlanId } from "../../lib/api";

export const SIGNUP_INTENT_KEY = "raqimo.signup.intent";
const PLANS: readonly PaidPlanId[] = ["starter", "pro", "business"];
const ADDONS = ["social_setup"] as const;
export type SignupAddon = (typeof ADDONS)[number];
const MAX_AGE = 30 * 24 * 60 * 60_000;

export type SignupIntent = { plan: PaidPlanId | null; addons: SignupAddon[]; ref: string | null; at: number };

/** Reads the allowed fields from a query string; null when there is nothing to keep. */
export function parseSignupIntent(search: string, now = Date.now()): SignupIntent | null {
  const q = new URLSearchParams(search);
  const p = (q.get("plan") || "").toLowerCase();
  const plan = (PLANS as readonly string[]).includes(p) ? (p as PaidPlanId) : null;
  const addons = q.getAll("addon").flatMap((v) => v.split(",")).map((v) => v.trim().toLowerCase())
    .filter((v): v is SignupAddon => (ADDONS as readonly string[]).includes(v));
  const r = (q.get("ref") || "").toLowerCase();
  const ref = /^[a-z0-9_-]{1,32}$/.test(r) ? r : null;
  if (!plan && addons.length === 0) return null;
  return { plan, addons: [...new Set(addons)], ref, at: now };
}

/** Call on any page load: keeps a new intent, never wipes an older one. */
export function captureSignupIntent(search = typeof window !== "undefined" ? window.location.search : ""): SignupIntent | null {
  const intent = parseSignupIntent(search);
  if (!intent) return null;
  try { localStorage.setItem(SIGNUP_INTENT_KEY, JSON.stringify(intent)); } catch { /* storage unavailable */ }
  return intent;
}

export function readSignupIntent(now = Date.now()): SignupIntent | null {
  try {
    const raw = localStorage.getItem(SIGNUP_INTENT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SignupIntent>;
    if (!v || typeof v.at !== "number" || now - v.at > MAX_AGE) { localStorage.removeItem(SIGNUP_INTENT_KEY); return null; }
    const plan = v.plan && (PLANS as readonly string[]).includes(v.plan) ? v.plan : null;
    const addons = Array.isArray(v.addons) ? v.addons.filter((a): a is SignupAddon => (ADDONS as readonly string[]).includes(a)) : [];
    if (!plan && addons.length === 0) return null;
    return { plan, addons, ref: typeof v.ref === "string" ? v.ref : null, at: v.at };
  } catch { return null; }
}

export function clearSignupIntent() {
  try { localStorage.removeItem(SIGNUP_INTENT_KEY); } catch { /* ignore */ }
}

export const ADDON_LABEL: Record<SignupAddon, [string, string]> = {
  social_setup: ["Social media setup", "إعداد السوشيال ميديا"],
};
