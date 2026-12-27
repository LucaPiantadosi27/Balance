import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { TransactionDto } from '../transactions/transaction.models';
import { WorkspaceStore } from '../workspaces/workspace.store';
import {
  ConfirmSubscriptionRequest,
  CreateSubscriptionRequest,
  SubscriptionDto,
  SubscriptionsSummaryDto,
  UpdateSubscriptionRequest,
  validateSubscriptionInput,
} from './subscription.models';
import { SubscriptionsService } from './subscriptions.service';

const EMPTY_SUMMARY: SubscriptionsSummaryDto = {
  activeCount: 0,
  monthlyTotalCents: 0,
  annualTotalCents: 0,
  currency: 'EUR',
};

@Injectable({ providedIn: 'root' })
export class SubscriptionsStore {
  private readonly api = inject(SubscriptionsService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly itemsSignal = signal<SubscriptionDto[]>([]);
  private readonly summarySignal = signal<SubscriptionsSummaryDto>(EMPTY_SUMMARY);
  private readonly isActiveSignal = signal(true);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly confirmingIdSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly items = this.itemsSignal.asReadonly();
  readonly summary = this.summarySignal.asReadonly();
  readonly isActive = this.isActiveSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly confirmingId = this.confirmingIdSignal.asReadonly();
  readonly upcoming = computed(() =>
    [...this.itemsSignal()]
      .filter((item) => item.isActive)
      .sort((left, right) => Date.parse(left.nextRenewalDate) - Date.parse(right.nextRenewalDate))
      .slice(0, 5),
  );

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setActiveFilter(isActive: boolean): void {
    if (this.isActiveSignal() === isActive) {
      return;
    }
    this.isActiveSignal.set(isActive);
    this.load();
  }

  validatePayload(payload: CreateSubscriptionRequest): string | null {
    return validateSubscriptionInput(payload);
  }

  load(): void {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      this.reset();
      return;
    }

    const seq = ++this.requestSeq;
    const currency = this.workspaces.activeWorkspace()?.currency ?? 'EUR';
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.api.list(workspaceId, this.isActiveSignal(), currency).subscribe({
      next: (response) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.itemsSignal.set(response.items);
        this.summarySignal.set(response.summary);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare gli abbonamenti.'),
        );
      },
    });
  }

  create(payload: CreateSubscriptionRequest): Observable<SubscriptionDto> {
    const validationError = this.validatePayload(payload);
    if (validationError) {
      return throwError(() => new Error(validationError));
    }
    return this.api.create(this.requireWorkspaceId(), payload).pipe(
      tap(() => this.load()),
      catchError((error: unknown) => throwError(() => error)),
    );
  }

  update(subscriptionId: string, payload: UpdateSubscriptionRequest): Observable<SubscriptionDto> {
    if (payload.frequency || payload.intervalDays !== undefined || payload.name || payload.amountCents) {
      const current = this.itemsSignal().find((item) => item.id === subscriptionId);
      const validationError = this.validatePayload({
        name: payload.name ?? current?.name ?? '',
        amountCents: payload.amountCents ?? current?.amountCents ?? 0,
        frequency: payload.frequency ?? current?.frequency ?? 'MONTHLY',
        intervalDays: payload.intervalDays ?? current?.intervalDays,
        startDate: payload.startDate ?? current?.startDate ?? '',
      });
      if (validationError) {
        return throwError(() => new Error(validationError));
      }
    }
    return this.api.update(this.requireWorkspaceId(), subscriptionId, payload).pipe(
      tap(() => this.load()),
    );
  }

  delete(subscriptionId: string): Observable<void> {
    return this.api.delete(this.requireWorkspaceId(), subscriptionId).pipe(tap(() => this.load()));
  }

  confirmRenewal(
    subscriptionId: string,
    payload: ConfirmSubscriptionRequest = {},
  ): Observable<TransactionDto> {
    this.confirmingIdSignal.set(subscriptionId);
    return this.api.confirm(this.requireWorkspaceId(), subscriptionId, payload).pipe(
      tap(() => {
        this.confirmingIdSignal.set(null);
        this.load();
      }),
      catchError((error: unknown) => {
        this.confirmingIdSignal.set(null);
        return throwError(() => error);
      }),
    );
  }

  reset(): void {
    this.requestSeq += 1;
    this.itemsSignal.set([]);
    this.summarySignal.set({
      ...EMPTY_SUMMARY,
      currency: this.workspaces.activeWorkspace()?.currency ?? 'EUR',
    });
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
    this.confirmingIdSignal.set(null);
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
