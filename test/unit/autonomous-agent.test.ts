/**
 * Autonomous business agent — web side: payload mappers for the business
 * profile / knowledge / qualification endpoints, the plan + autonomy fields of
 * the /ai/ask contract, and the employee navigation limits.
 */
import { describe, it, expect } from 'vitest';
import { knowledgeIn, profileIn, qualificationIn, questionKey, routeHref } from '../../src/os/ai/knowledgeApi';
import { wonMessage } from '../../src/os/crm/crmApi';
import { responseToEvents, toPlan, toStreamEvent } from '../../src/lib/ai/askContract';
import { agentChatReducer, initialAgentChat } from '../../src/lib/ai/agentChat';
import { buildNav } from '../../src/features/verticals/nav';

describe('profileIn', () => {
  it('reads snake_case rows and keeps question keys', () => {
    const p = profileIn({
      website_url: 'https://app.raqmio.com/en', about: 'We sell Raqimo plans', ideal_customer: 'SMEs',
      qualifying_questions: [{ key: 'team_size', question: 'How many people?' }, 'Which city?'],
      ai_autonomy: 'auto', knowledge_status: 'ready', knowledge_updated_at: '2026-12-22T10:00:00Z',
    });
    expect(p.websiteUrl).toBe('https://app.raqmio.com/en');
    expect(p.aiAutonomy).toBe('auto');
    expect(p.knowledgeStatus).toBe('ready');
    expect(p.qualifyingQuestions).toEqual([{ key: 'team_size', question: 'How many people?' }, { key: 'q_which_city', question: 'Which city?' }]);
  });
  it('falls back safely on unknown values and camelCase', () => {
    const p = profileIn({ websiteUrl: 'https://x.test', aiAutonomy: 'yolo', knowledgeStatus: 'weird' });
    expect(p.websiteUrl).toBe('https://x.test');
    expect(p.aiAutonomy).toBe('approve');
    expect(p.knowledgeStatus).toBe('idle');
    expect(p.qualifyingQuestions).toEqual([]);
  });
  it('makes unique question keys', () => {
    expect(questionKey('Budget?', new Set(['q_budget']))).toBe('q_budget_2');
    expect(questionKey('كم ميزانيتك؟', new Set())).toBe('q_custom');
  });
});

describe('knowledgeIn / qualificationIn', () => {
  it('maps knowledge rows from a list or a {data} envelope', () => {
    expect(knowledgeIn({ data: [{ id: 'k1', source_url: 'https://a.test/p', kind: 'product', title: 'Pro', content: '1,199 EGP' }]})[0])
      .toMatchObject({ id: 'k1', sourceUrl: 'https://a.test/p', kind: 'product', title: 'Pro' });
    expect(knowledgeIn(null)).toEqual([]);
  });
  it('maps the A2/A4 qualification shape', () => {
    const q = qualificationIn({ answers: { business_type: 'pharmacy' }, fit: 'fit', fit_score: 75, stage: 'ready_to_buy',
      next_action: { type: 'send_payment_link', question_key: null }, missing_questions: ['budget_monthly_egp'] });
    expect(q).toMatchObject({ fit: 'fit', fitScore: 75, stage: 'ready_to_buy', missingQuestions: ['budget_monthly_egp'] });
    expect(q?.nextAction?.type).toBe('send_payment_link');
    expect(qualificationIn({ fit: 'maybe' })?.fit).toBe('unknown');
    expect(qualificationIn(null)).toBeNull();
  });
});

describe('/ai/ask plan + autonomy fields', () => {
  const plan = { id: 'p1', intent: 'Close the deal', steps: [{ n: 1, text: 'Mark won', tool: 'close_deal' }, { n: 2, text: 'Send link', tool: 'send_payment_link' }] };
  it('parses the plan event and proposal extras', () => {
    expect(toStreamEvent('plan', plan)).toEqual({ type: 'plan', plan });
    expect(toPlan({ id: 'x', steps: [] })).toBeNull();
    const e = toStreamEvent('proposal', { id: 'a', tool: 'send_payment_link', arguments: {}, planId: 'p1', step: 2, stepCount: 2, autonomy: 'approve', risk: 'high' });
    expect(e).toMatchObject({ type: 'proposal', proposal: { planId: 'p1', step: 2, stepCount: 2, autonomy: 'approve', risk: 'high' } });
  });
  it('keeps the plan on the turn (stream and non-stream)', () => {
    let s = agentChatReducer(initialAgentChat, { type: 'start', userId: 'u', assistantId: 'a', text: 'close it', at: 1 });
    for (const event of responseToEvents({ type: 'proposal', message: 'Plan ready', plan, proposals: [{ id: 'x', tool: 'close_deal', arguments: {}, summary: '', problems: [], step: 1, stepCount: 2 }] })) {
      s = agentChatReducer(s, { type: 'event', id: 'a', event });
    }
    const turn = s.turns.find((t) => t.id === 'a') as any;
    expect(turn.plan?.steps).toHaveLength(2);
    expect(turn.proposals[0].step).toBe(1);
  });
});

