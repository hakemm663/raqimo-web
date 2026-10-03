/**
 * The canonical public invoice link. Customers open this (no auth) and the
 * backend logs `viewed` on load. It is ALWAYS keyed on the secure share token —
 * never the invoice number (numbers aren't globally unique). The app is served
 * at app.raqmio.com, so links must use that host regardless of where the owner
 * happens to be running the dashboard.
 */
export const PUBLIC_APP_URL = "https://app.raqmio.com";

export function publicInvoiceUrl(token?: string | null): string {
  return `${PUBLIC_APP_URL}/i/${token || ""}`;
}
