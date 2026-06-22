import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUserDecorator } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../types/request';
import { AutoInvestService } from './auto-invest.service';
import { CreateAutoInvestPlanDto } from './dto/create-auto-invest-plan.dto';
import { UpdateAutoInvestPlanDto } from './dto/update-auto-invest-plan.dto';

@ApiTags('auto-invest')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AutoInvestController {
  constructor(private readonly autoInvestService: AutoInvestService) {}

  @Get('portfolios/:portfolioId/auto-invest-plans')
  listByPortfolio(
    @Param('portfolioId', ParseIntPipe) portfolioId: number,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @CurrentUserDecorator() user: CurrentUser,
  ) {
    return this.autoInvestService.listByPortfolio(portfolioId, user, Number(page), Number(pageSize));
  }

  @Get('auto-invest-plans/:id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUserDecorator() user: CurrentUser) {
    return this.autoInvestService.findOwned(id, user);
  }

  @Post('portfolios/:portfolioId/auto-invest-plans')
  create(
    @Param('portfolioId', ParseIntPipe) portfolioId: number,
    @Body() dto: CreateAutoInvestPlanDto,
    @CurrentUserDecorator() user: CurrentUser,
  ) {
    return this.autoInvestService.create(portfolioId, dto, user);
  }

  @Patch('auto-invest-plans/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAutoInvestPlanDto,
    @CurrentUserDecorator() user: CurrentUser,
  ) {
    return this.autoInvestService.update(id, dto, user);
  }

  @Delete('auto-invest-plans/:id')
  delete(@Param('id', ParseIntPipe) id: number, @CurrentUserDecorator() user: CurrentUser) {
    return this.autoInvestService.delete(id, user);
  }

  @Post('auto-invest-plans/:id/pause')
  pause(@Param('id', ParseIntPipe) id: number, @CurrentUserDecorator() user: CurrentUser) {
    return this.autoInvestService.pause(id, user);
  }

  @Post('auto-invest-plans/:id/resume')
  resume(@Param('id', ParseIntPipe) id: number, @CurrentUserDecorator() user: CurrentUser) {
    return this.autoInvestService.resume(id, user);
  }

  @Get('auto-invest-plans/:id/executions')
  listExecutions(
    @Param('id', ParseIntPipe) planId: number,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @CurrentUserDecorator() user: CurrentUser,
  ) {
    return this.autoInvestService.listExecutions(planId, user, Number(page), Number(pageSize));
  }

  @Post('auto-invest-plans/execute-due')
  executeDue(@CurrentUserDecorator() user: CurrentUser) {
    return this.autoInvestService.executeDuePlans(user);
  }
}
