import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  TransactionStatus,
  TransactionType,
  centsFromBigInt,
  type DashboardQuery,
  type DashboardSummaryDto,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { toTransactionDto, transactionInclude } from '../transactions/transaction.mapper.js';

const UNCATEGORIZED_NAME = 'Senza categoria';
const UNCATEGORIZED_COLOR = '#64748B';
const UNCATEGORIZED_ICON = 'ellipsis';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
  ) {}

  async getSummary(workspaceId: string, query: DashboardQuery): Promise<DashboardSummaryDto> {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const { from, to } = this.resolveRange(query);
    if (from.getTime() > to.getTime()) {
      throw new BadRequestException('from must be before to');
    }

    const accounts = await this.prisma.account.findMany({
      where: { workspaceId, isArchived: false },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const balances = await this.accountsService.computeBalances(workspaceId, accountIds);
    const totalBalanceCents = [...balances.values()].reduce((sum, value) => sum + value, 0);

    const rangeTransactions = await this.prisma.transaction.findMany({
      where: {
        workspaceId,
        status: TransactionStatus.CONFIRMED,
        occurredAt: { gte: from, lte: to },
      },
      include: { category: true },
    });

    let incomeCents = 0;
    let expenseCents = 0;
    const expensesByCategory = new Map<
      string,
      { categoryId: string | null; name: string; color: string; icon: string; amountCents: number }
    >();

    for (const transaction of rangeTransactions) {
      if (transaction.type === TransactionType.INCOME) {
        incomeCents += centsFromBigInt(transaction.amountCents);
      } else if (transaction.type === TransactionType.EXPENSE) {
        const amount = centsFromBigInt(transaction.amountCents);
        expenseCents += amount;
        const key = transaction.categoryId ?? 'uncategorized';
        const current = expensesByCategory.get(key) ?? {
          categoryId: transaction.categoryId,
          name: transaction.category?.name ?? UNCATEGORIZED_NAME,
          color: transaction.category?.color ?? UNCATEGORIZED_COLOR,
          icon: transaction.category?.icon ?? UNCATEGORIZED_ICON,
          amountCents: 0,
        };
        current.amountCents += amount;
        expensesByCategory.set(key, current);
      }
    }

    const recent = await this.prisma.transaction.findMany({
      where: {
        workspaceId,
        occurredAt: { gte: from, lte: to },
      },
      include: transactionInclude,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: 5,
    });

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      currency: workspace.currency,
      kpis: {
        totalBalanceCents,
        incomeCents,
        expenseCents,
        savingsCents: incomeCents - expenseCents,
      },
      cashflowSeries: await this.buildCashflowSeries(
        workspaceId,
        accountIds,
        from,
        to,
        totalBalanceCents,
      ),
      expensesByCategory: [...expensesByCategory.values()]
        .sort((left, right) => right.amountCents - left.amountCents)
        .map((entry) => ({
          ...entry,
          percentage:
            expenseCents === 0
              ? 0
              : Math.round((entry.amountCents / expenseCents) * 1000) / 10,
        })),
      recentTransactions: recent.map((transaction) => toTransactionDto(transaction)),
    };
  }

  private resolveRange(query: DashboardQuery): { from: Date; to: Date } {
    if (query.from && query.to) {
      return { from: new Date(query.from), to: new Date(query.to) };
    }

    const now = new Date();
    const from = query.from
      ? new Date(query.from)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
    const to = query.to
      ? new Date(query.to)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    return { from, to };
  }

  private async buildCashflowSeries(
    workspaceId: string,
    accountIds: string[],
    from: Date,
    to: Date,
    currentTotalBalanceCents: number,
  ) {
    const days = this.eachUtcDay(from, to);
    const buckets = new Map(
      days.map((period) => [period, { period, incomeCents: 0, expenseCents: 0, deltaCents: 0 }]),
    );

    if (accountIds.length === 0) {
      return days.map((period) => ({
        period,
        incomeCents: 0,
        expenseCents: 0,
        balanceCents: 0,
      }));
    }

    const accountIdSet = new Set(accountIds);
    const confirmed = await this.prisma.transaction.findMany({
      where: {
        workspaceId,
        status: TransactionStatus.CONFIRMED,
        occurredAt: { gte: from },
      },
      select: {
        type: true,
        amountCents: true,
        occurredAt: true,
        accountId: true,
        transferAccountId: true,
      },
    });

    let centsAfterRange = 0;
    for (const transaction of confirmed) {
      const amount = centsFromBigInt(transaction.amountCents);
      const inRange = transaction.occurredAt.getTime() <= to.getTime();
      const period = transaction.occurredAt.toISOString().slice(0, 10);
      const bucket = inRange ? buckets.get(period) : undefined;
      const delta = this.accountDelta(transaction, amount, accountIdSet);

      if (!inRange) {
        centsAfterRange += delta;
        continue;
      }

      if (bucket) {
        if (transaction.type === TransactionType.INCOME && accountIdSet.has(transaction.accountId)) {
          bucket.incomeCents += amount;
        }
        if (transaction.type === TransactionType.EXPENSE && accountIdSet.has(transaction.accountId)) {
          bucket.expenseCents += amount;
        }
        bucket.deltaCents += delta;
      }
    }

    let running = currentTotalBalanceCents - centsAfterRange;
    for (const period of days) {
      running -= buckets.get(period)?.deltaCents ?? 0;
    }

    return days.map((period) => {
      const bucket = buckets.get(period);
      running += bucket?.deltaCents ?? 0;
      return {
        period,
        incomeCents: bucket?.incomeCents ?? 0,
        expenseCents: bucket?.expenseCents ?? 0,
        balanceCents: running,
      };
    });
  }

  private accountDelta(
    transaction: {
      type: string;
      accountId: string;
      transferAccountId: string | null;
    },
    amount: number,
    accountIds: Set<string>,
  ): number {
    if (transaction.type === TransactionType.INCOME) {
      return accountIds.has(transaction.accountId) ? amount : 0;
    }
    if (transaction.type === TransactionType.EXPENSE) {
      return accountIds.has(transaction.accountId) ? -amount : 0;
    }
    if (transaction.type === TransactionType.TRANSFER) {
      let delta = 0;
      if (accountIds.has(transaction.accountId)) {
        delta -= amount;
      }
      if (transaction.transferAccountId && accountIds.has(transaction.transferAccountId)) {
        delta += amount;
      }
      return delta;
    }
    return 0;
  }

  private eachUtcDay(from: Date, to: Date): string[] {
    const days: string[] = [];
    const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
    while (cursor.getTime() <= end.getTime()) {
      days.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return days;
  }
}
