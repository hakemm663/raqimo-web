/**
 * Playwright global setup — owned by web-qa.
 *
 * Signs the QA user in through the REAL /auth flow and persists the session to
 * e2e/.auth/state.json so every project reuses it. Credentials come ONLY from
 * the environment — nothing secret is ever written to git:
 *   E2E_EMAIL, E2E_PASSWORD   (the `QA –` throwaway account)
 *   E2E_BASE_URL              (default http://localhost:3000)
 *
 * If the creds are absent, we write an empty storage state and leave a marker
 * file; authenticated specs detect the marker and skip (never a false pass).
 */
import { chromium, type FullConfig } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(HERE, '.auth');
const STATE = path.join(AUTH_DIR, 'state.json');
const MARKER = path.join(AUTH_DIR, 'unauthenticated');

export default async function globalSetup(config: FullConfig) {
  mkdirSync(AUTH_DIR, { recursive: true });
  // A marker left by an earlier run without creds must not make this run skip everything.
  rmSync(MARKER, { force: true });
  const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;

  if (!email || !password) {
    // No creds → emit an empty state + marker so the suite runs unauth-only.
    writeFileSync(STATE, JSON.stringify({ cookies: [], origins: [] }));
    writeFileSync(MARKER, 'E2E_EMAIL / E2E_PASSWORD not set — authenticated specs skipped.\n');
    console.warn('[e2e] No E2E_EMAIL/E2E_PASSWORD — authenticated specs will skip.');
    return;
  }

  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.goto(`${baseURL}/auth`, { waitUntil: 'domcontentloaded' });
    await page.locator('input[type="email"]').first().fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    await page.getByRole('button', { name: /sign in|دخول|تسجيل/i }).first().click();
    // Land on the dashboard shell (the sidebar "Home" item appears once in).
    await page.waitForURL(/\/app|\/$/, { timeout: 30_000 });
    await page.context().storageState({ path: STATE });
    console.log('[e2e] Authenticated and saved session to', STATE);
  } catch (err) {
    writeFileSync(STATE, JSON.stringify({ cookies: [], origins: [] }));
    writeFileSync(MARKER, `Sign-in failed during global setup: ${String(err)}\n`);
    console.error('[e2e] Sign-in failed — authenticated specs will skip:', err);
  } finally {
    await browser.close();
  }
}
