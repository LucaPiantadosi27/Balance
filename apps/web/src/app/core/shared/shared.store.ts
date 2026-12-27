import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { WorkspaceType } from '@balance/shared';
import { Observable, forkJoin, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { BalancesDto, CreateSettlementRequest, SettlementDto } from './shared.models';
import { SharedService } from './shared.service';

const EMPTY_BALANCES: BalancesDto = { currency: 'EUR', members: [], transfers: [] };

@Injectable({ providedIn: 'root' })
export class SharedStore {
  private readonly api = inject(SharedService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly balancesSignal = signal<BalancesDto>(EMPTY_BALANCES);
  private readonly settlementsSignal = signal<SettlementDto[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly balances = this.balancesSignal.asReadonly();
  readonly settlements = this.settlementsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  load(): void {
    const workspace = this.workspaces.activeWorkspace();
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      this.reset();
      return;
    }
    if (workspace && workspace.type !== WorkspaceType.SHARED) {
      this.reset();
      return;
    }

    const seq = ++this.requestSeq;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    forkJoin({
      balances: this.api.getBalances(workspaceId),
      settlements: this.api.listSettlements(workspaceId),
    }).subscribe({
      next: ({ balances, settlements }) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.balancesSignal.set(balances);
        this.settlementsSignal.set(settlements);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare i saldi condivisi.'),
        );
      },
    });
  }

  createSettlement(payload: CreateSettlementRequest): Observable<SettlementDto> {
    const workspaceId = this.requireWorkspaceId();
    return this.api.createSettlement(workspaceId, payload).pipe(tap(() => this.load()));
  }

  deleteSettlement(settlementId: string): Observable<void> {
    const workspaceId = this.requireWorkspaceId();
    return this.api.deleteSettlement(workspaceId, settlementId).pipe(tap(() => this.load()));
  }

  reset(): void {
    this.requestSeq += 1;
    this.balancesSignal.set(EMPTY_BALANCES);
    this.settlementsSignal.set([]);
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
