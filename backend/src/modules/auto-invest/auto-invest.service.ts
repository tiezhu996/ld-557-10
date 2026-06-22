import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AutoInvestExecutionStatus, AutoInvestFrequency, AutoInvestStatus, TransactionType } from '../../constants/enums';
import { CurrentUser } from '../../types/request';
import { paginate } from '../../utils/pagination';
import { HoldingsService } from '../holdings/holdings.service';
import { MarketService } from '../market/market.service';
import { PortfoliosService } from '../portfolios/portfolios.service';
import { TransactionsService } from '../transactions/transactions.service';
import { CreateAutoInvestPlanDto } from './dto/create-auto-invest-plan.dto';
import { UpdateAutoInvestPlanDto } from './dto/update-auto-invest-plan.dto';

export interface AutoInvestPlanRecord {
  id: number;
  portfolioId: number;
  symbol: string;
  amount: number;
  frequency: AutoInvestFrequency;
  dayOfWeek?: number;
  dayOfMonth?: number;
  lastRunAt?: string;
  nextRunAt: string;
  status: AutoInvestStatus;
  createdAt: string;
}

export interface AutoInvestExecutionRecord {
  id: number;
  planId: number;
  transactionId?: number;
  amount: number;
  quantity?: number;
  price?: number;
  status: AutoInvestExecutionStatus;
  errorMessage?: string;
  executedAt: string;
}

@Injectable()
export class AutoInvestService {
  private readonly plans: AutoInvestPlanRecord[] = [];
  private readonly executions: AutoInvestExecutionRecord[] = [];
  private nextPlanId = 1;
  private nextExecutionId = 1;

  constructor(
    private readonly portfoliosService: PortfoliosService,
    private readonly holdingsService: HoldingsService,
    private readonly transactionsService: TransactionsService,
    private readonly marketService: MarketService,
  ) {}

  listByPortfolio(portfolioId: number, user: CurrentUser, page = 1, pageSize = 20) {
    this.portfoliosService.findOwned(portfolioId, user);
    return paginate(this.plans.filter((item) => item.portfolioId === portfolioId), page, pageSize);
  }

  findOwned(id: number, user: CurrentUser) {
    const plan = this.plans.find((item) => item.id === id);
    if (!plan) throw new NotFoundException('auto invest plan not found');
    this.portfoliosService.findOwned(plan.portfolioId, user);
    return plan;
  }

  create(portfolioId: number, dto: CreateAutoInvestPlanDto, user: CurrentUser) {
    this.portfoliosService.findOwned(portfolioId, user);
    this.validateFrequencyParams(dto);
    this.marketService.quote(dto.symbol);

    const plan: AutoInvestPlanRecord = {
      id: this.nextPlanId++,
      portfolioId,
      symbol: dto.symbol.toUpperCase(),
      amount: dto.amount,
      frequency: dto.frequency,
      dayOfWeek: dto.dayOfWeek,
      dayOfMonth: dto.dayOfMonth,
      nextRunAt: this.calculateNextRun(dto.frequency, dto.dayOfWeek, dto.dayOfMonth).toISOString(),
      status: AutoInvestStatus.ACTIVE,
      createdAt: new Date().toISOString(),
    };
    this.plans.push(plan);
    return plan;
  }

  update(id: number, dto: UpdateAutoInvestPlanDto, user: CurrentUser) {
    const plan = this.findOwned(id, user);
    if (plan.status === AutoInvestStatus.COMPLETED) {
      throw new BadRequestException('completed plan cannot be updated');
    }
    const merged = { ...plan, ...dto };
    this.validateFrequencyParams(merged);
    Object.assign(plan, dto);
    if (dto.frequency || dto.dayOfWeek || dto.dayOfMonth) {
      plan.nextRunAt = this.calculateNextRun(plan.frequency, plan.dayOfWeek, plan.dayOfMonth).toISOString();
    }
    return plan;
  }

  delete(id: number, user: CurrentUser) {
    const plan = this.findOwned(id, user);
    const index = this.plans.findIndex((item) => item.id === id);
    this.plans.splice(index, 1);
    return { deleted: true, id };
  }

  pause(id: number, user: CurrentUser) {
    const plan = this.findOwned(id, user);
    if (plan.status === AutoInvestStatus.COMPLETED) {
      throw new BadRequestException('completed plan cannot be paused');
    }
    plan.status = AutoInvestStatus.PAUSED;
    return plan;
  }