describe('employee navigation', () => {
  const ids = (role: string, modules: string[]) => buildNav({ businessType: 'agency', role, modules }).flatMap((g) => g.items).map((i) => i.id);
  it('hides manager-only pages from field employees', () => {
    const sales = ids('sales', ['customers', 'products', 'proposals', 'crm', 'orders', 'pos', 'deliveries', 'projects', 'tasks', 'attendance']);
    for (const id of ['tasks-workload', 'settings-plan', 'settings-workspace', 'settings-ai', 'conn-integrations', 'social-channels', 'hr-roles']) expect(sales).not.toContain(id);
    expect(sales).toContain('tasks-my');
  });
  it('keeps them for the owner', () => {
    const owner = ids('owner', ['dashboard', 'crm', 'tasks', 'projects', 'attendance', 'ai']);
    expect(owner).toEqual(expect.arrayContaining(['settings-ai', 'settings-plan', 'tasks-workload']));
  });
});

describe('owner feed + won automation', () => {
  it('maps A6 route keys to app paths', () => {
    expect(routeHref('tasks')).toBe('/app/tasks-my');
    expect(routeHref('invoices')).toBe('/app/invoices');
    expect(routeHref('/app/crm-deals')).toBe('/app/crm-deals');
    expect(routeHref('javascript:alert(1)')).toBeNull();
    expect(routeHref(undefined)).toBeNull();
  });
  it('reports what the deal-won automation did', () => {
    const t = (en: string) => en;
    expect(wonMessage({ projectCreated: true, tasksCreated: 8 }, t)).toBe('Won! Project started, 8 tasks assigned to your team.');
    expect(wonMessage(null, t)).toMatch(/Create the invoice/);
  });
});

import { clearSignupIntent, captureSignupIntent, parseSignupIntent, readSignupIntent, SIGNUP_INTENT_KEY } from '../../src/features/billing/signupIntent';
import { discountSummary, handoffScenarioLabel, planLabel } from '../../src/os/ai/discount';
import { actionLabel } from '../../src/os/ai/agentApi';
import { nextActionLabel } from '../../src/os/ai/knowledgeApi';

describe('sign-up intent (trial link plan / add-on)', () => {
  it('keeps only known plans, add-ons and a safe ref', () => {
    const i = parseSignupIntent('?mode=signup&plan=PRO&addon=social_setup&addon=hack&ref=ai', 1000)!;
    expect(i).toEqual({ plan: 'pro', addons: ['social_setup'], ref: 'ai', at: 1000 });
    expect(parseSignupIntent('?mode=signup&plan=free')).toBeNull();
    expect(parseSignupIntent('?plan=business&ref=<script>')!.ref).toBeNull();
    expect(parseSignupIntent('?addon=social_setup,social_setup')!.addons).toEqual(['social_setup']);
  });
  it('survives in storage, expires after 30 days and never wipes on a plain URL', () => {
    clearSignupIntent();
    captureSignupIntent('?mode=signup&plan=starter');
    expect(captureSignupIntent('?mode=signin')).toBeNull();
    expect(readSignupIntent()!.plan).toBe('starter');
    const old = JSON.parse(localStorage.getItem(SIGNUP_INTENT_KEY)!);
    expect(readSignupIntent(old.at + 31 * 86_400_000)).toBeNull();
    expect(localStorage.getItem(SIGNUP_INTENT_KEY)).toBeNull();
    localStorage.setItem(SIGNUP_INTENT_KEY, JSON.stringify({ plan: 'enterprise', addons: [], at: Date.now() }));
    expect(readSignupIntent()).toBeNull();
    clearSignupIntent();
  });
});

