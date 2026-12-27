import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { dashboardPeriodRange } from './dashboard.period';
import { DashboardStore } from './dashboard.store';

describe('DashboardStore', () => {
  let store: DashboardStore;
  let workspaces: WorkspaceStore;
  let httpMock: HttpTestingController;

  const personal = {
    id: 'ws-personal',
    name: 'Personale',
    type: WorkspaceType.PERSONAL,
    currency: 'EUR',
    color: '#0f766e',
    icon: 'home',
    role: WorkspaceRole.OWNER,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    workspaces = TestBed.inject(WorkspaceStore);
    store = TestBed.inject(DashboardStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  async function activate(): Promise<void> {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([personal]);
    await pending;
    TestBed.flushEffects();
  }

  function flushDashboard(incomeCents: number, expenseCents: number): void {
    const range = dashboardPeriodRange(store.period());
    const request = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/dashboard' &&
        req.params.get('from') === range.from &&
        req.params.get('to') === range.to,
    );
    request.flush({
      from: range.from,
      to: range.to,
      currency: 'EUR',
      kpis: {
        totalBalanceCents: 54000,
        incomeCents,
        expenseCents,
        savingsCents: incomeCents - expenseCents,
      },
      cashflowSeries: [
        { period: '2026-12-01', incomeCents, expenseCents, balanceCents: incomeCents - expenseCents },
      ],
      expensesByCategory: [
        {
          categoryId: 'cat-1',
          name: 'Alimentari',
          color: '#CA8A04',
          icon: 'shopping-cart',
          amountCents: expenseCents,
          percentage: 100,
        },
      ],
      recentTransactions: [],
    });
  }

  it('loads KPI values for the default monthly period', async () => {
    await activate();
    flushDashboard(180000, 42000);

    expect(store.kpis()?.incomeCents).toBe(180000);
    expect(store.kpis()?.expenseCents).toBe(42000);
    expect(store.kpis()?.savingsCents).toBe(138000);
    expect(store.kpis()?.totalBalanceCents).toBe(54000);
  });

  it('reloads dashboard data when the period changes', async () => {
    await activate();
    flushDashboard(1000, 400);

    store.setPeriod('last-month');
    expect(store.period()).toBe('last-month');
    flushDashboard(2000, 800);

    expect(store.kpis()?.incomeCents).toBe(2000);
    expect(store.kpis()?.expenseCents).toBe(800);
    expect(store.kpis()?.savingsCents).toBe(1200);
  });
});
