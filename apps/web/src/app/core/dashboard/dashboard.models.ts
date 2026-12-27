import { asRecord, readCents, readNumber, readString } from '../api/workspace-api';
import { TransactionDto, normalizeTransaction } from '../transactions/transaction.models';

export interface DashboardKpisDto {
  totalBalanceCents: number;
  incomeCents: number;
  expenseCents: number;
  savingsCents: number;
}

export interface CashflowPointDto {
  period: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
}

export interface ExpenseByCategoryDto {
  categoryId: string | null;
  name: string;
  color: string;
  icon: string;
  amountCents: number;
  percentage: number;
}

export interface DashboardDto {
  from: string;
  to: string;
  currency: string;
  kpis: DashboardKpisDto;
  cashflowSeries: CashflowPointDto[];
  expensesByCategory: ExpenseByCategoryDto[];
  recentTransactions: TransactionDto[];
}

export function normalizeDashboard(payload: unknown): DashboardDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const kpisRecord = asRecord(record['kpis']) ?? {};
  const cashflowRaw = Array.isArray(record['cashflowSeries']) ? record['cashflowSeries'] : [];
  const expensesRaw = Array.isArray(record['expensesByCategory'])
    ? record['expensesByCategory']
    : [];
  const recentRaw = Array.isArray(record['recentTransactions'])
    ? record['recentTransactions']
    : [];

  return {
    from: readString(record, 'from') ?? '',
    to: readString(record, 'to') ?? '',
    currency: readString(record, 'currency') ?? 'EUR',
    kpis: {
      totalBalanceCents: readCents(kpisRecord, 'totalBalanceCents'),
      incomeCents: readCents(kpisRecord, 'incomeCents'),
      expenseCents: readCents(kpisRecord, 'expenseCents'),
      savingsCents: readCents(kpisRecord, 'savingsCents'),
    },
    cashflowSeries: cashflowRaw
      .map((item) => {
        const point = asRecord(item);
        if (!point) {
          return null;
        }
        return {
          period: readString(point, 'period') ?? '',
          incomeCents: readCents(point, 'incomeCents'),
          expenseCents: readCents(point, 'expenseCents'),
          balanceCents: readCents(point, 'balanceCents'),
        };
      })
      .filter((item): item is CashflowPointDto => item !== null),
    expensesByCategory: expensesRaw
      .map((item) => {
        const row = asRecord(item);
        if (!row) {
          return null;
        }
        return {
          categoryId: readString(row, 'categoryId'),
          name: readString(row, 'name') ?? 'Senza categoria',
          color: readString(row, 'color') ?? '#64748B',
          icon: readString(row, 'icon') ?? 'ellipsis',
          amountCents: readCents(row, 'amountCents'),
          percentage: readNumber(row, 'percentage'),
        };
      })
      .filter((item): item is ExpenseByCategoryDto => item !== null),
    recentTransactions: recentRaw
      .map((item) => normalizeTransaction(item))
      .filter((item): item is TransactionDto => item !== null),
  };
}
