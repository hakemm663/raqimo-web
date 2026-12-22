/**
 * Route mocks for the Social inbox (Meta is never called; no real customer is messaged).
 * Shapes follow src/os/social/socialApi.ts.
 */
import { expect, type Page, type Request, type Route } from '@playwright/test';

const NOW = Date.now();
const iso = (minsAgo: number) => new Date(NOW - minsAgo * 60_000).toISOString();
export const CONV_ID = '00000000-0000-4000-8000-0000000000c1';
export const MSG_OUT = '00000000-0000-4000-8000-0000000000a2';
const channel = { id: '00000000-0000-4000-8000-0000000000e1', platform: 'messenger', external_id: 'p1', name: 'QA Page', handle: null, picture_url: null, status: 'active', last_error: null, ai_mode: 'suggest', ai_instructions: null, created_at: iso(9999) };
const conversation = {
  id: CONV_ID, channel_id: channel.id, platform: 'messenger', external_user_id: 'u1', display_name: 'QA Customer', status: 'open',
  assigned_user_id: null, ai_paused: false, unread_count: 1, last_message_at: iso(1), last_inbound_at: iso(2), last_message_preview: 'Sure, thanks!',
  customer_id: null, avatar_url: null, window_open: true, window_closes_at: iso(-600), human_agent_until: null, ai_summary: null,
  channel: { id: channel.id, platform: 'messenger', name: 'QA Page', handle: null, picture_url: null, ai_mode: 'suggest' }, customer: null,
};
const messages = [
  { id: '00000000-0000-4000-8000-0000000000a1', direction: 'in', author: 'customer', author_user_id: null, kind: 'text', body: 'Hi, do you deliver to Giza?', template_name: null, status: 'received', error: null, created_at: iso(3) },
  { id: MSG_OUT, direction: 'out', author: 'agent', author_user_id: null, kind: 'text', body: 'Yes — delivery is free this week.', template_name: null, status: 'delivered', error: null, created_at: iso(2) },
  { id: '00000000-0000-4000-8000-0000000000a3', direction: 'in', author: 'customer', author_user_id: null, kind: 'text', body: 'Sure, thanks!', template_name: null, status: 'received', error: null, created_at: iso(1) },
];

/** Mocks every /social/* call the inbox makes. Returns the mutating requests it saw. */
export async function mockSocial(page: Page) {
  const writes: Request[] = [];
  await page.route(/\/api\/v1\/social\//, async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^.*\/api\/v1/, '');
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() !== 'GET') writes.push(req);
    if (path === '/social/status') return json({ configured: true, missing: [], aiAgent: true, graphVersion: 'v23.0', webhookUrl: null, callbackUrl: null, permissions: [], webhookFields: {}, account: null, channels: [channel] });
    if (path === '/social/conversations') return json({ data: [conversation], pagination: { total: 1, limit: 50, offset: 0 } });
    if (path === `/social/conversations/${CONV_ID}`) return json({ ...conversation, messages });
    if (path === '/social/conversations/avatars') return json({});
    if (path === '/social/quick-replies') return json([]);
    if (path.endsWith('/templates')) return json([]);
    if (req.method() === 'DELETE' && path.startsWith('/social/messages/')) return json({ id: path.split('/').pop() });
    return json({ ok: true });
  });
  return writes;
}

/**
 * Opens the mocked chat and waits until our own message's "Delete for me" action is there.
 * Retries the click: in dev (React StrictMode) the section can mount more than once while the
 * workspace finishes loading, which drops the open chat (see the QA report).
 */
export async function openMockThread(page: Page) {
  const thread = page.getByLabel(/^(Conversation|المحادثة)$/);
  const ready = thread.getByRole('button', { name: /Delete for me|حذف لدي/ });
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
  await expect(async () => {
    if (!(await ready.isVisible())) await page.getByRole('button', { name: /QA Customer/ }).click();
    await expect(ready).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 25_000 });
  return thread;
}
