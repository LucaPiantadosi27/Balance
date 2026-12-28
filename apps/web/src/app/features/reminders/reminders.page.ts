import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReminderPriority, WorkspaceType, centsToMajor } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { REMINDER_PRIORITY_LABELS } from '../../core/labels/italian';
import { MembersStore } from '../../core/members/members.store';
import {
  dateTimeLocalToIso,
  formatItalianDateTime,
  isoToDateTimeLocal,
  parseMajorAmountToCents,
} from '../../core/money/parse-major-amount';
import {
  CreateReminderRequest,
  ReminderDto,
  ReminderStatusFilter,
} from '../../core/reminders/reminder.models';
import { RemindersStore } from '../../core/reminders/reminders.store';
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
  selector: 'balance-reminders-page',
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
      title="Scadenze"
      eyebrow="Promemoria"
      description="Checklist di scadenze finanziarie e personali dello spazio attivo."
    />

    <div class="mb-6 max-w-xs">
      <balance-button (click)="openCreate()">Nuova scadenza</balance-button>
    </div>

    <balance-card>
      <form class="grid gap-3 md:grid-cols-3" (ngSubmit)="applyFilters()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-status">Stato</label>
          <select
            id="reminder-status"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="status()"
            (ngModelChange)="status.set($event)"
            name="status"
          >
            <option value="OPEN">Aperti</option>
            <option value="COMPLETED">Completati</option>
            <option value="ALL">Tutti</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-priority">Priorità</label>
          <select
            id="reminder-priority"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="priority()"
            (ngModelChange)="priority.set($event)"
            name="priority"
          >
            <option value="">Tutte</option>
            <option value="HIGH">Alta</option>
            <option value="MEDIUM">Media</option>
            <option value="LOW">Bassa</option>
          </select>
        </div>
        @if (isShared()) {
          <div>
            <label class="mb-1 block text-sm font-medium" for="reminder-assignee">Assegnato a</label>
            <select
              id="reminder-assignee"
              class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="assignedToUserId()"
              (ngModelChange)="assignedToUserId.set($event)"
              name="assignedTo"
            >
              <option value="">Tutti i membri</option>
              @for (member of members.members(); track member.userId) {
                <option [value]="member.userId">{{ member.name }}</option>
              }
            </select>
          </div>
        }
        <div class="md:col-span-3">
          <balance-button type="submit">Applica filtri</balance-button>
        </div>
      </form>
    </balance-card>

    @if (store.loading()) {
      <div class="mt-6">
        <balance-card>
          <balance-skeleton-loader label="Caricamento scadenze" [rows]="5" />
        </balance-card>
      </div>
    } @else if (store.error()) {
      <div class="mt-6">
        <balance-error-state
          title="Scadenze non disponibili"
          [message]="store.error() ?? ''"
          (retry)="store.load()"
        />
      </div>
    } @else if (store.items().length === 0) {
      <div class="mt-6">
        <balance-empty-state
          title="Nessuna scadenza"
          description="Aggiungi un promemoria per bollette, rinnovi o impegni dello spazio."
        >
          <balance-button (click)="openCreate()">Crea una scadenza</balance-button>
        </balance-empty-state>
      </div>
    } @else {
      <div class="mt-6 flex flex-col gap-6">
        @for (group of groups(); track group.id) {
          @if (group.items.length > 0) {
            <section>
              <h2 class="mb-3 text-base font-semibold">{{ group.label }}</h2>
              <ul class="flex flex-col gap-3">
                @for (item of group.items; track item.id) {
                  <li>
                    <balance-card>
                      <div class="flex items-start gap-3">
                        <input
                          class="mt-1 h-5 w-5"
                          type="checkbox"
                          [checked]="!!item.completedAt"
                          [attr.aria-label]="
                            item.completedAt
                              ? 'Riapri scadenza ' + item.title
                              : 'Completa scadenza ' + item.title
                          "
                          (change)="toggleComplete(item, $event)"
                        />
                        <div class="min-w-0 flex-1">
                          <div class="flex flex-wrap items-center gap-2">
                            <p class="font-semibold" [class.line-through]="!!item.completedAt">
                              {{ item.title }}
                            </p>
                            <balance-badge [tone]="priorityTone(item.priority)">
                              <span aria-hidden="true">{{ priorityIcon(item.priority) }}</span>
                              {{ priorityLabel(item.priority) }}
                            </balance-badge>
                          </div>
                          @if (item.description) {
                            <p class="mt-1 text-sm text-[var(--text-secondary)]">{{ item.description }}</p>
                          }
                          <p class="mt-2 text-sm text-[var(--text-muted)]">
                            Scadenza: {{ formatDue(item.dueAt) }}
                          </p>
                          @if (item.amountCents !== null) {
                            <div class="mt-2 tabular-nums">
                              <balance-amount-display
                                [amountCents]="item.amountCents"
                                [currency]="currency()"
                                kind="EXPENSE"
                              />
                            </div>
                          }
                          <div class="mt-3 flex gap-2">
                            <balance-button variant="secondary" (click)="openEdit(item)">
                              Modifica
                            </balance-button>
                            <balance-button variant="ghost" (click)="remove(item)">Elimina</balance-button>
                          </div>
                        </div>
                      </div>
                    </balance-card>
                  </li>
                }
              </ul>
            </section>
          }
        }
      </div>
    }

    <balance-modal
      [title]="editing() ? 'Modifica scadenza' : 'Nuova scadenza'"
      description="Imposta titolo, data e priorità. L’importo è opzionale."
      [open]="modalOpen()"
      (closed)="closeModal()"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="save()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-title">Titolo</label>
          <input
            id="reminder-title"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formTitle()"
            (ngModelChange)="formTitle.set($event)"
            name="title"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-description">Descrizione</label>
          <textarea
            id="reminder-description"
            class="min-h-24 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
            [ngModel]="formDescription()"
            (ngModelChange)="formDescription.set($event)"
            name="description"
          ></textarea>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-due">Scadenza</label>
          <input
            id="reminder-due"
            type="datetime-local"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formDueAt()"
            (ngModelChange)="formDueAt.set($event)"
            name="dueAt"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-form-priority">Priorità</label>
          <select
            id="reminder-form-priority"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formPriority()"
            (ngModelChange)="formPriority.set($event)"
            name="formPriority"
          >
            <option value="HIGH">Alta</option>
            <option value="MEDIUM">Media</option>
            <option value="LOW">Bassa</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-amount">Importo (opzionale)</label>
          <input
            id="reminder-amount"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            inputmode="decimal"
            [ngModel]="formAmount()"
            (ngModelChange)="formAmount.set($event)"
            name="amount"
          />
        </div>
        @if (isShared()) {
          <div>
            <label class="mb-1 block text-sm font-medium" for="reminder-form-assignee">Assegnato a</label>
            <select
              id="reminder-form-assignee"
              class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              [ngModel]="formAssignedTo()"
              (ngModelChange)="formAssignedTo.set($event)"
              name="formAssignedTo"
            >
              <option value="">Nessuno</option>
              @for (member of members.members(); track member.userId) {
                <option [value]="member.userId">{{ member.name }}</option>
              }
            </select>
          </div>
        }
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-rule">Regola di ricorrenza</label>
          <input
            id="reminder-rule"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            placeholder="Es. FREQ=MONTHLY"
            [ngModel]="formRecurrence()"
            (ngModelChange)="formRecurrence.set($event)"
            name="recurrence"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="reminder-before">Promemoria (minuti prima)</label>
          <input
            id="reminder-before"
            type="number"
            min="0"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="formRemindBefore()"
            (ngModelChange)="formRemindBefore.set($event)"
            name="remindBefore"
          />
        </div>
        @if (formError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ formError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Salva scadenza</balance-button>
      </form>
    </balance-modal>
  `,
})
export class RemindersPage {
  protected readonly store = inject(RemindersStore);
  protected readonly members = inject(MembersStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly status = signal<ReminderStatusFilter>('ALL');
  protected readonly priority = signal<ReminderPriority | ''>('');
  protected readonly assignedToUserId = signal('');
  protected readonly modalOpen = signal(false);
  protected readonly editing = signal<ReminderDto | null>(null);
  protected readonly formTitle = signal('');
  protected readonly formDescription = signal('');
  protected readonly formDueAt = signal(isoToDateTimeLocal(new Date().toISOString()));
  protected readonly formPriority = signal<ReminderPriority>(ReminderPriority.MEDIUM);
  protected readonly formAmount = signal('');
  protected readonly formAssignedTo = signal('');
  protected readonly formRecurrence = signal('');
  protected readonly formRemindBefore = signal(60);
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly isShared = computed(
    () => this.workspaces.activeWorkspace()?.type === WorkspaceType.SHARED,
  );
  protected readonly currency = computed(
    () => this.workspaces.activeWorkspace()?.currency ?? 'EUR',
  );
  protected readonly groups = computed(() => [
    { id: 'overdue', label: 'In ritardo', items: this.store.overdue() },
    { id: 'upcoming', label: 'Prossime', items: this.store.upcoming() },
    { id: 'completed', label: 'Completate', items: this.store.completed() },
  ]);

  protected priorityLabel(priority: ReminderPriority): string {
    return REMINDER_PRIORITY_LABELS[priority];
  }

  protected priorityIcon(priority: ReminderPriority): string {
    if (priority === ReminderPriority.HIGH) {
      return '▲';
    }
    if (priority === ReminderPriority.LOW) {
      return '▽';
    }
    return '●';
  }

  protected priorityTone(priority: ReminderPriority): 'expense' | 'warning' | 'neutral' {
    if (priority === ReminderPriority.HIGH) {
      return 'expense';
    }
    if (priority === ReminderPriority.MEDIUM) {
      return 'warning';
    }
    return 'neutral';
  }

  protected formatDue(iso: string): string {
    return formatItalianDateTime(iso);
  }

  protected applyFilters(): void {
    this.store.setFilters({
      status: this.status(),
      priority: this.priority(),
      assignedToUserId: this.assignedToUserId() || undefined,
    });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formTitle.set('');
    this.formDescription.set('');
    this.formDueAt.set(isoToDateTimeLocal(new Date().toISOString()));
    this.formPriority.set(ReminderPriority.MEDIUM);
    this.formAmount.set('');
    this.formAssignedTo.set('');
    this.formRecurrence.set('');
    this.formRemindBefore.set(60);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected openEdit(item: ReminderDto): void {
    this.editing.set(item);
    this.formTitle.set(item.title);
    this.formDescription.set(item.description ?? '');
    this.formDueAt.set(isoToDateTimeLocal(item.dueAt));
    this.formPriority.set(item.priority);
    this.formAmount.set(item.amountCents !== null ? centsToMajor(item.amountCents).replace('.', ',') : '');
    this.formAssignedTo.set(item.assignedToUserId ?? '');
    this.formRecurrence.set(item.recurrenceRule ?? '');
    this.formRemindBefore.set(item.remindBeforeMinutes ?? 60);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    this.modalOpen.set(false);
  }

  protected async toggleComplete(item: ReminderDto, event: Event): Promise<void> {
    const input = event.target;
    const completed = input instanceof HTMLInputElement ? input.checked : !item.completedAt;
    try {
      await firstValueFrom(this.store.complete(item.id, completed));
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile aggiornare la scadenza.'));
    }
  }

  protected async remove(item: ReminderDto): Promise<void> {
    try {
      await firstValueFrom(this.store.delete(item.id));
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile eliminare la scadenza.'));
    }
  }

  protected async save(): Promise<void> {
    const title = this.formTitle().trim();
    if (!title) {
      this.formError.set('Inserisci il titolo della scadenza.');
      return;
    }

    let amountCents: number | null = null;
    if (this.formAmount().trim()) {
      try {
        amountCents = parseMajorAmountToCents(this.formAmount());
      } catch {
        this.formError.set('Inserisci un importo valido.');
        return;
      }
    }

    const payload: CreateReminderRequest = {
      title,
      description: this.formDescription().trim() || null,
      dueAt: dateTimeLocalToIso(this.formDueAt()),
      priority: this.formPriority(),
      amountCents,
      assignedToUserId: this.formAssignedTo() || null,
      recurrenceRule: this.formRecurrence().trim() || null,
      remindBeforeMinutes: Number(this.formRemindBefore()) || null,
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
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile salvare la scadenza.'));
    } finally {
      this.saving.set(false);
    }
  }
}
