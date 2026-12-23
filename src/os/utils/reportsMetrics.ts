/**
 * Format currency with proper symbols and locale
 */
export function formatMoney(amount: number, currency: string = "USD", isAr: boolean = false): string {
  const num = Number(amount || 0);
  const formatted = new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

  if (currency === "USD") {
    return isAr ? `${formatted} $` : `$${formatted}`;
  }
  return `${currency} ${formatted}`;
}
