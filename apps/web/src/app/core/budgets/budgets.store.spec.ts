import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BudgetPeriod, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { deriveBudgetStatus } from './budget.models';
import { BudgetsStore } from './budgets.store';

describe('BudgetsStore', () => {
  let store: BudgetsStore;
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
    store = TestBed.inject(BudgetsStore);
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

  function flushBudgets(items: unknown[]): void {
    const request = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/budgets' &&
        req.params.get('period') === store.period() &&
        !!req.params.get('referenceDate'),
    );
    request.flush(items);
  }

  it('loads monthly budgets and exposes status plus threshold progress', async () => {
    await activate();
    flushBudgets([
      {
        id: 'bud-1',
        workspaceId: 'ws-personal',
        categoryId: 'cat-1',
        category: { id: 'cat-1', name: 'Alimentari', icon: 'shopping-cart', color: '#CA8A04' },
        period: BudgetPeriod.MONTHLY,
        amountCents: 40000,
        rollover: false,
        alertThresholds: [50, 80, 100],
        startsAt: store.referenceDate(),
        endsAt: null,
        spentCents: 34000,
        remainingCents: 6000,
        percentageUsed: 85,
        triggeredThreshold: 80,
        status: 'WARNING',
      },
      {
        id: 'bud-2',
        workspaceId: 'ws-personal',
        categoryId: null,
        category: null,
        period: BudgetPeriod.MONTHLY,
        amountCents: 100000,
        rollover: true,
        alertThresholds: [50, 80, 100],
        startsAt: store.referenceDate(),
        spentCents: 120000,
        remainingCents: -20000,
        percentageUsed: 120,
        triggeredThreshold: 100,
        status: 'EXCEEDED',
      },
    ]);

    expect(store.items()).toHaveLength(2);
    expect(store.statusFor(store.items()[0]!)).toBe('WARNING');
    expect(store.statusFor(store.items()[1]!)).toBe('EXCEEDED');
    expect(store.progressWidth(store.items()[0]!)).toBe(85);
    expect(store.progressWidth(store.items()[1]!)).toBe(100);
    expect(store.items()[0]?.alertThresholds).toEqual([50, 80, 100]);
  });

  it('derives OK, WARNING and EXCEEDED from percentage thresholds', () => {
    expect(deriveBudgetStatus(40).status).toBe('OK');
    expect(deriveBudgetStatus(80).status).toBe('WARNING');
    expect(deriveBudgetStatus(100).status).toBe('EXCEEDED');
  });

  it('reloads when switching to the yearly period', async () => {
    await activate();
    flushBudgets([]);

    store.setPeriod(BudgetPeriod.YEARLY);
    expect(store.period()).toBe(BudgetPeriod.YEARLY);
    flushBudgets([
      {
        id: 'bud-year',
        categoryId: null,
        period: BudgetPeriod.YEARLY,
        amountCents: 1200000,
        spentCents: 200000,
        remainingCents: 1000000,
        percentageUsed: 16.7,
        status: 'OK',
        alertThresholds: [50, 80, 100],
      },
    ]);
    expect(store.items()[0]?.period).toBe(BudgetPeriod.YEARLY);
    expect(store.statusFor(store.items()[0]!)).toBe('OK');
  });
});
