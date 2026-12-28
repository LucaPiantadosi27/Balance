import { BudgetPeriod } from '@balance/shared';
import {
  asRecord,
  readBoolean,
  readCents,
  readIntArray,
  readNullableString,
  readNumber,
  readString,
} from '../api/workspace-api';

export type BudgetHealthStatus = 'OK' | 'WARNING' | 'EXCEEDED';

export interface BudgetCategoryRef {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface BudgetStatusDto {
  id: string;
  workspaceId: string;
  categoryId: string | null;
  category: BudgetCategoryRef | null;
  period: BudgetPeriod;
  amountCents: number;
  rollover: boolean;
  alertThresholds: number[];
  startsAt: string;
  endsAt: string | null;
  spentCents: number;
  remainingCents: number;
  percentageUsed: number;
  triggeredThreshold: number | null;
  status: BudgetHealthStatus;
}

export interface CreateBudgetRequest {
  categoryId?: string | null;
  period: BudgetPeriod;
  amountCents: number;
  rollover?: boolean;
  alertThresholds?: number[];
  startsAt: string;
  endsAt?: string | null;
}

export type UpdateBudgetRequest = Partial<CreateBudgetRequest>;

export const DEFAULT_ALERT_THRESHOLDS = [50, 80, 100];

const PERIODS = new Set<string>(Object.values(BudgetPeriod));
const STATUSES = new Set<string>(['OK', 'WARNING', 'EXCEEDED']);

export function deriveBudgetStatus(
  percentageUsed: number,
  thresholds: number[] = DEFAULT_ALERT_THRESHOLDS,
): { status: BudgetHealthStatus; triggeredThreshold: number | null } {
  const sorted = [...thresholds].sort((left, right) => left - right);
  const exceededAt = sorted[sorted.length - 1] ?? 100;
  if (percentageUsed >= exceededAt) {
    return { status: 'EXCEEDED', triggeredThreshold: exceededAt };
  }
  const warningAt = sorted.length >= 2 ? sorted[sorted.length - 2] : 80;
  if (percentageUsed >= warningAt) {
    return { status: 'WARNING', triggeredThreshold: warningAt };
  }
  const firstHit = [...sorted].reverse().find((threshold) => percentageUsed >= threshold) ?? null;
  return { status: 'OK', triggeredThreshold: firstHit };
}

export function budgetProgressWidth(percentageUsed: number): number {
  if (!Number.isFinite(percentageUsed) || percentageUsed <= 0) {
    return 0;
  }
  return Math.min(100, Math.round(percentageUsed));
}

function normalizeCategoryRef(payload: unknown): BudgetCategoryRef | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const id = readString(record, 'id');
  const name = readString(record, 'name');
  if (!id || !name) {
    return null;
  }
  return {
    id,
    name,
    icon: readString(record, 'icon') ?? 'ellipsis',
    color: readString(record, 'color') ?? '#64748B',
  };
}

export function normalizeBudget(payload: unknown): BudgetStatusDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const period = readString(record, 'period');
  if (!id || !period || !PERIODS.has(period)) {
    return null;
  }

  const amountCents = readCents(record, 'amountCents');
  const spentCents = readCents(record, 'spentCents');
  const remainingCents =
    typeof record['remainingCents'] === 'number'
      ? readCents(record, 'remainingCents')
      : amountCents - spentCents;
  const percentageUsed =
    typeof record['percentageUsed'] === 'number'
      ? readNumber(record, 'percentageUsed')
      : amountCents === 0
        ? 0
        : Math.round((spentCents / amountCents) * 1000) / 10;
  const alertThresholds = readIntArray(record, 'alertThresholds', DEFAULT_ALERT_THRESHOLDS);
  const derived = deriveBudgetStatus(percentageUsed, alertThresholds);
  const statusValue = readString(record, 'status');
  const triggered =
    typeof record['triggeredThreshold'] === 'number'
      ? readNumber(record, 'triggeredThreshold')
      : derived.triggeredThreshold;

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    categoryId: readNullableString(record, 'categoryId'),
    category: normalizeCategoryRef(record['category']),
    period: period as BudgetPeriod,
    amountCents,
    rollover: readBoolean(record, 'rollover'),
    alertThresholds,
    startsAt: readString(record, 'startsAt') ?? '',
    endsAt: readNullableString(record, 'endsAt'),
    spentCents,
    remainingCents,
    percentageUsed,
    triggeredThreshold: triggered,
    status: statusValue && STATUSES.has(statusValue) ? (statusValue as BudgetHealthStatus) : derived.status,
  };
}

export function normalizeBudgetList(payload: unknown): BudgetStatusDto[] {
  const source = Array.isArray(payload)
    ? payload
    : asRecord(payload) && Array.isArray((payload as { items?: unknown }).items)
      ? (payload as { items: unknown[] }).items
      : [];
  return source
    .map((item) => normalizeBudget(item))
    .filter((item): item is BudgetStatusDto => item !== null);
}
