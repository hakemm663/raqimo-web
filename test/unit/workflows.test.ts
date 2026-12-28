import { describe, expect, it } from 'vitest';
import { shareLeft, timeLeft } from '../../src/features/workflows/api';
import { chartCsv } from '../../src/components/ai/agent/AnswerCharts';

const now = Date.parse('2027-01-05T10:00:00Z');
const inMin = (m: number) => new Date(now + m * 60_000).toISOString();

describe('time to answer', () => {
  it('is urgent in the last hour and ends at zero', () => {
    expect(timeLeft(inMin(30), now)).toMatchObject({ en: '30 min left', urgent: true, ended: false });
    expect(timeLeft(inMin(200), now)).toMatchObject({ en: '3 h left', urgent: false });
    expect(timeLeft(inMin(4320), now)).toMatchObject({ en: '3 days left', ar: 'باقي 3 أيام' });
    expect(timeLeft(inMin(-1), now)).toMatchObject({ ended: true });
    expect(timeLeft(null, now)).toBeNull();
  });
  it('the ring shows the share that is left', () => {
    expect(shareLeft(inMin(-30), inMin(30), now)).toBe(0.5);
    expect(shareLeft(inMin(-60), inMin(-1), now)).toBe(0);
  });
});

it('the Excel file keeps Arabic and never runs a name as a formula', () => {
  const csv = chartCsv({ id: 'x', type: 'bar', title: 'T', unit: 'money', points: [{ label: 'إيجار', value: 8000 }, { label: '=HYPERLINK("http://x")', value: -5 }] }, ['T', 'Amount']);
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv).toContain('"إيجار","8000"');
  expect(csv).toContain(`"'=HYPERLINK(""http://x"")","-5"`);
});
