import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReminderPriority } from '@balance/shared';

export class CreateReminderDto {
  @ApiProperty({ example: 'Pagare affitto' })
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiProperty({ example: '2027-01-05T09:00:00.000Z' })
  dueAt!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  assignedToUserId?: string | null;

  @ApiPropertyOptional({ enum: ReminderPriority, default: ReminderPriority.MEDIUM })
  priority?: string;

  @ApiPropertyOptional({ example: 80000, nullable: true })
  amountCents?: number | null;

  @ApiPropertyOptional({ nullable: true })
  recurrenceRule?: string | null;

  @ApiPropertyOptional({ example: 1440, nullable: true })
  remindBeforeMinutes?: number | null;
}

export class UpdateReminderDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional()
  dueAt?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  assignedToUserId?: string | null;

  @ApiPropertyOptional({ enum: ReminderPriority })
  priority?: string;

  @ApiPropertyOptional({ nullable: true })
  amountCents?: number | null;

  @ApiPropertyOptional({ nullable: true })
  recurrenceRule?: string | null;

  @ApiPropertyOptional({ nullable: true })
  remindBeforeMinutes?: number | null;
}

export class CompleteReminderDto {
  @ApiProperty({ example: true })
  completed!: boolean;
}

export class ReminderDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  assignedToUserId!: string | null;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty()
  dueAt!: string;

  @ApiProperty({ enum: ReminderPriority })
  priority!: string;

  @ApiPropertyOptional({ nullable: true })
  amountCents!: number | null;

  @ApiPropertyOptional({ nullable: true })
  recurrenceRule!: string | null;

  @ApiPropertyOptional({ nullable: true })
  completedAt!: string | null;

  @ApiPropertyOptional({ nullable: true })
  remindBeforeMinutes!: number | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
