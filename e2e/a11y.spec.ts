/**
 * Accessibility — axe-core on every page. Owned by web-qa.
 * Gate (Q-5): ZERO serious/critical violations.
 *
 * Public pages run without a session; app pages require the QA session and skip
 * otherwise. Runs across all 4 projects (EN/AR × desktop/mobile).
 */
import AxeBuilder from '@axe-core/playwright';
import { test, expect, isUnauthenticated, gotoApp, openNav, NAV } from './fixtures';

async function assertNoSeriousViolations(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = blocking.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.help}`).join('\n');
  expect(blocking, `Serious/critical a11y violations:\n${summary}`).toEqual([]);
}

test.describe('a11y — public pages', () => {
  test('auth screen has no serious/critical violations', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await assertNoSeriousViolations(page);
  });
});

test.describe('a11y — app pages', () => {
  test.beforeEach(() => test.skip(isUnauthenticated(), 'No QA session.'));

  for (const [name, nav] of Object.entries(NAV)) {
    test(`${name} screen has no serious/critical violations`, async ({ page }) => {
      await gotoApp(page);
      await openNav(page, nav);
      await assertNoSeriousViolations(page);
    });
  }
});
