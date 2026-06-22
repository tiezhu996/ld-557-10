import { Module } from '@nestjs/common';
import { AutoInvestService } from './auto-invest.service';
import { AutoInvestController } from './auto-invest.controller';
import { HoldingsModule } from '../holdings/holdings.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { MarketModule } from '../market/market.module';
import { PortfoliosModule } from '../portfolios/portfolios.module';

@Module({
  imports: [HoldingsModule, TransactionsModule, MarketModule, PortfoliosModule],
  controllers: [AutoInvestController],
  providers: [AutoInvestService],
  exports: [AutoInvestService],
})
export class AutoInvestModule {}
