import {
  TransactionType,
  addUtcYearMonths,
  centsFromBigInt,
  projectOccurrencesInRange,
  utcMonthBounds,
  utcYearMonth,
  type ForecastPointDto,
  type SubscriptionFrequency,
} from '@balance/shared';

export interface ForecastTransactionInput {
  type: string;
  status: string;
  amountCents: bigint | number;
  occurredAt: Date;
  subscriptionId: string | null;
}

export interface ForecastSubscriptionInput {
  amountCents: bigint | number;
  frequency: SubscriptionFrequency;
  intervalDays: number | null;
  startDate: Date;
  nextRenewalDate: Date;
  endDate: Date | null;
  isActive: boolean;
}

export function averageMonthlyVariableCents(
  transactions: ForecastTransactionInput[],
  type: typeof TransactionType.INCOME | typeof TransactionType.EXPENSE,
  now: Date,
): number {
  const currentMonthStart = utcMonthBounds(utcYearMonth(now)).start;
  const eligible = transactions.filter(
    (transaction) =>
      transaction.status === 'CONFIRMED' &&
      transaction.type === type &&
      transaction.subscriptionId == null &&
      transaction.occurredAt.getTime() < currentMonthStart.getTime(),
  );

  if (eligible.length === 0) {
    return 0;
  }

  const earliest = eligible.reduce(
    (min, transaction) => (transaction.occurredAt < min ? transaction.occurredAt : min),
    eligible[0]!.occurredAt,
  );
  const lastCompletedMonth = addUtcYearMonths(utcYearMonth(now), -1);
  const earliestMonth = utcYearMonth(earliest);
  const availableMonths = Math.min(3, monthDistance(earliestMonth, lastCompletedMonth) + 1);
  if (availableMonths <= 0) {
    return 0;
  }

  const windowStartMonth = addUtcYearMonths(lastCompletedMonth, -(availableMonths - 1));
  const windowStart = utcMonthBounds(windowStartMonth).start;
  const windowEnd = utcMonthBounds(lastCompletedMonth).end;
  const total = eligible
    .filter(
      (transaction) =>
        transaction.occurredAt.getTime() >= windowStart.getTime() &&
        transaction.occurredAt.getTime() <= windowEnd.getTime(),
    )
    .reduce((sum, transaction) => sum + toCents(transaction.amountCents), 0);

  return Math.round(total / availableMonths);
}

export function buildForecastPoints(input: {
  months: number;
  now: Date;
  currentBalanceCents: number;
  avgMonthlyVariableIncomeCents: number;
  avgMonthlyVariableExpenseCents: number;
  plannedTransactions: ForecastTransactionInput[];
  subscriptions: ForecastSubscriptionInput[];
}): ForecastPointDto[] {
  const points: ForecastPointDto[] = [];
  let startingBalanceCents = input.currentBalanceCents;
  let month = utcYearMonth(input.now);

  for (let index = 0; index < input.months; index += 1) {
    const bounds = utcMonthBounds(month);
    const plannedIncomeCents = sumPlanned(
      input.plannedTransactions,
      TransactionType.INCOME,
      bounds.start,
      bounds.end,
    );
    const plannedExpenseCents = sumPlanned(
      input.plannedTransactions,
      TransactionType.EXPENSE,
      bounds.start,
      bounds.end,
    );
    const subscriptionsCents = input.subscriptions
      .filter((subscription) => subscription.isActive)
      .reduce((sum, subscription) => {
        const occurrences = projectOccurrencesInRange({
          nextRenewalDate: subscription.nextRenewalDate,
          frequency: subscription.frequency,
          intervalDays: subscription.intervalDays,
          startDate: subscription.startDate,
          endDate: subscription.endDate,
          rangeStart: bounds.start,
          rangeEnd: bounds.end,
        });
        return sum + occurrences.length * toCents(subscription.amountCents);
      }, 0);

    const endingBalanceCents =
      startingBalanceCents +
      plannedIncomeCents +
      input.avgMonthlyVariableIncomeCents -
      plannedExpenseCents -
      subscriptionsCents -
      input.avgMonthlyVariableExpenseCents;

    points.push({
      month,
      startingBalanceCents,
      plannedIncomeCents,
      plannedExpenseCents,
      subscriptionsCents,
      estimatedVariableIncomeCents: input.avgMonthlyVariableIncomeCents,
      estimatedVariableExpenseCents: input.avgMonthlyVariableExpenseCents,
      endingBalanceCents,
    });

    startingBalanceCents = endingBalanceCents;
    month = addUtcYearMonths(month, 1);
  }

  return points;
}

function sumPlanned(
  transactions: ForecastTransactionInput[],
  type: string,
  start: Date,
  end: Date,
): number {
  return transactions
    .filter(
      (transaction) =>
        transaction.status === 'PLANNED' &&
        transaction.type === type &&
        transaction.subscriptionId == null &&
        transaction.occurredAt.getTime() >= start.getTime() &&
        transaction.occurredAt.getTime() <= end.getTime(),
    )
    .reduce((sum, transaction) => sum + toCents(transaction.amountCents), 0);
}

function monthDistance(fromYearMonth: string, toYearMonth: string): number {
  const [fromYear, fromMonth] = fromYearMonth.split('-').map(Number);
  const [toYear, toMonth] = toYearMonth.split('-').map(Number);
  return (toYear! - fromYear!) * 12 + (toMonth! - fromMonth!);
}

function toCents(value: bigint | number): number {
  return typeof value === 'bigint' ? centsFromBigInt(value) : value;
}
