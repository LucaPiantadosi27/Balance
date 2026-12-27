import { SubscriptionFrequency, TransactionType } from '@balance/shared';
import { averageMonthlyVariableCents, buildForecastPoints } from './forecast-math.js';

describe('forecast math', () => {
  const now = new Date('2026-12-27T12:00:00.000Z');

  it('averages variable confirmed income and expenses over completed months and ignores transfers and subscriptions', () => {
    const transactions = [
      {
        type: TransactionType.INCOME,
        status: 'CONFIRMED',
        amountCents: 300_000,
        occurredAt: new Date('2026-09-10T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.INCOME,
        status: 'CONFIRMED',
        amountCents: 300_000,
        occurredAt: new Date('2026-10-10T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.INCOME,
        status: 'CONFIRMED',
        amountCents: 300_000,
        occurredAt: new Date('2026-11-10T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.EXPENSE,
        status: 'CONFIRMED',
        amountCents: 30_000,
        occurredAt: new Date('2026-09-12T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.EXPENSE,
        status: 'CONFIRMED',
        amountCents: 60_000,
        occurredAt: new Date('2026-10-12T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.EXPENSE,
        status: 'CONFIRMED',
        amountCents: 36_000,
        occurredAt: new Date('2026-11-12T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.EXPENSE,
        status: 'CONFIRMED',
        amountCents: 9_999,
        occurredAt: new Date('2026-11-13T00:00:00.000Z'),
        subscriptionId: 'sub-1',
      },
      {
        type: TransactionType.TRANSFER,
        status: 'CONFIRMED',
        amountCents: 5_000,
        occurredAt: new Date('2026-11-14T00:00:00.000Z'),
        subscriptionId: null,
      },
      {
        type: TransactionType.EXPENSE,
        status: 'CONFIRMED',
        amountCents: 12_000,
        occurredAt: new Date('2026-12-02T00:00:00.000Z'),
        subscriptionId: null,
      },
    ];

    expect(averageMonthlyVariableCents(transactions, TransactionType.INCOME, now)).toBe(300_000);
    expect(averageMonthlyVariableCents(transactions, TransactionType.EXPENSE, now)).toBe(42_000);
  });

  it('projects deterministic monthly points for 3, 6, and 12 months', () => {
    for (const months of [3, 6, 12]) {
      const points = buildForecastPoints({
        months,
        now,
        currentBalanceCents: 250_000,
        avgMonthlyVariableIncomeCents: 180_000,
        avgMonthlyVariableExpenseCents: 42_000,
        plannedTransactions: [
          {
            type: TransactionType.EXPENSE,
            status: 'PLANNED',
            amountCents: 15_000,
            occurredAt: new Date('2026-12-28T00:00:00.000Z'),
            subscriptionId: null,
          },
        ],
        subscriptions: [
          {
            amountCents: 6_500,
            frequency: SubscriptionFrequency.MONTHLY,
            intervalDays: null,
            startDate: new Date('2026-01-05T00:00:00.000Z'),
            nextRenewalDate: new Date('2026-12-28T00:00:00.000Z'),
            endDate: null,
            isActive: true,
          },
        ],
      });

      expect(points).toHaveLength(months);
      expect(points[0]?.month).toBe('2026-12');
      expect(points[0]?.startingBalanceCents).toBe(250_000);
      expect(points[0]?.plannedExpenseCents).toBe(15_000);
      expect(points[0]?.subscriptionsCents).toBe(6_500);
      expect(points[0]?.endingBalanceCents).toBe(250_000 + 180_000 - 15_000 - 6_500 - 42_000);
      expect(points[1]?.startingBalanceCents).toBe(points[0]?.endingBalanceCents);
    }
  });
});
