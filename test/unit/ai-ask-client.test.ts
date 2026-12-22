/**
 * Raqimo AI ask client: stream, fallback, timeouts, abort, safe errors.
 * Target: src/lib/ai/askClient.ts (fetch is injected; no network).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } },
}));

import { runAsk } from '../../src/lib/ai/askClient';
import type { AskStreamEvent } from '../../src/lib/ai/askContract';

const enc = new TextEncoder();

function sseResponse(chunks: string[], { hang = false, delayMs = 0 } = {}): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      for (const ch of chunks) {
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        c.enqueue(enc.encode(ch));
      }
      if (!hang) c.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream', 'x-request-id': 'req-sse' } });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-request-id': 'req-json' } });

const base = { headers: async () => ({ Authorization: 'Bearer t', 'x-business-id': 'b' }), baseUrl: 'https://api.test/api/v1', retryDelayMs: 1 };

async function collect(fetchImpl: typeof fetch, extra: Partial<Parameters<typeof runAsk>[0]> = {}) {
  const events: AskStreamEvent[] = [];
  const outcome = await runAsk({ ...base, request: { question: 'How much?', locale: 'en' }, onEvent: (e) => events.push(e), fetchImpl, ...extra });
  return { outcome, events };
}

describe('runAsk', () => {
  it('streams a full run and posts the question, locale and auth headers', async () => {
    const fetchImpl = vi.fn(async () => sseResponse([
      'event: run\ndata: {"runId":"r1","language":"en"}\n\n',
      'event: step\ndata: {"id":"s1","kind":"read","label":"Reading","status":"running"}\n\n',
      'event: answer\ndata: {"delta":"Hi"}\n\n',
      'event: done\ndata: {"type":"answer","answer":"Hi","conversationId":"c"}\n\n',
    ])) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl);
    expect(outcome).toBe('done');
    expect(events.map((e) => e.type)).toEqual(['run', 'step', 'answer', 'done']);
    const [url, init] = (fetchImpl as any).mock.calls[0];
    expect(url).toBe('https://api.test/api/v1/ai/ask/stream');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Accept: 'text/event-stream', Authorization: 'Bearer t', 'x-business-id': 'b' });
    expect(JSON.parse(init.body)).toEqual({ question: 'How much?', locale: 'en' });
  });

  it('falls back to /ai/ask when the host has no stream endpoint', async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith('/stream') ? json({ message: 'Not Found' }, 404) : json({ type: 'answer', answer: 'Fallback', conversationId: 'c' })) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl);
    expect(outcome).toBe('done');
    expect(events.map((e) => e.type)).toEqual(['answer', 'done']);
    expect((fetchImpl as any).mock.calls[1][0]).toBe('https://api.test/api/v1/ai/ask');
  });

  it('accepts a JSON body from the stream URL (proxy without SSE)', async () => {
    const fetchImpl = vi.fn(async () => json({ type: 'answer', answer: 'Plain' })) as unknown as typeof fetch;
    const { events } = await collect(fetchImpl);
    expect(events.at(-1)).toMatchObject({ type: 'done' });
  });

  it('times out a stream that goes silent instead of hanging forever', async () => {
    const fetchImpl = vi.fn(async (_u: string, init: RequestInit) => {
      const res = sseResponse(['event: run\ndata: {"runId":"r"}\n\n'], { hang: true });
      // A real fetch body errors when its request is aborted.
      init.signal?.addEventListener('abort', () => res.body?.cancel().catch(() => undefined));
      return res;
    }) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl, { idleTimeoutMs: 30 });
    expect(outcome).toBe('error');
    expect(events.at(-1)).toEqual({ type: 'error', error: { code: 'timeout', message: '' } });
  });

  it('reports a stream that ends without done', async () => {
    const fetchImpl = vi.fn(async () => sseResponse(['event: answer\ndata: {"delta":"cut"}\n\n'])) as unknown as typeof fetch;
    const { events } = await collect(fetchImpl);
    expect(events.at(-1)).toEqual({ type: 'error', error: { code: 'stream_incomplete', message: '', requestId: 'req-sse' } });
  });

  it('passes server error events through with the request id', async () => {
    const fetchImpl = vi.fn(async () => sseResponse(['event: error\ndata: {"code":"ai_unavailable","message":"Raqimo AI is busy"}\n\n'])) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl);
    expect(outcome).toBe('error');
    expect(events).toEqual([{ type: 'error', error: { code: 'ai_unavailable', message: 'Raqimo AI is busy', requestId: 'req-sse' } }]);
  });

  it('keeps 4xx messages (written for people) and hides 5xx bodies', async () => {
    const limit = vi.fn(async () => json({ message: 'Daily AI limit reached', code: 'ai_daily_limit', requestId: 'r429' }, 429)) as unknown as typeof fetch;
    expect((await collect(limit)).events).toEqual([{ type: 'error', error: { code: 'ai_daily_limit', message: 'Daily AI limit reached', requestId: 'r429' } }]);
    const boom = vi.fn(async () => json({ message: 'TypeError: x is undefined at y.ts:3', requestId: 'r500' }, 500)) as unknown as typeof fetch;
    expect((await collect(boom)).events).toEqual([{ type: 'error', error: { code: 'http_500', message: '', requestId: 'r500' } }]);
  });

  it('retries once when the connection fails before reaching the server', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async () => {
      if (n++ === 0) throw new TypeError('Failed to fetch');
      return sseResponse(['event: done\ndata: {"answer":"ok"}\n\n']);
    }) as unknown as typeof fetch;
    const { outcome } = await collect(fetchImpl);
    expect(outcome).toBe('done');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('gives a network error after the retry also fails', async () => {
    const fetchImpl = vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch;
    const { events } = await collect(fetchImpl);
    expect(events).toEqual([{ type: 'error', error: { code: 'network', message: '' } }]);
  });

  it('ends quietly when the person presses Stop', async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn(async (_u: string, init: RequestInit) => {
      const res = sseResponse(['event: run\ndata: {"runId":"r"}\n\n'], { hang: true });
      init.signal?.addEventListener('abort', () => res.body?.cancel().catch(() => undefined));
      setTimeout(() => controller.abort(), 10);
      return res;
    }) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl, { signal: controller.signal });
    expect(outcome).toBe('aborted');
    expect(events.map((e) => e.type)).toEqual(['run']);
  });
  it('keeps the stream alive across `: ping` comments (contract v2: every 15 s)', async () => {
    const fetchImpl = vi.fn(async () => sseResponse([
      'event: run\ndata: {"runId":"r1","language":"ar"}\n\n',
      ': ping\n\n', ': ping\n\n', ': ping\n\n',
      'event: done\ndata: {"type":"answer","answer":"تم"}\n\n',
    ], { delayMs: 15 })) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl, { idleTimeoutMs: 40 });
    expect(outcome).toBe('done');
    expect(events.map((e) => e.type)).toEqual(['run', 'done']);
  });

  it('reads a pre-stream 429 JSON error with its code, message and request id', async () => {
    const fetchImpl = vi.fn(async () => json({ statusCode: 429, code: 'ai_daily_limit', message: 'Daily limit reached', requestId: 'rq-429' }, 429)) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl);
    expect(outcome).toBe('error');
    expect(events).toEqual([{ type: 'error', error: { code: 'ai_daily_limit', message: 'Daily limit reached', requestId: 'rq-429' } }]);
  });

  it('passes a stream error event through with the server message (already in the answer language)', async () => {
    const fetchImpl = vi.fn(async () => sseResponse([
      'event: run\ndata: {"runId":"r1","language":"ar"}\n\n',
      'event: error\ndata: {"code":"ai_busy","message":"رقيمو مشغول","requestId":"rq-1"}\n\n',
    ])) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl);
    expect(outcome).toBe('error');
    expect(events.at(-1)).toEqual({ type: 'error', error: { code: 'ai_busy', message: 'رقيمو مشغول', requestId: 'rq-1' } });
  });

  it('bounds the /ai/ask fallback with its own timeout', async () => {
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/stream')) return json({ message: 'Not Found' }, 404);
      return new Promise<Response>((_r, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    }) as unknown as typeof fetch;
    const { outcome, events } = await collect(fetchImpl, { askTimeoutMs: 30, totalTimeoutMs: 10_000, idleTimeoutMs: 10_000 });
    expect(outcome).toBe('error');
    expect(events.at(-1)).toEqual({ type: 'error', error: { code: 'timeout', message: '' } });
  });
});
