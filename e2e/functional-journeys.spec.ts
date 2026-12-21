/**
 * Functional journeys — they USE the features (product audit F-04: render-only gates let a broken PDF,
 * a wrong deal→invoice amount and a wrong plan page ship green). Owned by web-qa.
 * Tags: @functional @critical. Authenticated, local stack, `QA –` business only, en-desktop only.
 *
 * Every record a test creates is cleaned up in afterEach through the API (payments removed, invoice
 * voided, deal deleted), even when an assertion fails. Voided invoices stay in the list by design.
 * Known product bugs are test.fail(<finding id>) so the suite stays green and flips when fixed.
 */
import type { Page } from '@playwright/test';
import { test, expect, requireAuth, gotoSettled } from './fixtures';
import { api, voidInvoiceViaApi } from './api';

test.beforeEach(() => requireAuth());
test.beforeEach(({}, info) => test.skip(info.project.name !== 'en-desktop', 'runs on en-desktop only'));

/** Records created by the current test. afterEach cleans them — it also runs after a test TIMEOUT,
 *  when a `finally` inside the test body would not. */
const cleanup = { invoices: [] as string[], deals: [] as string[] };
test.afterEach(async ({ page }) => {
  for (const id of cleanup.invoices.splice(0)) await voidInvoiceViaApi(page, id).catch(() => undefined);
  for (const id of cleanup.deals.splice(0)) await api(page, 'DELETE', `/crm/deals/${id}`).catch(() => undefined);
});

const drawerOf = (page: Page) => page.getByRole('dialog').filter({ has: page.locator('#inv-title') });

/** Draft via the New invoice screen; returns the new invoice id with its detail drawer open. */
async function createDraftInUi(page: Page, itemName: string, price: string) {
  await gotoSettled(page, '/app/new-invoice');
  await expect(page.getByRole('heading', { name: 'New invoice' })).toBeVisible();
  const name = page.getByPlaceholder('Item or service name…');
  const line = page.getByText(itemName, { exact: true });
  await expect(async () => {
    if (await line.isVisible()) return;
    if (!(await name.isVisible())) await page.getByRole('button', { name: 'Add Line Item' }).click();
    await name.fill(itemName, { timeout: 2_000 });
    await page.getByPlaceholder('0').first().fill(price, { timeout: 2_000 });
    await page.getByRole('button', { name: 'Confirm Line Item' }).click({ timeout: 2_000 });
    await expect(line).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 25_000 });
  const created = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/invoices') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  const res = await created;
  expect(res.status(), 'POST /invoices').toBeLessThan(300);
  const id: string = (await res.json()).id;
  cleanup.invoices.push(id);
  await expect(drawerOf(page)).toBeVisible();
  return id;
}

/** A sent invoice made through the API (setup only), opened in its drawer from the list. */
async function sentInvoiceOpenInUi(page: Page, itemName: string) {
  await gotoSettled(page, '/app/invoices');
  const made = await api(page, 'POST', '/invoices', { status: 'draft', vatRate: 14, items: [{ description: itemName, quantity: 2, unitPrice: 750 }] });
  expect(made.status, JSON.stringify(made.data)).toBeLessThan(300);
  const id: string = made.data.id;
  cleanup.invoices.push(id);
  expect((await api(page, 'POST', `/invoices/${id}/send`)).status).toBeLessThan(300);
  await gotoSettled(page, '/app/invoices');
  await page.getByRole('button', { name: new RegExp(made.data.invoice_number ?? made.data.invoiceNumber) }).first().click();
  await expect(drawerOf(page)).toBeVisible();
  return id;
}

