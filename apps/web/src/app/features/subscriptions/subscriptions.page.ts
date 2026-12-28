import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SubscriptionFrequency, centsToMajor } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { AccountsStore } from '../../core/accounts/accounts.store';
import { readApiErrorMessage } from '../../core/api/api';
import { CategoriesStore } from '../../core/categories/categories.store';
import {
  SUBSCRIPTION_FREQUENCY_LABELS,
  SUBSCRIPTION_FREQUENCY_ORDER,
} from '../../core/labels/italian';
import { MembersStore } from '../../core/members/members.store';
import {
  dateInputToIso,
  daysUntil,
  formatItalianDate,
  isoToDateInput,
  parseMajorAmountToCents,
  todayIsoDate,
} from '../../core/money/parse-major-amount';
import {
  CreateSubscriptionRequest,
  SubscriptionDto,
} from '../../core/subscriptions/subscription.models';
import { SubscriptionsStore } from '../../core/subscriptions/subscriptions.store';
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
  selector: 'balance-subscriptions-page',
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
      title="Abbonamenti"
      eyebrow="Ricorrenze"
      description="Costi ricorrenti, prossimi rinnovi e conferma in un tap."
    />

    <div class="mb-6 max-w-xs">
      <balance-button (click)="openCreate()">Nuovo abbonamento</balance-button>
    </div>

    <div class="mb-6 grid gap-4 sm:grid-cols-3">
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Abbonamenti attivi</p>
        <p class="mt-2 text-2xl font-semibold tabular-nums">{{ store.summary().activeCount }}</p>
      </balance-card>
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Totale mensile equivalente</p>
        <div class="mt-2 tabular-nums">
          <balance-amount-display
            [amountCents]="store.summary().monthlyTotalCents"
            [currency]="currency()"
            kind="EXPENSE"
          />
        </div>
      </balance-card>
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Totale annuo equivalente</p>
        <div class="mt-2 tabular-nums">
          <balance-amount-display
            [amountCents]="store.summary().annualTotalCents"
            [currency]="currency()"
            kind="EXPENSE"
          />
        </div>
      </balance-card>
    </div>

    <div class="mb-6 grid grid-cols-2 gap-2" role="tablist" aria-label="Filtro abbonamenti">
      <button
        type="button"
        role="tab"
        class="touch-target rounded-xl border px-3 text-sm font-semibold"
        [attr.aria-selected]="store.isActive()"
        [class.border-[var(--color-accent)]]="store.isActive()"
        [class.bg-[var(--color-accent-soft)]]="store.isActive()"
        [class.border-[var(--border-subtle)]]="!store.isActive()"
        (click)="store.setActiveFilter(true)"
      >
        Attivi
      </button>
      <button
        type="button"
        role="tab"
        class="touch-target rounded-xl border px-3 text-sm font-semibold"
        [attr.aria-selected]="!store.isActive()"
        [class.border-[var(--color-accent)]]="!store.isActive()"
        [class.bg-[var(--color-accent-soft)]]="!store.isActive()"
        [class.border-[var(--border-subtle)]]="store.isActive()"
        (click)="store.setActiveFilter(false)"
      >
        Archiviati
      </button>
    </div>

    @if (feedback()) {
      <p class="mb-4 rounded-xl bg-[var(--color-accent-soft)] px-3 py-2 text-sm" role="status">
        {{ feedback() }}
      </p>
    }

    @if (store.loading()) {
      <balance-card>
        <balance-skeleton-loader label="Caricamento abbonamenti" [rows]="5" />
      </balance-card>
    } @else if (store.error()) {
      <balance-error-state
        title="Abbonamenti non disponibili"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else if (store.items().length === 0) {
      <balance-empty-state
        [title]="store.isActive() ? 'Nessun abbonamento attivo' : 'Nessun abbonamento archiviato'"
        description="Aggiungi streaming, utenze o altre ricorrenze per vedere i rinnovi."
      >
        <balance-button (click)="openCreate()">Crea un abbonamento</balance-button>
      </balance-empty-state>
    } @else {
      <ul class="grid gap-3">
        @for (item of store.items(); track item.id) {
          <li>
            <balance-card>
              <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-base font-semibold">{{ item.name }}</h2>
                    <balance-badge tone="accent">{{ frequencyLabel(item.frequency) }}</balance-badge>
                    <balance-badge [tone]="renewalTone(item)">{{ renewalLabel(item) }}</balance-badge>
                    @if (item.autoCreateTransaction) {
                      <balance-badge>Auto-registrazione</balance-badge>
                    }
                  </div>
                  <p class="mt-2 text-sm text-[var(--text-secondary)]">
                    Prossimo rinnovo: {{ formatDate(item.nextRenewalDate) }}
                  </p>
                  <p class="mt-1 text-sm tabular-nums text-[var(--text-muted)]">
                    Equivalente mensile
                    <balance-amount-display
                      [amountCents]="item.monthlyEquivalentCents"
                      [currency]="item.currency"
                      kind="EXPENSE"
                    />
                  </p>
                </div>
                <div class="flex flex-col gap-2 sm:min-w-48">
                  <div class="tabular-nums">
                    <balance-amount-display
                      [amountCents]="item.amountCents"
                      [currency]="item.currency"
                      kind="EXPENSE"
                    />
                  </div>
                  @if (item.isActive) {
                    <balance-button
                      [loading]="store.confirmingId() === item.id"
                      (click)="confirmRenewal(item)"
                    >
                      Conferma rinnovo
                    </balance-button>
                  }
                  <div class="flex gap-2">
                    <balance-button variant="secondary" (click)="openEdit(item)">Modifica</balance-button>
                    <balance-button variant="ghost" (click)="remove(item)">Elimina</balance-button>
                  </div>
                </div>
              </div>
            </balance-card>
          </li>
        }
      </ul>
    }

    <balance-modal
      [title]="editing() ? 'Modifica abbonamento' : 'Nuovo abbonamento'"
      description="L’importo è in euro e viene convertito in centesimi."
      [open]="modalOpen()"
      (closed)="closeModal()"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="save()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-name">Nome</label>
          <input
            id="sub-name"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formName()"
            (ngModelChange)="formName.set($event)"
            name="name"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-amount">Importo</label>
          <input
            id="sub-amount"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            inputmode="decimal"
            [ngModel]="formAmount()"
            (ngModelChange)="formAmount.set($event)"
            name="amount"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-frequency">Frequenza</label>
          <select
            id="sub-frequency"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formFrequency()"
            (ngModelChange)="formFrequency.set($event)"
            name="frequency"
          >
            @for (frequency of frequencies; track frequency) {
              <option [value]="frequency">{{ frequencyLabel(frequency) }}</option>
            }
          </select>
        </div>
        @if (formFrequency() === customFrequency) {
          <div>
            <label class="mb-1 block text-sm font-medium" for="sub-interval">Intervallo (giorni)</label>
            <input
              id="sub-interval"
              type="number"
              min="1"
              class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="formIntervalDays()"
              (ngModelChange)="formIntervalDays.set($event)"
              name="intervalDays"
            />
          </div>
        }
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-sm font-medium" for="sub-start">Data inizio</label>
            <input
              id="sub-start"
              type="date"
              class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="formStartDate()"
              (ngModelChange)="formStartDate.set($event)"
              name="startDate"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm font-medium" for="sub-next">Prossimo rinnovo</label>
            <input
              id="sub-next"
              type="date"
              class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="formNextRenewal()"
              (ngModelChange)="formNextRenewal.set($event)"
              name="nextRenewal"
            />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-end">Data fine (opzionale)</label>
          <input
            id="sub-end"
            type="date"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formEndDate()"
            (ngModelChange)="formEndDate.set($event)"
            name="endDate"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-account">Conto</label>
          <select
            id="sub-account"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formAccountId()"
            (ngModelChange)="formAccountId.set($event)"
            name="accountId"
          >
            <option value="">Nessun conto</option>
            @for (account of accounts.activeAccounts(); track account.id) {
              <option [value]="account.id">{{ account.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-category">Categoria</label>
          <select
            id="sub-category"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formCategoryId()"
            (ngModelChange)="formCategoryId.set($event)"
            name="categoryId"
          >
            <option value="">Nessuna categoria</option>
            @for (category of categories.expenseCategories(); track category.id) {
              <option [value]="category.id">{{ category.name }}</option>
            }
          </select>
        </div>
        @if (members.members().length > 0) {
          <div>
            <label class="mb-1 block text-sm font-medium" for="sub-paid-by">Pagato da</label>
            <select
              id="sub-paid-by"
              class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="formPaidBy()"
              (ngModelChange)="formPaidBy.set($event)"
              name="paidBy"
            >
              <option value="">Non specificato</option>
              @for (member of members.members(); track member.userId) {
                <option [value]="member.userId">{{ member.name }}</option>
              }
            </select>
          </div>
        }
        <label class="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            class="h-5 w-5"
            [ngModel]="formAutoCreate()"
            (ngModelChange)="formAutoCreate.set($event)"
            name="autoCreate"
          />
          Crea automaticamente la transazione al rinnovo
        </label>
        <div>
          <label class="mb-1 block text-sm font-medium" for="sub-remind">Promemoria (giorni prima)</label>
          <input
            id="sub-remind"
            type="number"
            min="0"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formRemindDays()"
            (ngModelChange)="formRemindDays.set($event)"
            name="remindDays"
          />
        </div>
        @if (formError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ formError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Salva abbonamento</balance-button>
      </form>
    </balance-modal>
  `,
})
export class SubscriptionsPage {
  protected readonly store = inject(SubscriptionsStore);
  protected readonly accounts = inject(AccountsStore);
  protected readonly categories = inject(CategoriesStore);
  protected readonly members = inject(MembersStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly frequencies = SUBSCRIPTION_FREQUENCY_ORDER;
  protected readonly customFrequency = SubscriptionFrequency.CUSTOM;
  protected readonly modalOpen = signal(false);
  protected readonly editing = signal<SubscriptionDto | null>(null);
  protected readonly formName = signal('');
  protected readonly formAmount = signal('0,00');
  protected readonly formFrequency = signal<SubscriptionFrequency>(SubscriptionFrequency.MONTHLY);
  protected readonly formIntervalDays = signal(30);
  protected readonly formStartDate = signal(todayIsoDate());
  protected readonly formNextRenewal = signal(todayIsoDate());
  protected readonly formEndDate = signal('');
  protected readonly formAccountId = signal('');
  protected readonly formCategoryId = signal('');
  protected readonly formPaidBy = signal('');
  protected readonly formAutoCreate = signal(false);
  protected readonly formRemindDays = signal(3);
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly feedback = signal<string | null>(null);

  protected readonly currency = computed(
    () => this.store.summary().currency || this.workspaces.activeWorkspace()?.currency || 'EUR',
  );

  protected frequencyLabel(frequency: SubscriptionFrequency): string {
    return SUBSCRIPTION_FREQUENCY_LABELS[frequency];
  }

  protected formatDate(iso: string): string {
    return formatItalianDate(iso);
  }

  protected renewalLabel(item: SubscriptionDto): string {
    const days = daysUntil(item.nextRenewalDate);
    if (days < 0) {
      return `In ritardo di ${Math.abs(days)} g`;
    }
    if (days === 0) {
      return 'Rinnovo oggi';
    }
    if (days === 1) {
      return 'Rinnovo domani';
    }
    return `Tra ${days} giorni`;
  }

  protected renewalTone(item: SubscriptionDto): 'warning' | 'expense' | 'neutral' {
    const days = daysUntil(item.nextRenewalDate);
    if (days < 0) {
      return 'expense';
    }
    if (days <= 3) {
      return 'warning';
    }
    return 'neutral';
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formName.set('');
    this.formAmount.set('0,00');
    this.formFrequency.set(SubscriptionFrequency.MONTHLY);
    this.formIntervalDays.set(30);
    this.formStartDate.set(todayIsoDate());
    this.formNextRenewal.set(todayIsoDate());
    this.formEndDate.set('');
    this.formAccountId.set(this.accounts.activeAccounts()[0]?.id ?? '');
    this.formCategoryId.set('');
    this.formPaidBy.set('');
    this.formAutoCreate.set(false);
    this.formRemindDays.set(3);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected openEdit(item: SubscriptionDto): void {
    this.editing.set(item);
    this.formName.set(item.name);
    this.formAmount.set(centsToMajor(item.amountCents).replace('.', ','));
    this.formFrequency.set(item.frequency);
    this.formIntervalDays.set(item.intervalDays ?? 30);
    this.formStartDate.set(isoToDateInput(item.startDate));
    this.formNextRenewal.set(isoToDateInput(item.nextRenewalDate));
    this.formEndDate.set(item.endDate ? isoToDateInput(item.endDate) : '');
    this.formAccountId.set(item.accountId ?? '');
    this.formCategoryId.set(item.categoryId ?? '');
    this.formPaidBy.set(item.paidByUserId ?? '');
    this.formAutoCreate.set(item.autoCreateTransaction);
    this.formRemindDays.set(item.remindDaysBefore);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
  }

  protected async confirmRenewal(item: SubscriptionDto): Promise<void> {
    this.feedback.set(null);
    try {
      await firstValueFrom(
        this.store.confirmRenewal(item.id, {
          occurrenceDate: item.nextRenewalDate,
          accountId: item.accountId ?? undefined,
        }),
      );
      this.feedback.set(`Rinnovo di ${item.name} confermato.`);
    } catch (error) {
      this.feedback.set(readApiErrorMessage(error, 'Non è stato possibile confermare il rinnovo.'));
    }
  }

  protected async remove(item: SubscriptionDto): Promise<void> {
    try {
      await firstValueFrom(this.store.delete(item.id));
      this.feedback.set(`Abbonamento ${item.name} eliminato.`);
    } catch (error) {
      this.feedback.set(readApiErrorMessage(error, 'Non è stato possibile eliminare l’abbonamento.'));
    }
  }

  protected async save(): Promise<void> {
    let amountCents: number;
    try {
      amountCents = parseMajorAmountToCents(this.formAmount());
    } catch {
      this.formError.set('Inserisci un importo valido.');
      return;
    }

    const payload: CreateSubscriptionRequest = {
      name: this.formName().trim(),
      amountCents,
      currency: this.currency(),
      frequency: this.formFrequency(),
      intervalDays:
        this.formFrequency() === SubscriptionFrequency.CUSTOM ? Number(this.formIntervalDays()) : null,
      startDate: dateInputToIso(this.formStartDate()),
      nextRenewalDate: dateInputToIso(this.formNextRenewal()),
      endDate: this.formEndDate() ? dateInputToIso(this.formEndDate()) : null,
      accountId: this.formAccountId() || null,
      categoryId: this.formCategoryId() || null,
      paidByUserId: this.formPaidBy() || null,
      autoCreateTransaction: this.formAutoCreate(),
      remindDaysBefore: Number(this.formRemindDays()) || 0,
      isActive: true,
    };

    const validationError = this.store.validatePayload(payload);
    if (validationError) {
      this.formError.set(validationError);
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    try {
      const editing = this.editing();
      if (editing) {
        await firstValueFrom(this.store.update(editing.id, payload));
      } else {
        await firstValueFrom(this.store.create(payload));
      }
      this.modalOpen.set(false);
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile salvare l’abbonamento.'));
    } finally {
      this.saving.set(false);
    }
  }
}
