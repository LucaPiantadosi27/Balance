import { SplitShareType, splitEqual } from '@balance/shared';
import { computeSplits } from './split-math';

describe('Quick Add split math', () => {
  const participants = [{ userId: 'luca' }, { userId: 'gaia' }, { userId: 'marco' }];

  it('splits equally and gives remainder cents to the payer', () => {
    const result = computeSplits(1000, SplitShareType.EQUAL, participants, 'gaia');
    expect(result.error).toBeNull();
    expect(result.splits.map((item) => item.amountCents)).toEqual(
      splitEqual(1000, 3, 1).map((item) => item.amountCents),
    );
    expect(result.splits.reduce((sum, item) => sum + item.amountCents, 0)).toBe(1000);
    expect(result.splits[1]?.amountCents).toBe(334);
  });

  it('allocates percentage shares and validates the 100% total', () => {
    const invalid = computeSplits(
      2000,
      SplitShareType.PERCENTAGE,
      [
        { userId: 'luca', percentage: 40 },
        { userId: 'gaia', percentage: 40 },
      ],
      'luca',
    );
    expect(invalid.error).toContain('100');

    const valid = computeSplits(
      2000,
      SplitShareType.PERCENTAGE,
      [
        { userId: 'luca', percentage: 70 },
        { userId: 'gaia', percentage: 30 },
      ],
      'luca',
    );
    expect(valid.error).toBeNull();
    expect(valid.splits.map((item) => item.amountCents)).toEqual([1400, 600]);
  });

  it('accepts exact amounts only when they match the transaction total', () => {
    const mismatch = computeSplits(
      1500,
      SplitShareType.EXACT,
      [
        { userId: 'luca', amountCents: 700 },
        { userId: 'gaia', amountCents: 700 },
      ],
      'luca',
    );
    expect(mismatch.error).toBeTruthy();

    const valid = computeSplits(
      1500,
      SplitShareType.EXACT,
      [
        { userId: 'luca', amountCents: 900 },
        { userId: 'gaia', amountCents: 600 },
      ],
      'luca',
    );
    expect(valid.error).toBeNull();
    expect(valid.allocatedCents).toBe(1500);
  });
});
