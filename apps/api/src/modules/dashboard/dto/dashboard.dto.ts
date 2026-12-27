import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionDto } from '../../transactions/dto/transaction.dto.js';

export class DashboardKpisDto {
  @ApiProperty()
  totalBalanceCents!: number;

  @ApiProperty()
  incomeCents!: number;

  @ApiProperty()
  expenseCents!: number;

  @ApiProperty()
  savingsCents!: number;
}

export class CashflowPointDto {
  @ApiProperty({ example: '2026-12-01' })
  period!: string;

  @ApiProperty()
  incomeCents!: number;

  @ApiProperty()
  expenseCents!: number;

  @ApiProperty()
  balanceCents!: number;
}

export class ExpensesByCategoryDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  color!: string;

  @ApiProperty()
  icon!: string;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty({ example: 37.5 })
  percentage!: number;
}

export class DashboardSummaryDto {
  @ApiProperty()
  from!: string;

  @ApiProperty()
  to!: string;

  @ApiProperty({ example: 'EUR' })
  currency!: string;

  @ApiProperty({ type: DashboardKpisDto })
  kpis!: DashboardKpisDto;

  @ApiProperty({ type: CashflowPointDto, isArray: true })
  cashflowSeries!: CashflowPointDto[];

  @ApiProperty({ type: ExpensesByCategoryDto, isArray: true })
  expensesByCategory!: ExpensesByCategoryDto[];

  @ApiProperty({ type: TransactionDto, isArray: true })
  recentTransactions!: TransactionDto[];
}
