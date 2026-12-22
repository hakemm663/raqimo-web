/**
 * SSE parser + contract event mapping for Raqimo AI's `/ai/ask/stream`.
 * Target: src/lib/ai/sse.ts, src/lib/ai/askContract.ts
 */
import { describe, it, expect } from 'vitest';
import { createSseParser, type SseMessage } from '../../src/lib/ai/sse';
import { responseToEvents, toStreamEvent } from '../../src/lib/ai/askContract';

function parseAll(chunks: string[]): SseMessage[] {
  const out: SseMessage[] = [];
  const p = createSseParser((m) => out.push(m));
  chunks.forEach((c) => p.push(c));
  p.end();
  return out;
}

describe('createSseParser', () => {
  it('parses named events with JSON data', () => {
    const out = parseAll(['event: run\ndata: {"runId":"r1"}\n\n']);
    expect(out).toEqual([{ event: 'run', data: '{"runId":"r1"}', id: undefined }]);
  });

  it('defaults the event name to "message" and drops one leading space only', () => {
    expect(parseAll(['data:  two spaces\n\n'])[0]).toMatchObject({ event: 'message', data: ' two spaces' });
    expect(parseAll(['data:nospace\n\n'])[0].data).toBe('nospace');
  });

  it('joins multi-line data with \\n', () => {
    expect(parseAll(['data: a\ndata: b\n\n'])[0].data).toBe('a\nb');
  });

  it('handles events split across arbitrary chunk boundaries', () => {
    const whole = 'event: answer\ndata: {"delta":"Hel"}\n\nevent: answer\ndata: {"delta":"lo"}\n\n';
    const chunks = whole.split('').map((c) => c); // one byte at a time
    const out = parseAll(chunks);
    expect(out.map((m) => JSON.parse(m.data).delta).join('')).toBe('Hello');
  });

  it('accepts CRLF and lone CR line endings, including a CRLF split between chunks', () => {
    const out = parseAll(['event: step\r', '\ndata: {"x":1}\r\n\r\n', 'data: y\r\r']);
    expect(out).toEqual([
      { event: 'step', data: '{"x":1}', id: undefined },
      { event: 'message', data: 'y', id: undefined },
    ]);
  });

  it('ignores comments / keep-alives and unknown fields', () => {
    const out = parseAll([': ping\n\n', 'retry: 1000\nfoo: bar\ndata: ok\n\n']);
    expect(out).toEqual([{ event: 'message', data: 'ok', id: undefined }]);
  });

  it('does not dispatch an event without data, nor a trailing event without its blank line', () => {
    expect(parseAll(['event: run\n\n'])).toEqual([]);
    expect(parseAll(['event: done\ndata: {}'])).toEqual([]);
  });

  it('strips a leading BOM and keeps the last id', () => {
    const out = parseAll(['\uFEFFid: 7\ndata: x\n\n']);
    expect(out[0]).toEqual({ event: 'message', data: 'x', id: '7' });
  });

  it('keeps Arabic text intact', () => {
    const out = parseAll(['event: answer\ndata: {"delta":"مصروفاتك هذا الشهر"}\n\n']);
    expect(JSON.parse(out[0].data).delta).toBe('مصروفاتك هذا الشهر');
  });
});

describe('toStreamEvent', () => {
  it('maps every contract event', () => {
    expect(toStreamEvent('run', { runId: 'r', language: 'en' })).toEqual({ type: 'run', runId: 'r', language: 'en' });
    expect(toStreamEvent('step', { id: 's1', kind: 'read', label: 'Reading', status: 'running' })).toMatchObject({ type: 'step', step: { id: 's1' } });
    expect(toStreamEvent('reasoning', { text: 'hmm' })).toEqual({ type: 'reasoning', text: 'hmm' });
    expect(toStreamEvent('answer', { delta: 'Hi' })).toEqual({ type: 'answer', delta: 'Hi' });
    expect(toStreamEvent('proposal', { id: 'p', tool: 'record_expense', arguments: { amount: 5 }, summary: 'S', problems: ['x', 3] }))
      .toEqual({ type: 'proposal', proposal: { id: 'p', tool: 'record_expense', arguments: { amount: 5 }, summary: 'S', problems: ['x'] } });
    expect(toStreamEvent('done', { answer: 'A' })).toEqual({ type: 'done', response: { answer: 'A' } });
    expect(toStreamEvent('error', { code: 'ai_daily_limit', message: 'Limit', requestId: 'req' }))
      .toEqual({ type: 'error', error: { code: 'ai_daily_limit', message: 'Limit', requestId: 'req' } });
  });

  it('ignores unknown events and malformed payloads', () => {
    expect(toStreamEvent('ping', {})).toBeNull();
    expect(toStreamEvent('run', {})).toBeNull();
    expect(toStreamEvent('step', { id: 's' })).toBeNull();
    expect(toStreamEvent('answer', 'text')).toBeNull();
  });

  it('never forwards anything but code, message and requestId on error', () => {
    const e = toStreamEvent('error', { code: 'x', message: 'safe', requestId: 'r', stack: 'at foo (bar.ts:1:1)' });
    expect(e).toEqual({ type: 'error', error: { code: 'x', message: 'safe', requestId: 'r' } });
  });
});

describe('responseToEvents (non-streaming fallback)', () => {
  it('replays a v2 response as stream events, in contract order', () => {
    const events = responseToEvents({
      type: 'proposal', message: 'Ready to save', runId: 'r', language: 'en',
      steps: [{ id: 's', kind: 'action', label: 'Preparing', status: 'prepared' }],
      reasoning: { text: 'think', durationMs: 900 },
      proposals: [{ id: 'p', tool: 'record_expense', arguments: {}, summary: 'S', problems: [] }],
    });
    expect(events.map((e) => e.type)).toEqual(['run', 'step', 'reasoning', 'answer', 'proposal', 'done']);
  });

  it('works with a v1 response (no run details)', () => {
    const events = responseToEvents({ type: 'answer', answer: 'Hello', conversationId: 'c' });
    expect(events.map((e) => e.type)).toEqual(['answer', 'done']);
  });
});
