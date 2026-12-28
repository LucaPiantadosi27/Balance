import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { BudgetPeriod } from '@balance/shared';
import { Observable, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { monthStartIso, yearStartIso } from '../money/parse-major-amount';
import { WorkspaceStore } from '../workspaces/workspace.store';
import {
  BudgetStatusDto,
  CreateBudgetRequest,
  UpdateBudgetRequest,
  budgetProgressWidth,
  deriveBudgetStatus,
} from './budget.models';
import { BudgetsService } from './budgets.service';

@Injectable({ providedIn: 'root' })
export class BudgetsStore {
  private readonly api = inject(BudgetsService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly itemsSignal = signal<BudgetStatusDto[]>([]);
  private readonly periodSignal = signal<BudgetPeriod>(BudgetPeriod.MONTHLY);
  private readonly referenceDateSignal = signal(this.defaultReferenceDate(BudgetPeriod.MONTHLY));
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly items = this.itemsSignal.asReadonly();
  readonly period = this.periodSignal.asReadonly();
  readonly referenceDate = this.referenceDateSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setPeriod(period: BudgetPeriod): void {
    if (this.periodSignal() === period) {
      return;
    }
    this.periodSignal.set(period);
    this.referenceDateSignal.set(this.defaultReferenceDate(period));
    this.load();
  }

  setReferenceDate(referenceDate: string): void {
    if (this.referenceDateSignal() === referenceDate) {
      return;
    }
    this.referenceDateSignal.set(referenceDate);
    this.load();
  }

  progressWidth(budget: BudgetStatusDto): number {
    return budgetProgressWidth(budget.percentageUsed);
  }

  statusFor(budget: BudgetStatusDto): BudgetStatusDto['status'] {
    return budget.status || deriveBudgetStatus(budget.percentageUsed, budget.alertThresholds).status;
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
    this.api.list(workspaceId, this.periodSignal(), this.referenceDateSignal()).subscribe({
      next: (items) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.itemsSignal.set(items);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(readApiErrorMessage(error, 'Non è stato possibile caricare i budget.'));
      },
    });
  }

  create(payload: CreateBudgetRequest): Observable<BudgetStatusDto> {
    return this.api.create(this.requireWorkspaceId(), payload).pipe(tap(() => this.load()));
  }

  update(budgetId: string, payload: UpdateBudgetRequest): Observable<BudgetStatusDto> {
    return this.api.update(this.requireWorkspaceId(), budgetId, payload).pipe(tap(() => this.load()));
  }

  delete(budgetId: string): Observable<void> {
    return this.api.delete(this.requireWorkspaceId(), budgetId).pipe(tap(() => this.load()));
  }

  reset(): void {
    this.requestSeq += 1;
    this.itemsSignal.set([]);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
  }

  private defaultReferenceDate(period: BudgetPeriod): string {
    const now = new Date();
    return period === BudgetPeriod.YEARLY
      ? yearStartIso(now.getFullYear())
      : monthStartIso(now.getFullYear(), now.getMonth());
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
