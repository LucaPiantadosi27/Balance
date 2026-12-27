import { SplitShareType } from './enums.js';
import {
  MoneyError,
  allocateByPercentages,
  assertSplitInvariant,
  splitEqual,
} from './money.js';

export interface SplitParticipantInput {
  userId: string;
  shareType: SplitShareType;
  percentage?: number;
  amountCents?: number;
}

export interface ComputedSplit {
  userId: string;
  shareType: SplitShareType;
  percentage: number | null;
  amountCents: number;
}

/**
 * Remainder cents go to the payer when they participate; otherwise to the
 * first participant ordered by `userId`.
 */
export function remainderIndexForSplits(userIds: string[], paidByUserId: string): number {
  if (userIds.length === 0) {
    throw new MoneyError('At least one split participant is required');
  }

  const payerIndex = userIds.findIndex((userId) => userId === paidByUserId);
  if (payerIndex >= 0) {
    return payerIndex;
  }

  let remainderIndex = 0;
  for (let index = 1; index < userIds.length; index += 1) {
    const candidate = userIds[index];
    const current = userIds[remainderIndex];
    if (candidate !== undefined && current !== undefined && candidate < current) {
      remainderIndex = index;
    }
  }
  return remainderIndex;
}

export function computeTransactionSplits(
  amountCents: number,
  paidByUserId: string,
  splits: SplitParticipantInput[],
): ComputedSplit[] {
  if (splits.length === 0) {
    throw new MoneyError('At least one split participant is required');
  }

  const shareType = splits[0]?.shareType;
  if (!shareType || splits.some((split) => split.shareType !== shareType)) {
    throw new MoneyError('All splits must use the same shareType');
  }

  const userIds = splits.map((split) => split.userId);
  if (new Set(userIds).size !== userIds.length) {
    throw new MoneyError('Split userIds must be unique');
  }

  const remainderIndex = remainderIndexForSplits(userIds, paidByUserId);

  if (shareType === SplitShareType.EQUAL) {
    const shares = splitEqual(amountCents, splits.length, remainderIndex);
    return splits.map((split, index) => ({
      userId: split.userId,
      shareType,
      percentage: null,
      amountCents: shares[index]?.amountCents ?? 0,
    }));
  }

  if (shareType === SplitShareType.PERCENTAGE) {
    const percentages = splits.map((split) => {
      if (split.percentage === undefined) {
        throw new MoneyError('percentage is required for PERCENTAGE splits');
      }
      return split.percentage;
    });
    const totalPercentage = percentages.reduce((sum, value) => sum + value, 0);
    if (Math.abs(totalPercentage - 100) > 0.01) {
      throw new MoneyError('Percentages must sum to 100');
    }

    const amounts = allocateByPercentages(amountCents, percentages, remainderIndex);
    return splits.map((split, index) => ({
      userId: split.userId,
      shareType,
      percentage: split.percentage ?? null,
      amountCents: amounts[index] ?? 0,
    }));
  }

  const amounts = splits.map((split) => {
    if (split.amountCents === undefined) {
      throw new MoneyError('amountCents is required for EXACT splits');
    }
    if (split.amountCents < 0) {
      throw new MoneyError('EXACT split amountCents must be greater than or equal to zero');
    }
    return split.amountCents;
  });
  assertSplitInvariant(amountCents, amounts);

  return splits.map((split, index) => ({
    userId: split.userId,
    shareType,
    percentage: split.percentage ?? null,
    amountCents: amounts[index] ?? 0,
  }));
}
