/** Pure helpers for the AI salesperson's discount / trial / hand-off actions (no React). */
import { formatCurrency } from "../../utils/formatters";
import type { CurrencyCode } from "../../types";

const PLAN_LABEL: Record<string, [string, string]> = {
  starter: ["Starter", "المبتدئ"], pro: ["Pro", "الاحترافي"], business: ["Business", "الأعمال"],
};
export const planLabel = (p: string, isAr: boolean) => PLAN_LABEL[p]?.[isAr ? 1 : 0] ?? p;

const SCENARIO_LABEL: Record<string, [string, string]> = {
  complaint: ["A complaint", "شكوى"], refund: ["A refund request", "طلب استرداد"], legal: ["A legal or data request", "طلب قانوني أو بيانات"],
  billing: ["A billing problem", "مشكلة في الفوترة"], buying: ["Ready to buy — needs a person", "جاهز للشراء — يحتاج شخصًا"],
  price: ["A custom price", "سعر خاص"], discount: ["A discount request", "طلب خصم"], discount_request: ["A discount request", "طلب خصم"],
  no_progress: ["The chat isn't moving forward", "المحادثة لا تتقدم"], technical: ["A technical question", "سؤال تقني"],
  human: ["Asked for a person", "طلب التحدث لشخص"], unknown: ["A question the AI can't answer", "سؤال لا يعرف الذكاء إجابته"],
};
export const handoffScenarioLabel = (s: string, isAr: boolean) =>
  SCENARIO_LABEL[s]?.[isAr ? 1 : 0] ?? (s ? s.replace(/_/g, " ") : isAr ? "يحتاج شخصًا" : "Needs a person");

/** "15% off", "1,000 EGP off", "Annual price" — from a discount tool's arguments. */
export function discountSummary(a: Record<string, unknown>, isAr: boolean, cur: CurrencyCode = "EGP"): string {
  const offer = (a.offer && typeof a.offer === "object" ? a.offer : a) as Record<string, unknown>;
  const kind = String(offer.kind ?? "other");
  const v = offer.value == null || offer.value === "" ? null : Number(offer.value);
  if (kind === "percent" && v != null && Number.isFinite(v)) return isAr ? `خصم ${v}%` : `${v}% off`;
  if (kind === "amount" && v != null && Number.isFinite(v)) return isAr ? `خصم ${formatCurrency(v, cur, true)}` : `${formatCurrency(v, cur, false)} off`;
  if (kind === "annual") return isAr ? "سعر سنوي" : "Annual price";
  if (typeof offer.name === "string" && offer.name) return offer.name;
  return isAr ? "خصم خاص" : "Custom discount";
}
