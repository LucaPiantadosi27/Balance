import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { DashboardDto } from './dashboard.models';
import { DashboardPeriod, dashboardPeriodRange } from './dashboard.period';
import { DashboardService } from './dashboard.service';

@Injectable({ providedIn: 'root' })
export class DashboardStore {
  private readonly api = inject(DashboardService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly dashboardSignal = signal<DashboardDto | null>(null);
  private readonly periodSignal = signal<DashboardPeriod>('this-month');
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly dashboard = this.dashboardSignal.asReadonly();
  readonly period = this.periodSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly kpis = computed(() => this.dashboardSignal()?.kpis ?? null);
  readonly range = computed(() => dashboardPeriodRange(this.periodSignal()));

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setPeriod(period: DashboardPeriod): void {
    if (this.periodSignal() === period) {
      return;
    }
    this.periodSignal.set(period);
    this.load();
  }

  load(): void {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      this.reset();
      return;
    }

    const seq = ++this.requestSeq;
    const range = dashboardPeriodRange(this.periodSignal());
    const currency = this.workspaces.activeWorkspace()?.currency ?? 'EUR';
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.api.getDashboard(workspaceId, range.from, range.to, currency).subscribe({
      next: (dashboard) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.dashboardSignal.set(dashboard);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare la dashboard.'),
        );
      },
    });
  }

  reset(): void {
    this.requestSeq += 1;
    this.dashboardSignal.set(null);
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
