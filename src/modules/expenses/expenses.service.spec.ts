import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ExpenseItem } from './entities/expense-item.entity';
import { ExpenseMonth } from './entities/expense-month.entity';
import { ExpensesService } from './expenses.service';

type Row = Record<string, unknown>;
const matches = (r: Row, w: Row) =>
  Object.entries(w).every(([k, v]) => r[k] === v);

/** In-memory stand-in for the few Repository calls the service makes. */
function fakeRepo<T extends { id: number }>(rows: T[]) {
  let nextId = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const sortBy = (list: T[], order?: Record<string, 'ASC' | 'DESC'>) => {
    if (!order) return list;
    const [[key, dir]] = Object.entries(order);
    return [...list].sort((a, b) => {
      const x = (a as Row)[key] as string | number;
      const y = (b as Row)[key] as string | number;
      return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'DESC' ? -1 : 1);
    });
  };
  return {
    find: ({
      where,
      order,
    }: {
      where: Row;
      order?: Record<string, 'ASC' | 'DESC'>;
    }) =>
      Promise.resolve(
        sortBy(
          rows.filter((r) => matches(r as Row, where)),
          order,
        ),
      ),
    findOneBy: (where: Row) =>
      Promise.resolve(rows.find((r) => matches(r as Row, where)) ?? null),
    save: (entity: Partial<T>) => {
      const existing = entity.id
        ? rows.find((r) => r.id === entity.id)
        : undefined;
      if (existing) {
        Object.assign(existing, entity);
        return Promise.resolve(existing);
      }
      const row = { ...entity, id: nextId++ } as T;
      rows.push(row);
      return Promise.resolve(row);
    },
    insert: (list: Partial<T>[]) => {
      for (const e of list) rows.push({ ...e, id: nextId++ } as T);
      return Promise.resolve({});
    },
    delete: (where: Row) => {
      const before = rows.length;
      for (let i = rows.length - 1; i >= 0; i--)
        if (matches(rows[i] as Row, where)) rows.splice(i, 1);
      return Promise.resolve({ affected: before - rows.length });
    },
    update: (where: Row, patch: Partial<T>) => {
      let affected = 0;
      for (const r of rows)
        if (matches(r as Row, where)) {
          Object.assign(r, patch);
          affected++;
        }
      return Promise.resolve({ affected });
    },
  };
}

