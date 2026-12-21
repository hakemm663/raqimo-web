/**
 * Shared Playwright fixtures + helpers for Raqimo Web e2e — owned by web-qa.
 */
import { test as base, expect, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UNAUTH_MARKER = path.join(HERE, '.auth', 'unauthenticated');

/** True when global-setup could NOT establish a session (no creds / login failed). */
export const isUnauthenticated = () => existsSync(UNAUTH_MARKER);

type Lang = 'en' | 'ar';

/** Derive language + theme from the project name (e.g. "ar-desktop"). */
function langFromProject(name: string): Lang {
  return name.startsWith('ar') ? 'ar' : 'en';
}

export const test = base.extend<{ lang: Lang }>({
  lang: async ({}, use, testInfo) => {
    await use(langFromProject(testInfo.project.name));
  },
  // Pin the app's language + a stable theme BEFORE any script runs, so each
  // project renders in its locale deterministically (app reads localStorage).
  page: async ({ page, baseURL }, use, testInfo) => {
    const lang = langFromProject(testInfo.project.name);
    await page.addInitScript(
      ([l]) => {
        try {
          localStorage.setItem('raqimo_lang', l);
          localStorage.setItem('raqimo_theme', 'dark');
          // Essential-only cookie choice, so the consent card never covers the page's buttons.
          if (!localStorage.getItem('raqimo_cookie_consent')) {
            localStorage.setItem('raqimo_cookie_consent', JSON.stringify({ v: 1, analytics: false, at: new Date().toISOString() }));
          }
          // The product tour and the "finish setting up" wizard are overlays that intercept clicks;
          // treat them as dismissed, exactly like scripts/ui-audit.ts does.
          const get = Storage.prototype.getItem;
          Storage.prototype.getItem = function (k: string) {
            return k.startsWith('raqimo_tour_v2_done') || k.startsWith('raqimo_setup_later:') ? '1' : get.call(this, k);
          };
        } catch {
          /* storage blocked */
        }
      },
      [lang]
    );
    await use(page);
  },
});

export { expect };

/** Skip the current test when no authenticated session is available. */
export function requireAuth(testInfo?: unknown) {
  test.skip(isUnauthenticated(), 'No QA session (set E2E_EMAIL / E2E_PASSWORD).');
}

/** Bilingual text matcher for a nav/label pair. */
export const t = (en: string, ar: string) => new RegExp(`${en}|${ar}`, 'i');

/** Canonical sidebar labels (EN | AR) from src/components/Sidebar.tsx. */
export const NAV = {
  home: t('Home', 'الرئيسية'),
  invoices: t('Invoices', 'الفواتير'),
  expenses: t('Expenses', 'المصروفات'),
  newInvoice: t('New invoice', 'فاتورة جديدة'),
  customers: t('Customers', 'العملاء'),
  products: t('Products & services', 'المنتجات والخدمات'),
  reports: t('Reports', 'التقارير'),
  ai: t('Raqimo AI', 'رقيمو AI'),
  notifications: t('Notifications', 'الإشعارات'),
  settings: t('Settings', 'الإعدادات'),
};

/** Open the app shell and wait for the sidebar to be present. */
export async function gotoApp(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' });
}

/** Click a sidebar nav item by its bilingual label. */
export async function openNav(page: Page, label: RegExp) {
  await page.getByRole('button', { name: label }).or(page.getByRole('link', { name: label })).first().click();
}

/**
 * Navigate and wait until the workspace has loaded its business. OsApp keys the whole workspace on
 * `app.business.id || app.user.id` (src/os/OsApp.tsx), so the shell re-mounts — wiping forms, open
 * chats and the AI dock — the moment GET /businesses/:id resolves. Interacting only after that
 * response keeps the specs deterministic (and the re-mount itself is reported as a product bug).
 */
export async function gotoSettled(page: Page, path: string) {
  const business = page
    .waitForResponse((r) => /\/api\/v1\/businesses\/[0-9a-f-]{36}$/.test(new URL(r.url()).pathname) && r.request().method() === 'GET', { timeout: 30_000 })
    .catch(() => null);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await business;
  // One frame for React to commit the re-keyed tree.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
}
