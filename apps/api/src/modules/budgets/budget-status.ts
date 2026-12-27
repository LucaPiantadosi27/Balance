import type { BudgetHealthStatus } from '@balance/shared';

export function computeBudgetMetrics(input: {
  amountCents: number;
  spentCents: number;
  alertThresholds: number[];
}): {
  spentCents: number;
  remainingCents: number;
  percentageUsed: number;
  triggeredThreshold: number | null;
  status: BudgetHealthStatus;
} {
  const remainingCents = input.amountCents - input.spentCents;
  const percentageUsed =
    input.amountCents === 0
      ? 0
      : Math.round((input.spentCents / input.amountCents) * 1000) / 10;
  const triggeredThreshold =
    [...input.alertThresholds]
      .filter((threshold) => percentageUsed >= threshold)
      .sort((left, right) => right - left)[0] ?? null;

  let status: BudgetHealthStatus = 'OK';
  if (percentageUsed >= 100) {
    status = 'EXCEEDED';
  } else if (
    percentageUsed >= 80 ||
    (triggeredThreshold !== null && triggeredThreshold < 100)
  ) {
    status = 'WARNING';
  }

  return {
    spentCents: input.spentCents,
    remainingCents,
    percentageUsed,
    triggeredThreshold,
    status,
  };
}
