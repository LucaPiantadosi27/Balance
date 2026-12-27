import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ReminderPriority,
  centsToBigInt,
  optionalCentsFromBigInt,
  type CompleteReminderInput,
  type CreateReminderInput,
  type ListRemindersQuery,
  type ReminderDto,
  type UpdateReminderInput,
} from '@balance/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, query: ListRemindersQuery): Promise<ReminderDto[]> {
    const where: Prisma.ReminderWhereInput = { workspaceId };

    if (query.from || query.to) {
      where.dueAt = {
        ...(query.from ? { gte: parseBound(query.from, 'start') } : {}),
        ...(query.to ? { lte: parseBound(query.to, 'end') } : {}),
      };
    }

    const status = query.status ?? 'ALL';
    if (status === 'OPEN') {
      where.completedAt = null;
    } else if (status === 'COMPLETED') {
      where.completedAt = { not: null };
    }

    if (query.priority) {
      where.priority = query.priority;
    }
    if (query.assignedToUserId) {
      where.assignedToUserId = query.assignedToUserId;
    }

    const reminders = await this.prisma.reminder.findMany({
      where,
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    });
    return reminders.map((reminder) => this.toDto(reminder));
  }

  async create(workspaceId: string, input: CreateReminderInput): Promise<ReminderDto> {
    await this.assertAssignee(workspaceId, input.assignedToUserId ?? null);
    if (input.amountCents != null && input.amountCents < 0) {
      throw new BadRequestException('amountCents must be >= 0');
    }

    const created = await this.prisma.reminder.create({
      data: {
        workspaceId,
        assignedToUserId: input.assignedToUserId ?? null,
        title: input.title,
        description: input.description ?? null,
        dueAt: parseDateTime(input.dueAt),
        priority: input.priority ?? ReminderPriority.MEDIUM,
        amountCents:
          input.amountCents == null ? null : centsToBigInt(input.amountCents, 'amountCents'),
        recurrenceRule: input.recurrenceRule ?? null,
        remindBeforeMinutes: input.remindBeforeMinutes ?? null,
      },
    });
    return this.toDto(created);
  }

  async update(
    workspaceId: string,
    reminderId: string,
    input: UpdateReminderInput,
  ): Promise<ReminderDto> {
    await this.requireReminder(workspaceId, reminderId);
    if (input.assignedToUserId !== undefined) {
      await this.assertAssignee(workspaceId, input.assignedToUserId);
    }
    if (input.amountCents != null && input.amountCents < 0) {
      throw new BadRequestException('amountCents must be >= 0');
    }

    const updated = await this.prisma.reminder.update({
      where: { id: reminderId },
      data: {
        title: input.title,
        description: input.description === undefined ? undefined : input.description,
        dueAt: input.dueAt ? parseDateTime(input.dueAt) : undefined,
        assignedToUserId: input.assignedToUserId === undefined ? undefined : input.assignedToUserId,
        priority: input.priority,
        amountCents:
          input.amountCents === undefined
            ? undefined
            : input.amountCents === null
              ? null
              : centsToBigInt(input.amountCents, 'amountCents'),
        recurrenceRule: input.recurrenceRule === undefined ? undefined : input.recurrenceRule,
        remindBeforeMinutes:
          input.remindBeforeMinutes === undefined ? undefined : input.remindBeforeMinutes,
      },
    });
    return this.toDto(updated);
  }

  async complete(
    workspaceId: string,
    reminderId: string,
    input: CompleteReminderInput,
  ): Promise<ReminderDto> {
    await this.requireReminder(workspaceId, reminderId);
    const updated = await this.prisma.reminder.update({
      where: { id: reminderId },
      data: {
        completedAt: input.completed ? new Date() : null,
      },
    });
    return this.toDto(updated);
  }

  async remove(workspaceId: string, reminderId: string): Promise<void> {
    await this.requireReminder(workspaceId, reminderId);
    await this.prisma.reminder.delete({ where: { id: reminderId } });
  }

  private async assertAssignee(workspaceId: string, assignedToUserId: string | null): Promise<void> {
    if (!assignedToUserId) {
      return;
    }
    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: assignedToUserId } },
    });
    if (!member) {
      throw new BadRequestException('assignedToUserId must be a workspace member');
    }
  }

  private async requireReminder(workspaceId: string, reminderId: string) {
    const reminder = await this.prisma.reminder.findFirst({
      where: { id: reminderId, workspaceId },
    });
    if (!reminder) {
      throw new NotFoundException('Reminder not found');
    }
    return reminder;
  }

  private toDto(reminder: {
    id: string;
    workspaceId: string;
    assignedToUserId: string | null;
    title: string;
    description: string | null;
    dueAt: Date;
    priority: ReminderDto['priority'];
    amountCents: bigint | null;
    recurrenceRule: string | null;
    completedAt: Date | null;
    remindBeforeMinutes: number | null;
    createdAt: Date;
    updatedAt: Date;
  }): ReminderDto {
    return {
      id: reminder.id,
      workspaceId: reminder.workspaceId,
      assignedToUserId: reminder.assignedToUserId,
      title: reminder.title,
      description: reminder.description,
      dueAt: reminder.dueAt.toISOString(),
      priority: reminder.priority,
      amountCents: optionalCentsFromBigInt(reminder.amountCents),
      recurrenceRule: reminder.recurrenceRule,
      completedAt: reminder.completedAt ? reminder.completedAt.toISOString() : null,
      remindBeforeMinutes: reminder.remindBeforeMinutes,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    };
  }
}

function parseDateTime(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  return new Date(value);
}

function parseBound(value: string, edge: 'start' | 'end'): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return edge === 'start'
      ? new Date(`${value}T00:00:00.000Z`)
      : new Date(`${value}T23:59:59.999Z`);
  }
  return new Date(value);
}
