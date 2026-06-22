import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AutoInvestExecutionStatus } from '../../../constants/enums';
import { AutoInvestPlan } from './auto-invest-plan.entity';
import { Transaction } from '../../transactions/entities/transaction.entity';

@Entity('auto_invest_executions')
export class AutoInvestExecution {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  planId: number;

  @ManyToOne(() => AutoInvestPlan, { onDelete: 'CASCADE' })
  plan: AutoInvestPlan;

  @Column({ nullable: true })
  transactionId?: number;

  @ManyToOne(() => Transaction, { onDelete: 'SET NULL' })
  transaction?: Transaction;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount: string;

  @Column({ type: 'decimal', precision: 18, scale: 6, nullable: true })
  quantity?: string;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  price?: string;

  @Column({ type: 'enum', enum: AutoInvestExecutionStatus })
  status: AutoInvestExecutionStatus;

  @Column({ type: 'text', nullable: true })
  errorMessage?: string;

  @Column({ type: 'timestamp' })
  executedAt: Date;
}
