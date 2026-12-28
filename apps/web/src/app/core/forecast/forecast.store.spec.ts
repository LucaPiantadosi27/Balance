import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { ForecastStore } from './forecast.store';

describe('ForecastStore', () => {
  let store: ForecastStore;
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
    store = TestBed.inject(ForecastStore);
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

  function flushForecast(months: 3 | 6 | 12, endingBalanceCents: number): void {
    const request = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/forecast' &&
        req.params.get('months') === String(months),
    );
    request.flush({
      currency: 'EUR',
      months,
      currentBalanceCents: 54000,
      avgMonthlyVariableIncomeCents: 180000,
      avgMonthlyVariableExpenseCents: 90000,
      points: Array.from({ length: months }, (_, index) => ({
        month: `2027-0${(index % 9) + 1}`,
        startingBalanceCents: 54000,
        plannedIncomeCents: 0,
        plannedExpenseCents: 0,
        subscriptionsCents: 1299,
        estimatedVariableIncomeCents: 180000,
        estimatedVariableExpenseCents: 90000,
        endingBalanceCents: index === months - 1 ? endingBalanceCents : 54000,
      })),
    });
  }

  it('loads the default 3-month horizon', async () => {
    await activate();
    flushForecast(3, 72000);

    expect(store.months()).toBe(3);
    expect(store.forecast()?.points).toHaveLength(3);
    expect(store.forecast()?.currentBalanceCents).toBe(54000);
    expect(store.endingBalanceCents()).toBe(72000);
  });

  it('switches between 3, 6 and 12 month horizons', async () => {
    await activate();
    flushForecast(3, 72000);

    store.setMonths(6);
    expect(store.months()).toBe(6);
    flushForecast(6, 81000);
    expect(store.forecast()?.months).toBe(6);
    expect(store.forecast()?.points).toHaveLength(6);
    expect(store.endingBalanceCents()).toBe(81000);

    store.setMonths(12);
    expect(store.months()).toBe(12);
    flushForecast(12, 99000);
    expect(store.forecast()?.months).toBe(12);
    expect(store.forecast()?.points).toHaveLength(12);
    expect(store.endingBalanceCents()).toBe(99000);
  });
});
