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
