import { describe, expect, it } from 'vitest';
import { SplitShareType } from './enums.js';
import { MoneyError } from './money.js';
import { computeTransactionSplits, remainderIndexForSplits } from './splits.js';

const payer = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const third = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('split remainder rules', () => {
  it('assigns remainder cents to the payer when participating', () => {
    expect(remainderIndexForSplits([other, payer, third], payer)).toBe(1);

    const splits = computeTransactionSplits(100, payer, [
      { userId: other, shareType: SplitShareType.EQUAL },
      { userId: payer, shareType: SplitShareType.EQUAL },
      { userId: third, shareType: SplitShareType.EQUAL },
    ]);

    expect(splits.map((split) => split.amountCents)).toEqual([33, 34, 33]);
    expect(splits.reduce((sum, split) => sum + split.amountCents, 0)).toBe(100);
  });

  it('assigns remainder cents to the first participant sorted by userId when the payer is absent', () => {
    expect(remainderIndexForSplits([third, other], payer)).toBe(1);

    const splits = computeTransactionSplits(100, payer, [
      { userId: third, shareType: SplitShareType.EQUAL },
      { userId: other, shareType: SplitShareType.EQUAL },
    ]);

    expect(splits).toEqual([
      { userId: third, shareType: SplitShareType.EQUAL, percentage: null, amountCents: 50 },
      { userId: other, shareType: SplitShareType.EQUAL, percentage: null, amountCents: 50 },
    ]);

    const uneven = computeTransactionSplits(101, payer, [
      { userId: third, shareType: SplitShareType.EQUAL },
      { userId: other, shareType: SplitShareType.EQUAL },
    ]);
    expect(uneven.find((split) => split.userId === other)?.amountCents).toBe(51);
    expect(uneven.find((split) => split.userId === third)?.amountCents).toBe(50);
  });

  it('keeps PERCENTAGE splits within 0.01 of 100 and preserves the amount invariant', () => {
    const splits = computeTransactionSplits(1000, payer, [
      { userId: payer, shareType: SplitShareType.PERCENTAGE, percentage: 33.33 },
      { userId: other, shareType: SplitShareType.PERCENTAGE, percentage: 33.33 },
      { userId: third, shareType: SplitShareType.PERCENTAGE, percentage: 33.34 },
    ]);

    expect(splits.reduce((sum, split) => sum + split.amountCents, 0)).toBe(1000);
    expect(splits[0]?.amountCents).toBeGreaterThanOrEqual(splits[1]?.amountCents ?? 0);
  });

  it('rejects EXACT splits that do not add up', () => {
    expect(() =>
      computeTransactionSplits(100, payer, [
        { userId: payer, shareType: SplitShareType.EXACT, amountCents: 40 },
        { userId: other, shareType: SplitShareType.EXACT, amountCents: 40 },
      ]),
    ).toThrow(MoneyError);
  });
});
