import type { MonthOut } from '../api/types';
import {
  averageSaved,
  basicCost,
  bigCosts,
  categoryTotals,
  inRange,
  itemsTotal,
  latest,
  rollingAverage,
  saved,
  savedInYearOfLatest,
  savingsRate,
  toMonths,
  yearTotals,
} from './derive';

const api = (month: string, income: string, totalSpending: string, items: [string, string, string][] = []): MonthOut => ({
  month,
  income,
  totalSpending,
  note: null,
  items: items.map(([label, category, amount], i) => ({ id: i + 1, label, category, amount })),
});

// Newest first, as the API sends it. Real values from the legacy data, plus edge cases.
const FIXTURE: MonthOut[] = [
  api('2026-11', '3425.86', '4113.34', [['Flight BD', 'Travel', '1200.00'], ['Refund', 'Travel', '-40.00']]),
  api('2026-10', '3235.46', '5412.00', [['Laptop', 'Electronics', '899.00']]),
  api('2026-09', '3421.06', '1759.00'),
  api('2025-11', '0', '500.00', [['Gift', 'Gift', '700.00']]), // items above spending, no income
];

describe('derive', () => {
  const months = toMonths(FIXTURE);
  const nov = months.find((m) => m.ym === '2026-11')!;
  const dec25 = months.find((m) => m.ym === '2025-11')!;

  it('toMonths parses strings and sorts ascending', () => {
    expect(months.map((m) => m.ym)).toEqual(['2025-11', '2026-09', '2026-10', '2026-11']);
    expect(nov.income).toBe(3425.86);
    expect(nov.items[1].amount).toBe(-40);
  });

  it('saved, itemsTotal and basicCost', () => {
    expect(saved(nov)).toBeCloseTo(-687.48, 2);
    expect(itemsTotal(nov)).toBe(1160);
    expect(basicCost(nov)).toBeCloseTo(2953.34, 2);
    expect(basicCost(dec25)).toBe(-200);
  });

  it('savingsRate is null without income', () => {
    expect(savingsRate(dec25)).toBeNull();
    expect(savingsRate(nov)).toBeCloseTo(-687.48 / 3425.86, 5);
  });

  it('latest is the newest month', () => expect(latest(months)?.ym).toBe('2026-11'));

  it('inRange counts back from the newest month', () => {
    expect(inRange(months, '12').map((m) => m.ym)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(inRange(months, '24')).toHaveLength(4);
    expect(inRange(months, 'all')).toHaveLength(4);
  });

  it('categoryTotals nets refunds and shares sum to 1', () => {
    const t = categoryTotals(months);
    expect(t[0]).toMatchObject({ category: 'Travel', total: 1160, count: 2 });
    expect(t.map((c) => c.category)).toEqual(['Travel', 'Electronics', 'Gift']);
    expect(t.reduce((s, c) => s + c.share, 0)).toBeCloseTo(1, 3);
  });

  it('rollingAverage', () => {
    expect(rollingAverage([1, 2, 3], 2)).toEqual([null, 1.5, 2.5]);
  });

  it('yearTotals groups by calendar year', () => {
    const y = yearTotals(months);
    expect(y.map((r) => r.year)).toEqual([2025, 2026]);
    expect(y[0]).toMatchObject({ income: 0, spent: 500, saved: -500, rate: null, itemized: 700 });
    expect(y[1].income).toBeCloseTo(10082.38, 2);
  });

  it('bigCosts filters by threshold and hidden words, biggest first', () => {
    expect(bigCosts(months, 500, []).map((b) => b.item.label)).toEqual(['Flight BD', 'Laptop', 'Gift']);
    expect(bigCosts(months, 500, ['bd', 'Bangladesh']).map((b) => b.item.label)).toEqual(['Laptop', 'Gift']);
    expect(bigCosts(months, 1000, ['', ' ']).map((b) => b.ym)).toEqual(['2026-11']);
  });

  it('savedInYearOfLatest and averageSaved', () => {
    expect(savedInYearOfLatest(months)).toBeCloseTo(-687.48 - 2176.54 + 1662.06, 2);
    expect(averageSaved(inRange(months, '12'))).toBeCloseTo((-687.48 - 2176.54 + 1662.06) / 3, 2);
  });

  it('copes with no months', () => {
    expect(toMonths([])).toEqual([]);
    expect(latest([])).toBeUndefined();
    expect(inRange([], '12')).toEqual([]);
    expect(categoryTotals([])).toEqual([]);
    expect(yearTotals([])).toEqual([]);
    expect(bigCosts([], 500, [])).toEqual([]);
    expect(rollingAverage([], 12)).toEqual([]);
    expect(savedInYearOfLatest([])).toBe(0);
    expect(averageSaved([])).toBeNull();
  });

  it('categoryTotals with only refunds has no NaN shares', () => {
    const t = categoryTotals(toMonths([api('2026-01', '1', '1', [['R', 'Refunds', '-5.00']])]));
    expect(t[0].share).toBe(0);
  });
});

describe('month keys', () => {
  afterEach(() => vi.useRealTimers());

  it('currentYm is the UTC month', async () => {
    const { currentYm } = await import('./derive');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
    expect(currentYm()).toBe('2026-12');
  });

  it('shiftYm crosses years', async () => {
    const { shiftYm } = await import('./derive');
    expect(shiftYm('2026-12', 1)).toBe('2027-01');
    expect(shiftYm('2026-01', -1)).toBe('2025-12');
  });

  it('YM_RE accepts only YYYY-MM', async () => {
    const { YM_RE } = await import('./derive');
    expect(['2026-10', '2026-1', '2026-13', 'x'].map((s) => YM_RE.test(s))).toEqual([true, false, false, false]);
  });
});
