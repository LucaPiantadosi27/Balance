import { describe, expect, it } from 'vitest';
import { computeAccountBalanceCents, simplifyDebts } from './balances.js';

describe('account balance calculation', () => {
  it('applies confirmed income, expense, and incoming/outgoing transfers', () => {
    expect(
      computeAccountBalanceCents({
        initialBalanceCents: 10_000,
        incomeCents: 2_500,
        expenseCents: 1_200,
        outgoingTransferCents: 800,
        incomingTransferCents: 300,
      }),
    ).toBe(10_800);
  });
});

describe('debt simplification', () => {
  it('suggests a minimal transfer from debtor to creditor', () => {
    expect(
      simplifyDebts([
        { userId: 'luca', name: 'Luca', netBalanceCents: 5_000 },
        { userId: 'gaia', name: 'Gaia', netBalanceCents: -5_000 },
      ]),
    ).toEqual([
      {
        fromUserId: 'gaia',
        fromUserName: 'Gaia',
        toUserId: 'luca',
        toUserName: 'Luca',
        amountCents: 5_000,
      },
    ]);
  });

  it('simplifies a three-party cycle into two transfers', () => {
    const transfers = simplifyDebts([
      { userId: 'a', name: 'A', netBalanceCents: 4_000 },
      { userId: 'b', name: 'B', netBalanceCents: -1_000 },
      { userId: 'c', name: 'C', netBalanceCents: -3_000 },
    ]);

    expect(transfers).toHaveLength(2);
    expect(transfers.reduce((sum, transfer) => sum + transfer.amountCents, 0)).toBe(4_000);
    expect(transfers.every((transfer) => transfer.toUserId === 'a')).toBe(true);
  });
});
