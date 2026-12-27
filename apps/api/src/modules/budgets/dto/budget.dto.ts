import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BudgetPeriod } from '@balance/shared';

export class CreateBudgetDto {
  @ApiProperty({ enum: BudgetPeriod })
  period!: string;

  @ApiProperty({ example: 40000 })
  amountCents!: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional({ default: false })
  rollover?: boolean;

  @ApiPropertyOptional({ type: Number, isArray: true, example: [50, 80, 100] })
  alertThresholds?: number[];

  @ApiPropertyOptional({ example: '2026-12-01T00:00:00.000Z' })
  startsAt?: string;

  @ApiPropertyOptional({ nullable: true })
  endsAt?: string | null;
}

export class UpdateBudgetDto {
  @ApiPropertyOptional({ enum: BudgetPeriod })
  period?: string;

  @ApiPropertyOptional()
  amountCents?: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional()
  rollover?: boolean;

  @ApiPropertyOptional({ type: Number, isArray: true })
  alertThresholds?: number[];

  @ApiPropertyOptional()
  startsAt?: string;

  @ApiPropertyOptional({ nullable: true })
  endsAt?: string | null;
}

export class BudgetCategoryRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  icon!: string;

  @ApiProperty()
  color!: string;
}

export class BudgetStatusDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty({ enum: BudgetPeriod })
  period!: string;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty()
  rollover!: boolean;

  @ApiProperty({ type: Number, isArray: true })
  alertThresholds!: number[];

  @ApiProperty()
  startsAt!: string;

  @ApiPropertyOptional({ nullable: true })
  endsAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ type: BudgetCategoryRefDto, nullable: true })
  category!: BudgetCategoryRefDto | null;

  @ApiProperty()
  spentCents!: number;

  @ApiProperty()
  remainingCents!: number;

  @ApiProperty({ example: 72.5 })
  percentageUsed!: number;

  @ApiPropertyOptional({ nullable: true })
  triggeredThreshold!: number | null;

  @ApiProperty({ enum: ['OK', 'WARNING', 'EXCEEDED'] })
  status!: string;
}