describe('discount / trial / hand-off labels', () => {
  it('summarises a discount', () => {
    expect(discountSummary({ kind: 'percent', value: 15 }, false)).toBe('15% off');
    expect(discountSummary({ kind: 'percent', value: 15 }, true)).toBe('خصم 15%');
    expect(discountSummary({ kind: 'annual' }, false)).toBe('Annual price');
    expect(discountSummary({ offer: { name: 'Launch offer', kind: 'other' } }, false)).toBe('Launch offer');
    expect(discountSummary({}, false)).toBe('Custom discount');
  });
  it('names plans, scenarios and the new tools', () => {
    expect(planLabel('pro', false)).toBe('Pro');
    expect(handoffScenarioLabel('refund', false)).toBe('A refund request');
    expect(handoffScenarioLabel('', false)).toBe('Needs a person');
    for (const tool of ['send_trial_link', 'hand_off_to_human', 'request_discount_approval', 'approve_discount', 'offer_discount']) {
      expect(actionLabel(tool, false)).not.toBe(tool.replace(/_/g, ' '));
    }
    expect(nextActionLabel('send_trial_link', false)).toBe('Send the free trial link');
  });
});

// ---- Code-review regressions (REVIEW-FINDINGS.md W1–W5, R7) ----
import { vi } from 'vitest';
import { ApiError, knowledgeApi as kApi, SIM_HISTORY_MAX, simHistory, simulatedActions } from '../../src/os/ai/knowledgeApi';
import { AgentApiError, historyPath } from '../../src/os/ai/agentApi';
import { loadLeadQualification } from '../../src/os/social/LeadPanel';
import { loadPendingDiscountRows, pendingDiscountsFrom } from '../../src/os/ai/DiscountApprovals';

const KEY_RE = /^[a-z][a-z0-9_]{0,39}$/; // raqimo-backend profile.dto.ts

describe('W1 questionKey stays within the backend key rule', () => {
  it('caps long questions at 40 characters, suffix included', () => {
    const long = 'What is the exact number of branches and warehouses your company operates today?';
    const taken = new Set<string>();
    const a = questionKey(long, taken); taken.add(a);
    const b = questionKey(long, taken); taken.add(b);
    for (let i = 0; i < 12; i++) taken.add(questionKey(long, taken));
    const c = questionKey(long, taken);
    for (const k of [a, b, c]) { expect(k.length).toBeLessThanOrEqual(40); expect(k).toMatch(KEY_RE); }
    expect(new Set([a, b, c]).size).toBe(3);
    expect(questionKey('؟؟', new Set())).toBe('q_custom');
  });
});

describe('W2 simulator reads wouldRun', () => {
  it('maps wouldRun rows with a summary from args and the live autonomy', () => {
    const a = simulatedActions({ wouldRun: [
      { tool: 'send_trial_link', args: { plan: 'pro' }, autonomy: 'approve', channelAuto: false, executed: false },
      { tool: 'update_lead_qualification', args: { answers: {} }, autonomy: 'auto', channelAuto: true, executed: false },
      { tool: '', args: {} },
    ] });
    expect(a).toEqual([
      { tool: 'send_trial_link', summary: 'pro', autonomy: 'approve' },
      { tool: 'update_lead_qualification', summary: '', autonomy: 'auto' },
    ]);
    expect(simulatedActions({ actions: [{ tool: 'create_deal', summary: 'Deal' }] })[0]).toEqual({ tool: 'create_deal', summary: 'Deal', autonomy: null });
  });
});

describe('W3 simulator history never exceeds the DTO limit', () => {
  it('sends only the latest 20 turns', () => {
    const turns = Array.from({ length: 31 }, (_, i) => ({ id: i, role: (i % 2 ? 'agent' : 'lead') as 'lead' | 'agent', content: `m${i}` }));
    const h = simHistory(turns);
    expect(SIM_HISTORY_MAX).toBe(20);
    expect(h).toHaveLength(20);
    expect(h[19]).toEqual({ role: 'lead', content: 'm30' });
    expect(Object.keys(h[0])).toEqual(['role', 'content']);
  });
});

describe('W4 qualificationIn empty state and readyToBuy', () => {
  it('returns null for {available, qualification:null}', () => {
    expect(qualificationIn({ available: true, qualification: null })).toBeNull();
    expect(qualificationIn({ available: false })).toBeNull();
  });
  it('derives readyToBuy from the stage', () => {
    expect(qualificationIn({ qualification: { fit: 'fit', stage: 'ready_to_buy', answers: {} } })!.readyToBuy).toBe(true);
    expect(qualificationIn({ qualification: { fit: 'fit', stage: 'qualifying', answers: {} } })!.readyToBuy).toBe(false);
  });
});

