import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { WorkspaceType } from '@balance/shared';

const WORKSPACE_TYPE_PERSONAL = 'PERSONAL' as const satisfies WorkspaceType;
const WORKSPACE_TYPE_SHARED = 'SHARED' as const satisfies WorkspaceType;
import { Observable, catchError, map, tap, throwError } from 'rxjs';
import { API_BASE, unwrapList } from '../api/api';
import {
  ACTIVE_WORKSPACE_STORAGE_KEY,
  CreateSharedWorkspaceRequest,
  Workspace,
  normalizeWorkspace,
} from './workspace.models';

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly http = inject(HttpClient);

  private readonly workspacesSignal = signal<Workspace[]>([]);
  private readonly activeWorkspaceIdSignal = signal<string | null>(this.readStoredId());
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly versionSignal = signal(0);

  readonly workspaces = this.workspacesSignal.asReadonly();
  readonly activeWorkspaceId = this.activeWorkspaceIdSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly workspaceVersion = this.versionSignal.asReadonly();

  readonly activeWorkspace = computed(() => {
    const id = this.activeWorkspaceIdSignal();
    return this.workspacesSignal().find((workspace) => workspace.id === id) ?? null;
  });

  load(): Observable<Workspace[]> {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    return this.http.get<unknown>(`${API_BASE}/workspaces`, { withCredentials: true }).pipe(
      map((body) =>
        unwrapList<unknown>(body)
          .map((item) => normalizeWorkspace(item))
          .filter((item): item is Workspace => item !== null),
      ),
      tap((workspaces) => {
        this.workspacesSignal.set(workspaces);
        this.ensureActiveWorkspace(workspaces);
        this.loadingSignal.set(false);
      }),
      catchError((error: unknown) => {
        this.loadingSignal.set(false);
        this.errorSignal.set('Non è stato possibile caricare gli spazi di lavoro.');
        return throwError(() => error);
      }),
    );
  }

  setActiveWorkspace(workspaceId: string): void {
    const exists = this.workspacesSignal().some((workspace) => workspace.id === workspaceId);
    if (!exists || this.activeWorkspaceIdSignal() === workspaceId) {
      return;
    }
    this.activeWorkspaceIdSignal.set(workspaceId);
    this.persist(workspaceId);
    this.versionSignal.update((value) => value + 1);
  }

  createSharedWorkspace(payload: CreateSharedWorkspaceRequest): Observable<Workspace> {
    return this.http
      .post<unknown>(
        `${API_BASE}/workspaces`,
        {
          name: payload.name,
          type: WORKSPACE_TYPE_SHARED,
          color: payload.color ?? '#0f766e',
          icon: payload.icon ?? 'users',
        },
        { withCredentials: true },
      )
      .pipe(
        map((body) => {
          const workspace = normalizeWorkspace(body);
          if (!workspace) {
            throw new Error('Created workspace response is invalid');
          }
          return workspace;
        }),
        tap((workspace) => {
          this.workspacesSignal.update((current) => [...current, workspace]);
          this.activeWorkspaceIdSignal.set(workspace.id);
          this.persist(workspace.id);
          this.versionSignal.update((value) => value + 1);
        }),
      );
  }

  acceptInvitation(token: string): Observable<Workspace | null> {
    return this.http
      .post<unknown>(`${API_BASE}/workspaces/invitations/${token}/accept`, {}, { withCredentials: true })
      .pipe(
        map((body) => normalizeWorkspace(body)),
        tap((workspace) => {
          if (!workspace) {
            return;
          }
          this.workspacesSignal.update((current) => {
            const without = current.filter((item) => item.id !== workspace.id);
            return [...without, workspace];
          });
          this.activeWorkspaceIdSignal.set(workspace.id);
          this.persist(workspace.id);
          this.versionSignal.update((value) => value + 1);
        }),
      );
  }

  reset(): void {
    this.workspacesSignal.set([]);
    this.activeWorkspaceIdSignal.set(null);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
    this.versionSignal.update((value) => value + 1);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
    }
  }

  private ensureActiveWorkspace(workspaces: Workspace[]): void {
    if (workspaces.length === 0) {
      this.activeWorkspaceIdSignal.set(null);
      return;
    }

    const stored = this.activeWorkspaceIdSignal() ?? this.readStoredId();
    const storedMatch = stored ? workspaces.find((workspace) => workspace.id === stored) : undefined;
    const personal = workspaces.find((workspace) => workspace.type === WORKSPACE_TYPE_PERSONAL);
    const next = storedMatch ?? personal ?? workspaces[0];
    if (!next) {
      return;
    }

    const changed = this.activeWorkspaceIdSignal() !== next.id;
    this.activeWorkspaceIdSignal.set(next.id);
    this.persist(next.id);
    if (changed) {
      this.versionSignal.update((value) => value + 1);
    }
  }

  private persist(workspaceId: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, workspaceId);
    }
  }

  private readStoredId(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  }
}
