import { Injectable, NotFoundException } from '@nestjs/common';
import {
  TransactionStatus,
  TransactionType,
  centsFromBigInt,
  centsToBigInt,
  computeAccountBalanceCents,
  type AccountDto,
  type CreateAccountInput,
  type UpdateAccountInput,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, includeArchived = false): Promise<AccountDto[]> {
    const accounts = await this.prisma.account.findMany({
      where: {
        workspaceId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: { createdAt: 'asc' },
    });

    const balances = await this.computeBalances(
      workspaceId,
      accounts.map((account) => account.id),
    );

    return accounts.map((account) => this.toDto(account, balances.get(account.id) ?? 0));
  }

  async create(workspaceId: string, input: CreateAccountInput): Promise<AccountDto> {
    const workspace = await this.requireWorkspace(workspaceId);
    const account = await this.prisma.account.create({
      data: {
        workspaceId,
        name: input.name,
        type: input.type,
        initialBalanceCents: centsToBigInt(input.initialBalanceCents ?? 0, 'initialBalanceCents'),
        currency: input.currency ?? workspace.currency,
      },
    });

    return this.toDto(account, centsFromBigInt(account.initialBalanceCents, 'initialBalanceCents'));
  }

  async getById(workspaceId: string, accountId: string): Promise<AccountDto> {
    const account = await this.requireAccount(workspaceId, accountId);
    const balances = await this.computeBalances(workspaceId, [account.id]);
    return this.toDto(account, balances.get(account.id) ?? 0);
  }

  async update(
    workspaceId: string,
    accountId: string,
    input: UpdateAccountInput,
  ): Promise<AccountDto> {
    await this.requireAccount(workspaceId, accountId);
    const account = await this.prisma.account.update({
      where: { id: accountId },
      data: {
        name: input.name,
        type: input.type,
        initialBalanceCents:
          input.initialBalanceCents === undefined
            ? undefined
            : centsToBigInt(input.initialBalanceCents, 'initialBalanceCents'),
        isArchived: input.isArchived,
      },
    });
    const balances = await this.computeBalances(workspaceId, [account.id]);
    return this.toDto(account, balances.get(account.id) ?? 0);
  }

  async remove(workspaceId: string, accountId: string): Promise<void> {
    await this.requireAccount(workspaceId, accountId);

    const [transactionCount, subscriptionCount] = await Promise.all([
      this.prisma.transaction.count({
        where: {
          workspaceId,
          OR: [{ accountId }, { transferAccountId: accountId }],
        },
      }),
      this.prisma.subscription.count({
        where: { workspaceId, accountId },
      }),
    ]);

    if (transactionCount > 0 || subscriptionCount > 0) {
      await this.prisma.account.update({
        where: { id: accountId },
        data: { isArchived: true },
      });
      return;
    }

    await this.prisma.account.delete({ where: { id: accountId } });
  }

  async computeBalances(workspaceId: string, accountIds: string[]): Promise<Map<string, number>> {
    const balances = new Map<string, number>();
    if (accountIds.length === 0) {
      return balances;
    }

    const accounts = await this.prisma.account.findMany({
      where: { workspaceId, id: { in: accountIds } },
      select: { id: true, initialBalanceCents: true },
    });

    for (const account of accounts) {
      balances.set(
        account.id,
        centsFromBigInt(account.initialBalanceCents, 'initialBalanceCents'),
      );
    }

    const [movements, outgoing, incoming] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ['accountId', 'type'],
        where: {
          workspaceId,
          status: TransactionStatus.CONFIRMED,
          type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
          accountId: { in: accountIds },
        },
        _sum: { amountCents: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['accountId'],
        where: {
          workspaceId,
          status: TransactionStatus.CONFIRMED,
          type: TransactionType.TRANSFER,
          accountId: { in: accountIds },
        },
        _sum: { amountCents: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['transferAccountId'],
        where: {
          workspaceId,
          status: TransactionStatus.CONFIRMED,
          type: TransactionType.TRANSFER,
          transferAccountId: { in: accountIds },
        },
        _sum: { amountCents: true },
      }),
    ]);

    const income = new Map<string, number>();
    const expense = new Map<string, number>();
    for (const row of movements) {
      const amount = centsFromBigInt(row._sum.amountCents ?? 0n);
      if (row.type === TransactionType.INCOME) {
        income.set(row.accountId, amount);
      } else {
        expense.set(row.accountId, amount);
      }
    }

    const outgoingMap = new Map(
      outgoing.map((row) => [row.accountId, centsFromBigInt(row._sum.amountCents ?? 0n)]),
    );
    const incomingMap = new Map(
      incoming
        .filter((row) => row.transferAccountId)
        .map((row) => [
          row.transferAccountId as string,
          centsFromBigInt(row._sum.amountCents ?? 0n),
        ]),
    );

    for (const account of accounts) {
      balances.set(
        account.id,
        computeAccountBalanceCents({
          initialBalanceCents: centsFromBigInt(account.initialBalanceCents, 'initialBalanceCents'),
          incomeCents: income.get(account.id) ?? 0,
          expenseCents: expense.get(account.id) ?? 0,
          outgoingTransferCents: outgoingMap.get(account.id) ?? 0,
          incomingTransferCents: incomingMap.get(account.id) ?? 0,
        }),
      );
    }

    return balances;
  }

  private async requireWorkspace(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    return workspace;
  }

  private async requireAccount(workspaceId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    return account;
  }

  private toDto(
    account: {
      id: string;
      workspaceId: string;
      name: string;
      type: AccountDto['type'];
      initialBalanceCents: bigint;
      currency: string;
      isArchived: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    currentBalanceCents: number,
  ): AccountDto {
    return {
      id: account.id,
      workspaceId: account.workspaceId,
      name: account.name,
      type: account.type,
      initialBalanceCents: centsFromBigInt(account.initialBalanceCents, 'initialBalanceCents'),
      currentBalanceCents,
      currency: account.currency,
      isArchived: account.isArchived,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    };
  }
}
