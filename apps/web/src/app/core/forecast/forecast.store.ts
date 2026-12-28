import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { ForecastDto, ForecastHorizon, forecastEndingBalanceCents } from './forecast.models';
import { ForecastService } from './forecast.service';

@Injectable({ providedIn: 'root' })
export class ForecastStore {
  private readonly api = inject(ForecastService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly forecastSignal = signal<ForecastDto | null>(null);
  private readonly monthsSignal = signal<ForecastHorizon>(3);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly forecast = this.forecastSignal.asReadonly();
  readonly months = this.monthsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly endingBalanceCents = computed(() => forecastEndingBalanceCents(this.forecastSignal()));

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setMonths(months: ForecastHorizon): void {
    if (this.monthsSignal() === months) {
      return;
    }
    this.monthsSignal.set(months);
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
    this.api.getForecast(workspaceId, this.monthsSignal()).subscribe({
      next: (forecast) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.forecastSignal.set(forecast);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare le previsioni.'),
        );
      },
    });
  }

  reset(): void {
    this.requestSeq += 1;
    this.forecastSignal.set(null);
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
}
