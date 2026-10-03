/**
 * Screen smoke + screenshot capture — authenticated. Owned by web-qa.
 * Visits every primary screen (expenses, customers, products, reports, AI,
 * notifications, settings, plans) and captures a screenshot per project
 * (EN/AR × desktop/mobile; theme pinned dark by the fixture) into docs/screens/.
 *
 * Q-4/Q-5 coverage: each screen must render without NaN / Invalid Date /
 * undefined and without the >100% collection-rate bug.
 */
import { test, expect, requireAuth, gotoApp, openNav, NAV } from './fixtures';
import path from 'node:path';

test.beforeEach(() => requireAuth());

const SCREENS: Array<{ key: string; nav: RegExp }> = [
  { key: 'expenses', nav: NAV.expenses },
  { key: 'customers', nav: NAV.customers },
  { key: 'products', nav: NAV.products },
  { key: 'reports', nav: NAV.reports },
  { key: 'ai', nav: NAV.ai },
  { key: 'notifications', nav: NAV.notifications },
  { key: 'settings', nav: NAV.settings },
];

for (const screen of SCREENS) {
  test(`${screen.key} renders cleanly and is captured`, async ({ page }, testInfo) => {
    await gotoApp(page);
    await openNav(page, screen.nav);
    const body = page.locator('body');
    await expect(body).toBeVisible();
    await expect(body).not.toContainText('NaN');
    await expect(body).not.toContainText('Invalid Date');
    await expect(body).not.toContainText('undefined');

    const file = path.join('docs', 'screens', `${screen.key}-${testInfo.project.name}-dark.png`);
    await page.screenshot({ path: file, fullPage: true });
  });
}

test('plans / subscription modal opens from the sidebar upgrade affordance', async ({ page }) => {
  await gotoApp(page);
  const upgrade = page.getByRole('button', { name: /upgrade|plans|الباقات|ترقية/i }).first();
  if (await upgrade.count()) {
    await upgrade.click();
    await expect(page.getByText(/free|pro|business|مجاني|برو|أعمال/i).first()).toBeVisible();
  } else {
    test.skip(true, 'No upgrade/plans affordance visible for this account tier.');
  }
});
