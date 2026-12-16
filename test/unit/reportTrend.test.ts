import { describe, it, expect } from 'vitest';
import { buildTrend, hasMovement, trimLeadingEmpty } from '../../src/components/lib/reportTrend.ts';

const m = (date: string, income = 0, expenses = 0) => ({ date, income, expenses });

describe('buildTrend — day granularity (this month)', () => {
  it('labels a day bucket with day AND month, not a bare number', () => {
    const bars = buildTrend([m('2026-11-01', 12000, 400)], 'day', 'en-GB');
    expect(bars).toHaveLength(1);
    expect(bars[0].name).toBe('1 Nov');
    expect(bars[0].fullLabel).toBe('1 November 2026');
  });
  it('passes the backend amounts through untouched (string or number)', () => {
    const [b] = buildTrend([{ date: '2026-11-01', income: '12000.00', expenses: 400 }], 'day', 'en-GB');
    expect(b.income).toBe(12000);
    expect(b.expenses).toBe(400);
  });
});

describe('buildTrend — month granularity', () => {
  it('uses short month names when the series fits in a year', () => {
    const pts = Array.from({ length: 11 }, (_, i) => m(`2026-${String(i + 1).padStart(2, '0')}-01`, i === 10 ? 12000 : 0));
    const bars = buildTrend(pts, 'month', 'en-GB');
    expect(bars[0].name).toBe('Jan');
    expect(bars[10].name).toBe('Nov');
    expect(bars[10].fullLabel).toBe('November 2026');
  });
  it('drops leading empty months so an all-time chart starts at the first real record', () => {
    // Monthly buckets Oct 2000 … Nov 2026 (what an all-time range returns); money only in the last two.
    const pts = [];
    for (let y = 2000, mo = 10; !(y === 2026 && mo === 12); mo === 12 ? (y++, (mo = 1)) : mo++) {
      const date = `${y}-${String(mo).padStart(2, '0')}-01`;
      pts.push(date === '2026-10-01' ? m(date, 500) : date === '2026-11-01' ? m(date, 12000, 400) : m(date));
    }
    expect(pts.length).toBeGreaterThan(300);
    const bars = buildTrend(pts, 'month', 'en-GB');
    expect(bars.map((b) => b.fullLabel)).toEqual(['October 2026', 'November 2026']);
    expect(bars[0].name).toBe('Oct');
  });
  it('keeps the empty months of a one-year view (nothing happened Jan–Oct is context)', () => {
    const pts = Array.from({ length: 11 }, (_, i) => m(`2026-${String(i + 1).padStart(2, '0')}-01`, i === 10 ? 12000 : 0));
    expect(buildTrend(pts, 'month', 'en-GB')).toHaveLength(11);
  });
  it('adds the year to labels only when more than 12 buckets remain', () => {
    const pts = Array.from({ length: 14 }, (_, i) => m(`${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`, 100));
    const bars = buildTrend(pts, 'month', 'en-GB');
    expect(bars[0].name).toMatch(/25$/);
  });
  it('keeps zero buckets AFTER the first movement (gaps are real information)', () => {
    const bars = buildTrend([m('2026-09-01', 100), m('2026-10-01'), m('2026-11-01', 50)], 'month', 'en-GB');
    expect(bars).toHaveLength(3);
  });
});

describe('edge cases', () => {
  it('handles null / empty input', () => {
    expect(buildTrend(null, 'month', 'en-GB')).toEqual([]);
    expect(buildTrend([], 'day', 'en-GB')).toEqual([]);
  });
  it('an all-zero series has no movement', () => {
    expect(hasMovement(buildTrend([m('2026-10-01'), m('2026-11-01')], 'month', 'en-GB'))).toBe(false);
  });
  it('trimLeadingEmpty is a no-op when the first bucket already has data', () => {
    const bars = [{ income: 1, expenses: 0 }, { income: 0, expenses: 0 }];
    expect(trimLeadingEmpty(bars)).toBe(bars);
  });
  it('renders Arabic month names for the Arabic locale', () => {
    const [b] = buildTrend([m('2026-11-01', 1)], 'month', 'ar-EG');
    expect(b.name).not.toMatch(/^[A-Za-z]+$/);
  });
});
