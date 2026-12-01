import { DateUtils, getMetadataArgsStorage } from 'typeorm';
import { ExpenseMonth } from './expense-month.entity';

describe('ExpenseMonth.month', () => {
  const column = getMetadataArgsStorage().columns.find(
    (c) => c.target === ExpenseMonth && c.propertyName === 'month',
  );

  it('reads DATE values in UTC, whatever the process timezone', () => {
    // mysql2 (timezone 'Z') hands TypeORM a Date at UTC midnight; local getters
    // would turn 2026-11-01 into 2026-10-31 on hosts west of UTC.
    expect(column?.options.utc).toBe(true);
    expect(
      DateUtils.mixedDateToDateString(new Date('2026-11-01T00:00:00Z'), {
        utc: column?.options.utc,
      }),
    ).toBe('2026-11-01');
  });
});
