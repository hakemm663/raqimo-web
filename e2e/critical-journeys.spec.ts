/**
 * Critical journeys — authenticated, against a LOCAL stack (web + backend) with the
 * throwaway `QA –` account. Owned by web-qa. Tag: @critical (run with `--grep @critical`).
 *
 * - Every spec skips cleanly when there is no QA session (CI without secrets).
 * - Journeys that would touch third parties (Meta, the AI provider) are route-mocked,
 *   so they are deterministic and never message a real person or spend AI credit.
 * - The invoice journey writes real data to the QA business only, and voids what it created.
 * - No fixed sleeps: web-first assertions and request/response waits only.
 */
import type { Page } from '@playwright/test';
import { test, expect, requireAuth, gotoSettled } from './fixtures';
import { mockSocial, MSG_OUT, openMockThread } from './mocks/social';

test.beforeEach(() => requireAuth());

/** Journeys that are language/viewport independent run once, on en-desktop. */
const onlyOn = (name: string) => test.beforeEach(({}, info) => test.skip(info.project.name !== name, `runs on ${name} only`));

/** Fail fast if anything calls the browser's native confirm/alert/prompt (Raqimo must use its own dialog). */
async function forbidNativeDialogs(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __nativeDialogCalls: string[] };
    w.__nativeDialogCalls = [];
    for (const k of ['confirm', 'alert', 'prompt'] as const) {
      (window as unknown as Record<string, unknown>)[k] = (msg?: unknown) => {
        w.__nativeDialogCalls.push(`${k}: ${String(msg)}`);
        throw new Error(`window.${k} must not be used`);
      };
    }
  });
}
const nativeDialogCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __nativeDialogCalls?: string[] }).__nativeDialogCalls ?? []);