describe('W5 lead qualification 403 is "not for your role", not an error', () => {
  it('maps 403 → forbidden, 404 → null, other errors throw', async () => {
    const spy = vi.spyOn(kApi, 'leadQualification');
    spy.mockRejectedValueOnce(new ApiError('Forbidden', 403));
    await expect(loadLeadQualification('c1')).resolves.toBe('forbidden');
    spy.mockRejectedValueOnce(new ApiError('Not found', 404));
    await expect(loadLeadQualification('c1')).resolves.toBeNull();
    spy.mockRejectedValueOnce(new ApiError('Boom', 500));
    await expect(loadLeadQualification('c1')).rejects.toThrow('Boom');
    spy.mockRestore();
  });
});

describe('R7 pending discounts are filtered by the server', () => {
  const row = (o: Partial<{ tool: string; status: string; expiresAt: string | null }>) => ({ id: 'x', tool: 'approve_discount', status: 'pending', arguments: {}, createdAt: '', executedAt: null, expiresAt: null, ...o });
  it('asks GET /ai/history with tool=approve_discount', async () => {
    expect(historyPath('pending', 100, 'approve_discount')).toBe('/ai/history?limit=100&status=pending&tool=approve_discount');
    const history = vi.fn().mockResolvedValue({ total: 1, items: [row({})] });
    await loadPendingDiscountRows({ history });
    expect(history).toHaveBeenCalledWith('pending', 100, 'approve_discount');
    expect(history).toHaveBeenCalledTimes(1);
  });
  it('falls back to a client filter only when the server rejects `tool` (400)', async () => {
    const history = vi.fn().mockRejectedValueOnce(new AgentApiError('property tool should not exist', 400)).mockResolvedValueOnce({ total: 2, items: [row({}), row({ tool: 'create_task' })] });
    const rows = await loadPendingDiscountRows({ history });
    expect(history).toHaveBeenLastCalledWith('pending', 100);
    expect(pendingDiscountsFrom(rows)).toHaveLength(1);
    const boom = vi.fn().mockRejectedValue(new AgentApiError('down', 500));
    await expect(loadPendingDiscountRows({ history: boom })).rejects.toThrow('down');
  });
  it('drops expired and decided cards', () => {
    expect(pendingDiscountsFrom([row({ expiresAt: '2020-01-01T00:00:00Z' }), row({ status: 'executed' }), row({})], Date.parse('2026-12-22'))).toHaveLength(1);
  });
});

// ---- C5 / Q7: invited employees; Q10: learn-website errors ----
import { isInvitedMember, pickActiveBusiness, shouldOfferSetup, viewerName } from '../../src/lib/viewer';
import { crawlErrorText, learnErrorMessage } from '../../src/os/ai/knowledgeApi';

describe('C5 invited employees', () => {
  const owned = { id: 'own-auto', role: 'owner' };
  const team = { id: 'raqimo-teck', role: 'sales' };
  it('recognises an employee created by the owner', () => {
    expect(isInvitedMember({ must_change_password: true }, [owned, team])).toBe(true);
    expect(isInvitedMember({}, [team])).toBe(true);
    expect(isInvitedMember({}, [owned])).toBe(false);
    expect(isInvitedMember({ full_name: 'Owner' }, [owned, team])).toBe(false);
  });
  it('opens the team business, not one they happen to own, unless they chose another', () => {
    expect(pickActiveBusiness([owned, team], null, true)).toBe('raqimo-teck');
    expect(pickActiveBusiness([owned, team], null, false)).toBe('own-auto');
    expect(pickActiveBusiness([owned, team], 'own-auto', true)).toBe('own-auto');
    expect(pickActiveBusiness([owned, team], 'gone', true)).toBe('raqimo-teck');
    expect(pickActiveBusiness([], null, true)).toBeNull();
  });
  it('never offers the owner setup wizard to an invited member', () => {
    const base = { workspaceStatus: 'ready', businessType: null };
    expect(shouldOfferSetup({ ...base, serverRole: 'owner', invited: false })).toBe(true);
    expect(shouldOfferSetup({ ...base, serverRole: 'owner', invited: true })).toBe(false);
    expect(shouldOfferSetup({ ...base, serverRole: 'sales', invited: false })).toBe(false);
    expect(shouldOfferSetup({ ...base, serverRole: 'owner', invited: false, businessType: 'agency' })).toBe(false);
  });
  it('shows the signed-in person, never the business owner, for employees (Header/Sidebar)', () => {
    expect(viewerName({ role: 'sales', ownerName: 'Mohamed Hakem', meFullName: 'Sara Ali', email: 'sara@raqimo.test' })).toBe('Sara Ali');
    expect(viewerName({ role: 'staff', ownerName: 'Mohamed Hakem', meFullName: '', metaFullName: null, email: 'omar@raqimo.test' })).toBe('omar');
    expect(viewerName({ role: null, ownerName: 'Mohamed Hakem', email: '' })).toBe('Team member');
    expect(viewerName({ role: 'owner', ownerName: 'Mohamed Hakem', meFullName: 'M H', email: 'x@y.z' })).toBe('Mohamed Hakem');
  });
});

