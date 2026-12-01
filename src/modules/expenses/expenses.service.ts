import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ExpenseItem } from './entities/expense-item.entity';
import { ExpenseMonth } from './entities/expense-month.entity';
import {
  CategoryOut,
  ItemOut,
  MonthOut,
  PutMonthInput,
} from './expenses.types';

const toDate = (ym: string) => `${ym}-01`;
const toYm = (date: string) => date.slice(0, 7);
const money = (n: number) => n.toFixed(2);
/** DECIMAL columns come back as strings; keep them, but always with two decimals. */
const fixed = (s: string) => Number(s).toFixed(2);

/** 'YYYY-MM' of the month after `now` (UTC). */
function nextMonth(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return d.toISOString().slice(0, 7);
}

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(ExpenseMonth)
    private readonly months: Repository<ExpenseMonth>,
    @InjectRepository(ExpenseItem)
    private readonly items: Repository<ExpenseItem>,
    private readonly dataSource: DataSource,
  ) {}

  async list(userId: number): Promise<MonthOut[]> {
    const [months, items] = await Promise.all([
      this.months.find({ where: { userId }, order: { month: 'DESC' } }),
      this.items.find({ where: { userId }, order: { position: 'ASC' } }),
    ]);
    const byMonth = new Map<number, ExpenseItem[]>();
    for (const i of items) {
      const list = byMonth.get(i.monthId) ?? [];
      list.push(i);
      byMonth.set(i.monthId, list);
    }
    return months.map((m) => this.out(m, byMonth.get(m.id) ?? []));
  }

  async get(userId: number, ym: string): Promise<MonthOut> {
    const m = await this.months.findOneBy({ userId, month: toDate(ym) });
    if (!m) throw new NotFoundException(`No data for ${ym}`);
    const items = await this.items.find({
      where: { userId, monthId: m.id },
      order: { position: 'ASC' },
    });
    return this.out(m, items);
  }

  async put(
    userId: number,
    ym: string,
    body: PutMonthInput,
    now = new Date(),
  ): Promise<MonthOut> {
    if (ym > nextMonth(now)) {
      throw new BadRequestException(
        'month can be at most one month in the future',
      );
    }
    const month = toDate(ym);
    await this.dataSource.transaction(async (manager) => {
      const months = manager.getRepository(ExpenseMonth);
      const items = manager.getRepository(ExpenseItem);
      const existing = await months.findOneBy({ userId, month });
      const saved = await months.save({
        ...(existing ? { id: existing.id } : {}),
        userId,
        month,
        income: money(body.income),
        totalSpending: money(body.totalSpending),
        note: body.note?.trim() || null,
      });
      await items.delete({ userId, monthId: saved.id });
      if (body.items.length) {
        await items.insert(
          body.items.map((i, position) => ({
            monthId: saved.id,
            userId,
            label: i.label.trim(),
            category: i.category.trim(),
            amount: money(i.amount),
            position,
          })),
        );
      }
    });
    return this.get(userId, ym);
  }

  async remove(userId: number, ym: string): Promise<void> {
    const m = await this.months.findOneBy({ userId, month: toDate(ym) });
    if (!m) throw new NotFoundException(`No data for ${ym}`);
    await this.dataSource.transaction(async (manager) => {
      await manager
        .getRepository(ExpenseItem)
        .delete({ userId, monthId: m.id });
      await manager.getRepository(ExpenseMonth).delete({ userId, id: m.id });
    });
  }

  async categories(userId: number): Promise<CategoryOut[]> {
    const items = await this.items.find({ where: { userId } });
    const counts = new Map<string, number>();
    for (const i of items)
      counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
    return [...counts]
      .map(([category, count]) => ({ category, count }))
      .sort(
        (a, b) => b.count - a.count || a.category.localeCompare(b.category),
      );
  }

  async rename(
    userId: number,
    from: string,
    to: string,
  ): Promise<{ moved: number }> {
    const r = await this.items.update(
      { userId, category: from.trim() },
      { category: to.trim() },
    );
    return { moved: r.affected ?? 0 };
  }

  private out(m: ExpenseMonth, items: ExpenseItem[]): MonthOut {
    return {
      month: toYm(m.month),
      income: fixed(m.income),
      totalSpending: fixed(m.totalSpending),
      note: m.note,
      items: items.map((i): ItemOut => ({
        id: i.id,
        label: i.label,
        category: i.category,
        amount: fixed(i.amount),
      })),
    };
  }
}
