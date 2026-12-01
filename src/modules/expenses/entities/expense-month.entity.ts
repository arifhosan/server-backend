import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/** One month of a user's money: what came in and what went out in total. */
@Entity('expense_month')
@Unique(['userId', 'month'])
export class ExpenseMonth {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  /** Always the 1st of the month, 'YYYY-MM-01'. Read in UTC: mysql2 returns DATE as UTC midnight. */
  @Column({ type: 'date', utc: true })
  month: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  income: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  totalSpending: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @CreateDateColumn({ type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime', precision: 6 })
  updatedAt: Date;
}