describe('Q10 a failed "Learn my website" shows a clear message', () => {
  it('maps server failures to plain sentences', () => {
    expect(learnErrorMessage(new ApiError('Only https:// websites can be learned.', 400, 'url_not_allowed'), false).message).toBe('Only https:// websites can be learned.');
    expect(learnErrorMessage(new ApiError('Only https:// websites can be learned.', 400), true).message).toBe('يمكن تعلّم المواقع التي تبدأ بـ https:// فقط.');
    expect(learnErrorMessage(new ApiError('x', 403), false).message).toMatch(/owner or an admin/);
    expect(learnErrorMessage(new ApiError('x', 429), false).message).toMatch(/Too many tries/);
    expect(learnErrorMessage(new ApiError('x', 503), false).message).toMatch(/not switched on yet/);
    expect(learnErrorMessage(new Error('Failed to fetch'), false).message).toMatch(/Check your connection/);
    const busy = learnErrorMessage(new ApiError('Raqimo is already learning your website.', 409), false);
    expect(busy.alreadyLearning).toBe(true);
  });
  it('explains a failed crawl in the person\'s language, with a fallback', () => {
    expect(crawlErrorText(null, false)).toMatch(/could not read that website/);
    expect(crawlErrorText('We could not find readable text on that website.', true)).toBe('لم نجد نصًا يمكن قراءته على هذا الموقع.');
    expect(crawlErrorText('something odd', true)).toMatch(/تعذّرت قراءة/);
  });
});

// ---- Owner requirement: WhatsApp through Raqimo's Social Inbox; onboarding approval ----
import { hasActiveWhatsApp, matchConversation, parseRemind, requestInboxOpen, takeInboxOpen, INBOX_OPEN_KEY } from '../../src/features/whatsapp/inboxRoute';
import { onboardingDealId, onboardResult } from '../../src/features/lifecycle/onboarding';

describe('invoice WhatsApp reminder goes through the Social Inbox', () => {
  it('reads a sent reminder (text or template) with its conversation', () => {
    expect(parseRemind({ success: true, data: { sent: true, mode: 'template', conversationId: 'c1', status: 'sent' } }, false))
      .toEqual({ kind: 'sent', mode: 'template', queued: false, conversationId: 'c1', alreadySent: false });
    expect(parseRemind({ success: true, data: { status: 'queued', alreadySentToday: true } }, false))
      .toMatchObject({ kind: 'sent', queued: true, alreadySent: true, conversationId: null });
  });
  it('falls back to wa.me only without a WhatsApp channel (409) or before the endpoint exists (404)', () => {
    expect(parseRemind({ success: false, status: 409, code: 'whatsapp_not_connected' }, false)).toEqual({ kind: 'fallback' });
    expect(parseRemind({ success: false, status: 404 }, false)).toEqual({ kind: 'fallback' });
  });
  it('explains Meta / business errors clearly instead of falling back', () => {
    const e = parseRemind({ success: false, status: 422, code: 'template_not_approved', error: 'x' }, false);
    expect(e).toMatchObject({ kind: 'error', code: 'template_not_approved' });
    expect((e as { message: string }).message).toMatch(/approved/);
    expect(parseRemind({ success: false, status: 403 }, true)).toMatchObject({ kind: 'error', message: 'دورك لا يسمح بإرسال التذكيرات.' });
    expect(parseRemind({ success: false, status: 500, error: 'Server busy' }, false)).toMatchObject({ kind: 'error', message: 'Server busy' });
  });
  it('detects an active WhatsApp channel', () => {
    expect(hasActiveWhatsApp({ channels: [{ platform: 'whatsapp', status: 'active' }] })).toBe(true);
    expect(hasActiveWhatsApp({ channels: [{ platform: 'whatsapp', status: 'disconnected' }, { platform: 'messenger', status: 'active' }] })).toBe(false);
    expect(hasActiveWhatsApp(null)).toBe(false);
  });
});

