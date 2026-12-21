/**
 * F-05 one source for plan limits, F-11 record staff without a login.
 *
 * Reads the QA account's real /billing/access, /invoices/quota and
 * /workspace/context (no writes). The HR create call is fulfilled by the test,
 * so no employee or login is created.
 *
 *   E2E_BASE_URL=http://localhost:4102 npx playwright test e2e/plan-limits.spec.ts
 *
 * Set PLAN_SHOTS=<dir> to save review screenshots.
 */
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, expect, requireAuth } from './fixtures';
import { CONSENT_VERSION } from '../src/lib/consent';

async function quiet(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript(([v, th]) => {
    try {
      localStorage.setItem('raqimo_cookie_consent', JSON.stringify({ v, analytics: false, at: new Date().toISOString() }));
      localStorage.setItem('raqimo_theme', th);
    } catch { /* ignore */ }
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k: string) {
      return k.startsWith('raqimo_tour_v2_done') || k.startsWith('raqimo_setup_later:') ? '1' : get.call(this, k);
    };
  }, [CONSENT_VERSION, theme] as const);
}

const shotsDir = process.env.PLAN_SHOTS;
async function shot(page: Page, name: string, project: string) {
  if (!shotsDir) return;
  mkdirSync(shotsDir, { recursive: true });
  await page.waitForTimeout(800); // let the page-enter animation settle
  await page.screenshot({ path: path.join(shotsDir, `${project}-${name}.png`) });
}

/** Open a workspace page and wait until /workspace/context has answered (the plan is known). */
async function open(page: Page, p: string) {
  const ctx = page.waitForResponse((r) => r.url().includes('/workspace/context') && r.ok(), { timeout: 40_000 });
  await page.goto(p);
  await ctx;
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 20_000 });
}

/** GET an API path with the app's own session (same headers the app sends). */
async function apiGet(page: Page, p: string) {
  return page.evaluate(async ([pathName, mod]) => {
    // The app's own module, served by Vite (a variable specifier keeps tsc from resolving it).
    const { apiAuthHeaders, API_BASE_URL } = await import(/* @vite-ignore */ mod);
    const r = await fetch(`${API_BASE_URL}${pathName}`, { headers: await apiAuthHeaders() });
    const j = await r.json();
    return j?.data ?? j;
  }, [p, '/src/lib/api.ts'] as const);
}

test.describe('plan limits (F-05) and HR record-only staff (F-11)', () => {
  test.describe.configure({ timeout: 90_000 });
  test.beforeEach(() => requireAuth());

  for (const theme of ['dark', 'light'] as const) {
    test(`billing, quota and workspace agree; locked sections stay open with an upgrade prompt — ${theme}`, async ({ page }, info) => {
      await quiet(page, theme);
      await open(page, '/app/settings-plan');
      const [access, quota, ctx] = await Promise.all([apiGet(page, '/billing/access'), apiGet(page, '/invoices/quota'), apiGet(page, '/workspace/context')]);
      // One source: the three endpoints must not contradict each other.
      expect(access.availableModules.length).toBeGreaterThan(0);
      expect(access.limitations.invoiceLimit).toBe(quota.limit);
      expect([...ctx.planModules].sort()).toEqual([...access.availableModules].sort());
      await expect(page.getByTestId('plan-limits')).toBeVisible();
      await shot(page, `plan-${theme}`, info.project.name);

      const locked = (ctx.planModules as string[]).includes('attendance') ? null : 'hr-employees';
      test.skip(!locked, `QA plan "${access.plan}" includes every module — nothing to lock`);
      await open(page, `/app/${locked}`);
      await expect(page.getByTestId('plan-lock-banner')).toBeVisible();
      // The page itself still renders under the prompt (existing records are never hidden).
      await expect(page.locator('main [data-testid="plan-lock-banner"] ~ *').first()).toBeAttached();
      // Lock icons only appear for sections in the sidebar: an untyped business gets the short
      // starter nav (F-07) with no locked sections, so only check them when a typed nav is shown.
      if (info.project.name.endsWith('desktop') && ctx.business?.type) await expect(page.locator('[data-slot="plan-lock"]').first()).toBeVisible();
      await shot(page, `locked-${theme}`, info.project.name);
    });
  }

  test('Add employee records staff without a login by default', async ({ page }, info) => {
    await quiet(page, 'light');
    const bodies: any[] = [];
    await page.route('**/hr/employees', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      const body = route.request().postDataJSON();
      bodies.push(body);
      await route.fulfill({ json: { success: true, data: {
        employee: { id: 'e-test', userId: null, employeeCode: 'EMP-099', fullName: body.fullName, email: body.email, status: 'active', accessRole: 'staff', annualLeaveDays: 21, sickLeaveDays: 7, hasLogin: false },
        account: { invited: false, credentialsSent: false, accountCreated: false, message: null },
      } } });
    });
    await open(page, '/app/hr-employees');
    await page.getByRole('button', { name: /^(Add employee|إضافة موظف)$/ }).first().click();
    const toggle = page.getByTestId('hr-invite-toggle').locator('input[type="checkbox"]');
    await expect(toggle).not.toBeChecked();
    await shot(page, 'hr-add', info.project.name);
    const dialog = page.getByTestId('hr-invite-toggle').locator('xpath=ancestor::form');
    await dialog.locator('input').first().fill('QA Record Only');
    await dialog.locator('input[type="email"]').fill('qa-record-only@example.test');
    await dialog.locator('button[type="submit"]').click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0]).toMatchObject({ fullName: 'QA Record Only', inviteToLogin: false });
  });
});
