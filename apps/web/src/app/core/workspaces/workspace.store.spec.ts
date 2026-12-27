import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { ACTIVE_WORKSPACE_STORAGE_KEY } from './workspace.models';
import { WorkspaceStore } from './workspace.store';

describe('WorkspaceStore', () => {
  let store: WorkspaceStore;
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
    store = TestBed.inject(WorkspaceStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('falls back to the personal workspace when nothing is stored', async () => {
    const pending = firstValueFrom(store.load());
    httpMock.expectOne('/api/v1/workspaces').flush([shared, personal]);
    await pending;

    expect(store.activeWorkspaceId()).toBe('ws-personal');
    expect(store.activeWorkspace()?.name).toBe('Personale');
    expect(localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)).toBe('ws-personal');
  });

  it('restores a persisted workspace and bumps version when switching', async () => {
    localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, 'ws-shared');
    const pending = firstValueFrom(store.load());
    httpMock.expectOne('/api/v1/workspaces').flush([personal, shared]);
    await pending;

    expect(store.activeWorkspaceId()).toBe('ws-shared');
    const versionBefore = store.workspaceVersion();

    store.setActiveWorkspace('ws-personal');
    expect(store.activeWorkspaceId()).toBe('ws-personal');
    expect(store.workspaceVersion()).toBe(versionBefore + 1);
    expect(localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)).toBe('ws-personal');
  });
});
