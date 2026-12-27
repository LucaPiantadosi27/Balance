import { computeAccountBalanceCents } from '@balance/shared';
import { AccountsService } from './accounts.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('AccountsService balance calculation', () => {
  it('includes confirmed income, expense, and transfers in currentBalanceCents', async () => {
    const prisma = {
      account: {
        findMany: async () => [{ id: 'acc-1', initialBalanceCents: 10_000n }],
      },
      transaction: {
        groupBy: vi
          .fn()
          .mockResolvedValueOnce([
            { accountId: 'acc-1', type: 'INCOME', _sum: { amountCents: 2_500n } },
            { accountId: 'acc-1', type: 'EXPENSE', _sum: { amountCents: 1_200n } },
          ])
          .mockResolvedValueOnce([{ accountId: 'acc-1', _sum: { amountCents: 800n } }])
          .mockResolvedValueOnce([{ transferAccountId: 'acc-1', _sum: { amountCents: 300n } }]),
      },
    } as unknown as PrismaService;

    const service = new AccountsService(prisma);
    const balances = await service.computeBalances('ws-1', ['acc-1']);

    expect(balances.get('acc-1')).toBe(
      computeAccountBalanceCents({
        initialBalanceCents: 10_000,
        incomeCents: 2_500,
        expenseCents: 1_200,
        outgoingTransferCents: 800,
        incomingTransferCents: 300,
      }),
    );
  });
});
