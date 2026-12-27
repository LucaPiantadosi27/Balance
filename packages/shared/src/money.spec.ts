import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  addCents,
  allocateByPercentages,
  assertSplitInvariant,
  centsFromBigInt,
  centsToBigInt,
  centsToMajor,
  formatCents,
  majorToCents,
  optionalCentsFromBigInt,
  splitEqual,
  subtractCents,
} from './money.js';

describe('money helpers', () => {
  it('adds and subtracts integer cents', () => {
    expect(addCents(1250, 50)).toBe(1300);
    expect(subtractCents(1250, 50)).toBe(1200);
  });

  it('rejects non-integer amounts', () => {
    expect(() => addCents(10.5, 1)).toThrow(MoneyError);
  });

  it('converts major units without floating-point drift', () => {
    expect(majorToCents('12.34')).toBe(1234);
    expect(majorToCents('0.1')).toBe(10);
    expect(majorToCents(-3.5)).toBe(-350);
    expect(centsToMajor(1234)).toBe('12.34');
    expect(centsToMajor(-5)).toBe('-0.05');
  });

  it('formats cents as currency', () => {
    expect(formatCents(123456, 'EUR', 'it-IT')).toMatch(/1.?234,56/);
  });

  it('splits equally and assigns remainder cents to the payer index', () => {
    expect(splitEqual(100, 3, 0)).toEqual([
      { index: 0, amountCents: 34 },
      { index: 1, amountCents: 33 },
      { index: 2, amountCents: 33 },
    ]);
    expect(splitEqual(100, 3, 2)).toEqual([
      { index: 0, amountCents: 33 },
      { index: 1, amountCents: 33 },
      { index: 2, amountCents: 34 },
    ]);
  });

  it('allocates by percentage and keeps the split invariant', () => {
    const shares = allocateByPercentages(1000, [50, 30, 20], 0);
    expect(shares.reduce((sum, value) => sum + value, 0)).toBe(1000);
    expect(() => assertSplitInvariant(1000, shares)).not.toThrow();
  });

  it('rejects splits that do not add up', () => {
    expect(() => assertSplitInvariant(100, [40, 40])).toThrow(MoneyError);
  });

  it('serializes bigint cents as JSON-safe integers', () => {
    expect(centsFromBigInt(1234n)).toBe(1234);
    expect(centsToBigInt(1234)).toBe(1234n);
    expect(optionalCentsFromBigInt(null)).toBeNull();
    expect(() => centsFromBigInt(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(MoneyError);
    expect(JSON.stringify({ amountCents: centsFromBigInt(9900n) })).toBe('{"amountCents":9900}');
  });
});
