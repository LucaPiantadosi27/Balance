import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TransactionType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { AccountsStore } from '../../core/accounts/accounts.store';
import { readApiErrorMessage } from '../../core/api/api';
import { CategoriesStore } from '../../core/categories/categories.store';
import { TRANSACTION_TYPE_LABELS } from '../../core/labels/italian';
import { QuickAddService } from '../../core/layout/quick-add.service';
import { formatItalianDate, isoToDateInput } from '../../core/money/parse-major-amount';
import { TransactionDto } from '../../core/transactions/transaction.models';
import { TransactionsStore } from '../../core/transactions/transactions.store';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state.component';
import { ModalComponent } from '../../shared/ui/modal/modal.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';
import { SkeletonLoaderComponent } from '../../shared/ui/skeleton-loader/skeleton-loader.component';

interface TransactionGroup {
  date: string;
  label: string;
  items: TransactionDto[];
}

@Component({
  selector: 'balance-transactions-page',
  imports: [
    FormsModule,
    PageHeaderComponent,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
    AmountDisplayComponent,
    ModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Transazioni"
      eyebrow="Movimenti"
      description="Entrate, uscite e giroconti dello spazio attivo."
    />

    <div class="mb-4 max-w-xs">
      <balance-button (click)="quickAdd.open()">Nuova spesa</balance-button>
    </div>

    <balance-card>
      <form class="grid gap-3 md:grid-cols-2 xl:grid-cols-3" (ngSubmit)="applyFilters()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-from">Dal</label>
          <input
            id="filter-from"
            type="date"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="from()"
            (ngModelChange)="from.set($event)"
            name="from"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-to">Al</label>
          <input
            id="filter-to"
            type="date"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="to()"
            (ngModelChange)="to.set($event)"
            name="to"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-type">Tipo</label>
          <select
            id="filter-type"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="type()"
            (ngModelChange)="type.set($event)"
            name="type"
          >
            <option value="">Tutti</option>
            <option value="EXPENSE">Uscita</option>
            <option value="INCOME">Entrata</option>
            <option value="TRANSFER">Giroconto</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-account">Conto</label>
          <select
            id="filter-account"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="accountId()"
            (ngModelChange)="accountId.set($event)"
            name="accountId"
          >
            <option value="">Tutti i conti</option>
            @for (account of accounts.activeAccounts(); track account.id) {
              <option [value]="account.id">{{ account.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-category">Categoria</label>
          <select
            id="filter-category"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="categoryId()"
            (ngModelChange)="categoryId.set($event)"
            name="categoryId"
          >
            <option value="">Tutte le categorie</option>
            @for (category of categories.categories(); track category.id) {
              <option [value]="category.id">{{ category.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="filter-search">Cerca</label>
          <input
            id="filter-search"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            name="search"
            placeholder="Descrizione"
          />
        </div>
        <div class="flex items-end">
          <balance-button type="submit">Applica filtri</balance-button>
        </div>
      </form>
    </balance-card>

    <div class="mt-6">
      @if (store.loading()) {
        <balance-card>
          <balance-skeleton-loader label="Caricamento transazioni" [rows]="6" />
        </balance-card>
      } @else if (store.error()) {
        <balance-error-state
          title="Transazioni non disponibili"
          [message]="store.error() ?? ''"
          (retry)="store.load()"
        />
      } @else if (store.items().length === 0) {
        <balance-empty-state
          title="Nessuna transazione"
          description="Usa il pulsante + o la scorciatoia N per registrare il primo movimento."
        >
          <balance-button (click)="quickAdd.open()">Aggiungi movimento</balance-button>
        </balance-empty-state>
      } @else {
        <div class="flex flex-col gap-5">
          @for (group of grouped(); track group.date) {
            <section>
              <h2 class="mb-2 text-sm font-semibold text-[var(--text-muted)]">{{ group.label }}</h2>
              <ul class="flex flex-col gap-2">
                @for (item of group.items; track item.id) {
                  <li>
                    <balance-card>
                      <div class="flex items-start justify-between gap-3">
                        <div>
                          <p class="font-semibold">{{ item.description || typeLabel(item.type) }}</p>
                          <div class="mt-1 flex flex-wrap gap-2">
                            <balance-badge [tone]="badgeTone(item.type)">
                              {{ typeLabel(item.type) }}
                            </balance-badge>
                            <span class="text-sm text-[var(--text-muted)]">
                              {{ accountName(item.accountId) }}
                            </span>
                          </div>
                        </div>
                        <div class="tabular-nums">
                          <balance-amount-display
                            [amountCents]="item.amountCents"
                            [currency]="item.currency"
                            [kind]="item.type"
                          />
                        </div>
                      </div>
                      <div class="mt-3 flex gap-2">
                        <balance-button variant="secondary" (click)="openEdit(item)">
                          Modifica
                        </balance-button>
                        <balance-button variant="ghost" (click)="confirmDelete(item)">
                          Elimina
                        </balance-button>
                      </div>
                    </balance-card>
                  </li>
                }
              </ul>
            </section>
          }
        </div>

        <div class="mt-4 flex items-center justify-between gap-3">
          <balance-button
            variant="secondary"
            [disabled]="store.page() <= 1"
            (click)="changePage(store.page() - 1)"
          >
            Precedente
          </balance-button>
          <p class="text-sm text-[var(--text-muted)]">
            Pagina {{ store.page() }} di {{ store.pageCount() }}
          </p>
          <balance-button
            variant="secondary"
            [disabled]="store.page() >= store.pageCount()"
            (click)="changePage(store.page() + 1)"
          >
            Successiva
          </balance-button>
        </div>
      }
    </div>

    <balance-modal
      title="Modifica movimento"
      [open]="!!editing()"
      (closed)="editing.set(null)"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="saveEdit()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="edit-description">Descrizione</label>
          <input
            id="edit-description"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="editDescription()"
            (ngModelChange)="editDescription.set($event)"
            name="editDescription"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="edit-date">Data</label>
          <input
            id="edit-date"
            type="date"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="editDate()"
            (ngModelChange)="editDate.set($event)"
            name="editDate"
          />
        </div>
        @if (editError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ editError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Salva modifiche</balance-button>
      </form>
    </balance-modal>

    <balance-modal
      title="Elimina movimento"
      description="Questa azione non si può annullare."
      [open]="!!deleting()"
      (closed)="deleting.set(null)"
    >
      <p class="mb-4 text-sm text-[var(--text-secondary)]">
        Confermi l’eliminazione di “{{ deleting()?.description || 'movimento' }}”?
      </p>
      @if (editError()) {
        <p class="mb-3 text-sm text-[var(--color-expense)]" role="alert">{{ editError() }}</p>
      }
      <div class="flex gap-2">
        <balance-button variant="danger" [loading]="saving()" (click)="deleteConfirmed()">
          Elimina
        </balance-button>
        <balance-button variant="secondary" (click)="deleting.set(null)">Annulla</balance-button>
      </div>
    </balance-modal>
  `,
})
export class TransactionsPage {
  protected readonly store = inject(TransactionsStore);
  protected readonly accounts = inject(AccountsStore);
  protected readonly categories = inject(CategoriesStore);
  protected readonly quickAdd = inject(QuickAddService);

  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly type = signal<TransactionType | ''>('');
  protected readonly accountId = signal('');
  protected readonly categoryId = signal('');
  protected readonly search = signal('');
  protected readonly editing = signal<TransactionDto | null>(null);
  protected readonly deleting = signal<TransactionDto | null>(null);
  protected readonly editDescription = signal('');
  protected readonly editDate = signal('');
  protected readonly editError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly grouped = computed<TransactionGroup[]>(() => {
    const groups = new Map<string, TransactionDto[]>();
    for (const item of this.store.items()) {
      const date = item.occurredAt.slice(0, 10);
      const current = groups.get(date) ?? [];
      current.push(item);
      groups.set(date, current);
    }
    return [...groups.entries()].map(([date, items]) => ({
      date,
      label: formatItalianDate(items[0]?.occurredAt ?? date),
      items,
    }));
  });

  protected typeLabel(type: TransactionType): string {
    return TRANSACTION_TYPE_LABELS[type];
  }

  protected badgeTone(type: TransactionType): 'income' | 'expense' | 'transfer' {
    if (type === TransactionType.INCOME) {
      return 'income';
    }
    if (type === TransactionType.EXPENSE) {
      return 'expense';
    }
    return 'transfer';
  }

  protected accountName(accountId: string): string {
    return this.accounts.accounts().find((account) => account.id === accountId)?.name ?? 'Conto';
  }

  protected applyFilters(): void {
    this.store.setFilters({
      from: this.from() ? `${this.from()}T00:00:00.000Z` : undefined,
      to: this.to() ? `${this.to()}T23:59:59.999Z` : undefined,
      type: this.type(),
      accountId: this.accountId() || undefined,
      categoryId: this.categoryId() || undefined,
      search: this.search() || undefined,
      page: 1,
    });
  }

  protected changePage(page: number): void {
    this.store.setFilters({ ...this.store.filters(), page });
  }

  protected openEdit(item: TransactionDto): void {
    this.editing.set(item);
    this.editDescription.set(item.description);
    this.editDate.set(isoToDateInput(item.occurredAt));
    this.editError.set(null);
  }

  protected confirmDelete(item: TransactionDto): void {
    this.deleting.set(item);
    this.editError.set(null);
  }

  protected async saveEdit(): Promise<void> {
    const item = this.editing();
    if (!item) {
      return;
    }
    this.saving.set(true);
    this.editError.set(null);
    try {
      await firstValueFrom(
        this.store.update(item.id, {
          description: this.editDescription().trim() || item.description,
          occurredAt: `${this.editDate()}T12:00:00.000Z`,
        }),
      );
      this.editing.set(null);
    } catch (error) {
      this.editError.set(readApiErrorMessage(error, 'Non è stato possibile aggiornare il movimento.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async deleteConfirmed(): Promise<void> {
    const item = this.deleting();
    if (!item) {
      return;
    }
    this.saving.set(true);
    this.editError.set(null);
    try {
      await firstValueFrom(this.store.delete(item.id));
      this.deleting.set(null);
    } catch (error) {
      this.editError.set(readApiErrorMessage(error, 'Non è stato possibile eliminare il movimento.'));
    } finally {
      this.saving.set(false);
    }
  }
}
