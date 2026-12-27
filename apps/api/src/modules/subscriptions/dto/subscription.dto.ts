import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubscriptionFrequency } from '@balance/shared';

export class CreateSubscriptionDto {
  @ApiProperty({ example: 'Netflix' })
  name!: string;

  @ApiProperty({ example: 1299 })
  amountCents!: number;

  @ApiProperty({ enum: SubscriptionFrequency })
  frequency!: string;

  @ApiPropertyOptional({ example: 14, nullable: true })
  intervalDays?: number | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  accountId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId?: string | null;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;

  @ApiProperty({ example: '2026-12-01' })
  startDate!: string;

  @ApiPropertyOptional({ example: '2027-01-01' })
  nextRenewalDate?: string;

  @ApiPropertyOptional({ example: '2027-12-01', nullable: true })
  endDate?: string | null;

  @ApiPropertyOptional({ default: false })
  autoCreateTransaction?: boolean;

  @ApiPropertyOptional({ default: 3 })
  remindDaysBefore?: number;

  @ApiPropertyOptional({ default: true })
  isActive?: boolean;
}

export class UpdateSubscriptionDto {
  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional()
  amountCents?: number;

  @ApiPropertyOptional({ enum: SubscriptionFrequency })
  frequency?: string;

  @ApiPropertyOptional({ nullable: true })
  intervalDays?: number | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  accountId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId?: string | null;

  @ApiPropertyOptional()
  currency?: string;

  @ApiPropertyOptional()
  startDate?: string;

  @ApiPropertyOptional()
  nextRenewalDate?: string;

  @ApiPropertyOptional({ nullable: true })
  endDate?: string | null;

  @ApiPropertyOptional()
  autoCreateTransaction?: boolean;

  @ApiPropertyOptional()
  remindDaysBefore?: number;

  @ApiPropertyOptional()
  isActive?: boolean;
}

export class ConfirmSubscriptionDto {
  @ApiPropertyOptional({ example: '2026-12-27' })
  occurrenceDate?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  accountId?: string;
}

export class SubscriptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  accountId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ enum: SubscriptionFrequency })
  frequency!: string;

  @ApiPropertyOptional({ nullable: true })
  intervalDays!: number | null;

  @ApiProperty()
  startDate!: string;

  @ApiProperty()
  nextRenewalDate!: string;

  @ApiPropertyOptional({ nullable: true })
  endDate!: string | null;

  @ApiProperty()
  autoCreateTransaction!: boolean;

  @ApiProperty()
  remindDaysBefore!: number;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty()
  monthlyEquivalentCents!: number;

  @ApiProperty()
  annualEquivalentCents!: number;
}

export class SubscriptionListSummaryDto {
  @ApiProperty()
  activeCount!: number;

  @ApiProperty()
  monthlyTotalCents!: number;

  @ApiProperty()
  annualTotalCents!: number;

  @ApiProperty({ example: 'EUR' })
  currency!: string;
}

export class SubscriptionListResponseDto {
  @ApiProperty({ type: SubscriptionDto, isArray: true })
  items!: SubscriptionDto[];

  @ApiProperty({ type: SubscriptionListSummaryDto })
  summary!: SubscriptionListSummaryDto;
}
