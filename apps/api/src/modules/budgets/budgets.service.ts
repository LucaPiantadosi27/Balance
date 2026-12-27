import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BudgetPeriod,
  TransactionStatus,
  TransactionType,
  centsFromBigInt,
  centsToBigInt,
  toUtcDateOnly,
  utcMonthBounds,
  utcYearBounds,
  utcYearMonth,
  type BudgetStatusDto,
  type CreateBudgetInput,
  type ListBudgetsQuery,
  type UpdateBudgetInput,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { computeBudgetMetrics } from './budget-status.js';

const DEFAULT_ALERT_THRESHOLDS = [50, 80, 100];

@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, query: ListBudgetsQuery): Promise<BudgetStatusDto[]> {
    const referenceDate = query.referenceDate
      ? parseReferenceDate(query.referenceDate)
      : new Date();
    const budgets = await this.prisma.budget.findMany({
      where: {
        workspaceId,
        ...(query.period ? { period: query.period } : {}),
      },
      include: { category: true },
      orderBy: [{ period: 'asc' }, { createdAt: 'asc' }],
    });

    return Promise.all(budgets.map((budget) => this.toStatusDto(budget, referenceDate)));
  }

  async create(workspaceId: string, input: CreateBudgetInput): Promise<BudgetStatusDto> {
    if (input.amountCents <= 0) {
      throw new BadRequestException('amountCents must be greater than zero');
    }
    await this.assertCategory(workspaceId, input.categoryId ?? null);

    const created = await this.prisma.budget.create({
      data: {
        workspaceId,
        categoryId: input.categoryId ?? null,
        period: input.period,
        amountCents: centsToBigInt(input.amountCents),
        rollover: input.rollover ?? false,
        alertThresholds: input.alertThresholds ?? DEFAULT_ALERT_THRESHOLDS,
        startsAt: input.startsAt ? parseReferenceDate(input.startsAt) : new Date(),
        endsAt: input.endsAt ? parseReferenceDate(input.endsAt) : null,
      },
      include: { category: true },
    });

    return this.toStatusDto(created, new Date());
  }

  async update(
    workspaceId: string,
    budgetId: string,
    input: UpdateBudgetInput,
  ): Promise<BudgetStatusDto> {
    await this.requireBudget(workspaceId, budgetId);
    if (input.amountCents !== undefined && input.amountCents <= 0) {
      throw new BadRequestException('amountCents must be greater than zero');
    }
    if (input.categoryId !== undefined) {
      await this.assertCategory(workspaceId, input.categoryId);
    }

    const updated = await this.prisma.budget.update({
      where: { id: budgetId },
      data: {
        period: input.period,
        amountCents:
          input.amountCents === undefined ? undefined : centsToBigInt(input.amountCents),
        categoryId: input.categoryId === undefined ? undefined : input.categoryId,
        rollover: input.rollover,
        alertThresholds: input.alertThresholds,
        startsAt: input.startsAt ? parseReferenceDate(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined
            ? undefined
            : input.endsAt
              ? parseReferenceDate(input.endsAt)
              : null,
      },
      include: { category: true },
    });

    return this.toStatusDto(updated, new Date());
  }

  async remove(workspaceId: string, budgetId: string): Promise<void> {
    await this.requireBudget(workspaceId, budgetId);
    await this.prisma.budget.delete({ where: { id: budgetId } });
  }

  private async toStatusDto(
    budget: {
      id: string;
      workspaceId: string;
      categoryId: string | null;
      period: BudgetStatusDto['period'];
      amountCents: bigint;
      rollover: boolean;
      alertThresholds: number[];
      startsAt: Date;
      endsAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      category: { id: string; name: string; icon: string; color: string } | null;
    },
    referenceDate: Date,
  ): Promise<BudgetStatusDto> {
    const range = periodRange(budget.period, referenceDate);
    const spent = await this.prisma.transaction.aggregate({
      where: {
        workspaceId: budget.workspaceId,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        occurredAt: { gte: range.start, lte: range.end },
        ...(budget.categoryId ? { categoryId: budget.categoryId } : {}),
      },
      _sum: { amountCents: true },
    });

    const amountCents = centsFromBigInt(budget.amountCents);
    const spentCents = centsFromBigInt(spent._sum.amountCents ?? 0n);
    const metrics = computeBudgetMetrics({
      amountCents,
      spentCents,
      alertThresholds: budget.alertThresholds,
    });

    return {
      id: budget.id,
      workspaceId: budget.workspaceId,
      categoryId: budget.categoryId,
      period: budget.period,
      amountCents,
      rollover: budget.rollover,
      alertThresholds: budget.alertThresholds,
      startsAt: budget.startsAt.toISOString(),
      endsAt: budget.endsAt ? budget.endsAt.toISOString() : null,
      createdAt: budget.createdAt.toISOString(),
      updatedAt: budget.updatedAt.toISOString(),
      category: budget.category
        ? {
            id: budget.category.id,
            name: budget.category.name,
            icon: budget.category.icon,
            color: budget.category.color,
          }
        : null,
      ...metrics,
    };
  }

  private async assertCategory(workspaceId: string, categoryId: string | null): Promise<void> {
    if (!categoryId) {
      return;
    }
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, workspaceId },
    });
    if (!category) {
      throw new BadRequestException('categoryId must belong to the workspace');
    }
  }

  private async requireBudget(workspaceId: string, budgetId: string) {
    const budget = await this.prisma.budget.findFirst({
      where: { id: budgetId, workspaceId },
    });
    if (!budget) {
      throw new NotFoundException('Budget not found');
    }
    return budget;
  }
}

function parseReferenceDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return toUtcDateOnly(value);
  }
  return new Date(value);
}

function periodRange(period: BudgetPeriod, referenceDate: Date): { start: Date; end: Date } {
  if (period === BudgetPeriod.YEARLY) {
    return utcYearBounds(referenceDate.getUTCFullYear());
  }
  return utcMonthBounds(utcYearMonth(referenceDate));
}
