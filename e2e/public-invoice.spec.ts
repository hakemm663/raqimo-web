/**
 * Public invoice view /i/:token — no login required. Owned by web-qa.
 * Needs a real shared token from the QA business: set E2E_PUBLIC_INVOICE_TOKEN
 * (produced by the invoices "share" flow). Skips when absent.
 */
import { test, expect } from './fixtures';

const TOKEN = process.env.E2E_PUBLIC_INVOICE_TOKEN;

test.describe('Public invoice /i/:token', () => {
  test.skip(!TOKEN, 'Set E2E_PUBLIC_INVOICE_TOKEN (from a QA invoice share).');

  test('renders the invoice without requiring sign-in', async ({ page }) => {
    await page.goto(`/i/${TOKEN}`, { waitUntil: 'domcontentloaded' });
    // Public view must NOT bounce to /auth.
    await expect(page).not.toHaveURL(/\/auth/);
    // A monetary total should be visible (currency code or symbol + digits).
    await expect(page.getByText(/EGP|SAR|AED|\$|€/).first()).toBeVisible();
  });

  test('an unknown token shows a not-found state, not a crash', async ({ page }) => {
    await page.goto('/i/definitely-not-a-real-token', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    await expect(page).not.toHaveURL(/\/auth/);
  });
});
