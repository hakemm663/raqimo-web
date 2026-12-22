/**
 * Raqimo AI agent chat (full page + floating assistant) against a MOCKED
 * `/ai/ask/stream` (contract v2 SSE) and `/ai/ask`. Nothing here reaches the
 * real AI: every AI route is fulfilled by the test. The QA session is only
 * used to get into the workspace.
 *
 *   E2E_BASE_URL=http://localhost:4101 E2E_EMAIL=… E2E_PASSWORD=… \
 *     npx playwright test e2e/ai-agent.spec.ts
 *
 * Set AI_SHOTS=<dir> to also save review screenshots (dark/light, EN/AR, 390px).
 */
import type { Page, Route } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, expect, requireAuth } from './fixtures';
import { CONSENT_VERSION } from '../src/lib/consent';
import { COPY, fullRun, sse } from './ai-mocks';

type Lang = 'en' | 'ar';

/** Stream mock. `hold` keeps the reply pending (to see the running state / queue). */
async function mockAi(page: Page, opts: { lang: Lang; stream?: (route: Route) => Promise<void> } ) {
  const asked: any[] = [];
  await page.route('**/ai/conversations/latest', (r) => r.fulfill({ json: { conversationId: null, messages: [] } }));
  await page.route('**/ai/ask/stream', async (route) => {
    asked.push(route.request().postDataJSON());
    if (opts.stream) return opts.stream(route);
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'x-request-id': 'req-e2e' }, body: fullRun(opts.lang) });
  });
  await page.route('**/ai/confirm/*', (r) => r.fulfill({ json: { id: 'prop-1', tool: 'record_expense', executed: true, result: { id: 'exp-1' } } }));
  await page.route('**/ai/reject/*', (r) => r.fulfill({ json: { ok: true } }));
  return asked;
}

async function setTheme(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((th) => { try { localStorage.setItem('raqimo_theme', th); } catch { /* ignore */ } }, theme);
}

/** Skip the onboarding wizard, the product tour and the cookie banner for the QA account. */
async function quiet(page: Page) {
  await page.addInitScript((v) => {
    try { localStorage.setItem('raqimo_cookie_consent', JSON.stringify({ v, analytics: false, at: new Date().toISOString() })); } catch { /* ignore */ }
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k: string) {
      return k.startsWith('raqimo_tour_v2_done') || k.startsWith('raqimo_setup_later:') ? '1' : get.call(this, k);
    };
  }, CONSENT_VERSION);
}

const shotsDir = process.env.AI_SHOTS;
async function shot(page: Page, name: string, testInfo: { project: { name: string } }) {
  if (!shotsDir) return;
  mkdirSync(shotsDir, { recursive: true });
  await page.screenshot({ path: path.join(shotsDir, `${testInfo.project.name}-${name}.png`) });
}

const chat = (page: Page) => page.locator('[data-slot="agent-chat"]').first();

/** The QA workspace finished loading (its business name is in the sidebar), so the API knows the tenant. */
async function ready(page: Page) {
  await expect(page.getByText(/QA\s*[-–]\s*Raqimo Web/).first()).toBeAttached({ timeout: 40_000 });
}

async function ask(page: Page, text: string) {
  const box = chat(page).getByRole('textbox');
  await box.fill(text);
  await box.press('Enter');
}

