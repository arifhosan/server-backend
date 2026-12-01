import { formatMoney, formatMonth, formatPercent, parseAmount } from './format';

describe('parseAmount', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['12,5', 12.5],
    ['12.5', 12.5],
    ['-40', -40],
    [' 3 425,86 ', 3425.86],
    ['0', 0],
  ])('%s -> %s', (s, n) => expect(parseAmount(s)).toBe(n));

  it.each(['', 'abc', '1,2,3', '--4', '4-', '1.2.3,4,5', '.', '1.234', '12,345', '1.005', '1.234,567'])('rejects %j', (s) => expect(parseAmount(s)).toBeNull());
});

describe('formatMoney', () => {
  it('groups and adds the currency', () => expect(formatMoney(3425.86)).toBe('3,425.86 €'));
  it('keeps the minus', () => expect(formatMoney(-40)).toBe('-40.00 €'));
  it('adds + when asked', () => expect(formatMoney(5, { sign: true })).toBe('+5.00 €'));
  it('never shows -0', () => expect(formatMoney(-0.001)).toBe('0.00 €'));
});

describe('formatMonth', () => {
  it('long', () => expect(formatMonth('2026-11', 'long')).toBe('November 2026'));
  it('short', () => expect(formatMonth('2026-11', 'short')).toBe('Nov 26'));
});

describe('formatPercent', () => {
  it('rounds', () => expect(formatPercent(0.2349)).toBe('23%'));
  it('null is a dash', () => expect(formatPercent(null)).toBe('-'));
});