  resume(id: number, user: CurrentUser) {
    const plan = this.findOwned(id, user);
    if (plan.status === AutoInvestStatus.COMPLETED) {
      throw new BadRequestException('completed plan cannot be resumed');
    }
    plan.status = AutoInvestStatus.ACTIVE;
    plan.nextRunAt = this.calculateNextRun(plan.frequency, plan.dayOfWeek, plan.dayOfMonth).toISOString();
    return plan;
  }

  listExecutions(planId: number, user: CurrentUser, page = 1, pageSize = 20) {
    this.findOwned(planId, user);
    return paginate(this.executions.filter((item) => item.planId === planId), page, pageSize);
  }

  executeDuePlans(user: CurrentUser) {
    const now = new Date();
    const duePlans = this.plans.filter(
      (plan) => plan.status === AutoInvestStatus.ACTIVE && new Date(plan.nextRunAt) <= now,
    );
    const results = duePlans.map((plan) => this.executePlan(plan, user));
    return { executed: results.length, results };
  }

  executePlan(plan: AutoInvestPlanRecord, user: CurrentUser) {
    const execution: AutoInvestExecutionRecord = {
      id: this.nextExecutionId++,
      planId: plan.id,
      amount: plan.amount,
      status: AutoInvestExecutionStatus.SUCCESS,
      executedAt: new Date().toISOString(),
    };

    try {
      const quote = this.marketService.quote(plan.symbol);
      const price = quote.price;
      const quantity = Number((plan.amount / price).toFixed(6));

      if (quantity <= 0) {
        execution.status = AutoInvestExecutionStatus.SKIPPED;
        execution.errorMessage = 'amount too small for current price';
        return this.finalizeExecution(plan, execution);
      }

      const portfolioHoldings = this.holdingsService.listByPortfolio(plan.portfolioId, user);
      let holding = portfolioHoldings.items?.find((h) => h.symbol === plan.symbol);

      if (!holding) {
        holding = this.holdingsService.create(
          plan.portfolioId,
          { symbol: plan.symbol, quantity: 0, avgCost: price },
          user,
        );
      }

      const transaction = this.transactionsService.create(
        holding.id,
        {
          type: TransactionType.BUY,
          quantity,
          price,
          fee: 0,
          executedAt: new Date().toISOString(),
        },
        user,
      );

      execution.transactionId = transaction.id;
      execution.quantity = quantity;
      execution.price = price;
    } catch (error) {
      execution.status = AutoInvestExecutionStatus.FAILED;
      execution.errorMessage = error instanceof Error ? error.message : 'unknown error';
    }

    return this.finalizeExecution(plan, execution);
  }

  private finalizeExecution(plan: AutoInvestPlanRecord, execution: AutoInvestExecutionRecord) {
    this.executions.push(execution);
    plan.lastRunAt = execution.executedAt;
    plan.nextRunAt = this.calculateNextRun(plan.frequency, plan.dayOfWeek, plan.dayOfMonth).toISOString();
    return execution;
  }

  private validateFrequencyParams(dto: { frequency: AutoInvestFrequency; dayOfWeek?: number; dayOfMonth?: number }) {
    if (dto.frequency === AutoInvestFrequency.WEEKLY) {
      if (dto.dayOfWeek === undefined || dto.dayOfWeek < 0 || dto.dayOfWeek > 6) {
        throw new BadRequestException('dayOfWeek must be 0-6 for weekly frequency');
      }
    }
    if (dto.frequency === AutoInvestFrequency.MONTHLY) {
      if (dto.dayOfMonth === undefined || dto.dayOfMonth < 1 || dto.dayOfMonth > 31) {
        throw new BadRequestException('dayOfMonth must be 1-31 for monthly frequency');
      }
    }
  }

  private calculateNextRun(frequency: AutoInvestFrequency, dayOfWeek?: number, dayOfMonth?: number): Date {
    const now = new Date();
    const next = new Date(now);
    next.setHours(9, 30, 0, 0);

    switch (frequency) {
      case AutoInvestFrequency.DAILY:
        if (next <= now) next.setDate(next.getDate() + 1);
        break;
      case AutoInvestFrequency.WEEKLY: {
        const targetDay = dayOfWeek ?? 1;
        const daysUntil = (targetDay - now.getDay() + 7) % 7;
        next.setDate(next.getDate() + daysUntil);
        if (daysUntil === 0 && next <= now) next.setDate(next.getDate() + 7);
        break;
      }
      case AutoInvestFrequency.MONTHLY: {
        const targetDay = dayOfMonth ?? 1;
        next.setDate(targetDay);
        if (next <= now) next.setMonth(next.getMonth() + 1);
        break;
      }
    }
    return next;
  }
}