test.describe('Raqimo AI agent chat (mocked stream)', () => {
  test.describe.configure({ timeout: 90_000 });
  test.beforeEach(async ({ page }) => { requireAuth(); await quiet(page); });

  for (const theme of ['dark', 'light'] as const) {
    test(`full page: steps, reasoning, answer, confirmation, sources, suggestions, context — ${theme}`, async ({ page, lang }, testInfo) => {
      await setTheme(page, theme);
      const asked = await mockAi(page, { lang });
      const c = COPY[lang];
      await page.goto('/app/ai');
    await ready(page);
      await expect(chat(page)).toBeVisible();
      await shot(page, `${theme}-empty`, testInfo);

      await ask(page, c.q);
      const turn = page.getByTestId('ai-assistant-turn').last();
      await expect(turn).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
      expect(asked[0]).toMatchObject({ question: c.q, locale: lang });

      // Answer: markdown, follows the question's language, dir=auto.
      const answer = turn.locator('[dir="auto"]').filter({ hasText: c.answer[1].split('\n')[0] }).first();
      await expect(answer).toBeVisible();
      await expect(turn.locator('strong').first()).toBeVisible();

      // Chain of Thought summary → steps; Reasoning; Sources.
      await expect(turn.getByText(lang === 'ar' ? /تحقّق من 3 أشياء/ : /Checked 3 things/)).toBeVisible();
      await turn.getByText(lang === 'ar' ? /تحقّق من 3 أشياء/ : /Checked 3 things/).click();
      await expect(turn.getByText(c.labels[0])).toBeVisible();
      await turn.getByText(c.labels[0]).click();
      await expect(turn.getByText(c.summary)).toBeVisible();
      await expect(turn.getByText(lang === 'ar' ? 'تفكير النموذج' : 'Model reasoning', { exact: true })).toBeVisible();
      await expect(turn.getByText(lang === 'ar' ? /اعتمد على صفحة واحدة/ : /Based on 1 page/)).toBeVisible();

      // Suggestions + Context from the real usage numbers.
      await expect(chat(page).getByRole('button', { name: c.suggestions[0] })).toBeVisible();
      if (testInfo.project.name.endsWith('desktop')) await expect(chat(page).getByText(/7% (context|من السياق)/)).toBeVisible();

      // Confirmation → existing confirm endpoint.
      const card = page.getByTestId('ai-proposal');
      await expect(card).toContainText(c.proposal);
      await shot(page, `${theme}-answer`, testInfo);
      const confirm = page.waitForRequest('**/ai/confirm/prop-1');
      await card.getByRole('button', { name: lang === 'ar' ? 'تأكيد وحفظ' : 'Confirm & save' }).click();
      await confirm;
      await expect(turn.getByText(lang === 'ar' ? /تم الحفظ/ : /Saved/).first()).toBeVisible();

      // Sources navigate in-app (no reload).
      await turn.getByText(lang === 'ar' ? /اعتمد على صفحة واحدة/ : /Based on 1 page/).click();
      const nav = await page.evaluate(() => (window as any).__navMarker = 1);
      await turn.getByRole('link', { name: c.citation }).click();
      await expect(page).toHaveURL(/\/app\/expenses$/);
      expect(await page.evaluate(() => (window as any).__navMarker)).toBe(nav); // same document
    });
  }

  test('running state is readable, Stop works, and prompts queue while a reply runs', async ({ page, lang }, testInfo) => {
    await setTheme(page, 'light');
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    let calls = 0;
    await mockAi(page, {
      lang,
      stream: async (route) => {
        calls++;
        if (calls === 1) { await held; return route.abort().catch(() => undefined); }
        await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: fullRun(lang) });
      },
    });
    await page.goto('/app/ai');
    await ready(page);
    await ask(page, COPY[lang].q);
    const pending = page.getByRole('status').filter({ hasText: lang === 'ar' ? 'أراجع أرقامك' : 'Looking at your numbers' });
    await expect(pending).toBeVisible();
    // Light-mode contrast of the pending text (owner bug: white on white).
    const color = await pending.locator('[data-slot="trace-line"]').evaluate((el) => getComputedStyle(el).color);
    expect(color).not.toBe('rgb(255, 255, 255)');
    await ask(page, lang === 'ar' ? 'وكم الدخل؟' : 'And my income?');
    await expect(page.getByTestId('ai-queue')).toBeVisible();
    await shot(page, 'light-running-queue', testInfo);
    await chat(page).getByRole('button', { name: lang === 'ar' ? 'إيقاف' : 'Stop' }).click();
    release();
    await expect(page.getByText(lang === 'ar' ? 'تم الإيقاف' : 'Stopped')).toBeVisible();
    // The queued prompt runs next, by itself.
    await expect(page.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
    await expect(page.getByTestId('ai-queue')).toHaveCount(0);
  });

  test('server error: safe message, details show only code + request id, Try again recovers', async ({ page, lang }, testInfo) => {
    let calls = 0;
    await mockAi(page, {
      lang,
      stream: async (route) => {
        calls++;
        if (calls === 1) {
          return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'x-request-id': 'req-err-42' },
            body: sse([['run', { runId: 'r', language: lang }], ['error', { code: 'ai_unavailable', message: '', requestId: 'req-err-42' }]]) });
        }
        await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: fullRun(lang) });
      },
    });
    await page.goto('/app/ai');
    await ready(page);
    await ask(page, COPY[lang].q);
    const alert = page.getByRole('alert').first();
    await expect(alert).toContainText(lang === 'ar' ? 'رقيمو AI غير متاح الآن' : "Raqimo AI isn't available right now");
    await alert.locator('[data-slot="trace-line"]').click();
    await expect(alert).toContainText('ai_unavailable');
    await expect(alert).toContainText('req-err-42');
    await expect(alert).not.toContainText(/\bat .+:\d+:\d+/); // never a stack
    await shot(page, 'dark-error', testInfo);
    await alert.getByRole('button', { name: lang === 'ar' ? 'حاول مرة أخرى' : 'Try again', exact: true }).click();
    await expect(page.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
  });

  test('falls back to /ai/ask when the host cannot stream (v1 response)', async ({ page, lang }) => {
    await mockAi(page, { lang, stream: (route) => route.fulfill({ status: 404, json: { message: 'Cannot POST /api/v1/ai/ask/stream' } }) });
    await page.route('**/ai/ask', (r) => r.fulfill({ json: { type: 'answer', answer: lang === 'ar' ? 'لديك 3 فواتير متأخرة.' : 'You have 3 overdue invoices.', conversationId: '00000000-0000-4000-8000-000000000002' } }));
    await page.goto('/app/ai');
    await ready(page);
    await ask(page, lang === 'ar' ? 'كم فاتورة متأخرة؟' : 'How many invoices are overdue?');
    await expect(page.getByText(lang === 'ar' ? 'لديك 3 فواتير متأخرة.' : 'You have 3 overdue invoices.')).toBeVisible();
    // No run details in a v1 body → no steps / reasoning / sources are invented.
    const turn = page.getByTestId('ai-assistant-turn').last();
    await expect(turn.locator('[data-slot="trace"]')).toHaveCount(0);
  });

  test('checkpoint: restore drops later turns and the next ask carries the kept history', async ({ page, lang }) => {
    const asked = await mockAi(page, { lang });
    await page.goto('/app/ai');
    await ready(page);
    await ask(page, COPY[lang].q);
    await expect(page.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
    await ask(page, lang === 'ar' ? 'وكم الدخل؟' : 'And my income?');
    await expect(page.getByTestId('ai-assistant-turn')).toHaveCount(2);
    await expect(page.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
    await chat(page).getByRole('button', { name: lang === 'ar' ? /استعادة المحادثة/ : /Restore the conversation/ }).click();
    await expect(page.getByTestId('ai-assistant-turn')).toHaveCount(1);
    await ask(page, lang === 'ar' ? 'سؤال جديد' : 'A new question');
    await expect(page.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
    const last = asked.at(-1);
    expect(last.conversationId).toBeUndefined();
    expect(last.history?.[0]).toMatchObject({ role: 'user', content: COPY[lang].q });
  });

  test('floating assistant on a normal page shares the conversation with the full page', async ({ page, lang }, testInfo) => {
    await mockAi(page, { lang });
    await page.goto('/app/invoices');
    await ready(page);
    await page.getByTestId('ai-floating-launcher').click();
    const panel = page.getByTestId('ai-floating-panel');
    await expect(panel).toBeVisible();
    await shot(page, 'dark-dock-empty', testInfo);
    await ask(page, COPY[lang].q);
    await expect(panel.getByTestId('ai-assistant-turn').last()).toHaveAttribute('data-status', 'done', { timeout: 20_000 });
    await shot(page, 'dark-dock-answer', testInfo);
    await panel.getByRole('button', { name: lang === 'ar' ? 'فتح بملء الشاشة' : 'Open full screen' }).click();
    await expect(page).toHaveURL(/\/app\/ai$/);
    await expect(page.getByTestId('ai-floating-launcher')).toHaveCount(0);
    await expect(page.getByText(COPY[lang].q)).toBeVisible();
  });
});
