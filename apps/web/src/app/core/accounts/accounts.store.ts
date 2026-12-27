import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { addCents } from '@balance/shared';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { AccountDto, CreateAccountRequest, UpdateAccountRequest } from './account.models';
import { AccountsService } from './accounts.service';

@Injectable({ providedIn: 'root' })
export class AccountsStore {
  private readonly api = inject(AccountsService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly accountsSignal = signal<AccountDto[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly accounts = this.accountsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  readonly activeAccounts = computed(() =>
    this.accountsSignal().filter((account) => !account.isArchived),
  );

  readonly totalLiquidityCents = computed(() =>
    this.activeAccounts().reduce((sum, account) => addCents(sum, account.currentBalanceCents), 0),
  );

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  load(): void {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      this.reset();
      return;
    }

    const seq = ++this.requestSeq;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.api.list(workspaceId).subscribe({
      next: (accounts) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.accountsSignal.set(accounts);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare i conti.'),
        );
      },
    });
  }

  create(payload: CreateAccountRequest): Observable<AccountDto> {
    const workspaceId = this.requireWorkspaceId();
    return this.api.create(workspaceId, payload).pipe(
      tap((account) => this.accountsSignal.update((current) => [...current, account])),
      catchError((error: unknown) => throwError(() => error)),
    );
  }

  update(accountId: string, payload: UpdateAccountRequest): Observable<AccountDto> {
    const workspaceId = this.requireWorkspaceId();
    return this.api.update(workspaceId, accountId, payload).pipe(
      tap((account) =>
        this.accountsSignal.update((current) =>
          current.map((item) => (item.id === account.id ? account : item)),
        ),
      ),
    );
  }

  archive(accountId: string): Observable<AccountDto> {
    return this.update(accountId, { isArchived: true });
  }

  delete(accountId: string): Observable<void> {
    const workspaceId = this.requireWorkspaceId();
    return this.api.delete(workspaceId, accountId).pipe(
      tap(() =>
        this.accountsSignal.update((current) => current.filter((item) => item.id !== accountId)),
      ),
    );
  }

  reset(): void {
    this.requestSeq += 1;
    this.accountsSignal.set([]);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
  }

  private syncWorkspace(workspaceId: string | null, version: number): void {
    void version;
    if (workspaceId === this.boundWorkspaceId && workspaceId !== null) {
      return;
    }
    this.boundWorkspaceId = workspaceId;
    this.reset();
    if (workspaceId) {
      this.load();
    }
  }

  private requireWorkspaceId(): string {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      throw new Error('No active workspace');
    }
    return workspaceId;
  }
}