describe('open a customer chat in the Social Inbox', () => {
  const rows = [
    { id: 'm1', customer_id: 'cust', platform: 'messenger', external_user_id: 'psid', customer: null },
    { id: 'w1', customer_id: 'cust', platform: 'whatsapp', external_user_id: '201001234567', customer: null },
    { id: 'w2', customer_id: null, platform: 'whatsapp', external_user_id: '201119998877', customer: { phone: '01119998877' } },
  ];
  it('hands the target over once, and ignores stale notes', () => {
    requestInboxOpen({ customerId: 'cust', phone: '+20 100 123 4567' });
    expect(takeInboxOpen()).toEqual({ conversationId: null, customerId: 'cust', phone: '+201001234567', draft: null });
    expect(takeInboxOpen()).toBeNull();
    sessionStorage.setItem(INBOX_OPEN_KEY, JSON.stringify({ customerId: 'x', at: Date.now() - 5 * 60_000 }));
    expect(takeInboxOpen()).toBeNull();
  });
  it('prefers the conversation id, then the customer\'s WhatsApp chat, then the phone number', () => {
    expect(matchConversation(rows, { conversationId: 'w2' })!.id).toBe('w2');
    expect(matchConversation(rows, { customerId: 'cust' })!.id).toBe('w1');
    expect(matchConversation(rows, { phone: '01119998877' })!.id).toBe('w2');
    expect(matchConversation(rows, { phone: '123' })).toBeNull();
  });
});

describe('"start onboarding?" notification', () => {
  const id = '3f2b8c1e-1111-4222-8333-944455556666';
  const t = (en: string) => en;
  it('only answers onboarding_needs_approval with a deal id', () => {
    expect(onboardingDealId({ event: 'onboarding_needs_approval', action: 'start_onboarding', route: 'crm', entity_id: id })).toBe(id);
    expect(onboardingDealId({ event: 'deal_won', entity_id: id })).toBeNull();
    expect(onboardingDealId({ event: 'onboarding_needs_approval', entity_id: 'not-a-uuid' })).toBeNull();
    expect(onboardingDealId(null)).toBeNull();
  });
  it('reports what POST /lifecycle/deals/:id/onboard did', () => {
    expect(onboardResult({ success: true, data: { projectId: 'p1', projectCreated: true, tasksCreated: 9 } }, t))
      .toEqual({ ok: true, projectId: 'p1', message: 'Onboarding started: project ready, 9 tasks assigned.' });
    expect(onboardResult({ success: true, data: { projectId: 'p1', projectCreated: false, tasksCreated: 0 } }, t)).toMatchObject({ ok: true, message: /already running/ });
    expect(onboardResult({ success: false, status: 403 }, t)).toMatchObject({ ok: false, message: /owner or an admin/ });
  });
});

// ---- LEGACY-GAPS G1 / G16 / G17 ----
import { readFileSync } from 'node:fs';
import { canSee, isManager } from '../../src/features/verticals/nav';
import { SECTION_BY_ID as SECTIONS } from '../../src/features/verticals/sections';
import { searchRecords } from '../../src/features/search/recordSearch';

describe('G17 navigation fails closed', () => {
  it('an unknown role is not a manager', () => {
    expect(isManager(null)).toBe(false);
    expect(isManager(undefined)).toBe(false);
    expect(isManager('owner')).toBe(true);
  });
  it('shows no manager-only section while the role is unknown', () => {
    const def = SECTIONS.get('settings-plan')!;
    expect(def.managerOnly).toBe(true);
    expect(canSee(def, { role: null, modules: null, businessType: 'agency' })).toBe(false);
    expect(canSee(def, { role: 'owner', modules: null, businessType: 'agency' })).toBe(true);
    const ids = buildNav({ businessType: 'agency', role: null, modules: null }).flatMap((g) => g.items).map((i) => i.id);
    expect(ids).not.toContain('settings-plan');
    expect(ids).not.toContain('settings-ai');
  });
});

describe('G1 quick-create writes real CRM records only', () => {
  const src = readFileSync('src/os/components/shared/GlobalQuickCreate.tsx', 'utf8');
  it('has no local lead/contact/deal/follow-up writes and no invented lead score', () => {
    for (const fn of ['createLead(', 'createContact(', 'createDeal(', 'logActivity(']) expect(src).not.toContain(fn);
    expect(src).not.toMatch(/score:\s*\d+/);
  });
  it('routes lead, contact, deal and follow-up to the API-backed CRM forms', () => {
    expect(src).toContain('<ContactForm');
    expect(src).toContain('<DealForm');
    expect(src).toContain('<ActivityForm');
  });
});

