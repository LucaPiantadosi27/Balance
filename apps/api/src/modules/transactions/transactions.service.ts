import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MoneyError,
  SplitShareType,
  TransactionStatus,
  TransactionType,
  centsToBigInt,
  computeTransactionSplits,
  type CreateTransactionInput,
  type ListTransactionsQuery,
  type TransactionDto,
  type TransactionListDto,
  type TransactionSplitInput,
  type UpdateTransactionInput,
} from '@balance/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toTransactionDto, transactionInclude } from './transaction.mapper.js';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, query: ListTransactionsQuery): Promise<TransactionListDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const where = this.buildWhere(workspaceId, query);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.findMany({
        where,
        include: transactionInclude,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map((row) => toTransactionDto(row)),
      total,
      page,
      pageSize,
    };
  }

  async getById(workspaceId: string, transactionId: string): Promise<TransactionDto> {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id: transactionId, workspaceId },
      include: transactionInclude,
    });
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }
    return toTransactionDto(transaction);
  }

  async create(
    workspaceId: string,
    userId: string,
    input: CreateTransactionInput,
  ): Promise<TransactionDto> {
    const workspace = await this.requireWorkspace(workspaceId);
    const paidByUserId =
      input.type === TransactionType.EXPENSE
        ? (input.paidByUserId ?? userId)
        : (input.paidByUserId ?? null);

    await this.assertTransactionRefs(workspaceId, {
      type: input.type,
      accountId: input.accountId,
      transferAccountId: input.transferAccountId ?? null,
      categoryId: input.categoryId ?? null,
      paidByUserId,
      splits: input.splits,
    });

    const computedSplits = this.computeSplitsOrThrow(
      input.type,
      input.amountCents,
      paidByUserId,
      input.splits,
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          workspaceId,
          accountId: input.accountId,
          transferAccountId:
            input.type === TransactionType.TRANSFER ? (input.transferAccountId ?? null) : null,
          categoryId: input.type === TransactionType.TRANSFER ? null : (input.categoryId ?? null),
          createdById: userId,
          paidByUserId,
          type: input.type,
          status: input.status ?? TransactionStatus.CONFIRMED,
          amountCents: centsToBigInt(input.amountCents),
          currency: input.currency ?? workspace.currency,
          description: input.description,
          notes: input.notes ?? null,
          paymentMethod: input.paymentMethod ?? null,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
      });

      if (computedSplits.length > 0) {
        await tx.transactionSplit.createMany({
          data: computedSplits.map((split) => ({
            transactionId: transaction.id,
            userId: split.userId,
            shareType: split.shareType,
            percentage: split.percentage,
            amountCents: centsToBigInt(split.amountCents),
          })),
        });
      }

      return tx.transaction.findUniqueOrThrow({
        where: { id: transaction.id },
        include: transactionInclude,
      });
    });

    return toTransactionDto(created);
  }

  async update(
    workspaceId: string,
    transactionId: string,
    userId: string,
    input: UpdateTransactionInput,
  ): Promise<TransactionDto> {
    const existing = await this.prisma.transaction.findFirst({
      where: { id: transactionId, workspaceId },
      include: { splits: true },
    });
    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }

    const nextType = input.type ?? existing.type;
    const nextAmount = input.amountCents ?? Number(existing.amountCents);
    const nextAccountId = input.accountId ?? existing.accountId;
    const nextTransferAccountId =
      input.transferAccountId === undefined
        ? existing.transferAccountId
        : input.transferAccountId;
    const nextCategoryId =
      nextType === TransactionType.TRANSFER
        ? null
        : input.categoryId === undefined
          ? existing.categoryId
          : input.categoryId;
    const nextPaidByUserId =
      input.paidByUserId === undefined
        ? (existing.paidByUserId ?? (nextType === TransactionType.EXPENSE ? userId : null))
        : input.paidByUserId;

    const nextSplitsInput =
      input.splits === undefined
        ? existing.splits.map((split) => ({
            userId: split.userId,
            shareType: split.shareType as TransactionSplitInput['shareType'],
            percentage: split.percentage === null ? undefined : Number(split.percentage),
            amountCents: Number(split.amountCents),
          }))
        : (input.splits ?? []);

    await this.assertTransactionRefs(workspaceId, {
      type: nextType,
      accountId: nextAccountId,
      transferAccountId: nextTransferAccountId,
      categoryId: nextCategoryId,
      paidByUserId: nextPaidByUserId,
      splits: nextSplitsInput,
    });

    if (
      input.splits === undefined &&
      input.amountCents !== undefined &&
      existing.splits.some((split) => split.shareType === SplitShareType.EXACT)
    ) {
      throw new BadRequestException('EXACT splits must be replaced when amountCents changes');
    }

    const computedSplits = this.computeSplitsOrThrow(
      nextType,
      nextAmount,
      nextPaidByUserId,
      nextSplitsInput,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.transaction.update({
        where: { id: transactionId },
        data: {
          type: nextType,
          amountCents: centsToBigInt(nextAmount),
          accountId: nextAccountId,
          transferAccountId:
            nextType === TransactionType.TRANSFER ? nextTransferAccountId : null,
          categoryId: nextCategoryId,
          paidByUserId: nextPaidByUserId,
          status: input.status,
          currency: input.currency,
          description: input.description,
          notes: input.notes === undefined ? undefined : input.notes,
          paymentMethod: input.paymentMethod === undefined ? undefined : input.paymentMethod,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
        },
      });

      await tx.transactionSplit.deleteMany({ where: { transactionId } });
      if (computedSplits.length > 0) {
        await tx.transactionSplit.createMany({
          data: computedSplits.map((split) => ({
            transactionId,
            userId: split.userId,
            shareType: split.shareType,
            percentage: split.percentage,
            amountCents: centsToBigInt(split.amountCents),
          })),
        });
      }

      return tx.transaction.findUniqueOrThrow({
        where: { id: transactionId },
        include: transactionInclude,
      });
    });

    return toTransactionDto(updated);
  }

  async remove(workspaceId: string, transactionId: string): Promise<void> {
    const existing = await this.prisma.transaction.findFirst({
      where: { id: transactionId, workspaceId },
    });
    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }
    await this.prisma.transaction.delete({ where: { id: transactionId } });
  }

  private buildWhere(
    workspaceId: string,
    query: ListTransactionsQuery,
  ): Prisma.TransactionWhereInput {
    const where: Prisma.TransactionWhereInput = { workspaceId };

    if (query.from || query.to) {
      where.occurredAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.accountId) {
      where.OR = [{ accountId: query.accountId }, { transferAccountId: query.accountId }];
    }
    if (query.search) {
      where.AND = [
        {
          OR: [
            { description: { contains: query.search, mode: 'insensitive' } },
            { notes: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    return where;
  }

  private computeSplitsOrThrow(
    type: TransactionType,
    amountCents: number,
    paidByUserId: string | null,
    splits: TransactionSplitInput[] | undefined,
  ) {
    if (!splits || splits.length === 0) {
      return [];
    }
    if (type !== TransactionType.EXPENSE) {
      throw new BadRequestException('Splits are only supported on EXPENSE transactions');
    }
    if (!paidByUserId) {
      throw new BadRequestException('paidByUserId is required when splits are provided');
    }

    try {
      return computeTransactionSplits(amountCents, paidByUserId, splits);
    } catch (error) {
      if (error instanceof MoneyError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  private async assertTransactionRefs(
    workspaceId: string,
    input: {
      type: TransactionType;
      accountId: string;
      transferAccountId: string | null;
      categoryId: string | null;
      paidByUserId: string | null;
      splits?: TransactionSplitInput[];
    },
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: input.accountId, workspaceId },
    });
    if (!account) {
      throw new BadRequestException('accountId must belong to the workspace');
    }

    if (input.type === TransactionType.TRANSFER) {
      if (!input.transferAccountId) {
        throw new BadRequestException('transferAccountId is required for TRANSFER transactions');
      }
      if (input.transferAccountId === input.accountId) {
        throw new BadRequestException('transferAccountId must differ from accountId');
      }
      const transferAccount = await this.prisma.account.findFirst({
        where: { id: input.transferAccountId, workspaceId },
      });
      if (!transferAccount) {
        throw new BadRequestException('transferAccountId must belong to the workspace');
      }
      if (input.splits && input.splits.length > 0) {
        throw new BadRequestException('TRANSFER transactions cannot include splits');
      }
    } else if (input.transferAccountId) {
      throw new BadRequestException('transferAccountId is only valid for TRANSFER transactions');
    }

    if (input.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: input.categoryId, workspaceId },
      });
      if (!category) {
        throw new BadRequestException('categoryId must belong to the workspace');
      }
    }

    const memberIds = new Set(
      (
        await this.prisma.workspaceMember.findMany({
          where: { workspaceId },
          select: { userId: true },
        })
      ).map((member) => member.userId),
    );

    if (input.paidByUserId && !memberIds.has(input.paidByUserId)) {
      throw new BadRequestException('paidByUserId must be a workspace member');
    }

    for (const split of input.splits ?? []) {
      if (!memberIds.has(split.userId)) {
        throw new BadRequestException('Each split userId must be a workspace member');
      }
    }
  }

  private async requireWorkspace(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    return workspace;
  }
}
