import { Injectable, computed, signal } from '@angular/core';
import { AuthStatus, AuthUser } from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly userSignal = signal<AuthUser | null>(null);
  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly statusSignal = signal<AuthStatus>('unknown');

  readonly user = this.userSignal.asReadonly();
  readonly accessToken = this.accessTokenSignal.asReadonly();
  readonly status = this.statusSignal.asReadonly();
  readonly isAuthenticated = computed(
    () => this.statusSignal() === 'authenticated' && this.userSignal() !== null,
  );

  setSession(accessToken: string, user: AuthUser): void {
    this.accessTokenSignal.set(accessToken);
    this.userSignal.set(user);
    this.statusSignal.set('authenticated');
  }

  setAccessToken(accessToken: string): void {
    this.accessTokenSignal.set(accessToken);
  }

  setUser(user: AuthUser): void {
    this.userSignal.set(user);
    this.statusSignal.set('authenticated');
  }

  markAnonymous(): void {
    this.userSignal.set(null);
    this.accessTokenSignal.set(null);
    this.statusSignal.set('anonymous');
  }

  clear(): void {
    this.markAnonymous();
  }
}
