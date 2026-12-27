import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { SharedStore } from './shared.store';

describe('SharedStore', () => {
  let store: SharedStore;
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
    id: 'ws-shared',
    name: 'Casa',
    type: WorkspaceType.SHARED,
    currency: 'EUR',
    color: '#1d4ed8',
    icon: 'users',
    role: WorkspaceRole.MEMBER,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    workspaces = TestBed.inject(WorkspaceStore);
    store = TestBed.inject(SharedStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('does not request balances for a personal workspace', async () => {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([personal]);
    await pending;
    TestBed.flushEffects();

    expect(store.balances().transfers).toEqual([]);
    expect(store.settlements()).toEqual([]);
    httpMock.expectNone('/api/v1/workspaces/ws-personal/balances');
  });

  it('loads simplified balances and settlement history for a shared workspace', async () => {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([shared]);
    await pending;
    TestBed.flushEffects();

    httpMock.expectOne('/api/v1/workspaces/ws-shared/balances').flush({
      currency: 'EUR',
      members: [
        {
          userId: 'luca',
          name: 'Luca',
          paidCents: 4000,
          owedCents: 2000,
          settledOutCents: 0,
          settledInCents: 0,
          netBalanceCents: 2000,
        },
        {
          userId: 'gaia',
          name: 'Gaia',
          paidCents: 0,
          owedCents: 2000,
          settledOutCents: 0,
          settledInCents: 0,
          netBalanceCents: -2000,
        },
      ],
      transfers: [
        {
          fromUserId: 'gaia',
          fromUserName: 'Gaia',
          toUserId: 'luca',
          toUserName: 'Luca',
          amountCents: 2000,
        },
      ],
    });
    httpMock.expectOne('/api/v1/workspaces/ws-shared/settlements').flush([
      {
        id: 'set-1',
        workspaceId: 'ws-shared',
        fromUserId: 'gaia',
        toUserId: 'luca',
        amountCents: 500,
        currency: 'EUR',
        settledAt: '2026-12-10T10:00:00.000Z',
        createdById: 'gaia',
        createdAt: '2026-12-10T10:00:00.000Z',
      },
    ]);

    expect(store.balances().transfers[0]?.amountCents).toBe(2000);
    expect(store.balances().members[1]?.netBalanceCents).toBe(-2000);
    expect(store.settlements()).toHaveLength(1);
  });

  it('posts a settlement and reloads balances', async () => {
    const pending = firstValueFrom(workspaces.load());
    httpMock.expectOne('/api/v1/workspaces').flush([shared]);
    await pending;
    TestBed.flushEffects();
    httpMock.expectOne('/api/v1/workspaces/ws-shared/balances').flush({
      currency: 'EUR',
      members: [],
      transfers: [],
    });
    httpMock.expectOne('/api/v1/workspaces/ws-shared/settlements').flush([]);

    const created = firstValueFrom(
      store.createSettlement({
        fromUserId: 'gaia',
        toUserId: 'luca',
        amountCents: 2000,
      }),
    );
    const post = httpMock.expectOne('/api/v1/workspaces/ws-shared/settlements');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      fromUserId: 'gaia',
      toUserId: 'luca',
      amountCents: 2000,
    });
    post.flush({
      id: 'set-2',
      fromUserId: 'gaia',
      toUserId: 'luca',
      amountCents: 2000,
      currency: 'EUR',
      settledAt: '2026-12-11T10:00:00.000Z',
    });
    await created;

    httpMock.expectOne('/api/v1/workspaces/ws-shared/balances').flush({
      currency: 'EUR',
      members: [],
      transfers: [],
    });
    httpMock.expectOne('/api/v1/workspaces/ws-shared/settlements').flush([]);
    expect(store.settlements()).toEqual([]);
  });
});
