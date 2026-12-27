import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CategoryKind, WorkspaceRole, WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { AuthStore } from '../../core/auth/auth.store';
import { CategoriesStore } from '../../core/categories/categories.store';
import { CategoryDto } from '../../core/categories/category.models';
import {
  CATEGORY_COLOR_CHOICES,
  CATEGORY_ICON_CHOICES,
  CATEGORY_KIND_LABELS,
  WORKSPACE_ROLE_LABELS,
} from '../../core/labels/italian';
import { canonicalInviteUrl } from '../../core/members/member.models';
import { MembersStore } from '../../core/members/members.store';
import { ThemeService } from '../../core/theme/theme.service';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state.component';
import { ModalComponent } from '../../shared/ui/modal/modal.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';
import { SkeletonLoaderComponent } from '../../shared/ui/skeleton-loader/skeleton-loader.component';

type SettingsTab = 'categories' | 'members' | 'preferences';

@Component({
  selector: 'balance-settings-page',
  imports: [
    FormsModule,
    PageHeaderComponent,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
    ModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Impostazioni"
      eyebrow="Spazio di lavoro"
      description="Categorie, membri, inviti e preferenze dello spazio attivo."
    />

    <div class="mb-6 grid grid-cols-3 gap-2" role="tablist" aria-label="Sezioni impostazioni">
      <button
        type="button"
        role="tab"
        class="touch-target rounded-xl border px-2 text-sm font-semibold"
        [attr.aria-selected]="tab() === 'categories'"
        [class.border-[var(--color-accent)]]="tab() === 'categories'"
        [class.bg-[var(--color-accent-soft)]]="tab() === 'categories'"
        [class.border-[var(--border-subtle)]]="tab() !== 'categories'"
        (click)="tab.set('categories')"
      >
        Categorie
      </button>
      <button
        type="button"
        role="tab"
        class="touch-target rounded-xl border px-2 text-sm font-semibold"
        [attr.aria-selected]="tab() === 'members'"
        [class.border-[var(--color-accent)]]="tab() === 'members'"
        [class.bg-[var(--color-accent-soft)]]="tab() === 'members'"
        [class.border-[var(--border-subtle)]]="tab() !== 'members'"
        (click)="tab.set('members')"
      >
        Membri
      </button>
      <button
        type="button"
        role="tab"
        class="touch-target rounded-xl border px-2 text-sm font-semibold"
        [attr.aria-selected]="tab() === 'preferences'"
        [class.border-[var(--color-accent)]]="tab() === 'preferences'"
        [class.bg-[var(--color-accent-soft)]]="tab() === 'preferences'"
        [class.border-[var(--border-subtle)]]="tab() !== 'preferences'"
        (click)="tab.set('preferences')"
      >
        Preferenze
      </button>
    </div>

    @if (tab() === 'categories') {
      <div class="mb-4 max-w-xs">
        <balance-button (click)="openCreateCategory()">Nuova categoria</balance-button>
      </div>
      @if (categories.loading()) {
        <balance-skeleton-loader label="Caricamento categorie" />
      } @else if (categories.error()) {
        <balance-error-state [message]="categories.error() ?? ''" (retry)="categories.load()" />
      } @else if (categories.categories().length === 0) {
        <balance-empty-state
          title="Nessuna categoria"
          description="Crea categorie personalizzate per entrate e uscite."
        />
      } @else {
        <ul class="grid gap-3 md:grid-cols-2">
          @for (category of categories.categories(); track category.id) {
            <li>
              <balance-card>
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="font-semibold">
                      <span
                        class="mr-2 inline-block h-3 w-3 rounded-full"
                        [style.background]="category.color"
                        aria-hidden="true"
                      ></span>
                      {{ category.name }}
                    </p>
                    <p class="mt-1 text-sm text-[var(--text-muted)]">Icona: {{ category.icon }}</p>
                  </div>
                  <balance-badge [tone]="category.kind === expenseKind ? 'expense' : 'income'">
                    {{ kindLabel(category.kind) }}
                  </balance-badge>
                </div>
                <div class="mt-4 flex gap-2">
                  <balance-button variant="secondary" (click)="openEditCategory(category)">
                    Modifica
                  </balance-button>
                  <balance-button variant="ghost" (click)="removeCategory(category)">
                    Elimina
                  </balance-button>
                </div>
              </balance-card>
            </li>
          }
        </ul>
      }
    }

    @if (tab() === 'members') {
      @if (members.loading()) {
        <balance-skeleton-loader label="Caricamento membri" />
      } @else if (members.error()) {
        <balance-error-state [message]="members.error() ?? ''" (retry)="members.load()" />
      } @else {
        <balance-card>
          <h2 class="text-base font-semibold">Membri dello spazio</h2>
          <ul class="mt-4 flex flex-col gap-3">
            @for (member of members.members(); track member.id) {
              <li class="flex items-center justify-between gap-3">
                <div>
                  <p class="font-medium">{{ member.name }}</p>
                  <p class="text-sm text-[var(--text-muted)]">{{ member.email }}</p>
                </div>
                <balance-badge tone="accent">{{ roleLabel(member.role) }}</balance-badge>
              </li>
            }
          </ul>
        </balance-card>

        @if (isShared()) {
          <div class="mt-4">
            <balance-card>
              <h2 class="text-base font-semibold">Inviti</h2>
              <p class="mt-2 text-sm text-[var(--text-secondary)]">
                Genera un link copiabile per invitare un membro nello spazio condiviso.
              </p>
              <div class="mt-4 max-w-xs">
                <balance-button [loading]="inviting()" (click)="createInvite()">
                  Genera link di invito
                </balance-button>
              </div>
              @if (inviteUrl()) {
                <div class="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                    [value]="inviteUrl()"
                    readonly
                    aria-label="Link di invito"
                  />
                  <balance-button variant="secondary" (click)="copyInvite()">
                    {{ copied() ? 'Copiato' : 'Copia link' }}
                  </balance-button>
                </div>
              }
              @if (inviteError()) {
                <p class="mt-3 text-sm text-[var(--color-expense)]" role="alert">{{ inviteError() }}</p>
              }
            </balance-card>
          </div>
        } @else {
          <p class="mt-4 text-sm text-[var(--text-secondary)]">
            Gli inviti sono disponibili solo negli spazi condivisi.
          </p>
        }
      }
    }

    @if (tab() === 'preferences') {
      <div class="grid gap-4 lg:grid-cols-2">
        <balance-card>
          <h2 class="text-base font-semibold">Profilo</h2>
          <p class="mt-2 text-sm text-[var(--text-secondary)]">{{ user()?.name }}</p>
          <p class="text-sm text-[var(--text-muted)]">{{ user()?.email }}</p>
        </balance-card>
        <balance-card>
          <h2 class="text-base font-semibold">Aspetto</h2>
          <p class="mt-2 text-sm text-[var(--text-secondary)]">
            Tema attuale: {{ theme.isDark() ? 'scuro' : 'chiaro' }}
          </p>
          <div class="mt-4 max-w-xs">
            <balance-button variant="secondary" (click)="theme.toggle()">
              {{ theme.isDark() ? 'Passa al tema chiaro' : 'Passa al tema scuro' }}
            </balance-button>
          </div>
        </balance-card>
      </div>
    }

    <balance-modal
      [title]="editingCategory() ? 'Modifica categoria' : 'Nuova categoria'"
      [open]="categoryModalOpen()"
      (closed)="categoryModalOpen.set(false)"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="saveCategory()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="category-name">Nome</label>
          <input
            id="category-name"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="categoryName()"
            (ngModelChange)="categoryName.set($event)"
            name="categoryName"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="category-kind">Tipo</label>
          <select
            id="category-kind"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="categoryKind()"
            (ngModelChange)="categoryKind.set($event)"
            name="categoryKind"
            [disabled]="!!editingCategory()"
          >
            <option [value]="expenseKind">Uscita</option>
            <option [value]="incomeKind">Entrata</option>
          </select>
        </div>
        <fieldset>
          <legend class="mb-2 text-sm font-medium">Icona</legend>
          <div class="flex flex-wrap gap-2">
            @for (icon of icons; track icon) {
              <button
                type="button"
                class="touch-target rounded-xl border px-3 text-sm"
                [class.border-[var(--color-accent)]]="categoryIcon() === icon"
                [class.border-[var(--border-subtle)]]="categoryIcon() !== icon"
                (click)="categoryIcon.set(icon)"
              >
                {{ icon }}
              </button>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend class="mb-2 text-sm font-medium">Colore</legend>
          <div class="flex flex-wrap gap-2">
            @for (color of colors; track color) {
              <button
                type="button"
                class="touch-target h-11 w-11 rounded-full border-2"
                [style.background]="color"
                [class.border-[var(--text-primary)]]="categoryColor() === color"
                [class.border-transparent]="categoryColor() !== color"
                [attr.aria-label]="'Colore ' + color"
                [attr.aria-pressed]="categoryColor() === color"
                (click)="categoryColor.set(color)"
              ></button>
            }
          </div>
        </fieldset>
        @if (categoryError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ categoryError() }}</p>
        }
        <balance-button type="submit" [loading]="savingCategory()">Salva categoria</balance-button>
      </form>
    </balance-modal>
  `,
})
export class SettingsPage {
  private readonly authStore = inject(AuthStore);
  private readonly workspaces = inject(WorkspaceStore);
  protected readonly theme = inject(ThemeService);
  protected readonly categories = inject(CategoriesStore);
  protected readonly members = inject(MembersStore);
  protected readonly user = this.authStore.user;

  protected readonly tab = signal<SettingsTab>('categories');
  protected readonly expenseKind = CategoryKind.EXPENSE;
  protected readonly incomeKind = CategoryKind.INCOME;
  protected readonly icons = CATEGORY_ICON_CHOICES;
  protected readonly colors = CATEGORY_COLOR_CHOICES;

  protected readonly categoryModalOpen = signal(false);
  protected readonly editingCategory = signal<CategoryDto | null>(null);
  protected readonly categoryName = signal('');
  protected readonly categoryKind = signal<CategoryKind>(CategoryKind.EXPENSE);
  protected readonly categoryIcon = signal('ellipsis');
  protected readonly categoryColor = signal('#0F766E');
  protected readonly categoryError = signal<string | null>(null);
  protected readonly savingCategory = signal(false);

  protected readonly inviting = signal(false);
  protected readonly inviteUrl = signal('');
  protected readonly inviteError = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected readonly isShared = computed(
    () => this.workspaces.activeWorkspace()?.type === WorkspaceType.SHARED,
  );

  protected kindLabel(kind: CategoryKind): string {
    return CATEGORY_KIND_LABELS[kind];
  }

  protected roleLabel(role: WorkspaceRole): string {
    return WORKSPACE_ROLE_LABELS[role];
  }

  protected openCreateCategory(): void {
    this.editingCategory.set(null);
    this.categoryName.set('');
    this.categoryKind.set(CategoryKind.EXPENSE);
    this.categoryIcon.set('ellipsis');
    this.categoryColor.set('#0F766E');
    this.categoryError.set(null);
    this.categoryModalOpen.set(true);
  }

  protected openEditCategory(category: CategoryDto): void {
    this.editingCategory.set(category);
    this.categoryName.set(category.name);
    this.categoryKind.set(category.kind);
    this.categoryIcon.set(category.icon);
    this.categoryColor.set(category.color);
    this.categoryError.set(null);
    this.categoryModalOpen.set(true);
  }

  protected async saveCategory(): Promise<void> {
    const name = this.categoryName().trim();
    if (!name) {
      this.categoryError.set('Inserisci il nome della categoria.');
      return;
    }
    this.savingCategory.set(true);
    this.categoryError.set(null);
    try {
      const editing = this.editingCategory();
      if (editing) {
        await firstValueFrom(
          this.categories.update(editing.id, {
            name,
            icon: this.categoryIcon(),
            color: this.categoryColor(),
          }),
        );
      } else {
        await firstValueFrom(
          this.categories.create({
            name,
            kind: this.categoryKind(),
            icon: this.categoryIcon(),
            color: this.categoryColor(),
          }),
        );
      }
      this.categoryModalOpen.set(false);
    } catch (error) {
      this.categoryError.set(
        readApiErrorMessage(error, 'Non è stato possibile salvare la categoria.'),
      );
    } finally {
      this.savingCategory.set(false);
    }
  }

  protected async removeCategory(category: CategoryDto): Promise<void> {
    try {
      await firstValueFrom(this.categories.delete(category.id));
    } catch (error) {
      this.categoryError.set(
        readApiErrorMessage(error, 'Non è stato possibile eliminare la categoria.'),
      );
    }
  }

  protected async createInvite(): Promise<void> {
    this.inviting.set(true);
    this.inviteError.set(null);
    this.copied.set(false);
    try {
      const invitation = await firstValueFrom(
        this.members.createInvitation({ role: WorkspaceRole.MEMBER }),
      );
      this.inviteUrl.set(canonicalInviteUrl(invitation.token));
    } catch (error) {
      this.inviteError.set(
        readApiErrorMessage(error, 'Non è stato possibile generare il link di invito.'),
      );
    } finally {
      this.inviting.set(false);
    }
  }

  protected async copyInvite(): Promise<void> {
    const url = this.inviteUrl();
    if (!url || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(url);
    this.copied.set(true);
  }
}
