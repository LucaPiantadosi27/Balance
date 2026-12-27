import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSettlementDto {
  @ApiProperty({ format: 'uuid' })
  fromUserId!: string;

  @ApiProperty({ format: 'uuid' })
  toUserId!: string;

  @ApiProperty({ example: 5000 })
  amountCents!: number;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;

  @ApiPropertyOptional({ nullable: true })
  note?: string | null;

  @ApiPropertyOptional({ example: '2026-12-20T18:00:00.000Z' })
  settledAt?: string;
}

export class SettlementPartyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}

export class SettlementDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiProperty({ format: 'uuid' })
  fromUserId!: string;

  @ApiProperty({ format: 'uuid' })
  toUserId!: string;

  @ApiProperty()
  amountCents!: number;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ nullable: true })
  note!: string | null;

  @ApiProperty()
  settledAt!: string;

  @ApiProperty({ format: 'uuid' })
  createdById!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty({ type: SettlementPartyDto })
  fromUser!: SettlementPartyDto;

  @ApiProperty({ type: SettlementPartyDto })
  toUser!: SettlementPartyDto;
}

export class BalanceMemberDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  paidCents!: number;

  @ApiProperty()
  owedCents!: number;

  @ApiProperty()
  settledOutCents!: number;

  @ApiProperty()
  settledInCents!: number;

  @ApiProperty()
  netBalanceCents!: number;
}

export class BalanceTransferDto {
  @ApiProperty({ format: 'uuid' })
  fromUserId!: string;

  @ApiProperty()
  fromUserName!: string;

  @ApiProperty({ format: 'uuid' })
  toUserId!: string;

  @ApiProperty()
  toUserName!: string;

  @ApiProperty()
  amountCents!: number;
}

export class WorkspaceBalancesDto {
  @ApiProperty({ example: 'EUR' })
  currency!: string;

  @ApiProperty({ type: BalanceMemberDto, isArray: true })
  members!: BalanceMemberDto[];

  @ApiProperty({ type: BalanceTransferDto, isArray: true })
  transfers!: BalanceTransferDto[];
}
