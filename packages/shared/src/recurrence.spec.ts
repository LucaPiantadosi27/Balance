import { describe, expect, it } from 'vitest';
import { SubscriptionFrequency } from './enums.js';
import {
  advanceRenewalDate,
  annualEquivalentCents,
  monthlyEquivalentCents,
  projectOccurrencesInRange,
  toUtcDateOnly,
} from './recurrence.js';

describe('subscription recurrence helpers', () => {
  it('normalizes monthly and annual equivalents for every frequency', () => {
    expect(monthlyEquivalentCents(1200, SubscriptionFrequency.WEEKLY)).toBe(5200);
    expect(annualEquivalentCents(1200, SubscriptionFrequency.WEEKLY)).toBe(62_400);

    expect(monthlyEquivalentCents(999, SubscriptionFrequency.MONTHLY)).toBe(999);
    expect(annualEquivalentCents(999, SubscriptionFrequency.MONTHLY)).toBe(11_988);

    expect(monthlyEquivalentCents(3000, SubscriptionFrequency.QUARTERLY)).toBe(1000);
    expect(annualEquivalentCents(3000, SubscriptionFrequency.QUARTERLY)).toBe(12_000);

    expect(monthlyEquivalentCents(1200, SubscriptionFrequency.YEARLY)).toBe(100);
    expect(annualEquivalentCents(1200, SubscriptionFrequency.YEARLY)).toBe(1200);

    expect(monthlyEquivalentCents(1000, SubscriptionFrequency.CUSTOM, 10)).toBe(3044);
    expect(annualEquivalentCents(1000, SubscriptionFrequency.CUSTOM, 10)).toBe(36_525);
  });

  it('advances renewal dates by frequency and clamps month-end overflow', () => {
    expect(advanceRenewalDate('2026-01-31', SubscriptionFrequency.MONTHLY).toISOString()).toBe(
      '2026-02-28T00:00:00.000Z',
    );
    expect(advanceRenewalDate('2026-01-15', SubscriptionFrequency.WEEKLY).toISOString()).toBe(
      '2026-01-22T00:00:00.000Z',
    );
    expect(advanceRenewalDate('2026-01-15', SubscriptionFrequency.QUARTERLY).toISOString()).toBe(
      '2026-04-15T00:00:00.000Z',
    );
    expect(advanceRenewalDate('2026-01-15', SubscriptionFrequency.YEARLY).toISOString()).toBe(
      '2027-01-15T00:00:00.000Z',
    );
    expect(advanceRenewalDate('2026-01-15', SubscriptionFrequency.CUSTOM, 10).toISOString()).toBe(
      '2026-01-25T00:00:00.000Z',
    );
  });

  it('projects occurrences inside a month and respects endDate', () => {
    const occurrences = projectOccurrencesInRange({
      nextRenewalDate: '2026-12-03',
      frequency: SubscriptionFrequency.WEEKLY,
      rangeStart: '2026-12-01',
      rangeEnd: '2026-12-31',
      endDate: '2026-12-20',
    });

    expect(occurrences.map((date) => date.toISOString().slice(0, 10))).toEqual([
      '2026-12-03',
      '2026-12-10',
      '2026-12-17',
    ]);
    expect(toUtcDateOnly('2026-12-03T18:22:00.000Z').toISOString()).toBe('2026-12-03T00:00:00.000Z');
  });
});