describe('G16 Ctrl+K searches real records through the API', () => {
  const src = {
    contacts: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Nile Pharmacy', lifecycle_stage: 'lead', phone: '0100', company: null }, { id: 'c2', name: 'Nile Foods', lifecycle_stage: 'customer', phone: null, company: 'NF' }]),
    deals: vi.fn().mockResolvedValue([{ id: 'd1', title: 'Nile rebrand', stage: 'proposal', value: 30000, currency_code: 'EGP' }]),
    chats: vi.fn().mockRejectedValue(new Error('403')),
  };
  it('maps hits to the right pages and drops a source the role may not read', async () => {
    const hits = await searchRecords('nile', { crm: true, inbox: true }, src);
    expect(hits.map((h) => [h.kind, h.section])).toEqual([['lead', 'crm-leads'], ['contact', 'crm-contacts'], ['deal', 'crm-deals']]);
    expect(src.contacts).toHaveBeenCalledWith('nile');
  });
  it('does not search for one letter or without the module', async () => {
    expect(await searchRecords('n', { crm: true, inbox: true }, src)).toEqual([]);
    src.contacts.mockClear();
    await searchRecords('nile', { crm: false, inbox: false }, src);
    expect(src.contacts).not.toHaveBeenCalled();
  });
});

// ── G6 / G10 / G13 ───────────────────────────────────────────────────────────
import { paymentCardInfo, replyTargetOf, replyTextFor } from '../../src/os/ai/paymentCard';
import { cardSummary, loadPendingPaymentRows } from '../../src/os/ai/PaymentLinkApprovals';
import {
  approvedTemplatesFor, emptyStep, emptyTemplate, formFrom, templatePayload, templateProblem, templateRows, validTemplateName,
} from '../../src/features/automations/onboardingTemplates';
import { requestInboxOpen as reqOpen, takeInboxOpen as takeOpen, DRAFT_MAX } from '../../src/features/whatsapp/inboxRoute';

describe('G6: send_payment_link card', () => {
  it('reads the lead, amount and offer from the server summary', () => {
    const i = paymentCardInfo({ customer_id: 'c1', offer: 'Pro plan', conversation_id: 'v1' }, 'Mona is ready to pay 1,450 EGP (Pro plan) — send the payment link?');
    expect(i).toEqual({ lead: 'Mona', amount: 1450, currency: 'EGP', offer: 'Pro plan', needsPrice: false, on: 'lead' });
  });
  it('asks the owner to set a price when the server found none', () => {
    const i = paymentCardInfo({ customer_id: 'c1', offer: 'Logo pack' }, 'Ali is ready to buy Logo pack — set the price and send the payment link?');
    expect(i.lead).toBe('Ali'); expect(i.amount).toBeNull(); expect(i.needsPrice).toBe(true);
    expect(paymentCardInfo({ deal_id: 'd1' }, '').on).toBe('deal');
    expect(paymentCardInfo({ invoice_id: 'i1' }, '').needsPrice).toBe(false);
  });
  it('strips markup from untrusted names/offers', () => {
    expect(paymentCardInfo({ customer_id: 'c', offer: '<b>x</b>' }, '').offer).toBe('b x /b');
  });
  it('"Put in reply" goes to the card\'s chat, else the lead; text is a draft only', () => {
    expect(replyTargetOf({ conversation_id: 'v1', customer_id: 'c1' })).toEqual({ conversationId: 'v1', customerId: 'c1' });
    expect(replyTargetOf({ deal_id: 'd1' })).toBeNull();
    expect(replyTextFor({ url: 'https://x.test/pay' }, false)).toContain('https://x.test/pay');
    expect(replyTextFor({ url: 'https://x.test/t', trial: true }, true)).toContain('التجربة');
  });
  it('passes the draft to the inbox once, capped', () => {
    reqOpen({ conversationId: 'v1', draft: 'a'.repeat(DRAFT_MAX + 50) });
    const got = takeOpen()!;
    expect(got.conversationId).toBe('v1'); expect(got.draft!.length).toBe(DRAFT_MAX);
    reqOpen({ conversationId: 'v1', draft: '   ' });
    expect(takeOpen()!.draft).toBeNull();
  });
  it('lists only live pending payment cards, with a fallback for old servers', async () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    const rows = [
      { id: 'a', tool: 'send_payment_link', status: 'pending', arguments: {}, createdAt: '', executedAt: null, expiresAt: '2026-12-23T00:00:00Z' },
      { id: 'b', tool: 'send_payment_link', status: 'pending', arguments: {}, createdAt: '', executedAt: null, expiresAt: '2026-12-21T00:00:00Z' },
      { id: 'c', tool: 'approve_discount', status: 'pending', arguments: {}, createdAt: '', executedAt: null, expiresAt: null },
    ];
    const calls: (string | undefined)[] = [];
    const api = { history: async (_s?: string, _l?: number, tool?: string) => { calls.push(tool); if (tool) throw new AgentApiError('bad', 400); return { items: rows } as any; } };
    expect((await loadPendingPaymentRows(api as any, now)).map((r) => r.id)).toEqual(['a']);
    expect(calls).toEqual(['send_payment_link', undefined]);
  });
  it('takes the summary from the owner notification for that card', () => {
    const item = { id: 'tc1', tool: 'send_payment_link', status: 'pending', arguments: {}, createdAt: '', executedAt: null, expiresAt: null };
    expect(cardSummary(item, [{ body_en: 'other', data: { toolCallId: 'x' } }, { body_en: 'Mona is ready to pay 10 EGP', data: { toolCallId: 'tc1' } }])).toBe('Mona is ready to pay 10 EGP');
    expect(cardSummary({ ...item, summary: 'From server' } as any, [])).toBe('From server');
  });
});

