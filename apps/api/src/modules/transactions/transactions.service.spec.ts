import { SplitShareType, computeTransactionSplits } from '@balance/shared';

describe('transaction split persistence rules', () => {
  it('assigns EQUAL remainder cents to the payer', () => {
    const splits = computeTransactionSplits(100, 'payer', [
      { userId: 'other', shareType: SplitShareType.EQUAL },
      { userId: 'payer', shareType: SplitShareType.EQUAL },
      { userId: 'third', shareType: SplitShareType.EQUAL },
    ]);

    expect(splits.find((split) => split.userId === 'payer')?.amountCents).toBe(34);
    expect(splits.reduce((sum, split) => sum + split.amountCents, 0)).toBe(100);
  });
});
