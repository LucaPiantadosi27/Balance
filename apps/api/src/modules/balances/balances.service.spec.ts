import { simplifyDebts } from '@balance/shared';

describe('BalancesService debt simplification', () => {
  it('returns named transfers from debtor to creditor', () => {
    expect(
      simplifyDebts([
        { userId: 'luca', name: 'Luca', netBalanceCents: 5000 },
        { userId: 'gaia', name: 'Gaia', netBalanceCents: -5000 },
      ]),
    ).toEqual([
      {
        fromUserId: 'gaia',
        fromUserName: 'Gaia',
        toUserId: 'luca',
        toUserName: 'Luca',
        amountCents: 5000,
      },
    ]);
  });
});
