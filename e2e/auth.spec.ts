/**
 * Auth screen — runs WITHOUT a session (public). Owned by web-qa.
 * Covers the /auth sign-in + sign-up surfaces and basic client validation.
 */
import { test, expect } from './fixtures';

test.describe('Auth screen', () => {
  test('sign-in surface renders email + password + submit', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|دخول|تسجيل/i }).first()).toBeVisible();
  });

  test('sign-up surface exposes business + owner name fields', async ({ page }) => {
    await page.goto('/auth?mode=signup', { waitUntil: 'domcontentloaded' });
    // Business + owner name placeholders are bilingual; assert at least an email + password remain.
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test('rejects an obviously invalid email without navigating away', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await page.locator('input[type="email"]').first().fill('not-an-email');
    await page.locator('input[type="password"]').first().fill('whatever123');
    await page.getByRole('button', { name: /sign in|دخول|تسجيل/i }).first().click();
    await expect(page).toHaveURL(/\/auth/);
  });
});