test.describe('@functional @critical invoice money journey', () => {
  test('create → send → share link → public view → record full payment → remove it → void', async ({ page, context }) => {
    const item = `QA – e2e paid ${Date.now()}`;
    let id = '';
    {
      id = await createDraftInUi(page, item, '100');
      const drawer = drawerOf(page);

      // Send (activates the public link), then Share shows that link.
      await drawer.getByRole('button', { name: 'Send invoice (activate link)' }).click();
      await expect(drawer.getByRole('button', { name: 'Record payment' })).toBeVisible();
      await drawer.getByRole('button', { name: 'Share' }).click();
      const share = page.getByRole('dialog', { name: 'Share invoice' });
      await expect(share).toBeVisible();
      const link = share.locator('#share-link');
      await expect(link).toHaveValue(/\/i\/[A-Za-z0-9_-]{8,}$/);
      const url = await link.inputValue();
      await share.getByRole('button', { name: 'Close' }).click();
      await expect(share).toBeHidden();

      // Public view: no sign-in, shows the line and the total (100 + 14 % VAT = 114.00).
      const pub = await context.browser()!.newPage();
      try {
        await pub.goto(url, { waitUntil: 'domcontentloaded' });
        await expect(pub).not.toHaveURL(/\/auth/);
        await expect(pub.getByText(item)).toBeVisible();
        await expect(pub.getByText(/114\.00/).first()).toBeVisible();
      } finally {
        await pub.close();
      }

      // Record the full balance.
      await drawer.getByRole('button', { name: 'Record payment' }).click();
      const pay = page.getByRole('dialog', { name: 'Record a payment' });
      await expect(pay).toBeVisible();
      await pay.getByRole('button', { name: 'Full balance' }).click();
      const paid = page.waitForResponse((r) => r.url().endsWith(`/invoices/${id}/pay`) && r.request().method() === 'POST');
      await pay.getByRole('button', { name: /^Record EGP\s?114\.00$/ }).click();
      expect((await paid).status(), 'POST /invoices/:id/pay').toBeLessThan(300);
      await expect(pay).toBeHidden();
      await expect(drawer).toContainText(/Paid/);
      await expect(drawer.getByText('To void this invoice, remove its recorded payments first.')).toBeVisible();

      // Remove the payment through Raqimo's own confirm dialog, then void.
      await drawer.getByRole('button', { name: 'Remove payment' }).click();
      const confirm = page.getByRole('alertdialog');
      await expect(confirm).toContainText('Remove this payment?');
      const removed = page.waitForResponse((r) => /\/payments\/[0-9a-f-]{36}$/.test(r.url()) && r.request().method() === 'DELETE');
      await confirm.getByRole('button', { name: 'Remove payment' }).click();
      expect((await removed).status()).toBeLessThan(300);
      await drawer.getByRole('button', { name: 'Void this invoice' }).click();
      const voided = page.waitForResponse((r) => r.url().endsWith(`/invoices/${id}`) && r.request().method() === 'DELETE');
      await drawer.getByRole('button', { name: 'Yes, void it' }).click();
      expect((await voided).status()).toBeLessThan(300);
      await expect(drawer).toContainText(/void/i);
    }
  });

  test('PDF download is a real PDF over 10 KB', async ({ page }) => {
    // F-01 (docs/product/JOURNEY_AUDIT.md): on the audited deployment GET /invoices/:id/pdf → 503 (Chromium
    // could not launch in invoice-pdf.service.ts). It is NOT reproduced on the local stack (PDF renders), so
    // this is a plain assertion: it passes locally and fails — correctly — wherever the PDF service is broken.
    const item = `QA – e2e pdf ${Date.now()}`;
    let id = '';
    {
      id = await sentInvoiceOpenInUi(page, item);
      const download = page.waitForEvent('download', { timeout: 20_000 });
      await drawerOf(page).getByRole('button', { name: 'PDF', exact: true }).click();
      const file = await download;
      const path = await file.path();
      const { readFileSync } = await import('node:fs');
      const bytes = readFileSync(path);
      expect(bytes.subarray(0, 4).toString('latin1'), 'file signature').toBe('%PDF');
      expect(bytes.length, 'PDF size (bytes)').toBeGreaterThan(10 * 1024);
    }
  });
});

// F-03, decided by the owner (2026-12-21): the deal price is FINAL, VAT included — the invoice must total
// exactly the deal value. Backend 92d67f3 solves the VAT-exclusive base in whole piastres and, when no base
// reaches the value exactly, adds a 0.01 "Rounding" line at 0 % VAT (needs migration 20270101001500).
// The QA business uses the default 14 % VAT.
const DEAL_CASES = [
  { value: 1140, why: 'exact base 1,000 + 140 VAT — one line, no rounding line', lines: [{ unit: 1000, vat: null }] },
  { value: 5000, why: 'no exact base (4,385.96 → 4,999.99) — base + a 0.01 Rounding line at 0 % VAT', lines: [{ unit: 4385.96, vat: null }, { unit: 0.01, vat: 0 }] },
] as const;

