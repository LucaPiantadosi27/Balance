export type DashboardPeriod = 'this-month' | 'last-month' | 'last-3-months' | 'this-year';

export const DASHBOARD_PERIOD_LABELS: Record<DashboardPeriod, string> = {
  'this-month': 'Questo mese',
  'last-month': 'Mese scorso',
  'last-3-months': 'Ultimi 3 mesi',
  'this-year': "Quest'anno",
};

export interface DateRangeIso {
  from: string;
  to: string;
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

export function dashboardPeriodRange(period: DashboardPeriod, now = new Date()): DateRangeIso {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  if (period === 'this-month') {
    return {
      from: new Date(Date.UTC(year, month, 1, 0, 0, 0, 0)).toISOString(),
      to: endOfUtcDay(now).toISOString(),
    };
  }

  if (period === 'last-month') {
    const from = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const to = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    return { from: from.toISOString(), to: to.toISOString() };
  }

  if (period === 'last-3-months') {
    const from = new Date(Date.UTC(year, month - 2, 1, 0, 0, 0, 0));
    return { from: from.toISOString(), to: endOfUtcDay(now).toISOString() };
  }

  return {
    from: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)).toISOString(),
    to: endOfUtcDay(now).toISOString(),
  };
}

export function startOfLocalDayIso(date = new Date()): string {
  return startOfUtcDay(date).toISOString();
}
