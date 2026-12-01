import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** A notable cost inside a month's total spending. Negative = refund. */
@Entity('expense_item')
@Index(['userId', 'category'])
export class ExpenseItem {
  @PrimaryGeneratedColumn()
  id: number;

  /** expense_month.id; the FK (ON DELETE CASCADE) is created by hand, see docs/expenses-module.md. */
  @Column()
  monthId: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 100 })
  label: string;

  @Column({ type: 'varchar', length: 50 })
  category: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: string;

  /** Order as entered. */
  @Column({ type: 'int', default: 0 })
  position: number;
}
