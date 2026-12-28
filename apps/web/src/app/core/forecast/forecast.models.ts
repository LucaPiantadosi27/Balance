import { asRecord, readCents, readNumber, readString } from '../api/workspace-api';

export type ForecastHorizon = 3 | 6 | 12;

export interface ForecastPointDto {
  month: string;
  startingBalanceCents: number;
  plannedIncomeCents: number;
  plannedExpenseCents: number;
  subscriptionsCents: number;
  estimatedVariableIncomeCents: number;
  estimatedVariableExpenseCents: number;
  endingBalanceCents: number;
}

export interface ForecastDto {
  currency: string;
  months: ForecastHorizon;
  currentBalanceCents: number;
  avgMonthlyVariableIncomeCents: number;
  avgMonthlyVariableExpenseCents: number;
  points: ForecastPointDto[];
}

export function isForecastHorizon(value: number): value is ForecastHorizon {
  return value === 3 || value === 6 || value === 12;
}

export function normalizeForecastPoint(payload: unknown): ForecastPointDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const month = readString(record, 'month');
  if (!month) {
    return null;
  }
  return {
    month,
    startingBalanceCents: readCents(record, 'startingBalanceCents'),
    plannedIncomeCents: readCents(record, 'plannedIncomeCents'),
    plannedExpenseCents: readCents(record, 'plannedExpenseCents'),
    subscriptionsCents: readCents(record, 'subscriptionsCents'),
    estimatedVariableIncomeCents: readCents(record, 'estimatedVariableIncomeCents'),
    estimatedVariableExpenseCents: readCents(record, 'estimatedVariableExpenseCents'),
    endingBalanceCents: readCents(record, 'endingBalanceCents'),
  };
}

export function normalizeForecast(payload: unknown, fallbackMonths: ForecastHorizon = 3): ForecastDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const monthsValue = readNumber(record, 'months', fallbackMonths);
  const months = isForecastHorizon(monthsValue) ? monthsValue : fallbackMonths;
  const pointsRaw = Array.isArray(record['points']) ? record['points'] : [];

  return {
    currency: readString(record, 'currency') ?? 'EUR',
    months,
    currentBalanceCents: readCents(record, 'currentBalanceCents'),
    avgMonthlyVariableIncomeCents: readCents(record, 'avgMonthlyVariableIncomeCents'),
    avgMonthlyVariableExpenseCents: readCents(record, 'avgMonthlyVariableExpenseCents'),
    points: pointsRaw
      .map((item) => normalizeForecastPoint(item))
      .filter((item): item is ForecastPointDto => item !== null),
  };
}

export function forecastEndingBalanceCents(forecast: ForecastDto | null): number {
  if (!forecast || forecast.points.length === 0) {
    return forecast?.currentBalanceCents ?? 0;
  }
  return forecast.points[forecast.points.length - 1]?.endingBalanceCents ?? forecast.currentBalanceCents;
}
