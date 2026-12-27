import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AccountType, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { AccountsStore } from './accounts.store';

describe('AccountsStore', () => {
  let store: AccountsStore;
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
  const shared = {
    ...personal,
    id: 'ws-shared',
    name: 'Casa',
    type: WorkspaceType.SHARED,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    workspaces = TestBed.inject(WorkspaceStore);
    store = TestBed.inject(AccountsStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  async function activate(workspace: typeof personal): Promise<void> {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([workspace, shared]);
    await pending;
    TestBed.flushEffects();
  }

  it('loads workspace accounts and sums liquidity from current balances', async () => {
    await activate(personal);
    httpMock.expectOne('/api/v1/workspaces/ws-personal/accounts?includeArchived=false').flush([
      {
        id: 'acc-1',
        workspaceId: 'ws-personal',
        name: 'Conto principale',
        type: AccountType.CHECKING,
        initialBalanceCents: 10000,
        currentBalanceCents: 12550,
        currency: 'EUR',
        isArchived: false,
      },
      {
        id: 'acc-2',
        workspaceId: 'ws-personal',
        name: 'Contanti',
        type: AccountType.CASH,
        initialBalanceCents: 2000,
        currentBalanceCents: 1500,
        currency: 'EUR',
        isArchived: false,
      },
    ]);

    expect(store.accounts()).toHaveLength(2);
    expect(store.totalLiquidityCents()).toBe(14050);
    expect(store.loading()).toBe(false);
  });

  it('resets and reloads when the active workspace changes', async () => {
    await activate(personal);
    httpMock.expectOne('/api/v1/workspaces/ws-personal/accounts?includeArchived=false').flush([
      {
        id: 'acc-1',
        name: 'Personale',
        type: AccountType.CHECKING,
        initialBalanceCents: 1000,
        currentBalanceCents: 1000,
      },
    ]);
    expect(store.accounts()[0]?.name).toBe('Personale');

    workspaces.setActiveWorkspace('ws-shared');
    TestBed.flushEffects();
    expect(store.accounts()).toEqual([]);

    httpMock.expectOne('/api/v1/workspaces/ws-shared/accounts?includeArchived=false').flush([
      {
        id: 'acc-9',
        name: 'Cassa comune',
        type: AccountType.OTHER,
        initialBalanceCents: 5000,
        currentBalanceCents: 4200,
      },
    ]);
    expect(store.accounts()[0]?.name).toBe('Cassa comune');
    expect(store.totalLiquidityCents()).toBe(4200);
  });
});
