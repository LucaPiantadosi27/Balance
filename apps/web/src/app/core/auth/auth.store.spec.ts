import { TestBed } from '@angular/core/testing';
import { AuthStore } from './auth.store';

describe('AuthStore', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('starts unknown and becomes authenticated after a session is set', () => {
    const store = TestBed.inject(AuthStore);
    expect(store.status()).toBe('unknown');
    expect(store.isAuthenticated()).toBe(false);

    store.setSession('token-1', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });

    expect(store.accessToken()).toBe('token-1');
    expect(store.user()?.email).toBe('luca@example.com');
    expect(store.isAuthenticated()).toBe(true);
  });

  it('clears session data on logout', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession('token-1', {
      id: 'user-1',
      email: 'luca@example.com',
      name: 'Luca',
      avatarUrl: null,
    });

    store.clear();
    expect(store.accessToken()).toBeNull();
    expect(store.user()).toBeNull();
    expect(store.status()).toBe('anonymous');
    expect(store.isAuthenticated()).toBe(false);
  });
});
