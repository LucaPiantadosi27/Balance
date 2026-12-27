import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountType } from '@balance/shared';

export class CreateAccountDto {
  @ApiProperty({ example: 'Conto corrente' })
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.CHECKING })
  type!: string;

  @ApiPropertyOptional({ example: 0 })
  initialBalanceCents?: number;

  @ApiPropertyOptional({ example: 'EUR' })
  currency?: string;
}

export class UpdateAccountDto {
  @ApiPropertyOptional({ example: 'Conto principale' })
  name?: string;

  @ApiPropertyOptional({ enum: AccountType })
  type?: string;

  @ApiPropertyOptional({ example: 15000 })
  initialBalanceCents?: number;

  @ApiPropertyOptional({ example: false })
  isArchived?: boolean;
}

export class AccountDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: AccountType })
  type!: string;

  @ApiProperty({ example: 10000 })
  initialBalanceCents!: number;

  @ApiProperty({ example: 12500 })
  currentBalanceCents!: number;

  @ApiProperty({ example: 'EUR' })
  currency!: string;

  @ApiProperty()
  isArchived!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