/** Console errors + uncaught exceptions, minus noise that is not the app's fault. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  const noise = [/favicon/i, /Download the React DevTools/i, /\[vite\]/i];
  page.on('console', (m) => { if (m.type() === 'error' && !noise.some((r) => r.test(m.text()))) errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

const API = /\/api\/v1\//;

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical app shell', () => {
  onlyOn('en-desktop');

  test('signed-in shell loads with no console errors', async ({ page }) => {
    const errors = collectErrors(page);
    const failed: string[] = [];
    page.on('response', (r) => { if (API.test(r.url()) && r.status() >= 500) failed.push(`${r.status()} ${r.url()}`); });
    await gotoSettled(page, '/app');
    await expect(page.getByRole('button', { name: /Switch to Arabic/ })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/NaN|Invalid Date|undefined/);
    await page.waitForLoadState('networkidle');
    expect(failed, 'API 5xx during shell load').toEqual([]);
    expect(errors, 'console errors during shell load').toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical invoices', () => {
  onlyOn('en-desktop');

  test('create a draft → detail opens → void it (cleanup)', async ({ page }) => {
    await forbidNativeDialogs(page);
    const marker = `QA – e2e ${Date.now()}`;
    await gotoSettled(page, '/app/invoices');
    await expect(page.getByRole('heading', { name: /Invoices/ }).first()).toBeVisible();

    await gotoSettled(page, '/app/new-invoice');
    await expect(page.getByRole('heading', { name: 'New invoice' })).toBeVisible();
    // The workspace shell can re-mount once just after load (reported), wiping the form: retry the
    // whole "add a line" step until the line is really on the invoice.
    const itemName = page.getByPlaceholder('Item or service name…');
    const addedLine = page.getByText(marker, { exact: true });
    await expect(async () => {
      if (await addedLine.isVisible()) return;
      if (!(await itemName.isVisible())) await page.getByRole('button', { name: 'Add Line Item' }).click();
      await itemName.fill(marker, { timeout: 2_000 });
      await page.getByPlaceholder('0').first().fill('10', { timeout: 2_000 });
      await page.getByRole('button', { name: 'Confirm Line Item' }).click({ timeout: 2_000 });
      await expect(addedLine).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 25_000 });
    await page.locator('#inv-notes').fill('Created by the Playwright critical-journey spec; voided at the end.');

    const created = page.waitForResponse((r) => /\/invoices$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Save as draft' }).click();
    const res = await created;
    expect(res.status(), await res.text()).toBeLessThan(300);
    const body = await res.json();
    const id: string = body.id ?? body.data?.id;
    expect(id).toBeTruthy();

    // Detail drawer opens on the new draft.
    const drawer = page.getByRole('dialog').filter({ has: page.locator('#inv-title') });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(/draft|مسودة/i);

    // Cleanup: void the draft (invoice delete = void in Raqimo). Its line item is named `QA – e2e …`.
    await drawer.getByRole('button', { name: 'Void this invoice' }).click();
    const voided = page.waitForResponse((r) => r.url().includes(`/invoices/${id}`) && r.request().method() !== 'GET');
    await drawer.getByRole('button', { name: 'Yes, void it' }).click();
    expect((await voided).status()).toBeLessThan(300);
    await expect(drawer).toContainText(/void|ملغ/i);
    expect(await nativeDialogCalls(page)).toEqual([]);
  });
});

test.describe('@critical workspace keeps what you typed', () => {
  onlyOn('en-desktop');

  test('a half-filled invoice survives the business finishing loading', async ({ page }) => {
    // PRODUCT BUG (reported): OsApp keys <WorkspaceProvider> on `app.business.id || app.user.id`, so when
    // GET /businesses/:id resolves the whole shell re-mounts and the form is wiped. The response is held
    // back 2 s here to make the slow-network case deterministic. Remove test.fail() once fixed.
    test.fail(true, 'Workspace re-mounts when the business loads (key={businessId} in src/os/OsApp.tsx)');
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    await page.route(/\/api\/v1\/businesses\/[0-9a-f-]{36}$/, async (route) => { await held; await route.continue(); });
    await page.goto('/app/new-invoice', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Add Line Item' }).click();
    await page.getByPlaceholder('Item or service name…').fill('QA – typed before load');
    const loaded = page.waitForResponse((r) => /\/api\/v1\/businesses\/[0-9a-f-]{36}$/.test(new URL(r.url()).pathname));
    release();
    await loaded;
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    await expect(page.getByPlaceholder('Item or service name…')).toHaveValue('QA – typed before load', { timeout: 3_000 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical social inbox (mocked Meta)', () => {
  onlyOn('en-desktop');

  test('thread renders; delete-for-me is a real alertdialog (focus, Escape, confirm) — never window.confirm', async ({ page }) => {
    await forbidNativeDialogs(page);
    const writes = await mockSocial(page);
    await gotoSettled(page, '/app/social-inbox');
    await expect(page.getByRole('heading', { name: 'Social Inbox' })).toBeVisible();

    const thread = await openMockThread(page);
    await expect(thread.getByText('Yes — delivery is free this week.')).toBeVisible();
    await expect(thread.getByRole('separator').first()).toContainText(/Today|Yesterday/);

    const trash = thread.getByRole('button', { name: 'Delete for me' });
    await expect(trash).toHaveCount(1); // only on our own (outgoing) message, not the customer's

    // 1) Open → alertdialog, focus moves inside, Escape cancels without a request.
    await trash.hover();
    await trash.click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Delete this message for you?');
    await expect(dialog).toHaveAccessibleName(/Delete this message for you\?/);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="alertdialog"]'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(writes.filter((r) => r.method() === 'DELETE')).toHaveLength(0);

    // 2) Cancel button also cancels.
    await trash.click();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    expect(writes.filter((r) => r.method() === 'DELETE')).toHaveLength(0);

    // 3) Confirm → exactly one DELETE for that message.
    await trash.click();
    const del = page.waitForRequest((r) => r.method() === 'DELETE' && r.url().endsWith(`/social/messages/${MSG_OUT}`));
    await dialog.getByRole('button', { name: 'Delete for me' }).click();
    await del;
    await expect(dialog).toBeHidden();
    expect(writes.filter((r) => r.method() === 'DELETE')).toHaveLength(1);

    expect(await nativeDialogCalls(page)).toEqual([]);
  });
  test('keyboard: focus returns to the delete button after the dialog closes', async ({ page }) => {
    // PRODUCT BUG (reported): ConfirmHost opens a controlled AlertDialog with no Trigger, so on close
    // focus falls to <body> and a keyboard / screen-reader user loses their place (WCAG 2.4.3).
    test.fail(true, 'ConfirmHost does not restore focus to the element that opened it');
    await mockSocial(page);
    await gotoSettled(page, '/app/social-inbox');
    const thread = await openMockThread(page);
    const trash = thread.getByRole('button', { name: 'Delete for me' });
    await trash.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trash).toBeFocused({ timeout: 3_000 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical floating AI assistant (mocked agent)', () => {
  onlyOn('en-desktop');

  // The live launcher is <AiDock> (src/components/ai/AiDock.tsx → AiChat). Note for the team:
  // src/os/components/intelligence/FloatingAIAssistant.tsx is mounted nowhere (dead code).
  test('opens from the floating button and renders a mocked /ai/ask answer', async ({ page }) => {
    const asked: Record<string, unknown>[] = [];
    await page.route(/\/api\/v1\/ai\/ask$/, async (r) => {
      asked.push(r.request().postDataJSON());
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ type: 'answer', answer: 'QA mocked answer: you have 3 unpaid invoices.', conversationId: '00000000-0000-4000-8000-0000000000f1' }) });
    });
    await gotoSettled(page, '/app');
    const panel = page.getByRole('dialog', { name: 'Raqimo AI' });
    const box = panel.getByPlaceholder('Ask Raqimo AI anything…');
    // Retry the open + type: an early shell re-mount (reported) closes the dock.
    await expect(async () => {
      if (asked.length) return;
      if (!(await panel.isVisible())) await page.getByRole('button', { name: 'Open Raqimo AI' }).click({ timeout: 2_000 });
      await box.fill('How many invoices are unpaid?', { timeout: 2_000 });
      await box.press('Enter', { timeout: 2_000 });
      await expect.poll(() => asked.length, { timeout: 2_000 }).toBe(1);
    }).toPass({ timeout: 25_000 });
    expect(asked).toHaveLength(1);
    await expect(panel.getByText('QA mocked answer: you have 3 unpaid invoices.')).toBeVisible();
    expect(asked[0]).toMatchObject({ question: 'How many invoices are unpaid?' });
    // Close returns the launcher.
    await page.getByRole('button', { name: 'Close Raqimo AI' }).click();
    await expect(panel).toBeHidden();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical language', () => {
  onlyOn('en-desktop');

  test('Arabic toggle flips the document to dir=rtl, and back', async ({ page }) => {
    await gotoSettled(page, '/app');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('dir', 'ltr');
    await page.getByRole('button', { name: 'Switch to Arabic' }).click();
    await expect(html).toHaveAttribute('dir', 'rtl');
    await expect(html).toHaveAttribute('lang', 'ar');
    // Restore (the toggle also saves the locale on the QA profile).
    await page.getByRole('button', { name: 'التبديل إلى الإنجليزية' }).click();
    await expect(html).toHaveAttribute('dir', 'ltr');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
test.describe('@critical mobile 390 smoke', () => {
  onlyOn('en-mobile');

  for (const [section, heading] of [['', /./], ['invoices', /Invoices/], ['customers', /Customers/]] as const) {
    test(`/app/${section || '(home)'} fits a 390px screen`, async ({ page }) => {
      const errors = collectErrors(page);
      await gotoSettled(page, `/app/${section}`);
      await expect(page.getByRole('heading').filter({ hasText: heading }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'horizontal overflow (px)').toBeLessThanOrEqual(1);
      expect(errors).toEqual([]);
    });
  }
});
