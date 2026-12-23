import type { CurrencyCode } from "../../types";
import { formatCurrency } from "../../utils/formatters";
/**
 * Format currency with proper symbols and locale
 */
export function formatMoney(amount: number, currency: string = "USD", isAr: boolean = false): string {
  return formatCurrency(Number(amount || 0), currency as CurrencyCode, isAr); // one way to write money in the whole app
}
