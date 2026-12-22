/**
 * Employee isolation (SPEC US-6.1) — owned by web-qa (A8).
 *
 * Each employee runs in its OWN browser context with an admin-minted Supabase session. No password is
 * ever typed and the owner's Chrome is never touched. The sessions come from a git-ignored file written
 * by the backend admin script (A5):
 *
 *   e2e/.auth/employees.json  (or E2E_EMPLOYEE_SESSIONS=/abs/path.json)
 *   [{ "role": "sales"|"staff"|"accountant"|..., "email": "x@raqimo.test", "businessId": "<uuid>",
 *      "storageKey": "sb-<ref>-auth-token", "session": { access_token, refresh_token, expires_at, user, ... } }]
 *
 * When the file is missing the spec skips itself — it never reports a false pass.
 * Expected modules per role mirror raqimo-backend src/modules/workspace/workspace.presets.ts ROLE_MODULES.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.E2E_EMPLOYEE_SESSIONS || path.join(HERE, '.auth', 'employees.json');
const API = (process.env.VITE_API_URL || 'http://localhost:3001/api/v1').replace(/\/$/, '');

type Emp = { role: string; email: string; businessId: string; storageKey: string; session: Record<string, unknown> };
const employees: Emp[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];

/** Routes an employee of that role must NOT be able to use (module not in ROLE_MODULES[role]). */
const FORBIDDEN: Record<string, { nav: RegExp[]; api: Array<[string, string]> }> = {
  sales: { nav: [/^Invoices/, /^Expenses$/, /^Reports$/, /^Employees$/], api: [['GET', '/expenses'], ['PUT', '/businesses/profile']] },
  staff: { nav: [/^Invoices/, /^Expenses$/, /^Reports$/, /^Employees$/, /^Pipeline$/], api: [['GET', '/expenses'], ['GET', '/invoices'], ['PUT', '/businesses/profile']] },
  accountant: { nav: [/^Employees$/], api: [['PUT', '/businesses/profile']] },
  viewer: { nav: [/^Employees$/], api: [['PUT', '/businesses/profile'], ['POST', '/expenses']] },
};

// Desktop EN only: isolation is about data + nav, not layout.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('employee isolation (US-6.1)', () => {
  if (employees.length === 0) {
    test('employee sessions available', () => {
      test.skip(true, `No admin-minted employee sessions at ${FILE} (see header) — reported as SKIPPED, not passed.`);
    });
  }

  for (const emp of employees) {
    test(`${emp.role} <${emp.email}> sees only their modules; other modules 403`, async ({ browser }, info) => {
      test.skip(info.project.name !== 'en-desktop', 'run once');
      test.skip(!emp.email.endsWith('@raqimo.test'), 'only @raqimo.test accounts may be used');
      const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(
        ([key, session, biz]) => {
          localStorage.setItem(key as string, JSON.stringify(session));
          localStorage.setItem('raqimo_business_id', biz as string);
          localStorage.setItem('raqimo_lang', 'en');
          localStorage.setItem('raqimo_cookie_consent', JSON.stringify({ v: 1, analytics: false, at: new Date().toISOString() }));
          // Product tour overlay hides the nav from the a11y tree; treat it as done (same as e2e/fixtures.ts).
          const get = Storage.prototype.getItem;
          Storage.prototype.getItem = function (k: string) {
            return k.startsWith('raqimo_tour_v2_done') ? '1' : get.call(this, k);
          };
        },
        [emp.storageKey, emp.session, emp.businessId],
      );
      const page = await ctx.newPage();
      await page.goto('/app');
      // An invited employee must land in the EMPLOYER's workspace. Today (A8 finding) a personal "My Business"
      // is auto-created for every new auth user and the app opens it with the owner set-up wizard. Record that
      // as a soft failure, then switch to Raqimo Teck the way a real employee would, to test isolation itself.
      const wizard = page.getByRole('button', { name: /set up later/i });
      const switcherTeck = page.getByRole('button', { name: /Raqimo Teck/ }).first();
      await Promise.race([
        wizard.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => undefined),
        switcherTeck.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => undefined),
      ]);
      const landedInEmployer = await switcherTeck.isVisible();
      expect.soft(landedInEmployer, 'employee lands in the employer workspace (not a personal "My Business" + owner wizard)').toBe(true);
      if (!landedInEmployer) {
        await page.screenshot({ path: info.outputPath(`${emp.role}-landing-wrong-business.png`) });
        // The business switcher offers no way back to the employer, and the web picks GET /me businesses[0].
        // TEST-ONLY workaround (no data changed): reorder /me so the employer business comes first, then reload.
        await page.route('**/api/v1/me', async (route) => {
          const res = await route.fetch();
          const body = await res.json().catch(() => null);
          if (body && Array.isArray(body.businesses)) {
            body.businesses.sort((a: { id?: string }, b: { id?: string }) => Number(b.id === emp.businessId) - Number(a.id === emp.businessId));
          }
          await route.fulfill({ response: res, json: body });
        });
        await page.reload();
      }
      await expect(page.getByRole('button', { name: /account menu/i }).first()).toBeVisible({ timeout: 20_000 });
      // Wait until the workspace (business + role menu) has really loaded — a skeleton nav would make the
      // "must not show" checks vacuous. The business switcher must name Raqimo Teck and Tasks must be in the nav.
      await expect(page.getByRole('button', { name: /Raqimo Teck/ }).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('button', { name: /^(Tasks|My Work)$/ }).first()).toBeVisible({ timeout: 30_000 });
      await page.screenshot({ path: info.outputPath(`${emp.role}-home.png`), fullPage: false });

      const rule = FORBIDDEN[emp.role] ?? { nav: [], api: [] };
      const navNames = (await page.getByRole('button').allInnerTexts()).map((s) => s.trim());
      expect(navNames.length, 'nav rendered').toBeGreaterThan(3);
      await info.attach(`${emp.role}-nav.txt`, { body: navNames.join('\n'), contentType: 'text/plain' });
      for (const re of rule.nav) expect(navNames.filter((n) => re.test(n)), `nav must not show ${re}`).toEqual([]);

      for (const [method, p] of rule.api) {
        const status = await page.evaluate(
          async ({ base, method, p, key, biz }) => {
            const raw = localStorage.getItem(key);
            const token = raw ? JSON.parse(raw).access_token : '';
            const r = await fetch(`${base}${p}`, {
              method,
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-business-id': biz },
              body: method === 'GET' ? undefined : JSON.stringify({}),
            });
            return r.status;
          },
          { base: API, method, p, key: emp.storageKey, biz: emp.businessId },
        );
        expect([401, 403], `${method} ${p} must be refused for ${emp.role}`).toContain(status);
      }

      // Own tasks are reachable.
      await page.goto('/app/tasks-work');
      await expect(page.getByText(/My Work/i).first()).toBeVisible();
      await page.screenshot({ path: info.outputPath(`${emp.role}-my-work.png`) });
      await ctx.close();
    });
  }
});
