/**
 * Playwright config for Raqimo Web e2e — owned by web-qa.
 *
 * Matrix: EN + AR  ×  desktop 1440  +  mobile 390  = 4 projects.
 * Language is driven by the app itself (localStorage `raqimo_lang`), applied per
 * project by the custom fixture in e2e/fixtures.ts (the project NAME encodes it).
 *
 * Target URL: E2E_BASE_URL (default http://localhost:3000 — the `npm run dev`
 * server). Set E2E_START_SERVER=1 to let Playwright boot the dev server itself
 * (needs a working .env with Supabase + API config).
 *
 * Auth: global-setup.ts signs in with E2E_EMAIL / E2E_PASSWORD against the
 * running app and saves the session to e2e/.auth/state.json. When those vars
 * are absent, authenticated specs skip themselves (see e2e/fixtures.ts), so the
 * suite never reports a false pass.
 */
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const START_SERVER = process.env.E2E_START_SERVER === '1';

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/global-setup.ts',
  outputDir: './e2e/.artifacts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    storageState: 'e2e/.auth/state.json',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'en-desktop', use: { ...devices['Desktop Chrome'], viewport: desktop, locale: 'en-US' } },
    { name: 'ar-desktop', use: { ...devices['Desktop Chrome'], viewport: desktop, locale: 'ar-EG' } },
    { name: 'en-mobile', use: { ...devices['Desktop Chrome'], viewport: mobile, isMobile: true, locale: 'en-US' } },
    { name: 'ar-mobile', use: { ...devices['Desktop Chrome'], viewport: mobile, isMobile: true, locale: 'ar-EG' } },
  ],
  webServer: START_SERVER
    ? {
        command: 'npm run dev',
        url: BASE_URL,
        timeout: 120_000,
        reuseExistingServer: !process.env.CI,
      }
    : undefined,
});
