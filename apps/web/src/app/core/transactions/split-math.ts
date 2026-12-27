import {
  MoneyError,
  SplitShareType,
  allocateByPercentages,
  assertSplitInvariant,
  splitEqual,
} from '@balance/shared';
import { TransactionSplitInput } from './transaction.models';

export interface SplitParticipantInput {
  userId: string;
  percentage?: number;
  amountCents?: number;
}

export interface SplitComputation {
  splits: TransactionSplitInput[];
  error: string | null;
  allocatedCents: number;
}

export function remainderIndexForPayer(participantIds: string[], paidByUserId: string | null): number {
  if (!paidByUserId) {
    return 0;
  }
  const index = participantIds.indexOf(paidByUserId);
  return index >= 0 ? index : 0;
}

export function computeSplits(
  amountCents: number,
  shareType: SplitShareType,
  participants: SplitParticipantInput[],
  paidByUserId: string | null,
): SplitComputation {
  if (participants.length === 0) {
    return { splits: [], error: 'Seleziona almeno un partecipante.', allocatedCents: 0 };
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return { splits: [], error: 'Inserisci un importo valido prima di dividere.', allocatedCents: 0 };
  }

  const participantIds = participants.map((item) => item.userId);
  const remainderIndex = remainderIndexForPayer(participantIds, paidByUserId);

  try {
    if (shareType === SplitShareType.EQUAL) {
      const shares = splitEqual(amountCents, participants.length, remainderIndex);
      const splits = participants.map((participant, index) => ({
        userId: participant.userId,
        shareType,
        amountCents: shares[index]?.amountCents ?? 0,
      }));
      assertSplitInvariant(
        amountCents,
        splits.map((item) => item.amountCents),
      );
      return { splits, error: null, allocatedCents: amountCents };
    }

    if (shareType === SplitShareType.PERCENTAGE) {
      const percentages = participants.map((item) => item.percentage ?? 0);
      const total = percentages.reduce((sum, value) => sum + value, 0);
      if (Math.abs(total - 100) > 0.001) {
        return {
          splits: [],
          error: `Le percentuali devono sommare 100 (ora ${total}).`,
          allocatedCents: 0,
        };
      }
      const amounts = allocateByPercentages(amountCents, percentages, remainderIndex);
      const splits = participants.map((participant, index) => ({
        userId: participant.userId,
        shareType,
        percentage: participant.percentage ?? 0,
        amountCents: amounts[index] ?? 0,
      }));
      assertSplitInvariant(
        amountCents,
        splits.map((item) => item.amountCents),
      );
      return { splits, error: null, allocatedCents: amountCents };
    }

    const splits = participants.map((participant) => ({
      userId: participant.userId,
      shareType: SplitShareType.EXACT,
      amountCents: participant.amountCents ?? 0,
    }));
    const allocatedCents = splits.reduce((sum, item) => sum + item.amountCents, 0);
    assertSplitInvariant(
      amountCents,
      splits.map((item) => item.amountCents),
    );
    return { splits, error: null, allocatedCents };
  } catch (error) {
    const allocatedCents = participants.reduce((sum, item) => sum + (item.amountCents ?? 0), 0);
    const message =
      error instanceof MoneyError
        ? error.message
        : 'La divisione della spesa non è valida.';
    return { splits: [], error: message, allocatedCents };
  }
}