describe('G10: onboarding checklists', () => {
  it('validates like the backend DTO', () => {
    expect(templateProblem(emptyTemplate())![0]).toMatch(/name/);
    const f = { ...emptyTemplate(), name: 'New client', items: [{ ...emptyStep(), title: 'Kick-off call' }] };
    expect(templateProblem(f)).toBeNull();
    expect(templateProblem({ ...f, items: [] })![0]).toMatch(/at least one/);
    expect(templateProblem({ ...f, items: [{ ...f.items[0], dueDays: '400' }] })![0]).toMatch(/0 to 365/);
    expect(templateProblem({ ...f, items: [{ ...f.items[0], dueDays: '1.5' }] })).not.toBeNull();
    expect(templateProblem({ ...f, items: [{ ...f.items[0], condition: 'Wants Social' }] })).not.toBeNull();
    expect(templateProblem({ ...f, items: [{ ...f.items[0], role: 'boss' }] })).not.toBeNull();
    expect(templateProblem({ ...f, items: Array.from({ length: 31 }, () => f.items[0]) })).not.toBeNull();
  });
  it('sends camelCase with nulls, never empty strings', () => {
    const p = templatePayload({ name: ' A ', trigger: 'invoice_paid', active: false, items: [{ ...emptyStep(), title: ' T ', dueDays: '3', jobTitle: ' ' }] });
    expect(p).toEqual({ name: 'A', trigger: 'invoice_paid', active: false, items: [{ title: 'T', role: null, jobTitle: null, condition: null, dueDays: 3, priority: 'medium', description: null }] });
  });
  it('reads rows defensively and round-trips into the form', () => {
    const rows = templateRows({ data: [{ id: 't1', name: 'X', trigger: 'weird', items: null }, { bad: true }] });
    expect(rows).toHaveLength(1); expect(rows[0].trigger).toBe('manual'); expect(rows[0].items).toEqual([]);
    const f = formFrom({ id: 't', name: 'N', trigger: 'deal_won', business_type: null, active: true,
      items: [{ title: 'S', role: 'sales', job_title: 'Designer', condition: null, due_days: 2, priority: 'high', description: null, estimate_minutes: null }] });
    expect(f.items[0]).toEqual({ title: 'S', role: 'sales', jobTitle: 'Designer', condition: '', dueDays: '2', priority: 'high', description: '' });
    expect(formFrom({ ...rows[0] }).items).toHaveLength(1);
  });
});

describe('G13: WhatsApp reminder template', () => {
  it('checks names like the backend', () => {
    expect(validTemplateName('payment_reminder')).toBe(true);
    expect(validTemplateName('Payment Reminder')).toBe(false);
    expect(validTemplateName('')).toBe(false);
  });
  it('lists approved templates via a chat on that number, best fit first', async () => {
    const api = {
      conversations: async () => ({ data: [{ id: 'v9', channel_id: 'other' }, { id: 'v1', channel_id: 'ch1' }] }),
      templates: async (id: string) => (id === 'v1' ? [
        { name: 'promo', language: 'ar', category: 'marketing', params: 0 },
        { name: 'payment_reminder', language: 'ar', category: 'utility', params: 5 },
        { name: 'BAD NAME', language: 'en', category: 'utility', params: 5 },
      ] : []),
    };
    expect((await approvedTemplatesFor('ch1', api))!.map((x) => x.name)).toEqual(['payment_reminder', 'promo']);
    expect(await approvedTemplatesFor('none', api)).toBeNull();
    expect(await approvedTemplatesFor('ch1', { ...api, templates: async () => { throw new Error('graph'); } })).toBeNull();
  });
});
