/** Every number the pages show comes from here. Pages never do their own arithmetic. */
import type { MonthOut } from '../api/types';

export interface Item {
  id: number;
  label: string;
  category: string;
  amount: number;
}

export interface Month {
  /** YYYY-MM */
  ym: string;
  income: number;
  spent: number;
  note: string | null;
  items: Item[];
}

export type Range = '12' | '24' | 'all';

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Parses the API money strings and sorts oldest first. */
export function toMonths(api: MonthOut[]): Month[] {
  return api
    .map((m) => ({
      ym: m.month,
      income: Number(m.income),
      spent: Number(m.totalSpending),
      note: m.note,
      items: m.items.map((i) => ({ id: i.id, label: i.label, category: i.category, amount: Number(i.amount) })),
    }))
    .sort((a, b) => (a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0));
}

export const itemsTotal = (m: Month) => sum(m.items.map((i) => i.amount));
export const saved = (m: Month) => m.income - m.spent;
/** Saved / income; null when there was no income. */
export const savingsRate = (m: Month): number | null => (m.income > 0 ? saved(m) / m.income : null);
/** Living cost without the itemized costs. */
export const basicCost = (m: Month) => m.spent - itemsTotal(m);
export const latest = (months: Month[]): Month | undefined => months[months.length - 1];

/** Month key on the wire. */
export const YM_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** This month in UTC, as the backend counts it. */
export const currentYm = () => new Date().toISOString().slice(0, 7);

/** 'YYYY-MM' moved by n months (negative = back). */
export function shiftYm(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

/** The last 12 or 24 months counted back from the newest month with data (included). */
export function inRange(months: Month[], range: Range): Month[] {
  const last = latest(months);
  if (!last || range === 'all') return months;
  const start = shiftYm(last.ym, -(Number(range) - 1));
  return months.filter((x) => x.ym >= start);
}

export function categoryTotals(months: Month[]): { category: string; total: number; count: number; share: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const m of months)
    for (const i of m.items) {
      const c = map.get(i.category) ?? { total: 0, count: 0 };
      c.total += i.amount;
      c.count += 1;
      map.set(i.category, c);
    }
  const all = sum([...map.values()].map((c) => c.total));
  return [...map]
    .map(([category, c]) => ({ category, total: c.total, count: c.count, share: all > 0 ? c.total / all : 0 }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}

/** Mean of the last n values at each point; null until n values exist. */
export function rollingAverage(values: number[], n: number): (number | null)[] {
  return values.map((_, i) => (i + 1 < n ? null : sum(values.slice(i + 1 - n, i + 1)) / n));
}

export function yearTotals(
  months: Month[],
): { year: number; income: number; spent: number; saved: number; rate: number | null; itemized: number }[] {
  const map = new Map<number, Month[]>();
  for (const m of months) {
    const y = Number(m.ym.slice(0, 4));
    map.set(y, [...(map.get(y) ?? []), m]);
  }
  return [...map]
    .sort(([a], [b]) => a - b)
    .map(([year, ms]) => {
      const income = sum(ms.map((m) => m.income));
      const spent = sum(ms.map((m) => m.spent));
      return {
        year,
        income,
        spent,
        saved: income - spent,
        rate: income > 0 ? (income - spent) / income : null,
        itemized: sum(ms.map(itemsTotal)),
      };
    });
}

/** Items above the threshold whose label contains none of the hidden words (case-insensitive), biggest first. */
export function bigCosts(months: Month[], threshold: number, hide: string[]): { ym: string; item: Item }[] {
  const words = hide.map((w) => w.trim().toLowerCase()).filter(Boolean);
  return months
    .flatMap((m) => m.items.map((item) => ({ ym: m.ym, item })))
    .filter(({ item }) => item.amount > threshold && !words.some((w) => item.label.toLowerCase().includes(w)))
    .sort((a, b) => b.item.amount - a.item.amount || (a.ym < b.ym ? 1 : -1));
}

/** Saved in the calendar year of the newest month, up to that month. */
export function savedInYearOfLatest(months: Month[]): number {
  const last = latest(months);
  if (!last) return 0;
  const y = last.ym.slice(0, 4);
  return sum(months.filter((m) => m.ym.startsWith(y)).map(saved));
}

export function averageSaved(months: Month[]): number | null {
  return months.length ? sum(months.map(saved)) / months.length : null;
}
