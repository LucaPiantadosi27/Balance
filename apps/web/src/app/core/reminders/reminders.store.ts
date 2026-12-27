import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import {
  CreateReminderRequest,
  ReminderDto,
  ReminderFilters,
  UpdateReminderRequest,
  isReminderCompleted,
} from './reminder.models';
import { RemindersService } from './reminders.service';

const DEFAULT_FILTERS: ReminderFilters = {
  status: 'ALL',
};

@Injectable({ providedIn: 'root' })
export class RemindersStore {
  private readonly api = inject(RemindersService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly itemsSignal = signal<ReminderDto[]>([]);
  private readonly filtersSignal = signal<ReminderFilters>({ ...DEFAULT_FILTERS });
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly items = this.itemsSignal.asReadonly();
  readonly filters = this.filtersSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  readonly overdue = computed(() => {
    const now = Date.now();
    return this.itemsSignal().filter(
      (item) => !isReminderCompleted(item) && Date.parse(item.dueAt) < now,
    );
  });

  readonly upcoming = computed(() => {
    const now = Date.now();
    return this.itemsSignal().filter(
      (item) => !isReminderCompleted(item) && Date.parse(item.dueAt) >= now,
    );
  });

  readonly completed = computed(() => this.itemsSignal().filter((item) => isReminderCompleted(item)));

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  setFilters(patch: Partial<ReminderFilters>): void {
    this.filtersSignal.update((current) => ({ ...current, ...patch }));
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
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare le scadenze.'),
        );
      },
    });
  }

  create(payload: CreateReminderRequest): Observable<ReminderDto> {
    return this.api.create(this.requireWorkspaceId(), payload).pipe(tap(() => this.load()));
  }

  update(reminderId: string, payload: UpdateReminderRequest): Observable<ReminderDto> {
    return this.api.update(this.requireWorkspaceId(), reminderId, payload).pipe(tap(() => this.load()));
  }

  complete(reminderId: string, completed: boolean): Observable<ReminderDto> {
    return this.api.complete(this.requireWorkspaceId(), reminderId, completed).pipe(
      tap((reminder) => {
        this.itemsSignal.update((current) =>
          current.map((item) => (item.id === reminder.id ? reminder : item)),
        );
        this.load();
      }),
    );
  }

  delete(reminderId: string): Observable<void> {
    return this.api.delete(this.requireWorkspaceId(), reminderId).pipe(tap(() => this.load()));
  }

  reset(): void {
    this.requestSeq += 1;
    this.itemsSignal.set([]);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
  }

  private syncWorkspace(workspaceId: string | null, version: number): void {
    void version;
    if (workspaceId === this.boundWorkspaceId && workspaceId !== null) {
      return;
    }
    this.boundWorkspaceId = workspaceId;
    this.filtersSignal.set({ ...DEFAULT_FILTERS });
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
