import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AutoInvestFrequency, AutoInvestStatus } from '../../../constants/enums';
import { Portfolio } from '../../portfolios/entities/portfolio.entity';

@Entity('auto_invest_plans')
export class AutoInvestPlan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  portfolioId: number;

  @ManyToOne(() => Portfolio, { onDelete: 'CASCADE' })
  portfolio: Portfolio;

  @Column()
  symbol: string;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount: string;

  @Column({ type: 'enum', enum: AutoInvestFrequency })
  frequency: AutoInvestFrequency;

  @Column({ type: 'int', nullable: true })
  dayOfWeek?: number;

  @Column({ type: 'int', nullable: true })
  dayOfMonth?: number;

  @Column({ type: 'timestamp', nullable: true })
  lastRunAt?: Date;

  @Column({ type: 'timestamp' })
  nextRunAt: Date;

  @Column({ type: 'enum', enum: AutoInvestStatus, default: AutoInvestStatus.ACTIVE })
  status: AutoInvestStatus;

  @Column({ type: 'timestamp' })
  createdAt: Date;
}
