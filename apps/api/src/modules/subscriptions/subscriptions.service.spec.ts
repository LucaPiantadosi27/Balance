import {
  SubscriptionFrequency,
  annualEquivalentCents,
  monthlyEquivalentCents,
} from '@balance/shared';
import { toSubscriptionDto } from './subscription.mapper.js';

describe('subscription normalization', () => {
  it('exposes monthly and annual equivalent cents on SubscriptionDto', () => {
    const dto = toSubscriptionDto({
      id: 'sub-1',
      workspaceId: 'ws-1',
      accountId: 'acc-1',
      categoryId: null,
      paidByUserId: null,
      name: 'Weekly box',
      amountCents: 1200n,
      currency: 'EUR',
      frequency: SubscriptionFrequency.WEEKLY,
      intervalDays: null,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      nextRenewalDate: new Date('2026-01-08T00:00:00.000Z'),
      endDate: null,
      autoCreateTransaction: false,
      remindDaysBefore: 3,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    expect(dto.amountCents).toBe(1200);
    expect(dto.monthlyEquivalentCents).toBe(monthlyEquivalentCents(1200, SubscriptionFrequency.WEEKLY));
    expect(dto.annualEquivalentCents).toBe(annualEquivalentCents(1200, SubscriptionFrequency.WEEKLY));
    expect(dto.nextRenewalDate).toBe('2026-01-08T00:00:00.000Z');
  });
});
