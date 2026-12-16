/**
 * The VAT % to print next to an invoice's VAT, or null when the bill mixes
 * rates (a 0% medicine next to a 14% cream): the amount then doesn't equal
 * (subtotal − discount) × rate, and the row shows "VAT" alone. Same rule as
 * the backend PDF (invoice-pdf.service vatPercent).
 */
export function vatPercent(subtotal: number, discount: number, rate: number, amount: number): number | null {
  const r = Number(rate) || 0;
  const expected = Math.round(Math.max(0, Number(subtotal) - Number(discount)) * r) / 100;
  return Math.abs(expected - Number(amount)) < 0.011 ? r : null;
}
