import {
  TransactionStatus,
  TransactionType,
  addCents,
  subtractCents,
} from '@balance/shared';
import { AccountDto } from '../accounts/account.models';
import { CategoryDto } from '../categories/category.models';
import { TransactionDto } from '../transactions/transaction.models';
import {
  CashflowPointDto,
  DashboardDto,
  ExpenseByCategoryDto,
} from './dashboard.models';

export function aggregateDashboardFallback(options: {
  from: string;
  to: string;
  currency: string;
  accounts: AccountDto[];
  categories: CategoryDto[];
  transactions: TransactionDto[];
}): DashboardDto {
  const fromMs = Date.parse(options.from);
  const toMs = Date.parse(options.to);
  const inRange = options.transactions.filter((item) => {
    if (item.status === TransactionStatus.CANCELLED) {
      return false;
    }
    const occurred = Date.parse(item.occurredAt);
    return Number.isFinite(occurred) && occurred >= fromMs && occurred <= toMs;
  });

  let incomeCents = 0;
  let expenseCents = 0;
  for (const item of inRange) {
    if (item.type === TransactionType.INCOME) {
      incomeCents = addCents(incomeCents, item.amountCents);
    } else if (item.type === TransactionType.EXPENSE) {
      expenseCents = addCents(expenseCents, item.amountCents);
    }
  }

  const totalBalanceCents = options.accounts
    .filter((account) => !account.isArchived)
    .reduce((sum, account) => addCents(sum, account.currentBalanceCents), 0);

  const categoryById = new Map(options.categories.map((category) => [category.id, category]));
  const expenseMap = new Map<string, number>();
  for (const item of inRange) {
    if (item.type !== TransactionType.EXPENSE) {
      continue;
    }
    const key = item.categoryId ?? 'uncategorized';
    expenseMap.set(key, addCents(expenseMap.get(key) ?? 0, item.amountCents));
  }

  const expensesByCategory: ExpenseByCategoryDto[] = [...expenseMap.entries()]
    .map(([categoryId, amountCents]) => {
      const category = categoryById.get(categoryId);
      return {
        categoryId: categoryId === 'uncategorized' ? null : categoryId,
        name: category?.name ?? 'Senza categoria',
        color: category?.color ?? '#64748B',
        icon: category?.icon ?? 'ellipsis',
        amountCents,
        percentage: expenseCents === 0 ? 0 : Math.round((amountCents / expenseCents) * 1000) / 10,
      };
    })
    .sort((left, right) => right.amountCents - left.amountCents);

  const seriesMap = new Map<string, CashflowPointDto>();
  for (const item of inRange) {
    const period = item.occurredAt.slice(0, 10);
    const current = seriesMap.get(period) ?? {
      period,
      incomeCents: 0,
      expenseCents: 0,
      balanceCents: 0,
    };
    if (item.type === TransactionType.INCOME) {
      current.incomeCents = addCents(current.incomeCents, item.amountCents);
    } else if (item.type === TransactionType.EXPENSE) {
      current.expenseCents = addCents(current.expenseCents, item.amountCents);
    }
    current.balanceCents = subtractCents(current.incomeCents, current.expenseCents);
    seriesMap.set(period, current);
  }

  const recentTransactions = [...inRange]
    .sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt))
    .slice(0, 8);

  return {
    from: options.from,
    to: options.to,
    currency: options.currency,
    kpis: {
      totalBalanceCents,
      incomeCents,
      expenseCents,
      savingsCents: subtractCents(incomeCents, expenseCents),
    },
    cashflowSeries: [...seriesMap.values()].sort((left, right) =>
      left.period.localeCompare(right.period),
    ),
    expensesByCategory,
    recentTransactions,
  };
}
