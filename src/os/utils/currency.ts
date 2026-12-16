import { CurrencyCode } from "../types/shared";

// Amounts are stored in the business currency (field names ending in USD are historical).
// No conversion is applied: Raqimo reports in the business currency only.
export const FX_RATES_FROM_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EGP: 1,
  SAR: 1,
  AED: 1,
};

export function convertFromUSD(amountUSD: number, currency: CurrencyCode): number {
  const rate = FX_RATES_FROM_USD[currency] ?? 1;
  return Math.round(amountUSD * rate * 100) / 100;
}

export function formatCurrency(
  amountUSD: number,
  currency: CurrencyCode = "USD",
  isAr: boolean = false,
  compact: boolean = false
): string {
  const converted = convertFromUSD(amountUSD, currency);
  const locale = isAr ? "ar-EG" : "en-US";
  if (compact && Math.abs(converted) >= 1000) {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(converted);
    } catch {
      return `${currency} ${converted.toLocaleString(locale)}`;
    }
  }
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: converted % 1 === 0 ? 0 : 2,
    }).format(converted);
  } catch {
    return `${currency} ${converted.toLocaleString(locale)}`;
  }
}
