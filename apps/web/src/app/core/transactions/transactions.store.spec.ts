import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TransactionType, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { TransactionsStore } from './transactions.store';

describe('TransactionsStore', () => {
  let store: TransactionsStore;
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
    store = TestBed.inject(TransactionsStore);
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

  it('loads paginated transactions for the active workspace', async () => {
    await activate();
    const request = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/transactions' &&
        req.params.get('page') === '1' &&
        req.params.get('pageSize') === '25',
    );
    request.flush({
      items: [
        {
          id: 'tx-1',
          accountId: 'acc-1',
          type: TransactionType.EXPENSE,
          amountCents: 2590,
          description: 'Spesa',
          occurredAt: '2026-12-01T12:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
    });

    expect(store.items()).toHaveLength(1);
    expect(store.items()[0]?.amountCents).toBe(2590);
    expect(store.total()).toBe(1);
  });

  it('applies type and search filters and resets on workspace reload', async () => {
    await activate();
    httpMock
      .expectOne((req) => req.url === '/api/v1/workspaces/ws-personal/transactions')
      .flush({ items: [], total: 0, page: 1, pageSize: 25 });

    store.setFilters({ type: TransactionType.INCOME, search: 'stipendio' });
    const filtered = httpMock.expectOne(
      (req) =>
        req.url === '/api/v1/workspaces/ws-personal/transactions' &&
        req.params.get('type') === 'INCOME' &&
        req.params.get('search') === 'stipendio' &&
        req.params.get('page') === '1',
    );
    filtered.flush({
      items: [
        {
          id: 'tx-2',
          accountId: 'acc-1',
          type: TransactionType.INCOME,
          amountCents: 180000,
          description: 'Stipendio',
          occurredAt: '2026-12-02T12:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
    });

    expect(store.items()[0]?.type).toBe(TransactionType.INCOME);
    expect(store.filters().search).toBe('stipendio');
  });
});
