import { ApiProperty } from '@nestjs/swagger';

export class ForecastPointDto {
  @ApiProperty({ example: '2027-01' })
  month!: string;

  @ApiProperty()
  startingBalanceCents!: number;

  @ApiProperty()
  plannedIncomeCents!: number;

  @ApiProperty()
  plannedExpenseCents!: number;

  @ApiProperty()
  subscriptionsCents!: number;

  @ApiProperty()
  estimatedVariableIncomeCents!: number;

  @ApiProperty()
  estimatedVariableExpenseCents!: number;

  @ApiProperty()
  endingBalanceCents!: number;
}

export class ForecastResponseDto {
  @ApiProperty({ example: 'EUR' })
  currency!: string;

  @ApiProperty({ example: 6 })
  months!: number;

  @ApiProperty()
  currentBalanceCents!: number;

  @ApiProperty()
  avgMonthlyVariableIncomeCents!: number;

  @ApiProperty()
  avgMonthlyVariableExpenseCents!: number;

  @ApiProperty({ type: ForecastPointDto, isArray: true })
  points!: ForecastPointDto[];
}
