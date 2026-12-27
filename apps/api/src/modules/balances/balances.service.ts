import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  TransactionStatus,
  TransactionType,
  centsFromBigInt,
  centsToBigInt,
  simplifyDebts,
  type CreateSettlementInput,
  type SettlementDto,
  type WorkspaceBalancesDto,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class BalancesService {
  constructor(private readonly prisma: PrismaService) {}

  async getBalances(workspaceId: string): Promise<WorkspaceBalancesDto> {
    const workspace = await this.requireWorkspace(workspaceId);
    const members = await this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: true },
      orderBy: { joinedAt: 'asc' },
    });

    const totals = new Map(
      members.map((member) => [
        member.userId,
        {
          userId: member.userId,
          name: member.user.name,
          paidCents: 0,
          owedCents: 0,
          settledOutCents: 0,
          settledInCents: 0,
          netBalanceCents: 0,
        },
      ]),
    );

    const expenses = await this.prisma.transaction.findMany({
      where: {
        workspaceId,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        paidByUserId: { not: null },
        splits: { some: {} },
      },
      include: { splits: true },
    });

    for (const expense of expenses) {
      if (!expense.paidByUserId) {
        continue;
      }
      const payer = totals.get(expense.paidByUserId);
      for (const split of expense.splits) {
        const amount = centsFromBigInt(split.amountCents);
        if (payer) {
          payer.paidCents += amount;
        }
        const participant = totals.get(split.userId);
        if (participant) {
          participant.owedCents += amount;
        }
      }
    }

    const settlements = await this.prisma.settlement.findMany({
      where: { workspaceId },
    });
    for (const settlement of settlements) {
      const amount = centsFromBigInt(settlement.amountCents);
      const from = totals.get(settlement.fromUserId);
      const to = totals.get(settlement.toUserId);
      if (from) {
        from.settledOutCents += amount;
      }
      if (to) {
        to.settledInCents += amount;
      }
    }

    const memberBalances = [...totals.values()].map((member) => ({
      ...member,
      netBalanceCents:
        member.paidCents - member.owedCents + member.settledOutCents - member.settledInCents,
    }));

    return {
      currency: workspace.currency,
      members: memberBalances,
      transfers: simplifyDebts(memberBalances),
    };
  }

  async listSettlements(workspaceId: string): Promise<SettlementDto[]> {
    const settlements = await this.prisma.settlement.findMany({
      where: { workspaceId },
      include: { fromUser: true, toUser: true },
      orderBy: { settledAt: 'desc' },
    });
    return settlements.map((settlement) => this.toSettlementDto(settlement));
  }

  async createSettlement(
    workspaceId: string,
    createdById: string,
    input: CreateSettlementInput,
  ): Promise<SettlementDto> {
    if (input.fromUserId === input.toUserId) {
      throw new BadRequestException('fromUserId and toUserId must be different');
    }

    const workspace = await this.requireWorkspace(workspaceId);
    await this.assertMembers(workspaceId, [input.fromUserId, input.toUserId]);

    const settlement = await this.prisma.settlement.create({
      data: {
        workspaceId,
        fromUserId: input.fromUserId,
        toUserId: input.toUserId,
        amountCents: centsToBigInt(input.amountCents),
        currency: input.currency ?? workspace.currency,
        note: input.note ?? null,
        settledAt: input.settledAt ? new Date(input.settledAt) : new Date(),
        createdById,
      },
      include: { fromUser: true, toUser: true },
    });

    return this.toSettlementDto(settlement);
  }

  async removeSettlement(workspaceId: string, settlementId: string): Promise<void> {
    const settlement = await this.prisma.settlement.findFirst({
      where: { id: settlementId, workspaceId },
    });
    if (!settlement) {
      throw new NotFoundException('Settlement not found');
    }
    await this.prisma.settlement.delete({ where: { id: settlementId } });
  }

  private async requireWorkspace(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    return workspace;
  }

  private async assertMembers(workspaceId: string, userIds: string[]) {
    const members = await this.prisma.workspaceMember.findMany({
      where: { workspaceId, userId: { in: userIds } },
      select: { userId: true },
    });
    const found = new Set(members.map((member) => member.userId));
    for (const userId of userIds) {
      if (!found.has(userId)) {
        throw new BadRequestException('fromUserId and toUserId must be workspace members');
      }
    }
  }

  private toSettlementDto(settlement: {
    id: string;
    workspaceId: string;
    fromUserId: string;
    toUserId: string;
    amountCents: bigint;
    currency: string;
    note: string | null;
    settledAt: Date;
    createdById: string;
    createdAt: Date;
    fromUser: { id: string; name: string; email: string };
    toUser: { id: string; name: string; email: string };
  }): SettlementDto {
    return {
      id: settlement.id,
      workspaceId: settlement.workspaceId,
      fromUserId: settlement.fromUserId,
      toUserId: settlement.toUserId,
      amountCents: centsFromBigInt(settlement.amountCents),
      currency: settlement.currency,
      note: settlement.note,
      settledAt: settlement.settledAt.toISOString(),
      createdById: settlement.createdById,
      createdAt: settlement.createdAt.toISOString(),
      fromUser: {
        id: settlement.fromUser.id,
        name: settlement.fromUser.name,
        email: settlement.fromUser.email,
      },
      toUser: {
        id: settlement.toUser.id,
        name: settlement.toUser.name,
        email: settlement.toUser.email,
      },
    };
  }
}
