import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  SplitShareType,
  TransactionType,
  WorkspaceType,
  centsToMajor,
} from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { AccountsStore } from '../../core/accounts/accounts.store';
import { AuthStore } from '../../core/auth/auth.store';
import { CategoriesStore } from '../../core/categories/categories.store';
import { QuickAddService } from '../../core/layout/quick-add.service';
import { MembersStore } from '../../core/members/members.store';
import {
  dateInputToIso,
  parseMajorAmountToCents,
  todayIsoDate,
} from '../../core/money/parse-major-amount';
import { SharedStore } from '../../core/shared/shared.store';
import { computeSplits } from '../../core/transactions/split-math';
import { TransactionsStore } from '../../core/transactions/transactions.store';
import { DashboardStore } from '../../core/dashboard/dashboard.store';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import {
  SPLIT_SHARE_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '../../core/labels/italian';
import { ButtonComponent } from '../../shared/ui/button/button.component';

@Component({
  selector: 'balance-quick-add-form',
  imports: [FormsModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="flex flex-col gap-4" (ngSubmit)="submit()">
      <div>
        <label class="mb-1 block text-sm font-medium" for="quick-add-amount">Importo</label>
        <input
          id="quick-add-amount"
          class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-lg"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0,00"
          [ngModel]="amountMajor()"
          (ngModelChange)="amountMajor.set($event)"
          name="amount"
        />
      </div>

      <fieldset>
        <legend class="mb-2 text-sm font-medium">Tipo</legend>
        <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo di movimento">
          @for (option of typeOptions; track option) {
            <button
              type="button"
              class="touch-target rounded-xl border px-2 text-sm font-semibold"
              [class.border-[var(--color-accent)]]="type() === option"
              [class.bg-[var(--color-accent-soft)]]="type() === option"
              [class.border-[var(--border-subtle)]]="type() !== option"
              [attr.aria-pressed]="type() === option"
              (click)="type.set(option)"
            >
              {{ typeLabel(option) }}
            </button>
          }
        </div>
      </fieldset>

      <div>
        <label class="mb-1 block text-sm font-medium" for="quick-add-account">
          {{ type() === transferType ? 'Conto di origine' : 'Conto' }}
        </label>
        <select
          id="quick-add-account"
          class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
          [ngModel]="accountId()"
          (ngModelChange)="accountId.set($event)"
          name="accountId"
        >
          <option value="">Seleziona un conto</option>
          @for (account of accounts.activeAccounts(); track account.id) {
            <option [value]="account.id">{{ account.name }}</option>
          }
        </select>
      </div>

      @if (type() === transferType) {
        <div>
          <label class="mb-1 block text-sm font-medium" for="quick-add-transfer-account">
            Conto di destinazione
          </label>
          <select
            id="quick-add-transfer-account"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="transferAccountId()"
            (ngModelChange)="transferAccountId.set($event)"
            name="transferAccountId"
          >
            <option value="">Seleziona il conto di destinazione</option>
            @for (account of destinationAccounts(); track account.id) {
              <option [value]="account.id">{{ account.name }}</option>
            }
          </select>
        </div>
      } @else {
        <fieldset>
          <legend class="mb-2 text-sm font-medium">Categoria</legend>
          <div class="flex flex-wrap gap-2">
            @for (category of visibleCategories(); track category.id) {
              <button
                type="button"
                class="touch-target rounded-full border px-3 text-sm"
                [class.border-[var(--color-accent)]]="categoryId() === category.id"
                [class.bg-[var(--color-accent-soft)]]="categoryId() === category.id"
                [class.border-[var(--border-subtle)]]="categoryId() !== category.id"
                [attr.aria-pressed]="categoryId() === category.id"
                (click)="categoryId.set(category.id)"
              >
                <span
                  class="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                  [style.background]="category.color"
                  aria-hidden="true"
                ></span>
                {{ category.name }}
              </button>
            }
          </div>
        </fieldset>
      }

      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="mb-1 block text-sm font-medium" for="quick-add-date">Data</label>
          <input
            id="quick-add-date"
            type="date"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="occurredOn()"
            (ngModelChange)="occurredOn.set($event)"
            name="occurredOn"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="quick-add-description">
            Descrizione (facoltativa)
          </label>
          <input
            id="quick-add-description"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            placeholder="Es. Spesa al supermercato"
            [ngModel]="description()"
            (ngModelChange)="description.set($event)"
            name="description"
          />
        </div>
      </div>

      @if (canSplit()) {
        <details class="rounded-2xl border border-[var(--border-subtle)] p-3" [open]="splitOpen()">
          <summary class="cursor-pointer text-sm font-semibold">Dividi spesa</summary>
          <div class="mt-3 flex flex-col gap-3">
            <label class="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                [ngModel]="splitEnabled()"
                (ngModelChange)="splitEnabled.set($event)"
                name="splitEnabled"
              />
              Attiva la divisione tra i membri
            </label>

            @if (splitEnabled()) {
              <div>
                <label class="mb-1 block text-sm font-medium" for="quick-add-payer">Pagato da</label>
                <select
                  id="quick-add-payer"
                  class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  [ngModel]="paidByUserId()"
                  (ngModelChange)="paidByUserId.set($event)"
                  name="paidByUserId"
                >
                  @for (member of members.members(); track member.userId) {
                    <option [value]="member.userId">{{ member.name }}</option>
                  }
                </select>
              </div>

              <div class="grid grid-cols-3 gap-2">
                @for (share of shareTypes; track share) {
                  <button
                    type="button"
                    class="touch-target rounded-xl border px-2 text-xs font-semibold"
                    [class.border-[var(--color-accent)]]="shareType() === share"
                    [class.bg-[var(--color-accent-soft)]]="shareType() === share"
                    [class.border-[var(--border-subtle)]]="shareType() !== share"
                    (click)="shareType.set(share)"
                  >
                    {{ shareLabel(share) }}
                  </button>
                }
              </div>

              <ul class="flex flex-col gap-2">
                @for (member of members.members(); track member.userId) {
                  <li class="flex items-center gap-2">
                    <label class="flex min-h-11 flex-1 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        [checked]="isParticipant(member.userId)"
                        (change)="toggleParticipant(member.userId)"
                      />
                      {{ member.name }}
                    </label>
                    @if (shareType() === percentageShare && isParticipant(member.userId)) {
                      <input
                        class="tabular-nums w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2"
                        inputmode="decimal"
                        [attr.aria-label]="'Percentuale di ' + member.name"
                        [ngModel]="percentageFor(member.userId)"
                        (ngModelChange)="setPercentage(member.userId, $event)"
                        [name]="'pct-' + member.userId"
                      />
                    }
                    @if (shareType() === exactShare && isParticipant(member.userId)) {
                      <input
                        class="tabular-nums w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2"
                        inputmode="decimal"
                        [attr.aria-label]="'Importo di ' + member.name"
                        [ngModel]="exactFor(member.userId)"
                        (ngModelChange)="setExact(member.userId, $event)"
                        [name]="'exact-' + member.userId"
                      />
                    }
                  </li>
                }
              </ul>

              <p class="text-sm text-[var(--text-secondary)]" aria-live="polite">
                {{ splitStatus() }}
              </p>
            }
          </div>
        </details>
      }

      @if (formError()) {
        <p class="text-sm text-[var(--color-expense)]" role="alert">{{ formError() }}</p>
      }

      <balance-button type="submit" [loading]="saving()">Salva movimento</balance-button>
    </form>
  `,
})
export class QuickAddFormComponent {
  private readonly quickAdd = inject(QuickAddService);
  private readonly workspaces = inject(WorkspaceStore);
  private readonly authStore = inject(AuthStore);
  private readonly transactions = inject(TransactionsStore);
  private readonly dashboard = inject(DashboardStore);
  private readonly shared = inject(SharedStore);
  protected readonly accounts = inject(AccountsStore);
  protected readonly categories = inject(CategoriesStore);
  protected readonly members = inject(MembersStore);

  protected readonly typeOptions = [
    TransactionType.EXPENSE,
    TransactionType.INCOME,
    TransactionType.TRANSFER,
  ];
  protected readonly shareTypes = [
    SplitShareType.EQUAL,
    SplitShareType.PERCENTAGE,
    SplitShareType.EXACT,
  ];
  protected readonly transferType = TransactionType.TRANSFER;
  protected readonly percentageShare = SplitShareType.PERCENTAGE;
  protected readonly exactShare = SplitShareType.EXACT;

  protected readonly amountMajor = signal('');
  protected readonly type = signal<TransactionType>(TransactionType.EXPENSE);
  protected readonly accountId = signal('');
  protected readonly transferAccountId = signal('');
  protected readonly categoryId = signal('');
  protected readonly occurredOn = signal(todayIsoDate());
  protected readonly description = signal('');
  protected readonly splitOpen = signal(false);
  protected readonly splitEnabled = signal(false);
  protected readonly paidByUserId = signal('');
  protected readonly shareType = signal<SplitShareType>(SplitShareType.EQUAL);
  protected readonly participantIds = signal<string[]>([]);
  protected readonly percentages = signal<Record<string, string>>({});
  protected readonly exactAmounts = signal<Record<string, string>>({});
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly destinationAccounts = computed(() =>
    this.accounts.activeAccounts().filter((account) => account.id !== this.accountId()),
  );

  protected readonly visibleCategories = computed(() =>
    this.type() === TransactionType.INCOME
      ? this.categories.incomeCategories()
      : this.categories.expenseCategories(),
  );

  protected readonly canSplit = computed(
    () =>
      this.workspaces.activeWorkspace()?.type === WorkspaceType.SHARED &&
      this.type() === TransactionType.EXPENSE,
  );

  protected readonly amountCents = computed(() => {
    try {
      return parseMajorAmountToCents(this.amountMajor());
    } catch {
      return 0;
    }
  });

  protected readonly splitPreview = computed(() => {
    if (!this.splitEnabled() || !this.canSplit()) {
      return { splits: [], error: null, allocatedCents: 0 };
    }
    return computeSplits(
      this.amountCents(),
      this.shareType(),
      this.participantIds().map((userId) => ({
        userId,
        percentage: Number((this.percentages()[userId] ?? '0').replace(',', '.')),
        amountCents: this.safeExactCents(userId),
      })),
      this.paidByUserId() || null,
    );
  });

  constructor() {
    effect(() => {
      const open = this.quickAdd.isOpen();
      const preset = this.quickAdd.preset();
      if (!open) {
        return;
      }
      untracked(() => this.resetForm(preset.type ?? TransactionType.EXPENSE));
    });

    effect(() => {
      const firstAccount = this.accounts.activeAccounts()[0];
      if (firstAccount && !this.accountId()) {
        untracked(() => this.accountId.set(firstAccount.id));
      }
    });

    effect(() => {
      const members = this.members.members();
      const currentUserId = this.authStore.user()?.id ?? members[0]?.userId ?? '';
      if (members.length > 0 && this.participantIds().length === 0) {
        untracked(() => {
          this.participantIds.set(members.map((member) => member.userId));
          this.paidByUserId.set(currentUserId);
        });
      }
    });
  }

  protected typeLabel(type: TransactionType): string {
    return TRANSACTION_TYPE_LABELS[type];
  }

  protected shareLabel(share: SplitShareType): string {
    return SPLIT_SHARE_LABELS[share];
  }

  protected isParticipant(userId: string): boolean {
    return this.participantIds().includes(userId);
  }

  protected toggleParticipant(userId: string): void {
    this.participantIds.update((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  protected percentageFor(userId: string): string {
    return this.percentages()[userId] ?? '';
  }

  protected setPercentage(userId: string, value: string): void {
    this.percentages.update((current) => ({ ...current, [userId]: value }));
  }

  protected exactFor(userId: string): string {
    return this.exactAmounts()[userId] ?? '';
  }

  protected setExact(userId: string, value: string): void {
    this.exactAmounts.update((current) => ({ ...current, [userId]: value }));
  }

  protected splitStatus(): string {
    const preview = this.splitPreview();
    if (preview.error) {
      return preview.error;
    }
    if (preview.splits.length === 0) {
      return 'Seleziona i partecipanti per vedere la divisione.';
    }
    return `Totale diviso: ${centsToMajor(preview.allocatedCents)} su ${centsToMajor(this.amountCents())}`;
  }

  protected async submit(): Promise<void> {
    this.formError.set(null);
    let amountCents: number;
    try {
      amountCents = parseMajorAmountToCents(this.amountMajor());
    } catch {
      this.formError.set('Inserisci un importo valido, ad esempio 12,50.');
      return;
    }
    if (amountCents <= 0) {
      this.formError.set('L’importo deve essere maggiore di zero.');
      return;
    }
    if (!this.accountId()) {
      this.formError.set('Seleziona un conto.');
      return;
    }
    if (this.type() === TransactionType.TRANSFER) {
      if (!this.transferAccountId() || this.transferAccountId() === this.accountId()) {
        this.formError.set('Scegli un conto di destinazione diverso da quello di origine.');
        return;
      }
    }

    const splitPreview = this.splitPreview();
    if (this.splitEnabled() && this.canSplit() && splitPreview.error) {
      this.formError.set(splitPreview.error);
      return;
    }

    this.saving.set(true);
    try {
      await firstValueFrom(
        this.transactions.create({
          accountId: this.accountId(),
          transferAccountId:
            this.type() === TransactionType.TRANSFER ? this.transferAccountId() : null,
          categoryId: this.type() === TransactionType.TRANSFER ? null : this.categoryId() || null,
          paidByUserId:
            this.splitEnabled() && this.canSplit()
              ? this.paidByUserId() || this.authStore.user()?.id || null
              : this.authStore.user()?.id || null,
          type: this.type(),
          amountCents,
          description: this.description().trim() || this.typeLabel(this.type()),
          occurredAt: dateInputToIso(this.occurredOn()),
          splits:
            this.splitEnabled() && this.canSplit() && this.type() === TransactionType.EXPENSE
              ? splitPreview.splits
              : undefined,
        }),
      );
      this.accounts.load();
      this.dashboard.load();
      this.shared.load();
      this.quickAdd.close();
    } catch (error) {
      this.formError.set(
        readApiErrorMessage(error, 'Non è stato possibile salvare il movimento.'),
      );
    } finally {
      this.saving.set(false);
    }
  }

  private resetForm(type: TransactionType): void {
    this.amountMajor.set('');
    this.type.set(type);
    this.transferAccountId.set('');
    this.categoryId.set('');
    this.occurredOn.set(todayIsoDate());
    this.description.set('');
    this.splitOpen.set(type === TransactionType.EXPENSE);
    this.splitEnabled.set(false);
    this.shareType.set(SplitShareType.EQUAL);
    this.formError.set(null);
    const firstAccount = this.accounts.activeAccounts()[0];
    this.accountId.set(firstAccount?.id ?? '');
  }

  private safeExactCents(userId: string): number {
    try {
      return parseMajorAmountToCents(this.exactAmounts()[userId] ?? '0');
    } catch {
      return 0;
    }
  }
}
