import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CategoryKind } from '@balance/shared';
import { Observable, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { CategoriesService } from './categories.service';
import { CategoryDto, CreateCategoryRequest, UpdateCategoryRequest } from './category.models';

@Injectable({ providedIn: 'root' })
export class CategoriesStore {
  private readonly api = inject(CategoriesService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly categoriesSignal = signal<CategoryDto[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly categories = this.categoriesSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly expenseCategories = computed(() =>
    this.categoriesSignal().filter(
      (category) => category.kind === CategoryKind.EXPENSE && !category.isArchived,
    ),
  );
  readonly incomeCategories = computed(() =>
    this.categoriesSignal().filter(
      (category) => category.kind === CategoryKind.INCOME && !category.isArchived,
    ),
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
      next: (categories) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.categoriesSignal.set(categories);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare le categorie.'),
        );
      },
    });
  }

  create(payload: CreateCategoryRequest): Observable<CategoryDto> {
    return this.api.create(this.requireWorkspaceId(), payload).pipe(
      tap((category) => this.categoriesSignal.update((current) => [...current, category])),
    );
  }

  update(categoryId: string, payload: UpdateCategoryRequest): Observable<CategoryDto> {
    return this.api.update(this.requireWorkspaceId(), categoryId, payload).pipe(
      tap((category) =>
        this.categoriesSignal.update((current) =>
          current.map((item) => (item.id === category.id ? category : item)),
        ),
      ),
    );
  }

  delete(categoryId: string): Observable<void> {
    return this.api.delete(this.requireWorkspaceId(), categoryId).pipe(
      tap(() =>
        this.categoriesSignal.update((current) =>
          current.filter((item) => item.id !== categoryId),
        ),
      ),
    );
  }

  reset(): void {
    this.requestSeq += 1;
    this.categoriesSignal.set([]);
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
