import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let store: AuthStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sends credentials and attaches the bearer token for API requests', async () => {
    store.setSession('access-123', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });

    const pending = firstValueFrom(http.get('/api/v1/workspaces'));
    const req = httpMock.expectOne('/api/v1/workspaces');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-123');
    req.flush([]);
    await pending;
  });

  it('does not attempt refresh on login 401 responses', async () => {
    const pending = firstValueFrom(http.post('/api/v1/auth/login', { email: 'a', password: 'b' }));
    const req = httpMock.expectOne('/api/v1/auth/login');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await expect(pending).rejects.toMatchObject({ status: 401 });
    httpMock.expectNone('/api/v1/auth/refresh');
  });

  it('refreshes once and retries the original request after a 401', async () => {
    store.setSession('expired', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });

    const pending = firstValueFrom(http.get('/api/v1/workspaces'));
    const first = httpMock.expectOne('/api/v1/workspaces');
    first.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const refresh = httpMock.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.withCredentials).toBe(true);
    refresh.flush({ accessToken: 'fresh-token' });

    const retry = httpMock.expectOne('/api/v1/workspaces');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer fresh-token');
    retry.flush([{ id: 'ws-1' }]);

    await expect(pending).resolves.toEqual([{ id: 'ws-1' }]);
    expect(store.accessToken()).toBe('fresh-token');
  });

  it('queues concurrent 401s behind a single refresh', async () => {
    store.setSession('expired', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });

    const firstPending = firstValueFrom(http.get('/api/v1/accounts'));
    const secondPending = firstValueFrom(http.get('/api/v1/transactions'));

    httpMock
      .expectOne('/api/v1/accounts')
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne('/api/v1/transactions')
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const refreshCalls = httpMock.match('/api/v1/auth/refresh');
    expect(refreshCalls.length).toBe(1);
    refreshCalls[0]?.flush({ accessToken: 'queued-token' });

    httpMock.expectOne('/api/v1/accounts').flush([]);
    httpMock.expectOne('/api/v1/transactions').flush([]);

    await expect(firstPending).resolves.toEqual([]);
    await expect(secondPending).resolves.toEqual([]);
  });
});
