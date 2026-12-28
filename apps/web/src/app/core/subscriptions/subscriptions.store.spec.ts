import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SubscriptionFrequency, TransactionType, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { SubscriptionsStore } from './subscriptions.store';

describe('SubscriptionsStore', () => {
  let store: SubscriptionsStore;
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

  const netflix = {
    id: 'sub-1',
    workspaceId: 'ws-personal',
    name: 'Netflix',
    amountCents: 1299,
    currency: 'EUR',
    frequency: SubscriptionFrequency.MONTHLY,
    intervalDays: null,
    startDate: '2026-01-01T12:00:00.000Z',
    nextRenewalDate: '2026-12-28T12:00:00.000Z',
    endDate: null,
    accountId: 'acc-1',
    categoryId: 'cat-1',
    paidByUserId: null,
    autoCreateTransaction: false,
    remindDaysBefore: 3,
    isActive: true,
    monthlyEquivalentCents: 1299,
    annualEquivalentCents: 15588,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    workspaces = TestBed.inject(WorkspaceStore);
    store = TestBed.inject(SubscriptionsStore);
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

  function flushList(): void {
    httpMock
      .expectOne('/api/v1/workspaces/ws-personal/subscriptions?isActive=true')
      .flush({
        items: [netflix],
        summary: {
          activeCount: 1,
          monthlyTotalCents: 1299,
          annualTotalCents: 15588,
          currency: 'EUR',
        },
      });
  }

  it('loads active subscriptions and summary KPIs', async () => {
    await activate();
    flushList();

    expect(store.items()).toHaveLength(1);
    expect(store.summary().activeCount).toBe(1);
    expect(store.summary().monthlyTotalCents).toBe(1299);
    expect(store.summary().annualTotalCents).toBe(15588);
  });

  it('rejects CUSTOM frequency when intervalDays is below 1', async () => {
    await activate();
    flushList();

    expect(
      store.validatePayload({
        name: 'Palestra',
        amountCents: 4000,
        frequency: SubscriptionFrequency.CUSTOM,
        intervalDays: 0,
        startDate: '2026-12-01T12:00:00.000Z',
      }),
    ).toContain('almeno 1 giorno');

    await expect(
      firstValueFrom(
        store.create({
          name: 'Palestra',
          amountCents: 4000,
          frequency: SubscriptionFrequency.CUSTOM,
          intervalDays: 0,
          startDate: '2026-12-01T12:00:00.000Z',
        }),
      ),
    ).rejects.toThrow(/almeno 1 giorno/);
  });

  it('confirms a renewal in one tap and refreshes the list', async () => {
    await activate();
    flushList();

    const pending = firstValueFrom(store.confirmRenewal('sub-1', { occurrenceDate: netflix.nextRenewalDate }));
    const confirm = httpMock.expectOne('/api/v1/workspaces/ws-personal/subscriptions/sub-1/confirm');
    expect(confirm.request.method).toBe('POST');
    confirm.flush({
      id: 'tx-1',
      workspaceId: 'ws-personal',
      accountId: 'acc-1',
      transferAccountId: null,
      categoryId: 'cat-1',
      createdById: 'user-1',
      paidByUserId: null,
      type: TransactionType.EXPENSE,
      status: 'CONFIRMED',
      amountCents: 1299,
      currency: 'EUR',
      description: 'Netflix',
      notes: null,
      paymentMethod: null,
      occurredAt: netflix.nextRenewalDate,
      createdAt: netflix.nextRenewalDate,
      updatedAt: netflix.nextRenewalDate,
      splits: [],
    });

    flushList();
    const transaction = await pending;
    expect(transaction.amountCents).toBe(1299);
    expect(store.items()[0]?.name).toBe('Netflix');
  });
});
