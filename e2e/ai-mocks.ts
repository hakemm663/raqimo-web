/**
 * Contract-v2 mock data for Raqimo AI e2e (e2e/ai-agent.spec.ts): a realistic
 * `/ai/ask/stream` SSE body — run, steps running → done, reasoning, answer
 * deltas, a prepared action + proposal, and `done` with citations,
 * suggestions and usage — in English and Arabic.
 */
export type Lang = 'en' | 'ar';

export const sse = (events: [string, unknown][]) => events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');

export const COPY = {
  en: {
    q: 'What were my biggest expenses this month?',
    labels: ['Reading this month\'s expenses', 'Grouping expenses by category', 'Preparing the rent expense', 'Writing the answer'],
    summary: '12 expenses found',
    answer: ['Your biggest expense this month was **rent (5,000 EGP)**, ', 'followed by salaries (3,200 EGP).\n\n- Rent: 5,000 EGP\n- Salaries: 3,200 EGP'],
    reasoning: 'The person asked about this month. I should read expenses for the current month and rank them by amount.',
    proposal: 'Record a 5,000 EGP rent expense for today',
    suggestions: ['How does this compare to last month?', 'Which expenses can I cut?'],
    citation: 'Expenses',
  },
  ar: {
    q: 'إيه أكبر مصاريفي الشهر ده؟',
    labels: ['أقرأ مصروفات هذا الشهر', 'أجمع المصروفات حسب الفئة', 'أجهّز مصروف الإيجار', 'أكتب الرد'],
    summary: 'وُجد 12 مصروفًا',
    answer: ['أكبر مصروف هذا الشهر هو **الإيجار (5,000 ج.م)**، ', 'ثم الرواتب (3,200 ج.م).\n\n- الإيجار: 5,000 ج.م\n- الرواتب: 3,200 ج.م'],
    reasoning: 'السؤال عن هذا الشهر. أقرأ المصروفات وأرتبها حسب المبلغ.',
    proposal: 'تسجيل مصروف إيجار 5,000 ج.م اليوم',
    suggestions: ['قارن بالشهر الماضي', 'أي مصروفات أقدر أقللها؟'],
    citation: 'المصروفات',
  },
};

export function fullRun(lang: Lang) {
  const c = COPY[lang];
  const at = '2026-12-21T10:00:00.000Z';
  const steps = [
    { id: 's1', kind: 'read', tool: 'get_expenses', label: c.labels[0], startedAt: at, durationMs: 412, input: { from: '2026-12-01', to: '2026-12-31' }, summary: c.summary },
    { id: 's2', kind: 'read', tool: 'group_expenses', label: c.labels[1], startedAt: at, durationMs: 128, summary: '4 categories' },
    { id: 's3', kind: 'action', tool: 'record_expense', label: c.labels[2], startedAt: at, durationMs: 90, input: { amount: 5000, category: 'rent' } },
    { id: 's4', kind: 'answer', label: c.labels[3], startedAt: at, durationMs: 640 },
  ];
  const proposal = { id: 'prop-1', tool: 'record_expense', arguments: { amount: 5000, category: 'Rent', description: 'Office rent', spent_at: '2026-12-21', currency: 'EGP' }, summary: c.proposal, problems: [] };
  const done = {
    type: 'proposal', message: c.answer.join(''), conversationId: '00000000-0000-4000-8000-000000000001',
    runId: 'run-1', language: lang, steps: steps.map((s) => ({ ...s, status: s.kind === 'action' ? 'prepared' : 'done' })),
    citations: [{ id: 'c1', tool: 'get_expenses', title: c.citation, href: '/app/expenses' }],
    reasoning: { text: c.reasoning, durationMs: 1800 }, suggestions: c.suggestions,
    usage: { inputTokens: 8420, outputTokens: 1260, totalTokens: 9680, contextWindow: 131072, model: 'openai/gpt-oss-120b' },
    proposals: [proposal], requiresConfirmation: true, sources: ['get_expenses'],
  };
  // Event order from raqimo-backend docs/ai-agent-contract.md §2:
  // run → reasoning → step(running) → step(done) → … → step(answer) → answer → proposal* → done.
  // Reads arrive twice (running, then final); actions and the answer step arrive once, already final.
  return sse([
    ['run', { runId: 'run-1', language: lang }],
    ['reasoning', { text: c.reasoning }],
    ['step', { ...steps[0], status: 'running' }],
    ['step', { ...steps[0], status: 'done' }],
    ['step', { ...steps[1], status: 'running' }],
    ['step', { ...steps[1], status: 'done' }],
    ['step', { ...steps[2], status: 'prepared' }],
    ['step', { ...steps[3], status: 'done' }],
    // The backend sends the answer as one chunk today; the client still appends deltas.
    ['answer', { delta: c.answer.join('') }],
    ['proposal', proposal],
    ['done', done],
  ]);
}

