import { computeBudgetMetrics } from './budget-status.js';

describe('computeBudgetMetrics', () => {
  it('computes remaining, percentage, threshold, and OK/WARNING/EXCEEDED status', () => {
    expect(
      computeBudgetMetrics({
        amountCents: 10_000,
        spentCents: 4_000,
        alertThresholds: [50, 80, 100],
      }),
    ).toEqual({
      spentCents: 4_000,
      remainingCents: 6_000,
      percentageUsed: 40,
      triggeredThreshold: null,
      status: 'OK',
    });

    expect(
      computeBudgetMetrics({
        amountCents: 10_000,
        spentCents: 5_500,
        alertThresholds: [50, 80, 100],
      }),
    ).toMatchObject({
      percentageUsed: 55,
      triggeredThreshold: 50,
      status: 'WARNING',
    });

    expect(
      computeBudgetMetrics({
        amountCents: 10_000,
        spentCents: 7_250,
        alertThresholds: [50, 80, 100],
      }),
    ).toMatchObject({
      percentageUsed: 72.5,
      triggeredThreshold: 50,
      status: 'WARNING',
    });

    expect(
      computeBudgetMetrics({
        amountCents: 10_000,
        spentCents: 8_000,
        alertThresholds: [50, 80, 100],
      }),
    ).toMatchObject({
      percentageUsed: 80,
      triggeredThreshold: 80,
      status: 'WARNING',
    });

    expect(
      computeBudgetMetrics({
        amountCents: 10_000,
        spentCents: 10_500,
        alertThresholds: [50, 80, 100],
      }),
    ).toMatchObject({
      remainingCents: -500,
      percentageUsed: 105,
      triggeredThreshold: 100,
      status: 'EXCEEDED',
    });
  });
});
