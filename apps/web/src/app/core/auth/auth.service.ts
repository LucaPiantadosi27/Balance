import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { API_BASE } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  normalizeUser,
  readAccessToken,
} from './auth.models';
import { AuthStore } from './auth.store';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AuthStore);
  private readonly workspaces = inject(WorkspaceStore);
  private readonly router = inject(Router);

  login(payload: LoginRequest): Observable<AuthUser> {
    return this.http
      .post<unknown>(`${API_BASE}/auth/login`, payload, { withCredentials: true })
      .pipe(switchMap((body) => this.completeSession(body)));
  }

  register(payload: RegisterRequest): Observable<AuthUser> {
    return this.http
      .post<unknown>(`${API_BASE}/auth/register`, payload, { withCredentials: true })
      .pipe(switchMap((body) => this.completeSession(body)));
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${API_BASE}/auth/logout`, {}, { withCredentials: true }).pipe(
      catchError(() => of(undefined)),
      tap(() => this.logoutLocal()),
      map(() => undefined),
    );
  }

  refresh(): Observable<string> {
    return this.http.post<unknown>(`${API_BASE}/auth/refresh`, {}, { withCredentials: true }).pipe(
      map((body) => {
        const accessToken = readAccessToken(body);
        if (!accessToken) {
          throw new Error('Refresh response did not include an access token');
        }
        this.store.setAccessToken(accessToken);
        const user = normalizeUser(body);
        if (user) {
          this.store.setUser(user);
        }
        return accessToken;
      }),
    );
  }

  loadMe(): Observable<AuthUser> {
    return this.http.get<unknown>(`${API_BASE}/auth/me`, { withCredentials: true }).pipe(
      map((body) => {
        const user = normalizeUser(body);
        if (!user) {
          throw new Error('Current user response is invalid');
        }
        this.store.setUser(user);
        return user;
      }),
    );
  }

  restoreSession(): Observable<boolean> {
    if (this.store.status() === 'authenticated' && this.store.user()) {
      return of(true);
    }

    return this.refresh().pipe(
      switchMap(() => this.loadMe()),
      switchMap(() =>
        this.workspaces.load().pipe(
          catchError(() => of([])),
          map(() => true),
        ),
      ),
      catchError(() => {
        this.store.markAnonymous();
        this.workspaces.reset();
        return of(false);
      }),
    );
  }

  logoutLocal(): void {
    this.store.clear();
    this.workspaces.reset();
  }

  async logoutAndRedirect(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.logout().subscribe({
        next: () => resolve(),
        error: () => resolve(),
      });
    });
    await this.router.navigate(['/login']);
  }

  private completeSession(body: unknown): Observable<AuthUser> {
    const accessToken = readAccessToken(body);
    const user = normalizeUser(body);
    if (!accessToken) {
      return throwError(() => new Error('Authentication response did not include an access token'));
    }

    if (user) {
      this.store.setSession(accessToken, user);
      return this.loadWorkspacesQuietly().pipe(map(() => user));
    }

    this.store.setAccessToken(accessToken);
    return this.loadMe().pipe(
      tap((loaded) => this.store.setSession(accessToken, loaded)),
      switchMap((loaded) => this.loadWorkspacesQuietly().pipe(map(() => loaded))),
    );
  }

  private loadWorkspacesQuietly(): Observable<unknown> {
    return this.workspaces.load().pipe(catchError(() => of([])));
  }
}
