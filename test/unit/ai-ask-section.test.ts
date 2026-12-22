/**
 * The workspace section goes with every Raqimo AI ask (`section`), so the agent
 * sends the model the tools for that page. Target: src/lib/ai/askClient.ts.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } },
}));

import { runAsk, setAskSection, withSection } from '../../src/lib/ai/askClient';

const done = () => new Response('event: done\ndata: {"type":"answer","answer":"Hi","conversationId":"c"}\n\n',
  { status: 200, headers: { 'content-type': 'text/event-stream' } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const base = { headers: async () => ({}), baseUrl: 'https://api.test/api/v1', retryDelayMs: 1, onEvent: () => undefined };
const sentBodies = (f: any) => f.mock.calls.map(([, init]: [string, RequestInit]) => JSON.parse(String(init.body)));

afterEach(() => setAskSection(undefined));

describe('section hint', () => {
  it('sends the active section with the stream request', async () => {
    setAskSection('expenses');
    const fetchImpl = vi.fn(async () => done()) as unknown as typeof fetch;
    await runAsk({ ...base, request: { question: 'Biggest expenses?', locale: 'en' }, fetchImpl });
    expect(sentBodies(fetchImpl)).toEqual([{ question: 'Biggest expenses?', locale: 'en', section: 'expenses' }]);
  });

  it('sends it on the /ai/ask fallback too', async () => {
    setAskSection('crm-deals');
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith('/stream') ? new Response('', { status: 404 }) : json({ type: 'answer', answer: 'ok', conversationId: 'c' })) as unknown as typeof fetch;
    await runAsk({ ...base, request: { question: 'Deals?' }, fetchImpl });
    const calls = (fetchImpl as any).mock.calls.map(([u]: [string]) => u);
    expect(calls).toEqual(['https://api.test/api/v1/ai/ask/stream', 'https://api.test/api/v1/ai/ask']);
    expect(sentBodies(fetchImpl).every((b: any) => b.section === 'crm-deals')).toBe(true);
  });

  it('leaves out anything the API would reject, and lets an explicit valid section win', () => {
    setAskSection('Expenses; drop table');
    expect(withSection({ question: 'q' })).toEqual({ question: 'q' });
    setAskSection('hr-leave');
    expect(withSection({ question: 'q', section: 'invoices' })).toEqual({ question: 'q', section: 'invoices' });
    expect(withSection({ question: 'q', section: 'BAD!' })).toEqual({ question: 'q', section: 'hr-leave' });
    setAskSection(null);
    expect(withSection({ question: 'q' })).toEqual({ question: 'q' });
  });

  it('retries once without section when an older API rejects the field', async () => {
    setAskSection('expenses');
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(json({ statusCode: 400, code: 'bad_request', message: ['property section should not exist'] }, 400))
      .mockResolvedValueOnce(done()) as unknown as typeof fetch;
    const outcome = await runAsk({ ...base, request: { question: 'q' }, fetchImpl });
    expect(outcome).toBe('done');
    expect(sentBodies(fetchImpl)).toEqual([{ question: 'q', section: 'expenses' }, { question: 'q' }]);
  });

  it('does not retry other 400s', async () => {
    setAskSection('expenses');
    const fetchImpl = vi.fn(async () => json({ statusCode: 400, message: 'question must be longer than 2 characters' }, 400)) as unknown as typeof fetch;
    const events: any[] = [];
    await runAsk({ ...base, onEvent: (e) => events.push(e), request: { question: 'q' }, fetchImpl });
    expect((fetchImpl as any).mock.calls).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ type: 'error', error: { message: 'question must be longer than 2 characters' } });
  });
});
