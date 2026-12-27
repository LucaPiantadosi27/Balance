import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import {
  CreateTransactionRequest,
  TransactionDto,
  TransactionFilters,
  UpdateTransactionRequest,
} from './transaction.models';
import { TransactionsService } from './transactions.service';

const DEFAULT_FILTERS: TransactionFilters = {
  page: 1,
  pageSize: 25,
};

@Injectable({ providedIn: 'root' })
export class TransactionsStore {
  private readonly api = inject(TransactionsService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly itemsSignal = signal<TransactionDto[]>([]);
  private readonly totalSignal = signal(0);
  private readonly filtersSignal = signal<TransactionFilters>({ ...DEFAULT_FILTERS });
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly items = this.itemsSignal.asReadonly();
  readonly total = this.totalSignal.asReadonly();
  readonly filters = this.filtersSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly page = computed(() => this.filtersSignal().page);
  readonly pageSize = computed(() => this.filtersSignal().pageSize);
  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.totalSignal() / this.filtersSignal().pageSize)),
  );

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setFilters(patch: Partial<TransactionFilters>): void {
    this.filtersSignal.update((current) => ({
      ...current,
      ...patch,
      page: patch.page ?? 1,
    }));
    this.load();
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
    this.api.list(workspaceId, this.filtersSignal()).subscribe({
      next: (response) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.itemsSignal.set(response.items);
        this.totalSignal.set(response.total);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare le transazioni.'),
        );
      },
    });
  }

  create(payload: CreateTransactionRequest): Observable<TransactionDto> {
    return this.api.create(this.requireWorkspaceId(), payload).pipe(tap(() => this.load()));
  }

  update(transactionId: string, payload: UpdateTransactionRequest): Observable<TransactionDto> {
    return this.api
      .update(this.requireWorkspaceId(), transactionId, payload)
      .pipe(tap(() => this.load()));
  }

  delete(transactionId: string): Observable<void> {
    return this.api.delete(this.requireWorkspaceId(), transactionId).pipe(tap(() => this.load()));
  }

  reset(): void {
    this.requestSeq += 1;
    this.itemsSignal.set([]);
    this.totalSignal.set(0);
    this.filtersSignal.set({ ...DEFAULT_FILTERS });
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