describe('ExpensesService', () => {
  let months: ExpenseMonth[];
  let items: ExpenseItem[];
  let service: ExpensesService;

  const month = (id: number, userId: number, ym: string, income: string) =>
    months.push({
      id,
      userId,
      month: `${ym}-01`,
      income,
      totalSpending: '5412.00',
      note: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  const item = (
    id: number,
    monthId: number,
    userId: number,
    label: string,
    category: string,
    amount: string,
    position: number,
  ) => items.push({ id, monthId, userId, label, category, amount, position });

  beforeEach(() => {
    months = [];
    items = [];
    month(1, 1, '2026-10', '3235.46');
    month(2, 1, '2026-11', '3425.86');
    month(3, 2, '2026-11', '9999.00');
    // stored out of order on purpose: position decides
    item(10, 1, 1, 'Refund', 'Refunds', '-40.00', 1);
    item(11, 1, 1, 'Flight', 'Travel', '1200.00', 0);
    item(12, 2, 1, 'Hotel', 'Travel', '300.00', 0);
    item(13, 3, 2, 'Other', 'Shopping', '50.00', 0);
    const monthRepo = fakeRepo(months);
    const itemRepo = fakeRepo(items);
    const dataSource = {
      transaction: (fn: (m: unknown) => Promise<unknown>) =>
        fn({
          getRepository: (e: unknown) =>
            e === ExpenseMonth ? monthRepo : itemRepo,
        }),
    } as unknown as DataSource;
    service = new ExpensesService(
      monthRepo as unknown as Repository<ExpenseMonth>,
      itemRepo as unknown as Repository<ExpenseItem>,
      dataSource,
    );
  });

  const body = {
    income: 3000,
    totalSpending: 2000.5,
    note: null,
    items: [
      { label: 'Laptop', category: 'Electronics', amount: 899 },
      { label: 'Refund', category: 'Refunds', amount: -40 },
    ],
  };
  const now = new Date('2026-12-01T10:00:00Z');

  it('list returns only the user months, newest first, items in position order', async () => {
    const out = await service.list(1);
    expect(out.map((m) => m.month)).toEqual(['2026-11', '2026-10']);
    expect(out[1].items.map((i) => i.label)).toEqual(['Flight', 'Refund']);
    expect(out[1].items.map((i) => i.amount)).toEqual(['1200.00', '-40.00']);
    expect(out[1]).toMatchObject({
      income: '3235.46',
      totalSpending: '5412.00',
      note: null,
    });
  });

  it('get throws NotFoundException for a missing month and for another user month', async () => {
    await expect(service.get(1, '2026-09')).rejects.toThrow(NotFoundException);
    await expect(service.get(2, '2026-10')).rejects.toThrow(NotFoundException);
  });

  it('put creates a new month with items in the given order', async () => {
    await service.put(1, '2026-12', body, now);
    const m = await service.get(1, '2026-12');
    expect(m).toMatchObject({
      month: '2026-12',
      income: '3000.00',
      totalSpending: '2000.50',
    });
    expect(m.items.map((i) => [i.label, i.amount])).toEqual([
      ['Laptop', '899.00'],
      ['Refund', '-40.00'],
    ]);
  });

  it('put replaces an existing month items and values', async () => {
    const out = await service.put(
      1,
      '2026-10',
      {
        income: 1,
        totalSpending: 2,
        note: 'moved',
        items: [{ label: 'Only', category: 'Misc', amount: 5 }],
      },
      now,
    );
    expect(out.items.map((i) => i.label)).toEqual(['Only']);
    const m = await service.get(1, '2026-10');
    expect(m).toMatchObject({ income: '1.00', note: 'moved' });
    expect(m.items).toHaveLength(1);
    expect(months.filter((x) => x.userId === 1)).toHaveLength(2);
  });

  it('put trims label and category', async () => {
    const m = await service.put(
      1,
      '2026-12',
      {
        ...body,
        items: [{ label: '  Flight ', category: ' Travel ', amount: 1 }],
      },
      now,
    );
    expect(m.items[0]).toMatchObject({ label: 'Flight', category: 'Travel' });
  });

  it('put rejects a month more than one month ahead', async () => {
    await expect(service.put(1, '2027-01', body, now)).resolves.toBeDefined();
    await expect(service.put(1, '2027-02', body, now)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('put never changes user 2 month with the same key', async () => {
    await service.put(1, '2026-11', body, now);
    const other = await service.get(2, '2026-11');
    expect(other.income).toBe('9999.00');
    expect(other.items.map((i) => i.label)).toEqual(['Other']);
  });

  it('remove deletes the month and its items; a missing month throws NotFoundException', async () => {
    await service.remove(1, '2026-10');
    await expect(service.get(1, '2026-10')).rejects.toThrow(NotFoundException);
    expect(items.some((i) => i.monthId === 1)).toBe(false);
    await expect(service.remove(1, '2026-10')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove(2, '2026-10')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('categories counts per category, most used first, ties by name', async () => {
    expect(await service.categories(1)).toEqual([
      { category: 'Travel', count: 2 },
      { category: 'Refunds', count: 1 },
    ]);
  });

  it('rename moves only the user items and returns the count', async () => {
    expect(await service.rename(1, 'Travel', 'Trips')).toEqual({ moved: 2 });
    expect(items.find((i) => i.id === 13)?.category).toBe('Shopping');
    expect((await service.categories(1)).map((c) => c.category)).toContain(
      'Trips',
    );
  });

  it('rename into an existing category merges', async () => {
    await service.rename(1, 'Refunds', 'Travel');
    expect(await service.categories(1)).toEqual([
      { category: 'Travel', count: 3 },
    ]);
  });
});
