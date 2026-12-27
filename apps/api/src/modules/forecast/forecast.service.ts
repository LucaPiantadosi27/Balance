import { Injectable, NotFoundException } from '@nestjs/common';
import {
  TransactionStatus,
  TransactionType,
  type ForecastQuery,
  type ForecastResponse,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { averageMonthlyVariableCents, buildForecastPoints } from './forecast-math.js';

@Injectable()
export class ForecastService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
  ) {}

  async getForecast(
    workspaceId: string,
    query: ForecastQuery,
    now: Date = new Date(),
  ): Promise<ForecastResponse> {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const months = query.months ?? 6;
    const accounts = await this.prisma.account.findMany({
      where: { workspaceId, isArchived: false },
      select: { id: true },
    });
    const balances = await this.accountsService.computeBalances(
      workspaceId,
      accounts.map((account) => account.id),
    );
    const currentBalanceCents = [...balances.values()].reduce((sum, value) => sum + value, 0);

    const [transactions, subscriptions] = await Promise.all([
      this.prisma.transaction.findMany({
        where: {
          workspaceId,
          type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
          status: { in: [TransactionStatus.CONFIRMED, TransactionStatus.PLANNED] },
        },
        select: {
          type: true,
          status: true,
          amountCents: true,
          occurredAt: true,
          subscriptionId: true,
        },
      }),
      this.prisma.subscription.findMany({
        where: { workspaceId, isActive: true },
      }),
    ]);

    const avgMonthlyVariableIncomeCents = averageMonthlyVariableCents(
      transactions,
      TransactionType.INCOME,
      now,
    );
    const avgMonthlyVariableExpenseCents = averageMonthlyVariableCents(
      transactions,
      TransactionType.EXPENSE,
      now,
    );

    return {
      currency: workspace.currency,
      months,
      currentBalanceCents,
      avgMonthlyVariableIncomeCents,
      avgMonthlyVariableExpenseCents,
      points: buildForecastPoints({
        months,
        now,
        currentBalanceCents,
        avgMonthlyVariableIncomeCents,
        avgMonthlyVariableExpenseCents,
        plannedTransactions: transactions,
        subscriptions,
      }),
    };
  }
}
