import { describe, expect, it } from 'vitest';
import { isVerdict, verdictView } from '../../src/lib/ai/verdict';

// The F-13 audit response from the QA business (backend /ai/audit).
const reasons = [
  { code: 'long_overdue', severity: 'at_risk', en: 'EGP 2,000 has been unpaid for 111 days (QA – Acme Co)', ar: 'EGP 2,000 متأخرة من 111 يوم (QA – Acme Co)' },
  { code: 'overdue_share', severity: 'needs_attention', en: 'Most of what you are owed is late', ar: 'أغلب فلوسك المستحقة متأخرة' },
];

describe('verdictView', () => {
  it('maps each verdict to a bilingual label and tone', () => {
    expect(verdictView('healthy', [], false)).toMatchObject({ label: 'Healthy', tone: 'good', reasons: [] });
    expect(verdictView('needs_attention', [], true)).toMatchObject({ label: 'يحتاج انتباه', tone: 'warn' });
    expect(verdictView('at_risk', [], false)).toMatchObject({ label: 'At risk', tone: 'bad' });
    expect(verdictView('at_risk', [], true)?.label).toBe('في خطر');
  });

  it('gives the reasons in the reader language with their own tone', () => {
    const en = verdictView('at_risk', reasons, false)!;
    expect(en.reasons.map((r) => [r.text, r.tone])).toEqual([
      ['EGP 2,000 has been unpaid for 111 days (QA – Acme Co)', 'bad'],
      ['Most of what you are owed is late', 'warn'],
    ]);
    expect(verdictView('at_risk', reasons, true)!.reasons[0].text).toContain('111 يوم');
  });

  it('shows nothing for an old cached audit, a welcome, or an unknown value', () => {
    expect(verdictView(undefined, undefined, false)).toBeNull();
    expect(verdictView('great', reasons, false)).toBeNull();
    expect(isVerdict('needs_attention')).toBe(true);
  });

  it('drops malformed reasons instead of crashing', () => {
    expect(verdictView('needs_attention', [null, 'x', { code: 'a', en: 'ok', ar: 'تمام', severity: 'needs_attention' }], false)!.reasons)
      .toEqual([{ code: 'a', tone: 'warn', text: 'ok' }]);
  });
});
