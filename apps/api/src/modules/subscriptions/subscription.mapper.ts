import {
  annualEquivalentCents,
  centsFromBigInt,
  monthlyEquivalentCents,
  toIsoDateTime,
  type SubscriptionDto,
} from '@balance/shared';

export type SubscriptionRecord = {
  id: string;
  workspaceId: string;
  accountId: string | null;
  categoryId: string | null;
  paidByUserId: string | null;
  name: string;
  amountCents: bigint;
  currency: string;
  frequency: SubscriptionDto['frequency'];
  intervalDays: number | null;
  startDate: Date;
  nextRenewalDate: Date;
  endDate: Date | null;
  autoCreateTransaction: boolean;
  remindDaysBefore: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function toSubscriptionDto(subscription: SubscriptionRecord): SubscriptionDto {
  const amountCents = centsFromBigInt(subscription.amountCents);
  return {
    id: subscription.id,
    workspaceId: subscription.workspaceId,
    accountId: subscription.accountId,
    categoryId: subscription.categoryId,
    paidByUserId: subscription.paidByUserId,
    name: subscription.name,
    amountCents,
    currency: subscription.currency,
    frequency: subscription.frequency,
    intervalDays: subscription.intervalDays,
    startDate: toIsoDateTime(subscription.startDate),
    nextRenewalDate: toIsoDateTime(subscription.nextRenewalDate),
    endDate: subscription.endDate ? toIsoDateTime(subscription.endDate) : null,
    autoCreateTransaction: subscription.autoCreateTransaction,
    remindDaysBefore: subscription.remindDaysBefore,
    isActive: subscription.isActive,
    createdAt: subscription.createdAt.toISOString(),
    updatedAt: subscription.updatedAt.toISOString(),
    monthlyEquivalentCents: monthlyEquivalentCents(
      amountCents,
      subscription.frequency,
      subscription.intervalDays,
    ),
    annualEquivalentCents: annualEquivalentCents(
      amountCents,
      subscription.frequency,
      subscription.intervalDays,
    ),
  };
}
