import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountType, TransactionType, centsToMajor, majorToCents } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { AccountDto } from '../../core/accounts/account.models';
import { AccountsStore } from '../../core/accounts/accounts.store';
import { readApiErrorMessage } from '../../core/api/api';
import { ACCOUNT_TYPE_LABELS, ACCOUNT_TYPE_ORDER } from '../../core/labels/italian';
import { QuickAddService } from '../../core/layout/quick-add.service';
import { parseMajorAmountToCents } from '../../core/money/parse-major-amount';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state.component';
import { ModalComponent } from '../../shared/ui/modal/modal.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';
import { SkeletonLoaderComponent } from '../../shared/ui/skeleton-loader/skeleton-loader.component';

@Component({
  selector: 'balance-accounts-page',
  imports: [
    FormsModule,
    PageHeaderComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
    CardComponent,
    BadgeComponent,
    ButtonComponent,
    ModalComponent,
    AmountDisplayComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Conti"
      eyebrow="Patrimonio"
      description="Conti correnti, carte, contanti e risparmi dello spazio attivo."
    />

    <div class="mb-6 flex flex-col gap-3 sm:flex-row">
      <balance-button class="sm:max-w-xs" (click)="openCreate()">Nuovo conto</balance-button>
      <balance-button class="sm:max-w-xs" variant="secondary" (click)="openTransfer()">
        Giroconto
      </balance-button>
    </div>

    @if (store.loading()) {
      <balance-card>
        <balance-skeleton-loader label="Caricamento conti" [rows]="5" />
      </balance-card>
    } @else if (store.error()) {
      <balance-error-state
        title="Conti non disponibili"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else {
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Liquidità totale</p>
        <div class="mt-2 tabular-nums">
          <balance-amount-display
            [amountCents]="store.totalLiquidityCents()"
            [currency]="currency()"
            kind="BALANCE"
          />
        </div>
      </balance-card>

      @if (store.activeAccounts().length === 0) {
        <div class="mt-6">
          <balance-empty-state
            title="Nessun conto configurato"
            description="Aggiungi il primo conto per registrare entrate, uscite e giroconti."
          >
            <balance-button (click)="openCreate()">Crea un conto</balance-button>
          </balance-empty-state>
        </div>
      } @else {
        <div class="mt-6 flex flex-col gap-6">
          @for (group of groupedAccounts(); track group.type) {
            <section>
              <div class="mb-3 flex items-center gap-2">
                <h2 class="text-base font-semibold">{{ group.label }}</h2>
                <balance-badge>{{ group.accounts.length }}</balance-badge>
              </div>
              <ul class="grid gap-3 md:grid-cols-2">
                @for (account of group.accounts; track account.id) {
                  <li>
                    <balance-card>
                      <div class="flex items-start justify-between gap-3">
                        <div>
                          <p class="font-semibold">{{ account.name }}</p>
                          <balance-badge tone="accent">{{ typeLabel(account.type) }}</balance-badge>
                        </div>
                        <div class="tabular-nums">
                          <balance-amount-display
                            [amountCents]="account.currentBalanceCents"
                            [currency]="account.currency"
                            kind="BALANCE"
                          />
                        </div>
                      </div>
                      <div class="mt-4 flex gap-2">
                        <balance-button variant="secondary" (click)="openEdit(account)">
                          Modifica
                        </balance-button>
                        <balance-button variant="ghost" (click)="archive(account)">
                          Archivia
                        </balance-button>
                      </div>
                    </balance-card>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      }
    }

    <balance-modal
      [title]="editing() ? 'Modifica conto' : 'Nuovo conto'"
      description="Il saldo iniziale è espresso in euro e viene convertito in centesimi."
      [open]="modalOpen()"
      (closed)="closeModal()"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="save()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="account-name">Nome</label>
          <input
            id="account-name"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formName()"
            (ngModelChange)="formName.set($event)"
            name="name"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="account-type">Tipo</label>
          <select
            id="account-type"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formType()"
            (ngModelChange)="formType.set($event)"
            name="type"
          >
            @for (type of accountTypes; track type) {
              <option [value]="type">{{ typeLabel(type) }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="account-balance">Saldo iniziale</label>
          <input
            id="account-balance"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            inputmode="decimal"
            [ngModel]="formBalance()"
            (ngModelChange)="formBalance.set($event)"
            name="balance"
          />
        </div>
        @if (formError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ formError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Salva conto</balance-button>
      </form>
    </balance-modal>
  `,
})
export class AccountsPage {
  protected readonly store = inject(AccountsStore);
  private readonly workspaces = inject(WorkspaceStore);
  private readonly quickAdd = inject(QuickAddService);

  protected readonly accountTypes = ACCOUNT_TYPE_ORDER;
  protected readonly modalOpen = signal(false);
  protected readonly editing = signal<AccountDto | null>(null);
  protected readonly formName = signal('');
  protected readonly formType = signal<AccountType>(AccountType.CHECKING);
  protected readonly formBalance = signal('0,00');
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly currency = computed(
    () => this.workspaces.activeWorkspace()?.currency ?? 'EUR',
  );

  protected readonly groupedAccounts = computed(() =>
    ACCOUNT_TYPE_ORDER.map((type) => ({
      type,
      label: ACCOUNT_TYPE_LABELS[type],
      accounts: this.store.activeAccounts().filter((account) => account.type === type),
    })).filter((group) => group.accounts.length > 0),
  );

  protected typeLabel(type: AccountType): string {
    return ACCOUNT_TYPE_LABELS[type];
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formName.set('');
    this.formType.set(AccountType.CHECKING);
    this.formBalance.set('0,00');
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected openEdit(account: AccountDto): void {
    this.editing.set(account);
    this.formName.set(account.name);
    this.formType.set(account.type);
    this.formBalance.set(centsToMajor(account.initialBalanceCents).replace('.', ','));
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
  }

  protected openTransfer(): void {
    this.quickAdd.open({ type: TransactionType.TRANSFER });
  }

  protected async archive(account: AccountDto): Promise<void> {
    try {
      await firstValueFrom(this.store.archive(account.id));
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile archiviare il conto.'));
    }
  }

  protected async save(): Promise<void> {
    const name = this.formName().trim();
    if (!name) {
      this.formError.set('Inserisci il nome del conto.');
      return;
    }

    let initialBalanceCents: number;
    try {
      initialBalanceCents = this.formBalance().trim()
        ? parseMajorAmountToCents(this.formBalance())
        : majorToCents(0);
    } catch {
      this.formError.set('Inserisci un saldo iniziale valido.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    try {
      const editing = this.editing();
      if (editing) {
        await firstValueFrom(
          this.store.update(editing.id, {
            name,
            type: this.formType(),
            initialBalanceCents,
          }),
        );
      } else {
        await firstValueFrom(
          this.store.create({
            name,
            type: this.formType(),
            initialBalanceCents,
            currency: this.currency(),
          }),
        );
      }
      this.modalOpen.set(false);
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile salvare il conto.'));
    } finally {
      this.saving.set(false);
    }
  }
}
