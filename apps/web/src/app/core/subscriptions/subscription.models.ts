import { SubscriptionFrequency } from '@balance/shared';
import {
  asRecord,
  readBoolean,
  readCents,
  readNullableString,
  readNumber,
  readString,
} from '../api/workspace-api';

export interface SubscriptionDto {
  id: string;
  workspaceId: string;
  name: string;
  amountCents: number;
  currency: string;
  frequency: SubscriptionFrequency;
  intervalDays: number | null;
  startDate: string;
  nextRenewalDate: string;
  endDate: string | null;
  accountId: string | null;
  categoryId: string | null;
  paidByUserId: string | null;
  autoCreateTransaction: boolean;
  remindDaysBefore: number;
  isActive: boolean;
  monthlyEquivalentCents: number;
  annualEquivalentCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionsSummaryDto {
  activeCount: number;
  monthlyTotalCents: number;
  annualTotalCents: number;
  currency: string;
}

export interface SubscriptionsListDto {
  items: SubscriptionDto[];
  summary: SubscriptionsSummaryDto;
}

export interface CreateSubscriptionRequest {
  name: string;
  amountCents: number;
  currency?: string;
  frequency: SubscriptionFrequency;
  intervalDays?: number | null;
  startDate: string;
  nextRenewalDate?: string;
  endDate?: string | null;
  accountId?: string | null;
  categoryId?: string | null;
  paidByUserId?: string | null;
  autoCreateTransaction?: boolean;
  remindDaysBefore?: number;
  isActive?: boolean;
}

export type UpdateSubscriptionRequest = Partial<CreateSubscriptionRequest>;

export interface ConfirmSubscriptionRequest {
  occurrenceDate?: string;
  accountId?: string;
}

const FREQUENCIES = new Set<string>(Object.values(SubscriptionFrequency));

export function monthlyEquivalentCents(
  amountCents: number,
  frequency: SubscriptionFrequency,
  intervalDays: number | null,
): number {
  switch (frequency) {
    case SubscriptionFrequency.WEEKLY:
      return Math.round((amountCents * 52) / 12);
    case SubscriptionFrequency.QUARTERLY:
      return Math.round(amountCents / 3);
    case SubscriptionFrequency.YEARLY:
      return Math.round(amountCents / 12);
    case SubscriptionFrequency.CUSTOM: {
      const days = intervalDays && intervalDays >= 1 ? intervalDays : 30;
      return Math.round((amountCents * 365) / days / 12);
    }
    default:
      return amountCents;
  }
}

export function annualEquivalentCents(
  amountCents: number,
  frequency: SubscriptionFrequency,
  intervalDays: number | null,
): number {
  return monthlyEquivalentCents(amountCents, frequency, intervalDays) * 12;
}

export function validateSubscriptionInput(input: {
  name: string;
  amountCents: number;
  frequency: SubscriptionFrequency;
  intervalDays?: number | null;
}): string | null {
  if (!input.name.trim()) {
    return 'Inserisci il nome dell’abbonamento.';
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    return 'Inserisci un importo valido.';
  }
  if (input.frequency === SubscriptionFrequency.CUSTOM) {
    const interval = input.intervalDays ?? 0;
    if (!Number.isInteger(interval) || interval < 1) {
      return 'Per la frequenza personalizzata indica un intervallo di almeno 1 giorno.';
    }
  }
  return null;
}

export function normalizeSubscription(payload: unknown): SubscriptionDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const name = readString(record, 'name');
  const frequency = readString(record, 'frequency');
  if (!id || !name || !frequency || !FREQUENCIES.has(frequency)) {
    return null;
  }

  const typedFrequency = frequency as SubscriptionFrequency;
  const amountCents = readCents(record, 'amountCents');
  const intervalDaysValue = record['intervalDays'];
  const intervalDays =
    typeof intervalDaysValue === 'number' && Number.isInteger(intervalDaysValue)
      ? intervalDaysValue
      : null;
  const monthly =
    typeof record['monthlyEquivalentCents'] === 'number'
      ? readCents(record, 'monthlyEquivalentCents')
      : monthlyEquivalentCents(amountCents, typedFrequency, intervalDays);
  const annual =
    typeof record['annualEquivalentCents'] === 'number'
      ? readCents(record, 'annualEquivalentCents')
      : monthly * 12;

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    name,
    amountCents,
    currency: readString(record, 'currency') ?? 'EUR',
    frequency: typedFrequency,
    intervalDays,
    startDate: readString(record, 'startDate') ?? '',
    nextRenewalDate: readString(record, 'nextRenewalDate') ?? '',
    endDate: readNullableString(record, 'endDate'),
    accountId: readNullableString(record, 'accountId'),
    categoryId: readNullableString(record, 'categoryId'),
    paidByUserId: readNullableString(record, 'paidByUserId'),
    autoCreateTransaction: readBoolean(record, 'autoCreateTransaction'),
    remindDaysBefore: readNumber(record, 'remindDaysBefore', 3),
    isActive: readBoolean(record, 'isActive', true),
    monthlyEquivalentCents: monthly,
    annualEquivalentCents: annual,
    createdAt: readString(record, 'createdAt') ?? '',
    updatedAt: readString(record, 'updatedAt') ?? '',
  };
}

export function normalizeSubscriptionsList(
  payload: unknown,
  currency = 'EUR',
): SubscriptionsListDto {
  const record = asRecord(payload);
  const itemsSource = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record['items'])
      ? record['items']
      : [];
  const items = itemsSource
    .map((item) => normalizeSubscription(item))
    .filter((item): item is SubscriptionDto => item !== null);

  const summaryRecord = record ? asRecord(record['summary']) : null;
  const activeItems = items.filter((item) => item.isActive);
  const fallbackMonthly = activeItems.reduce((sum, item) => sum + item.monthlyEquivalentCents, 0);

  return {
    items,
    summary: {
      activeCount: summaryRecord
        ? readNumber(summaryRecord, 'activeCount', activeItems.length)
        : activeItems.length,
      monthlyTotalCents: summaryRecord
        ? readCents(summaryRecord, 'monthlyTotalCents', fallbackMonthly)
        : fallbackMonthly,
      annualTotalCents: summaryRecord
        ? readCents(summaryRecord, 'annualTotalCents', fallbackMonthly * 12)
        : fallbackMonthly * 12,
      currency: summaryRecord ? (readString(summaryRecord, 'currency') ?? currency) : currency,
    },
  };
}
