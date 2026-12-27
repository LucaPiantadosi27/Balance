import { centsFromBigInt, type TransactionDto } from '@balance/shared';

export const transactionInclude = {
  account: true,
  transferAccount: true,
  category: true,
  paidBy: true,
  splits: {
    include: { user: true },
    orderBy: { userId: 'asc' as const },
  },
};

type TransactionRecord = {
  id: string;
  workspaceId: string;
  accountId: string;
  transferAccountId: string | null;
  categoryId: string | null;
  createdById: string;
  paidByUserId: string | null;
  type: TransactionDto['type'];
  status: TransactionDto['status'];
  amountCents: bigint;
  currency: string;
  description: string;
  notes: string | null;
  paymentMethod: string | null;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
  account: { id: string; name: string; type: TransactionDto['account']['type'] };
  transferAccount: { id: string; name: string; type: TransactionDto['account']['type'] } | null;
  category: {
    id: string;
    name: string;
    kind: NonNullable<TransactionDto['category']>['kind'];
    icon: string;
    color: string;
  } | null;
  paidBy: { id: string; name: string; email: string } | null;
  splits: Array<{
    id: string;
    transactionId: string;
    userId: string;
    shareType: TransactionDto['splits'][number]['shareType'];
    percentage: { toString(): string } | number | null;
    amountCents: bigint;
    user: { id: string; name: string; email: string };
  }>;
};

export function toTransactionDto(transaction: TransactionRecord): TransactionDto {
  return {
    id: transaction.id,
    workspaceId: transaction.workspaceId,
    accountId: transaction.accountId,
    transferAccountId: transaction.transferAccountId,
    categoryId: transaction.categoryId,
    createdById: transaction.createdById,
    paidByUserId: transaction.paidByUserId,
    type: transaction.type,
    status: transaction.status,
    amountCents: centsFromBigInt(transaction.amountCents),
    currency: transaction.currency,
    description: transaction.description,
    notes: transaction.notes,
    paymentMethod: transaction.paymentMethod,
    occurredAt: transaction.occurredAt.toISOString(),
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString(),
    account: {
      id: transaction.account.id,
      name: transaction.account.name,
      type: transaction.account.type,
    },
    transferAccount: transaction.transferAccount
      ? {
          id: transaction.transferAccount.id,
          name: transaction.transferAccount.name,
          type: transaction.transferAccount.type,
        }
      : null,
    category: transaction.category
      ? {
          id: transaction.category.id,
          name: transaction.category.name,
          kind: transaction.category.kind,
          icon: transaction.category.icon,
          color: transaction.category.color,
        }
      : null,
    paidBy: transaction.paidBy
      ? {
          id: transaction.paidBy.id,
          name: transaction.paidBy.name,
          email: transaction.paidBy.email,
        }
      : null,
    splits: transaction.splits.map((split) => ({
      id: split.id,
      transactionId: split.transactionId,
      userId: split.userId,
      shareType: split.shareType,
      percentage: split.percentage === null ? null : Number(split.percentage),
      amountCents: centsFromBigInt(split.amountCents),
      user: {
        id: split.user.id,
        name: split.user.name,
        email: split.user.email,
      },
    })),
  };
}
