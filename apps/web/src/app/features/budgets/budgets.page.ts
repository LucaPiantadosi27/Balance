import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BudgetPeriod, centsToMajor } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import {
  BudgetStatusDto,
  CreateBudgetRequest,
  DEFAULT_ALERT_THRESHOLDS,
} from '../../core/budgets/budget.models';
import { BudgetsStore } from '../../core/budgets/budgets.store';
import { CategoriesStore } from '../../core/categories/categories.store';
import { BUDGET_PERIOD_LABELS, BUDGET_STATUS_LABELS } from '../../core/labels/italian';
import {
  monthStartIso,
  parseMajorAmountToCents,
  yearStartIso,
} from '../../core/money/parse-major-amount';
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
  selector: 'balance-budgets-page',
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
      title="Budget"
      eyebrow="Pianificazione"
      description="Limiti di spesa mensili o annuali, per categoria o per l’intero spazio."
    />

    <div class="mb-6 max-w-xs">
      <balance-button (click)="openCreate()">Nuovo budget</balance-button>
    </div>

    <div class="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Periodo budget">
      <button
        type="button"
        class="touch-target rounded-xl border px-3 text-sm font-semibold"
        [class.border-[var(--color-accent)]]="store.period() === monthlyPeriod"
        [class.bg-[var(--color-accent-soft)]]="store.period() === monthlyPeriod"
        [class.border-[var(--border-subtle)]]="store.period() !== monthlyPeriod"
        [attr.aria-pressed]="store.period() === monthlyPeriod"
        (click)="store.setPeriod(monthlyPeriod)"
      >
        Mensile
      </button>
      <button
        type="button"
        class="touch-target rounded-xl border px-3 text-sm font-semibold"
        [class.border-[var(--color-accent)]]="store.period() === yearlyPeriod"
        [class.bg-[var(--color-accent-soft)]]="store.period() === yearlyPeriod"
        [class.border-[var(--border-subtle)]]="store.period() !== yearlyPeriod"
        [attr.aria-pressed]="store.period() === yearlyPeriod"
        (click)="store.setPeriod(yearlyPeriod)"
      >
        Annuale
      </button>
    </div>

    <div class="mb-6 max-w-xs">
      @if (store.period() === monthlyPeriod) {
        <label class="mb-1 block text-sm font-medium" for="budget-month">Mese di riferimento</label>
        <input
          id="budget-month"
          type="month"
          class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
          [ngModel]="monthValue()"
          (ngModelChange)="onMonthChange($event)"
        />
      } @else {
        <label class="mb-1 block text-sm font-medium" for="budget-year">Anno di riferimento</label>
        <input
          id="budget-year"
          type="number"
          min="2000"
          max="2100"
          class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
          [ngModel]="yearValue()"
          (ngModelChange)="onYearChange($event)"
        />
      }
    </div>

    @if (store.loading()) {
      <balance-card>
        <balance-skeleton-loader label="Caricamento budget" [rows]="5" />
      </balance-card>
    } @else if (store.error()) {
      <balance-error-state
        title="Budget non disponibili"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else if (store.items().length === 0) {
      <balance-empty-state
        title="Nessun budget impostato"
        description="Crea un limite per una categoria o per tutto lo spazio di lavoro."
      >
        <balance-button (click)="openCreate()">Crea un budget</balance-button>
      </balance-empty-state>
    } @else {
      <ul class="grid gap-4 md:grid-cols-2">
        @for (budget of store.items(); track budget.id) {
          <li>
            <balance-card>
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <span
                    class="flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-semibold text-white"
                    [style.background]="budget.category?.color || 'var(--color-accent)'"
                    aria-hidden="true"
                  >
                    {{ budget.category ? budget.category.name.slice(0, 1) : 'T' }}
                  </span>
                  <div>
                    <h2 class="font-semibold">
                      {{ budget.category?.name || 'Tutto il workspace' }}
                    </h2>
                    <p class="text-sm text-[var(--text-muted)]">{{ periodLabel(budget.period) }}</p>
                  </div>
                </div>
                <balance-badge [tone]="statusTone(budget)">
                  <span aria-hidden="true">{{ statusIcon(budget) }}</span>
                  {{ statusLabel(budget) }}
                </balance-badge>
              </div>

              <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p class="text-[var(--text-muted)]">Speso</p>
                  <div class="tabular-nums">
                    <balance-amount-display
                      [amountCents]="budget.spentCents"
                      [currency]="currency()"
                      kind="EXPENSE"
                    />
                  </div>
                </div>
                <div>
                  <p class="text-[var(--text-muted)]">Limite</p>
                  <div class="tabular-nums">
                    <balance-amount-display
                      [amountCents]="budget.amountCents"
                      [currency]="currency()"
                      kind="BALANCE"
                    />
                  </div>
                </div>
              </div>
              <p class="mt-2 text-sm text-[var(--text-secondary)]">
                Rimanente
                <span class="tabular-nums font-semibold">
                  <balance-amount-display
                    [amountCents]="budget.remainingCents"
                    [currency]="currency()"
                    kind="BALANCE"
                  />
                </span>
              </p>

              <div class="mt-4">
                <div
                  class="relative h-3 overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                  role="progressbar"
                  [attr.aria-valuemin]="0"
                  [attr.aria-valuemax]="100"
                  [attr.aria-valuenow]="progressValue(budget)"
                  [attr.aria-label]="
                    'Utilizzo budget ' +
                    (budget.category?.name || 'workspace') +
                    ': ' +
                    progressValue(budget) +
                    '%'
                  "
                >
                  <div
                    class="h-full rounded-full"
                    [style.width.%]="store.progressWidth(budget)"
                    [style.background]="progressColor(budget)"
                  ></div>
                  @for (marker of budget.alertThresholds; track marker) {
                    <span
                      class="absolute top-0 h-full w-0.5 bg-[var(--text-muted)]"
                      [style.left.%]="marker > 100 ? 100 : marker"
                      [attr.title]="'Soglia ' + marker + '%'"
                    ></span>
                  }
                </div>
                <p class="mt-2 text-xs tabular-nums text-[var(--text-muted)]">
                  {{ progressValue(budget) }}% utilizzato
                  @if (budget.triggeredThreshold !== null) {
                    · soglia {{ budget.triggeredThreshold }}%
                  }
                </p>
              </div>

              <div class="mt-4 flex gap-2">
                <balance-button variant="secondary" (click)="openEdit(budget)">Modifica</balance-button>
                <balance-button variant="ghost" (click)="remove(budget)">Elimina</balance-button>
              </div>
            </balance-card>
          </li>
        }
      </ul>
    }

    <balance-modal
      [title]="editing() ? 'Modifica budget' : 'Nuovo budget'"
      description="Il limite è in euro e viene convertito in centesimi."
      [open]="modalOpen()"
      (closed)="closeModal()"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="save()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="budget-category">Categoria</label>
          <select
            id="budget-category"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formCategoryId()"
            (ngModelChange)="formCategoryId.set($event)"
            name="categoryId"
          >
            <option value="">Tutto il workspace</option>
            @for (category of categories.expenseCategories(); track category.id) {
              <option [value]="category.id">{{ category.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="budget-amount">Importo</label>
          <input
            id="budget-amount"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            inputmode="decimal"
            [ngModel]="formAmount()"
            (ngModelChange)="formAmount.set($event)"
            name="amount"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="budget-period">Periodo</label>
          <select
            id="budget-period"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formPeriod()"
            (ngModelChange)="formPeriod.set($event)"
            name="period"
          >
            <option value="MONTHLY">Mensile</option>
            <option value="YEARLY">Annuale</option>
          </select>
        </div>
        <label class="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            class="h-5 w-5"
            [ngModel]="formRollover()"
            (ngModelChange)="formRollover.set($event)"
            name="rollover"
          />
          Riporta il residuo al periodo successivo
        </label>
        <div>
          <label class="mb-1 block text-sm font-medium" for="budget-thresholds">
            Soglie di avviso (%)
          </label>
          <input
            id="budget-thresholds"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formThresholds()"
            (ngModelChange)="formThresholds.set($event)"
            name="thresholds"
          />
        </div>
        @if (formError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ formError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Salva budget</balance-button>
      </form>
    </balance-modal>
  `,
})
export class BudgetsPage {
  protected readonly store = inject(BudgetsStore);
  protected readonly categories = inject(CategoriesStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly monthlyPeriod = BudgetPeriod.MONTHLY;
  protected readonly yearlyPeriod = BudgetPeriod.YEARLY;
  protected readonly modalOpen = signal(false);
  protected readonly editing = signal<BudgetStatusDto | null>(null);
  protected readonly formCategoryId = signal('');
  protected readonly formAmount = signal('0,00');
  protected readonly formPeriod = signal<BudgetPeriod>(BudgetPeriod.MONTHLY);
  protected readonly formRollover = signal(false);
  protected readonly formThresholds = signal('50, 80, 100');
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly currency = computed(
    () => this.workspaces.activeWorkspace()?.currency ?? 'EUR',
  );
  protected readonly monthValue = computed(() => this.store.referenceDate().slice(0, 7));
  protected readonly yearValue = computed(() => Number(this.store.referenceDate().slice(0, 4)));

  protected periodLabel(period: BudgetPeriod): string {
    return BUDGET_PERIOD_LABELS[period];
  }

  protected statusLabel(budget: BudgetStatusDto): string {
    return BUDGET_STATUS_LABELS[this.store.statusFor(budget)];
  }

  protected statusIcon(budget: BudgetStatusDto): string {
    const status = this.store.statusFor(budget);
    if (status === 'EXCEEDED') {
      return '■';
    }
    if (status === 'WARNING') {
      return '▲';
    }
    return '●';
  }

  protected statusTone(budget: BudgetStatusDto): 'income' | 'warning' | 'expense' {
    const status = this.store.statusFor(budget);
    if (status === 'EXCEEDED') {
      return 'expense';
    }
    if (status === 'WARNING') {
      return 'warning';
    }
    return 'income';
  }

  protected progressValue(budget: BudgetStatusDto): number {
    return Math.round(budget.percentageUsed);
  }

  protected progressColor(budget: BudgetStatusDto): string {
    const status = this.store.statusFor(budget);
    if (status === 'EXCEEDED') {
      return 'var(--color-expense)';
    }
    if (status === 'WARNING') {
      return 'var(--color-warning)';
    }
    return 'var(--color-accent)';
  }

  protected onMonthChange(value: string): void {
    const [year, month] = value.split('-').map(Number);
    if (!year || !month) {
      return;
    }
    this.store.setReferenceDate(monthStartIso(year, month - 1));
  }

  protected onYearChange(value: number | string): void {
    const year = Number(value);
    if (!Number.isInteger(year)) {
      return;
    }
    this.store.setReferenceDate(yearStartIso(year));
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formCategoryId.set('');
    this.formAmount.set('0,00');
    this.formPeriod.set(this.store.period());
    this.formRollover.set(false);
    this.formThresholds.set(DEFAULT_ALERT_THRESHOLDS.join(', '));
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected openEdit(budget: BudgetStatusDto): void {
    this.editing.set(budget);
    this.formCategoryId.set(budget.categoryId ?? '');
    this.formAmount.set(centsToMajor(budget.amountCents).replace('.', ','));
    this.formPeriod.set(budget.period);
    this.formRollover.set(budget.rollover);
    this.formThresholds.set(budget.alertThresholds.join(', '));
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
  }

  protected async remove(budget: BudgetStatusDto): Promise<void> {
    try {
      await firstValueFrom(this.store.delete(budget.id));
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile eliminare il budget.'));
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
    if (amountCents <= 0) {
      this.formError.set('Inserisci un importo maggiore di zero.');
      return;
    }

    const thresholds = this.formThresholds()
      .split(',')
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isInteger(item) && item > 0);
    const payload: CreateBudgetRequest = {
      categoryId: this.formCategoryId() || null,
      period: this.formPeriod(),
      amountCents,
      rollover: this.formRollover(),
      alertThresholds: thresholds.length > 0 ? thresholds : [...DEFAULT_ALERT_THRESHOLDS],
      startsAt: this.store.referenceDate(),
    };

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
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile salvare il budget.'));
    } finally {
      this.saving.set(false);
    }
  }
}
