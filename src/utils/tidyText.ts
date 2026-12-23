import { arDigits } from "./digits";

/**
 * Older notices were stored with raw figures ("58000.00 EGP waiting", "starts 2027-01-04").
 * Shows them the way the rest of Raqimo writes money and dates.
 */
export function tidyText(text: string | null | undefined, isAr = false): string {
  if (!text) return "";
  const n = (v: string) => Number(v.replace(/,/g, "")).toLocaleString(isAr ? "ar-EG" : "en-US", { minimumFractionDigits: /\.(?!0+$)\d+$/.test(v) ? 2 : 0, maximumFractionDigits: 2 });
  const out = text
    .replace(/(?<![\d.,])(\d+(?:,\d{3})*(?:\.\d+)?)\s*(EGP|USD|SAR|AED|EUR)\b|\b(EGP|USD|SAR|AED|EUR)\s*(\d+(?:,\d{3})*(?:\.\d+)?)/g, (_, v1, c1, c2, v2) => {
      const c = c1 ?? c2, v = n(v1 ?? v2);
      return isAr && c === "EGP" ? `${v} ج.م` : `${c} ${v}`;
    })
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b(?!T)/g, (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));
  return isAr ? arDigits(out) : out;
}
