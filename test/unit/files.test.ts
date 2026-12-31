import { describe, expect, it } from 'vitest';
import { chartSheet } from '../../src/components/ai/agent/AnswerCharts';
import { colName, makeXlsx } from '../../src/lib/xlsx';
import { reportHtml } from '../../src/lib/printReport';

const text = (b: Uint8Array) => new TextDecoder().decode(b);
describe('Excel files', () => {
  const file = text(makeXlsx(chartSheet({ id: 'x', type: 'bar', title: 'Best / sellers', unit: 'money', points: [{ label: 'إيجار', value: 8000 }, { label: '=HYPERLINK("http://x")', value: -5 }, { label: 'bad\u0007char', value: 1 }] }, ['الاسم', 'المبلغ'], true)));
  it('numbers are numbers, also below zero; names are always text', () => {
    expect(file).toContain('<c r="B2" s="2"><v>8000</v></c>');
    expect(file).toContain('<c r="B3" s="2"><v>-5</v></c>');
    expect(file).toContain('<c r="A3" t="s"><v>3</v></c>');
    expect(file).toContain('<si><t xml:space="preserve">=HYPERLINK(&quot;http://x&quot;)</t></si>');
    expect(file).not.toContain('<f>');
  });
  it('Arabic opens right to left; characters Excel refuses are left out', () => {
    expect(file).toContain('rightToLeft="1"');
    expect(file).toContain('إيجار');
    expect(file).toContain('badchar');
    expect(file).toContain('<sheet name="Best   sellers"');
  });
  it('dates are real dates and columns go past Z', () => {
    expect(text(makeXlsx({ name: 'd', columns: [{ header: 'D', type: 'date' }], rows: [['2026-12-29']] }))).toContain('<c r="A2" s="3"><v>46385</v></c>');
    expect([0, 25, 26, 701, 702].map(colName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });
});
describe('printed report', () => {
  const base = { title: 'Best sellers', business: 'Nile <b>', isAr: false, head: ['Name', 'Amount'] as [string, string], format: (n: number) => n.toFixed(0), total: 'Total' };
  it('adds up, shows shares, and escapes names', () => {
    const h = reportHtml({ ...base, rows: [{ label: '<img src=x onerror=1>', value: 75 }, { label: 'B', value: 25 }] });
    expect(h).toContain('75%'); expect(h).toContain('<bdi>100</bdi>');
    expect(h).not.toContain('<img'); expect(h).not.toContain('Nile <b>');
  });
  it('no share when a value is below zero', () => {
    expect(reportHtml({ ...base, rows: [{ label: 'A', value: 75 }, { label: 'B', value: -25 }] })).not.toContain('Share');
  });
});
