import { SubscriptionFrequency } from './enums.js';

export const AVERAGE_DAYS_PER_MONTH = 30.4375;
export const AVERAGE_DAYS_PER_YEAR = 365.25;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function toUtcDateOnly(value: Date | string): Date {
  if (typeof value === 'string') {
    if (DATE_ONLY_PATTERN.test(value)) {
      return new Date(`${value}T00:00:00.000Z`);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid date: ${value}`);
    }
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }

  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

export function toIsoDateTime(value: Date | string): string {
  return toUtcDateOnly(value).toISOString();
}

export function utcYearMonth(value: Date | string): string {
  const date = toUtcDateOnly(value);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}`;
}

export function addUtcDays(value: Date | string, days: number): Date {
  const date = toUtcDateOnly(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

export function addUtcMonths(value: Date | string, months: number): Date {
  const current = toUtcDateOnly(value);
  const day = current.getUTCDate();
  const targetMonthIndex = current.getUTCMonth() + months;
  const year = current.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const month = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDay)));
}

export function compareUtcDates(left: Date | string, right: Date | string): number {
  return toUtcDateOnly(left).getTime() - toUtcDateOnly(right).getTime();
}

export function advanceRenewalDate(
  current: Date | string,
  frequency: SubscriptionFrequency,
  intervalDays?: number | null,
): Date {
  switch (frequency) {
    case SubscriptionFrequency.WEEKLY:
      return addUtcDays(current, 7);
    case SubscriptionFrequency.MONTHLY:
      return addUtcMonths(current, 1);
    case SubscriptionFrequency.QUARTERLY:
      return addUtcMonths(current, 3);
    case SubscriptionFrequency.YEARLY:
      return addUtcMonths(current, 12);
    case SubscriptionFrequency.CUSTOM:
      if (!intervalDays || intervalDays < 1) {
        throw new Error('intervalDays must be >= 1 when frequency is CUSTOM');
      }
      return addUtcDays(current, intervalDays);
    default: {
      const exhaustive: never = frequency;
      throw new Error(`Unsupported frequency: ${String(exhaustive)}`);
    }
  }
}

export function monthlyEquivalentCents(
  amountCents: number,
  frequency: SubscriptionFrequency,
  intervalDays?: number | null,
): number {
  switch (frequency) {
    case SubscriptionFrequency.WEEKLY:
      return Math.round((amountCents * 52) / 12);
    case SubscriptionFrequency.MONTHLY:
      return amountCents;
    case SubscriptionFrequency.QUARTERLY:
      return Math.round(amountCents / 3);
    case SubscriptionFrequency.YEARLY:
      return Math.round(amountCents / 12);
    case SubscriptionFrequency.CUSTOM:
      if (!intervalDays || intervalDays < 1) {
        throw new Error('intervalDays must be >= 1 when frequency is CUSTOM');
      }
      return Math.round((amountCents * AVERAGE_DAYS_PER_MONTH) / intervalDays);
    default: {
      const exhaustive: never = frequency;
      throw new Error(`Unsupported frequency: ${String(exhaustive)}`);
    }
  }
}

export function annualEquivalentCents(
  amountCents: number,
  frequency: SubscriptionFrequency,
  intervalDays?: number | null,
): number {
  switch (frequency) {
    case SubscriptionFrequency.WEEKLY:
      return amountCents * 52;
    case SubscriptionFrequency.MONTHLY:
      return amountCents * 12;
    case SubscriptionFrequency.QUARTERLY:
      return amountCents * 4;
    case SubscriptionFrequency.YEARLY:
      return amountCents;
    case SubscriptionFrequency.CUSTOM:
      if (!intervalDays || intervalDays < 1) {
        throw new Error('intervalDays must be >= 1 when frequency is CUSTOM');
      }
      return Math.round((amountCents * AVERAGE_DAYS_PER_YEAR) / intervalDays);
    default: {
      const exhaustive: never = frequency;
      throw new Error(`Unsupported frequency: ${String(exhaustive)}`);
    }
  }
}

export interface ProjectOccurrencesInput {
  nextRenewalDate: Date | string;
  frequency: SubscriptionFrequency;
  intervalDays?: number | null;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  rangeStart: Date | string;
  rangeEnd: Date | string;
}

export function projectOccurrencesInRange(input: ProjectOccurrencesInput): Date[] {
  const occurrences: Date[] = [];
  const rangeStart = toUtcDateOnly(input.rangeStart);
  const rangeEnd = toUtcDateOnly(input.rangeEnd);
  const startLimit = input.startDate ? toUtcDateOnly(input.startDate) : null;
  const endLimit = input.endDate ? toUtcDateOnly(input.endDate) : null;
  let cursor = toUtcDateOnly(input.nextRenewalDate);

  for (let step = 0; step < 1_000; step += 1) {
    if (endLimit && cursor.getTime() > endLimit.getTime()) {
      break;
    }
    if (cursor.getTime() > rangeEnd.getTime()) {
      break;
    }
    if (
      cursor.getTime() >= rangeStart.getTime() &&
      (!startLimit || cursor.getTime() >= startLimit.getTime())
    ) {
      occurrences.push(cursor);
    }
    cursor = advanceRenewalDate(cursor, input.frequency, input.intervalDays);
  }

  return occurrences;
}

export function utcMonthBounds(yearMonth: string): { start: Date; end: Date } {
  const [yearRaw, monthRaw] = yearMonth.split('-');
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  return {
    start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
  };
}

export function utcYearBounds(year: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)),
  };
}

export function addUtcYearMonths(yearMonth: string, months: number): string {
  const [yearRaw, monthRaw] = yearMonth.split('-');
  const date = new Date(Date.UTC(Number(yearRaw), Number(monthRaw) - 1 + months, 1));
  return utcYearMonth(date);
}
