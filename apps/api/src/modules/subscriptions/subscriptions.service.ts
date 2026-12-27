import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SubscriptionFrequency,
  TransactionStatus,
  TransactionType,
  advanceRenewalDate,
  centsToBigInt,
  compareUtcDates,
  toUtcDateOnly,
  type ConfirmSubscriptionInput,
  type CreateSubscriptionInput,
  type ListSubscriptionsQuery,
  type SubscriptionDto,
  type SubscriptionListResponse,
  type TransactionDto,
  type UpdateSubscriptionInput,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toTransactionDto, transactionInclude } from '../transactions/transaction.mapper.js';
import { toSubscriptionDto } from './subscription.mapper.js';

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    workspaceId: string,
    query: ListSubscriptionsQuery,
  ): Promise<SubscriptionListResponse> {
    const workspace = await this.requireWorkspace(workspaceId);
    const [items, active] = await Promise.all([
      this.prisma.subscription.findMany({
        where: {
          workspaceId,
          ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
        },
        orderBy: [{ nextRenewalDate: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.subscription.findMany({
        where: { workspaceId, isActive: true },
      }),
    ]);

    const mappedActive = active.map((row) => toSubscriptionDto(row));
    return {
      items: items.map((row) => toSubscriptionDto(row)),
      summary: {
        activeCount: mappedActive.length,
        monthlyTotalCents: mappedActive.reduce((sum, item) => sum + item.monthlyEquivalentCents, 0),
        annualTotalCents: mappedActive.reduce((sum, item) => sum + item.annualEquivalentCents, 0),
        currency: workspace.currency,
      },
    };
  }

  async getById(workspaceId: string, subscriptionId: string): Promise<SubscriptionDto> {
    return toSubscriptionDto(await this.requireSubscription(workspaceId, subscriptionId));
  }

  async create(workspaceId: string, input: CreateSubscriptionInput): Promise<SubscriptionDto> {
    const workspace = await this.requireWorkspace(workspaceId);
    this.assertFrequencyInterval(input.frequency, input.intervalDays ?? null);
    await this.assertRefs(workspaceId, {
      accountId: input.accountId ?? null,
      categoryId: input.categoryId ?? null,
      paidByUserId: input.paidByUserId ?? null,
    });

    const startDate = toUtcDateOnly(input.startDate);
    const nextRenewalDate = toUtcDateOnly(input.nextRenewalDate ?? input.startDate);
    const endDate = input.endDate ? toUtcDateOnly(input.endDate) : null;
    this.assertDateOrder(startDate, nextRenewalDate, endDate);

    const created = await this.prisma.subscription.create({
      data: {
        workspaceId,
        accountId: input.accountId ?? null,
        categoryId: input.categoryId ?? null,
        paidByUserId: input.paidByUserId ?? null,
        name: input.name,
        amountCents: centsToBigInt(input.amountCents),
        currency: input.currency ?? workspace.currency,
        frequency: input.frequency,
        intervalDays: input.intervalDays ?? null,
        startDate,
        nextRenewalDate,
        endDate,
        autoCreateTransaction: input.autoCreateTransaction ?? false,
        remindDaysBefore: input.remindDaysBefore ?? 3,
        isActive: input.isActive ?? true,
      },
    });

    return toSubscriptionDto(created);
  }

  async update(
    workspaceId: string,
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ): Promise<SubscriptionDto> {
    const existing = await this.requireSubscription(workspaceId, subscriptionId);
    const nextFrequency = input.frequency ?? existing.frequency;
    const nextIntervalDays =
      input.intervalDays === undefined ? existing.intervalDays : input.intervalDays;
    this.assertFrequencyInterval(nextFrequency, nextIntervalDays);

    if (input.amountCents !== undefined && input.amountCents <= 0) {
      throw new BadRequestException('amountCents must be greater than zero');
    }

    await this.assertRefs(workspaceId, {
      accountId: input.accountId === undefined ? existing.accountId : input.accountId,
      categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId,
      paidByUserId: input.paidByUserId === undefined ? existing.paidByUserId : input.paidByUserId,
    });

    const startDate = input.startDate ? toUtcDateOnly(input.startDate) : existing.startDate;
    const nextRenewalDate = input.nextRenewalDate
      ? toUtcDateOnly(input.nextRenewalDate)
      : existing.nextRenewalDate;
    const endDate =
      input.endDate === undefined
        ? existing.endDate
        : input.endDate
          ? toUtcDateOnly(input.endDate)
          : null;
    this.assertDateOrder(startDate, nextRenewalDate, endDate);

    const updated = await this.prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        name: input.name,
        amountCents:
          input.amountCents === undefined ? undefined : centsToBigInt(input.amountCents),
        frequency: input.frequency,
        intervalDays:
          nextFrequency === SubscriptionFrequency.CUSTOM
            ? nextIntervalDays
            : input.frequency || input.intervalDays !== undefined
              ? nextIntervalDays
              : undefined,
        accountId: input.accountId === undefined ? undefined : input.accountId,
        categoryId: input.categoryId === undefined ? undefined : input.categoryId,
        paidByUserId: input.paidByUserId === undefined ? undefined : input.paidByUserId,
        currency: input.currency,
        startDate: input.startDate ? startDate : undefined,
        nextRenewalDate: input.nextRenewalDate ? nextRenewalDate : undefined,
        endDate: input.endDate === undefined ? undefined : endDate,
        autoCreateTransaction: input.autoCreateTransaction,
        remindDaysBefore: input.remindDaysBefore,
        isActive: input.isActive,
      },
    });

    return toSubscriptionDto(updated);
  }

  async remove(workspaceId: string, subscriptionId: string): Promise<void> {
    await this.requireSubscription(workspaceId, subscriptionId);
    await this.prisma.subscription.delete({ where: { id: subscriptionId } });
  }

  async confirm(
    workspaceId: string,
    subscriptionId: string,
    userId: string,
    input: ConfirmSubscriptionInput,
  ): Promise<TransactionDto> {
    const subscription = await this.requireSubscription(workspaceId, subscriptionId);
    if (!subscription.isActive) {
      throw new BadRequestException('Cannot confirm an inactive subscription');
    }

    const occurrenceDate = await this.resolveConfirmOccurrenceDate(subscription, input.occurrenceDate);
    const accountId = input.accountId ?? subscription.accountId;
    if (!accountId) {
      throw new BadRequestException('accountId is required when the subscription has no account');
    }
    await this.assertAccount(workspaceId, accountId);

    const transactionId = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { subscriptionId, occurrenceDate },
      });

      if (existing?.status === TransactionStatus.CONFIRMED) {
        if (compareUtcDates(occurrenceDate, subscription.nextRenewalDate) >= 0) {
          await this.advanceSubscription(tx, subscription, occurrenceDate);
        }
        return existing.id;
      }
      if (existing?.status === TransactionStatus.CANCELLED) {
        throw new ConflictException('A cancelled transaction already exists for this occurrence');
      }

      let confirmedId: string;
      if (existing?.status === TransactionStatus.PLANNED) {
        const promoted = await tx.transaction.update({
          where: { id: existing.id },
          data: {
            status: TransactionStatus.CONFIRMED,
            accountId: input.accountId ?? existing.accountId,
          },
        });
        confirmedId = promoted.id;
      } else {
        try {
          const created = await tx.transaction.create({
            data: this.buildOccurrenceTransaction({
              subscription,
              accountId,
              createdById: userId,
              occurrenceDate,
              status: TransactionStatus.CONFIRMED,
            }),
          });
          confirmedId = created.id;
        } catch (error) {
          if (!this.isUniqueViolation(error)) {
            throw error;
          }
          const raced = await tx.transaction.findFirst({
            where: { subscriptionId, occurrenceDate },
          });
          if (!raced) {
            throw error;
          }
          if (raced.status === TransactionStatus.PLANNED) {
            const promoted = await tx.transaction.update({
              where: { id: raced.id },
              data: {
                status: TransactionStatus.CONFIRMED,
                accountId: input.accountId ?? raced.accountId,
              },
            });
            confirmedId = promoted.id;
          } else {
            confirmedId = raced.id;
          }
        }
      }

      if (compareUtcDates(occurrenceDate, subscription.nextRenewalDate) >= 0) {
        await this.advanceSubscription(tx, subscription, occurrenceDate);
      }

      return confirmedId;
    });

    const confirmed = await this.prisma.transaction.findUniqueOrThrow({
      where: { id: transactionId },
      include: transactionInclude,
    });
    return toTransactionDto(confirmed);
  }

  async processDueSubscriptions(now: Date = new Date()): Promise<{ processed: number }> {
    const today = toUtcDateOnly(now);
    const due = (
      await this.prisma.subscription.findMany({
        where: {
          isActive: true,
          nextRenewalDate: { lte: today },
        },
        orderBy: { nextRenewalDate: 'asc' },
      })
    ).filter(
      (subscription) =>
        subscription.endDate === null ||
        compareUtcDates(subscription.nextRenewalDate, subscription.endDate) <= 0,
    );

    let processed = 0;
    for (const subscription of due) {
      processed += await this.processSubscriptionCatchUp(subscription.id, today);
    }
    return { processed };
  }

  private async processSubscriptionCatchUp(subscriptionId: string, today: Date): Promise<number> {
    let processed = 0;

    for (let step = 0; step < 366; step += 1) {
      const subscription = await this.prisma.subscription.findUnique({
        where: { id: subscriptionId },
      });
      if (!subscription || !subscription.isActive) {
        break;
      }
      if (compareUtcDates(subscription.nextRenewalDate, today) > 0) {
        break;
      }
      if (subscription.endDate && compareUtcDates(subscription.nextRenewalDate, subscription.endDate) > 0) {
        await this.prisma.subscription.update({
          where: { id: subscription.id },
          data: { isActive: false },
        });
        break;
      }
      if (!subscription.accountId) {
        break;
      }

      const occurrenceDate = toUtcDateOnly(subscription.nextRenewalDate);
      const workspace = await this.requireWorkspace(subscription.workspaceId);
      const status = subscription.autoCreateTransaction
        ? TransactionStatus.CONFIRMED
        : TransactionStatus.PLANNED;

      await this.prisma.$transaction(async (tx) => {
        const existing = await tx.transaction.findFirst({
          where: { subscriptionId: subscription.id, occurrenceDate },
        });

        if (!existing) {
          try {
            await tx.transaction.create({
              data: this.buildOccurrenceTransaction({
                subscription,
                accountId: subscription.accountId as string,
                createdById: workspace.createdById,
                occurrenceDate,
                status,
              }),
            });
          } catch (error) {
            if (!this.isUniqueViolation(error)) {
              throw error;
            }
          }
        } else if (
          subscription.autoCreateTransaction &&
          existing.status === TransactionStatus.PLANNED
        ) {
          await tx.transaction.update({
            where: { id: existing.id },
            data: { status: TransactionStatus.CONFIRMED },
          });
        }

        if (subscription.autoCreateTransaction) {
          await this.advanceSubscription(tx, subscription, occurrenceDate);
        }
      });

      processed += 1;
      if (!subscription.autoCreateTransaction) {
        break;
      }
    }

    return processed;
  }

  private async resolveConfirmOccurrenceDate(
    subscription: { id: string; nextRenewalDate: Date },
    occurrenceDate?: string,
  ): Promise<Date> {
    if (occurrenceDate) {
      return toUtcDateOnly(occurrenceDate);
    }

    const planned = await this.prisma.transaction.findFirst({
      where: {
        subscriptionId: subscription.id,
        status: TransactionStatus.PLANNED,
      },
      orderBy: { occurrenceDate: 'asc' },
    });
    if (planned?.occurrenceDate) {
      return toUtcDateOnly(planned.occurrenceDate);
    }

    return toUtcDateOnly(subscription.nextRenewalDate);
  }

  private async advanceSubscription(
    tx: PrismaTransaction,
    subscription: {
      id: string;
      nextRenewalDate: Date;
      frequency: SubscriptionFrequency;
      intervalDays: number | null;
      endDate: Date | null;
    },
    occurrenceDate: Date,
  ): Promise<void> {
    if (compareUtcDates(occurrenceDate, subscription.nextRenewalDate) < 0) {
      return;
    }

    const nextRenewalDate = advanceRenewalDate(
      subscription.nextRenewalDate,
      subscription.frequency,
      subscription.intervalDays,
    );
    const pastEnd =
      subscription.endDate !== null && compareUtcDates(nextRenewalDate, subscription.endDate) > 0;

    await tx.subscription.update({
      where: { id: subscription.id },
      data: {
        nextRenewalDate,
        ...(pastEnd ? { isActive: false } : {}),
      },
    });
  }

  private buildOccurrenceTransaction(input: {
    subscription: {
      id: string;
      workspaceId: string;
      categoryId: string | null;
      paidByUserId: string | null;
      name: string;
      amountCents: bigint;
      currency: string;
    };
    accountId: string;
    createdById: string;
    occurrenceDate: Date;
    status: TransactionStatus;
  }) {
    return {
      workspaceId: input.subscription.workspaceId,
      accountId: input.accountId,
      categoryId: input.subscription.categoryId,
      createdById: input.createdById,
      paidByUserId: input.subscription.paidByUserId,
      type: TransactionType.EXPENSE,
      status: input.status,
      amountCents: input.subscription.amountCents,
      currency: input.subscription.currency,
      description: input.subscription.name,
      occurredAt: input.occurrenceDate,
      subscriptionId: input.subscription.id,
      occurrenceDate: input.occurrenceDate,
    };
  }

  private assertFrequencyInterval(
    frequency: SubscriptionFrequency,
    intervalDays: number | null,
  ): void {
    if (frequency === SubscriptionFrequency.CUSTOM && (intervalDays == null || intervalDays < 1)) {
      throw new BadRequestException(
        'intervalDays is required and must be >= 1 when frequency is CUSTOM',
      );
    }
  }

  private assertDateOrder(startDate: Date, nextRenewalDate: Date, endDate: Date | null): void {
    if (compareUtcDates(nextRenewalDate, startDate) < 0) {
      throw new BadRequestException('nextRenewalDate must be on or after startDate');
    }
    if (endDate && compareUtcDates(endDate, startDate) < 0) {
      throw new BadRequestException('endDate must be on or after startDate');
    }
  }

  private async assertRefs(
    workspaceId: string,
    refs: {
      accountId: string | null;
      categoryId: string | null;
      paidByUserId: string | null;
    },
  ): Promise<void> {
    if (refs.accountId) {
      await this.assertAccount(workspaceId, refs.accountId);
    }
    if (refs.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: refs.categoryId, workspaceId },
      });
      if (!category) {
        throw new BadRequestException('categoryId must belong to the workspace');
      }
    }
    if (refs.paidByUserId) {
      const member = await this.prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: { workspaceId, userId: refs.paidByUserId },
        },
      });
      if (!member) {
        throw new BadRequestException('paidByUserId must be a workspace member');
      }
    }
  }

  private async assertAccount(workspaceId: string, accountId: string): Promise<void> {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new BadRequestException('accountId must belong to the workspace');
    }
  }

  private async requireWorkspace(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    return workspace;
  }

  private async requireSubscription(workspaceId: string, subscriptionId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, workspaceId },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    return subscription;
  }

  private isUniqueViolation(error: unknown): boolean {
    return Boolean(
      error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002',
    );
  }
}

type PrismaTransaction = {
  subscription: {
    update: PrismaService['subscription']['update'];
  };
};
