import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { AutoInvestFrequency } from '../../../constants/enums';

export class CreateAutoInvestPlanDto {
  @ApiProperty({ example: 'AAPL' })
  @IsString()
  symbol: string;

  @ApiProperty({ example: 1000 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ enum: AutoInvestFrequency, example: AutoInvestFrequency.WEEKLY })
  @IsEnum(AutoInvestFrequency)
  frequency: AutoInvestFrequency;

  @ApiProperty({ example: 1, required: false, description: '0-6 for weekly, 1-31 for monthly' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dayOfWeek?: number;

  @ApiProperty({ example: 15, required: false, description: '1-31 for monthly' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  dayOfMonth?: number;
}
