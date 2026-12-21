/**
 * Accessibility gate on the key money + messaging pages — authenticated. Owned by web-qa.
 * Tag: @a11y @critical. Reports only serious/critical axe violations (WCAG 2.0/2.1 A + AA).
 * Runs in every project (EN/AR × desktop/mobile) so RTL and the 390px layout are covered too.
 *
 * KNOWN lists violations already reported to the team (product code is not changed by QA).
 * They are attached to the test as annotations instead of failing it; anything NEW fails.
 * Delete an entry when its fix lands — the test then guards against it coming back.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { test, expect, requireAuth, gotoSettled } from './fixtures';
import { mockSocial, openMockThread } from './mocks/social';

test.beforeEach(() => requireAuth());

type Known = { rule: string; target: RegExp; why: string };
const KNOWN: Known[] = [
  { rule: 'select-name', target: /^select$/, why: 'Social inbox "Assigned to" <select> has no label (SocialInboxPage.tsx ~L330, pre-existing)' },
  { rule: 'listitem', target: /data-slot="sidebar-menu-item"/, why: 'Sidebar loading skeleton: <SidebarMenu role="status"> makes its <li> children invalid (src/os/components/Sidebar.tsx:154); shows while /workspace/context loads' },
  { rule: 'color-contrast', target: /destructive/, why: 'ConfirmHost destructive action is #f43f5e on #3a1a26 = 4.21:1 dark, 4.0:1 light (needs 4.5:1)' },
];

async function assertNoNewSerious(page: Page, info: TestInfo, label: string, include?: string) {
  let axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (include) axe = axe.include(include);
  const { violations } = await axe.analyze();
  const fresh: string[] = [];
  for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
    for (const n of v.nodes) {
      const target = n.target.join(' ');
      const known = KNOWN.find((k) => k.rule === v.id && (k.target.test(target) || k.target.test(n.html)));
      const line = `${v.id} (${v.impact}) ${target} — ${n.any[0]?.message ?? v.help}`;
      if (known) info.annotations.push({ type: 'known-a11y', description: `${label}: ${line} [${known.why}]` });
      else fresh.push(line);
    }
  }
  expect(fresh.join('\n'), `New serious/critical a11y violations on ${label}`).toBe('');
}

const PAGES = [
  { path: '/app/invoices', ready: /Invoices|الفواتير/, loaded: (pg: Page) => pg.getByRole('main').getByRole('list').or(pg.getByRole('main').getByRole('alert')) },
  { path: '/app/new-invoice', ready: /New invoice|فاتورة جديدة/, loaded: (pg: Page) => pg.getByRole('button', { name: /Save as draft|حفظ كمسودة/ }) },
  { path: '/app/customers', ready: /Customers|العملاء/, loaded: (pg: Page) => pg.getByRole('main').getByRole('list').or(pg.getByRole('main').getByRole('alert')) },
] as const;

test.describe('@a11y @critical key pages', () => {
  for (const p of PAGES) {
    test(`${p.path} has no serious/critical axe violations`, async ({ page }, info) => {
      await gotoSettled(page, p.path);
      await expect(page.getByRole('heading', { level: 1, name: p.ready })).toBeVisible();
      // Data loaded (list, empty/error state, or the form's submit) — never a fixed wait.
      await expect(p.loaded(page).first()).toBeVisible({ timeout: 20_000 });
      await assertNoNewSerious(page, info, p.path);
    });
  }

  test('social inbox thread + delete-for-me dialog have no serious/critical axe violations', async ({ page }, info) => {
    await mockSocial(page);
    await gotoSettled(page, '/app/social-inbox');
    const thread = await openMockThread(page);
    await assertNoNewSerious(page, info, 'social inbox thread');

    const trash = thread.getByRole('button', { name: /Delete for me|حذف لدي/ });
    await trash.hover();
    await trash.click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    // Let the open animation finish so axe measures the final colours.
    await expect(dialog).not.toHaveAttribute('data-starting-style', /.*/);
    await assertNoNewSerious(page, info, 'confirm dialog', '[role="alertdialog"]');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