test.describe('@functional @critical deal → invoice', () => {
  for (const c of DEAL_CASES) {
    test(`a won EGP ${c.value} deal becomes a draft invoice totalling exactly ${c.value} (${c.why})`, async ({ page }) => {
      const title = `QA – e2e deal ${c.value} ${Date.now()}`;
      let dealId = '';
      let invoiceId = '';
      {
        await gotoSettled(page, '/app/crm-deals');
        const customers = await api<any[]>(page, 'GET', '/customers?limit=50');
        const customer = (customers.data ?? []).find((x: any) => String(x.name).startsWith('QA –'));
        test.skip(!customer, 'The QA business has no `QA –` customer to link the deal to.');
        const deal = await api(page, 'POST', '/crm/deals', { title, customerId: customer.id, value: c.value, currency: 'EGP' });
        expect(deal.status, JSON.stringify(deal.data)).toBeLessThan(300);
        dealId = deal.data.id;
        cleanup.deals.push(dealId);
        expect((await api(page, 'POST', `/crm/deals/${dealId}/stage`, { stage: 'won' })).status).toBeLessThan(300);

        // UI: open the won deal and press "Create invoice".
        await gotoSettled(page, '/app/crm-deals');
        await page.getByRole('button', { name: 'Show won / lost' }).click(); // won deals are hidden by default
        await page.getByRole('textbox', { name: 'Search deal, customer, company…' }).fill(title);
        await page.getByText(title).first().click();
        const made = page.waitForResponse((r) => r.url().endsWith(`/crm/deals/${dealId}/invoice`) && r.request().method() === 'POST');
        await page.getByRole('button', { name: 'Create invoice' }).click();
        const res = await made;
        expect(res.status(), 'POST /crm/deals/:id/invoice').toBeLessThan(300);
        invoiceId = (await res.json()).invoice.id;
        cleanup.invoices.push(invoiceId);
        await expect(page.getByText('Invoiced. Track payment in Invoices.')).toBeVisible();

        const inv = (await api(page, 'GET', `/invoices/${invoiceId}`)).data;
        const items: any[] = inv.items ?? inv.invoice_items ?? [];
        test.info().annotations.push({ type: 'observed', description: `deal ${c.value} → subtotal ${inv.subtotal}, VAT ${inv.vat_amount ?? inv.vatAmount}, total ${inv.total}; lines ${JSON.stringify(items.map((i) => [i.description, i.unit_price ?? i.unitPrice, i.vat_rate ?? i.vatRate]))}` });
        expect(inv.status).toBe('draft');
        // THE expectation: the customer is billed exactly what the owner quoted on the deal.
        expect(Number(inv.total), 'invoice total == deal value').toBe(c.value);
        expect(items.map((i) => Number(i.unit_price ?? i.unitPrice))).toEqual(c.lines.map((l) => l.unit));
        // The API does not return a line's own vat_rate (items select has no vat_rate), so prove the 0 % rounding
        // line by its effect: VAT is charged on the taxed lines only (14 % × 4,385.96 = 614.04, not on 4,385.97).
        const taxedBase = c.lines.filter((l) => l.vat !== 0).reduce((sum, l) => sum + l.unit, 0);
        expect(Number(inv.vat_amount ?? inv.vatAmount), 'VAT only on the taxed lines').toBeCloseTo(Math.round(taxedBase * 14) / 100, 2);
        c.lines.forEach((l, i) => {
          if (l.vat === 0) expect(String(items[i].description)).toMatch(/Rounding|تقريب/);
        });
      }
    });
  }
});

test.describe('@functional @critical subscription', () => {
  test('Free plan page shows Free, with no renewal date and no cancel button', async ({ page }) => {
    // F-02: SubscriptionPage.tsx:63 treats `free` as a paid plan → "Active · renews —" and a
    // "Stop automatic renewal" button for a plan never bought. Remove test.fail() once fixed.
    test.fail(true, 'F-02: Free accounts see a paid-plan card');
    const access = page.waitForResponse((r) => r.url().includes('/billing/access'));
    await gotoSettled(page, '/app/settings-plan');
    const a = await (await access).json();
    test.skip(a?.plan !== 'free' || a?.isTrial, `QA account is not on the Free plan (plan=${a?.plan}, trial=${a?.isTrial})`);
    const main = page.getByRole('main');
    await expect(main.getByText(/\bFree\b/).first()).toBeVisible();
    await expect(main.getByText(/renews/i)).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Stop automatic renewal' })).toHaveCount(0);
  });
});
