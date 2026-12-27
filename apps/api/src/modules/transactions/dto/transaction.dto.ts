import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AccountType,
  CategoryKind,
  SplitShareType,
  TransactionStatus,
  TransactionType,
} from '@balance/shared';

export class TransactionSplitInputDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ enum: SplitShareType })
  shareType!: string;

  @ApiPropertyOptional({ example: 50 })
  percentage?: number;

  @ApiPropertyOptional({ example: 2500 })
  amountCents?: number;
}

export class CreateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  type!: string;

  @ApiProperty({ example: 4500 })
  amountCents!: number;

  @ApiProperty({ format: 'uuid' })
  accountId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  transferAccountId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId?: string | null;

  @ApiPropertyOptional({ enum: TransactionStatus, default: TransactionStatus.CONFIRMED })
  status?: string;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;

  @ApiProperty({ example: 'Spesa supermercato' })
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true })
  paymentMethod?: string | null;

  @ApiPropertyOptional({ example: '2026-12-15T10:00:00.000Z' })
  occurredAt?: string;

  @ApiPropertyOptional({ type: TransactionSplitInputDto, isArray: true })
  splits?: TransactionSplitInputDto[];
}

export class UpdateTransactionDto {
  @ApiPropertyOptional({ enum: TransactionType })
  type?: string;

  @ApiPropertyOptional()
  amountCents?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  accountId?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  transferAccountId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId?: string | null;

  @ApiPropertyOptional({ enum: TransactionStatus })
  status?: string;

  @ApiPropertyOptional()
  currency?: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional({ nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true })
  paymentMethod?: string | null;

  @ApiPropertyOptional()
  occurredAt?: string;

  @ApiPropertyOptional({ type: TransactionSplitInputDto, isArray: true, nullable: true })
  splits?: TransactionSplitInputDto[] | null;
}

export class TransactionPartyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}

export class TransactionAccountRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: AccountType })
  type!: string;
}

export class TransactionCategoryRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: CategoryKind })
  kind!: string;

  @ApiProperty()
  icon!: string;

  @ApiProperty()
  color!: string;
}

export class TransactionSplitDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  transactionId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ enum: SplitShareType })
  shareType!: string;

  @ApiPropertyOptional({ nullable: true })
  percentage!: number | null;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty({ type: TransactionPartyDto })
  user!: TransactionPartyDto;
}

export class TransactionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiProperty({ format: 'uuid' })
  accountId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  transferAccountId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty({ format: 'uuid' })
  createdById!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  paidByUserId!: string | null;

  @ApiProperty({ enum: TransactionType })
  type!: string;

  @ApiProperty({ enum: TransactionStatus })
  status!: string;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  notes!: string | null;

  @ApiPropertyOptional({ nullable: true })
  paymentMethod!: string | null;

  @ApiProperty()
  occurredAt!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty({ type: TransactionAccountRefDto })
  account!: TransactionAccountRefDto;

  @ApiPropertyOptional({ type: TransactionAccountRefDto, nullable: true })
  transferAccount!: TransactionAccountRefDto | null;

  @ApiPropertyOptional({ type: TransactionCategoryRefDto, nullable: true })
  category!: TransactionCategoryRefDto | null;

  @ApiPropertyOptional({ type: TransactionPartyDto, nullable: true })
  paidBy!: TransactionPartyDto | null;

  @ApiProperty({ type: TransactionSplitDto, isArray: true })
  splits!: TransactionSplitDto[];
}

export class TransactionListDto {
  @ApiProperty({ type: TransactionDto, isArray: true })
  items!: TransactionDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}
