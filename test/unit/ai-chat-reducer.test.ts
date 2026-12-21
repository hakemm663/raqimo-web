/**
 * Raqimo AI chat reducer: contract events → turns.
 * Target: src/lib/ai/agentChat.ts
 */
import { describe, it, expect } from 'vitest';
import {
  agentChatReducer, historyFor, initialAgentChat, lastAssistant, latestUsage, pendingProposalCount, runningTurn,
  type AgentChatAction, type AgentChatState, type AssistantTurn,
} from '../../src/lib/ai/agentChat';
import type { AskStreamEvent } from '../../src/lib/ai/askContract';

const run = (s: AgentChatState, ...actions: AgentChatAction[]) => actions.reduce(agentChatReducer, s);
const ev = (id: string, event: AskStreamEvent): AgentChatAction => ({ type: 'event', id, event, at: 2 });
const start = (n: number, text = 'How much did I spend?'): AgentChatAction =>
  ({ type: 'start', userId: `u${n}`, assistantId: `a${n}`, text, at: 1 });
const a = (s: AgentChatState, id: string) => s.turns.find((t) => t.id === id) as AssistantTurn;

const usage = { inputTokens: 900, outputTokens: 100, totalTokens: 1000, contextWindow: 128000, model: 'm' };

describe('agentChatReducer', () => {
  it('start adds the user turn and a pending assistant turn', () => {
    const s = run(initialAgentChat, start(1));
    expect(s.turns.map((t) => t.role)).toEqual(['user', 'assistant']);
    expect(a(s, 'a1')).toMatchObject({ status: 'pending', question: 'How much did I spend?' });
    expect(runningTurn(s)?.id).toBe('a1');
  });

  it('streams steps (running → done), reasoning and answer deltas', () => {
    const s = run(initialAgentChat, start(1),
      ev('a1', { type: 'run', runId: 'r1', language: 'en' }),
      ev('a1', { type: 'step', step: { id: 's1', kind: 'read', tool: 'get_expenses', label: 'Reading expenses', status: 'running' } }),
      ev('a1', { type: 'reasoning', text: 'Read expenses.' }),
      ev('a1', { type: 'reasoning', text: 'Sum the month.' }),
      ev('a1', { type: 'step', step: { id: 's1', kind: 'read', label: 'Read expenses', status: 'done', durationMs: 120, summary: '12 expenses found' } }),
      ev('a1', { type: 'answer', delta: 'You spent ' }),
      ev('a1', { type: 'answer', delta: '**5,000 EGP**.' }),
    );
    const t = a(s, 'a1');
    expect(t.status).toBe('streaming');
    expect(t.runId).toBe('r1');
    expect(t.steps).toHaveLength(1);
    expect(t.steps[0]).toMatchObject({ status: 'done', tool: 'get_expenses', summary: '12 expenses found' });
    // One reasoning event per model call (contract v2): kept as separate paragraphs.
    expect(t.reasoning?.text).toBe('Read expenses.\n\nSum the month.');
    expect(t.answer).toBe('You spent **5,000 EGP**.');
  });

  it('done fills citations, suggestions, usage and the conversation id', () => {
    const s = run(initialAgentChat, start(1),
      ev('a1', { type: 'answer', delta: 'Hi' }),
      ev('a1', { type: 'done', response: {
        type: 'answer', answer: 'Hi', conversationId: 'c1',
        citations: [{ id: 'c', tool: 't', title: 'Expenses', href: '/app/expenses' }, { id: 'd', tool: 't', title: 'Expenses', href: '/app/expenses' }],
        suggestions: ['A?', 'B?', 'C?', 'D?'], usage, reasoning: { text: 'final', durationMs: 1500 },
      } }),
    );
    const t = a(s, 'a1');
    expect(t.status).toBe('done');
    expect(t.answer).toBe('Hi'); // the streamed text is not doubled
    expect(t.citations).toHaveLength(1); // deduped by href
    expect(t.suggestions).toEqual(['A?', 'B?', 'C?']);
    expect(t.reasoning).toEqual({ text: 'final', durationMs: 1500 });
    expect(s.conversationId).toBe('c1');
    expect(latestUsage(s)).toEqual(usage);
    expect(runningTurn(s)).toBeUndefined();
  });

  it('done alone (non-streaming fallback, v1 body) still renders the answer', () => {
    const s = run(initialAgentChat, start(1), ev('a1', { type: 'done', response: { type: 'answer', answer: 'Plain', conversationId: 'c9' } }));
    expect(a(s, 'a1')).toMatchObject({ status: 'done', answer: 'Plain', steps: [], citations: [] });
    expect(a(s, 'a1').reasoning).toBeUndefined(); // never invented
  });

  it('proposals arrive pending, are not duplicated by done, and track confirm state', () => {
    const p = { id: 'p1', tool: 'record_expense', arguments: { amount: 5000 }, summary: 'Rent 5000', problems: [] };
    let s = run(initialAgentChat, start(1),
      ev('a1', { type: 'proposal', proposal: p }),
      ev('a1', { type: 'done', response: { type: 'proposal', message: 'Confirm?', proposals: [p] } }),
    );
    expect(a(s, 'a1').proposals).toHaveLength(1);
    expect(a(s, 'a1').answer).toBe('Confirm?');
    expect(pendingProposalCount(s)).toBe(1);
    s = run(s, { type: 'proposal', id: 'a1', proposalId: 'p1', state: { status: 'done', result: { id: 'e1' } } });
    expect(a(s, 'a1').proposalStates.p1.status).toBe('done');
    expect(pendingProposalCount(s)).toBe(0);
  });

  it('error ends the turn with a safe error and ignores later events', () => {
    const s = run(initialAgentChat, start(1),
      ev('a1', { type: 'error', error: { code: 'timeout', message: '', requestId: 'req-1' } }),
      ev('a1', { type: 'answer', delta: 'late' }),
    );
    expect(a(s, 'a1')).toMatchObject({ status: 'error', answer: '', error: { code: 'timeout', requestId: 'req-1' } });
  });

  it('abort stops a running turn; rerun resets it for another try', () => {
    let s = run(initialAgentChat, start(1), ev('a1', { type: 'answer', delta: 'part' }), { type: 'abort', id: 'a1' });
    expect(a(s, 'a1').status).toBe('aborted');
    s = run(s, { type: 'rerun', assistantId: 'a1', at: 3 });
    expect(a(s, 'a1')).toMatchObject({ status: 'pending', answer: '', question: 'How much did I spend?' });
  });

  it('restore keeps the turn and drops every later one, then asks with history', () => {
    let s = run(initialAgentChat,
      start(1, 'Q1'), ev('a1', { type: 'done', response: { answer: 'A1', conversationId: 'c1' } }),
      start(2, 'Q2'), ev('a2', { type: 'done', response: { answer: 'A2', conversationId: 'c1' } }),
    );
    s = run(s, { type: 'restore', turnId: 'a1' });
    expect(s.turns.map((t) => t.id)).toEqual(['u1', 'a1']);
    expect(s.conversationId).toBeUndefined();
    expect(s.historyMode).toBe(true);
    expect(historyFor(s)).toEqual([{ role: 'user', content: 'Q1' }, { role: 'assistant', content: 'A1' }]);
    // A server thread id from a later answer must not be adopted while restoring.
    s = run(s, start(3, 'Q3'), ev('a3', { type: 'done', response: { answer: 'A3', conversationId: 'c2' } }));
    expect(s.conversationId).toBeUndefined();
  });

  it('restoring the last turn is a no-op', () => {
    const s = run(initialAgentChat, start(1), ev('a1', { type: 'done', response: { answer: 'A' } }));
    expect(agentChatReducer(s, { type: 'restore', turnId: 'a1' })).toBe(s);
  });

  it('queues prompts in order', () => {
    const s = run(initialAgentChat,
      { type: 'queue/add', item: { id: 'q1', text: 'one' } },
      { type: 'queue/add', item: { id: 'q2', text: 'two' } },
      { type: 'queue/add', item: { id: 'q3', text: 'three' } },
      { type: 'queue/remove', id: 'q2' },
      { type: 'queue/shift' },
    );
    expect(s.queue.map((q) => q.text)).toEqual(['three']);
  });

  it('hydrates the saved conversation once, never over a started chat', () => {
    const messages = [
      { id: '1', role: 'user' as const, content: 'Q', createdAt: '2026-12-21T10:00:00Z' },
      { id: '2', role: 'assistant' as const, content: 'A', createdAt: '2026-12-21T10:00:05Z' },
    ];
    const s = run(initialAgentChat, { type: 'history/loading' }, { type: 'history/loaded', conversationId: 'c', messages });
    expect(s.history).toBe('loaded');
    expect(s.conversationId).toBe('c');
    expect(lastAssistant(s)).toMatchObject({ answer: 'A', question: 'Q', status: 'done', restored: true });

    const started = run(initialAgentChat, start(1), { type: 'history/loaded', conversationId: 'c', messages });
    expect(started.turns).toHaveLength(2);
    expect(started.turns[0].id).toBe('u1');
  });

  it('reset clears everything but remembers history was loaded', () => {
    const s = run(initialAgentChat, start(1), { type: 'reset' });
    expect(s).toEqual({ ...initialAgentChat, history: 'loaded' });
  });
});
