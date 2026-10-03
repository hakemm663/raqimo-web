/**
 * Dashboard / Home — authenticated. Owned by web-qa.
 * Verifies the Home KPIs render real values (no NaN / Invalid Date / undefined).
 */
import { test, expect, requireAuth, gotoApp } from './fixtures';

test.beforeEach(() => requireAuth());

test.describe('Home dashboard', () => {
  test('renders KPI tiles with real, non-broken values', async ({ page }) => {
    await gotoApp(page);
    const body = page.locator('body');
    await expect(body).toBeVisible();
    // Regression guards for the exact bugs METRICS.md calls out.
    await expect(body).not.toContainText('NaN');
    await expect(body).not.toContainText('Invalid Date');
    await expect(body).not.toContainText('undefined');
    // collection_rate must never be the "828%"-class bug.
    await expect(body).not.toContainText(/[1-9]\d{2,}%/);
  });

  test('shows a monetary figure somewhere on Home', async ({ page }) => {
    await gotoApp(page);
    await expect(page.getByText(/EGP|SAR|AED|\$|€/).first()).toBeVisible();
  });
});
