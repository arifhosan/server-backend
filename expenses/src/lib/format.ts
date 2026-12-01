/** The one place the currency symbol lives. */
export const CURRENCY = '€';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const num = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

export function formatMoney(n: number, opts: { sign?: boolean } = {}): string {
  const v = round2(n) || 0; // turns -0 into 0
  const plus = opts.sign && v > 0 ? '+' : '';
  return `${plus}${num.format(v)} ${CURRENCY}`;
}

/** Whole money without decimals, for chart axes. */
export function formatMoneyShort(n: number): string {
  return `${whole.format(Math.round(n) || 0)} ${CURRENCY}`;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatMonth(ym: string, style: 'long' | 'short'): string {
  const [y, m] = ym.split('-');
  const name = MONTHS[Number(m) - 1] ?? '?';
  return style === 'long' ? `${name} ${y}` : `${name.slice(0, 3)} ${y.slice(2)}`;
}

export function formatPercent(r: number | null): string {
  return r === null || !Number.isFinite(r) ? '-' : `${Math.round(r * 100)}%`;
}

/**
 * Reads what people type on any keyboard: "1.234,56", "1,234.56", "12,5", "-40".
 * With both separators the last one is the decimal point; a lone one is the decimal point.
 * At most two decimals: "1.234" is refused rather than guessed.
 * Returns null for anything else.
 */
export function parseAmount(input: string): number | null {
  let s = input.replace(/\s/g, '');
  if (!s) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    const group = dec === '.' ? ',' : '.';
    s = s.split(group).join('');
    if (s.split(dec).length > 2) return null;
    s = s.replace(dec, '.');
  } else if (lastComma >= 0) {
    if (s.split(',').length > 2) return null;
    s = s.replace(',', '.');
  } else if (s.split('.').length > 2) return null;
  // More than two decimals is a thousands separator on some keyboard ("1.234"): ambiguous, so refuse it.
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  return round2(Number(s));
}
