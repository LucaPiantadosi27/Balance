export interface BalanceMemberInput {
  userId: string;
  name: string;
  netBalanceCents: number;
}

export interface SuggestedTransfer {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  amountCents: number;
}

/**
 * Greedy debt simplification: largest debtor pays largest creditor until
 * every non-zero net balance is settled.
 */
export function simplifyDebts(members: BalanceMemberInput[]): SuggestedTransfer[] {
  const debtors = members
    .filter((member) => member.netBalanceCents < 0)
    .map((member) => ({ ...member, remaining: -member.netBalanceCents }))
    .sort(
      (left, right) =>
        right.remaining - left.remaining || left.userId.localeCompare(right.userId),
    );
  const creditors = members
    .filter((member) => member.netBalanceCents > 0)
    .map((member) => ({ ...member, remaining: member.netBalanceCents }))
    .sort(
      (left, right) =>
        right.remaining - left.remaining || left.userId.localeCompare(right.userId),
    );

  const transfers: SuggestedTransfer[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    if (!debtor || !creditor) {
      break;
    }

    const amountCents = Math.min(debtor.remaining, creditor.remaining);
    if (amountCents > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        fromUserName: debtor.name,
        toUserId: creditor.userId,
        toUserName: creditor.name,
        amountCents,
      });
    }

    debtor.remaining -= amountCents;
    creditor.remaining -= amountCents;
    if (debtor.remaining === 0) {
      debtorIndex += 1;
    }
    if (creditor.remaining === 0) {
      creditorIndex += 1;
    }
  }

  return transfers;
}

export function computeAccountBalanceCents(input: {
  initialBalanceCents: number;
  incomeCents: number;
  expenseCents: number;
  outgoingTransferCents: number;
  incomingTransferCents: number;
}): number {
  return (
    input.initialBalanceCents +
    input.incomeCents -
    input.expenseCents -
    input.outgoingTransferCents +
    input.incomingTransferCents
  );
}
