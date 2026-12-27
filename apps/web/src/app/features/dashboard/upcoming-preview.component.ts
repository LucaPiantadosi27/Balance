import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { daysUntil, formatItalianDate, formatItalianDateTime } from '../../core/money/parse-major-amount';
import { RemindersStore } from '../../core/reminders/reminders.store';
import { SubscriptionsStore } from '../../core/subscriptions/subscriptions.store';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { CardComponent } from '../../shared/ui/card/card.component';

@Component({
  selector: 'balance-upcoming-preview',
  imports: [RouterLink, CardComponent, BadgeComponent, AmountDisplayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-card>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <h2 class="text-base font-semibold">Prossime scadenze e rinnovi</h2>
        <div class="flex flex-wrap gap-2 text-sm">
          <a class="touch-target inline-flex items-center font-semibold text-[var(--color-accent)]" routerLink="/subscriptions">
            Abbonamenti
          </a>
          <a class="touch-target inline-flex items-center font-semibold text-[var(--color-accent)]" routerLink="/reminders">
            Scadenze
          </a>
        </div>
      </div>

      @if (unavailable()) {
        <p class="mt-3 text-sm text-[var(--text-secondary)]">
          Anteprima non disponibile al momento. Apri Abbonamenti o Scadenze per i dettagli.
        </p>
      } @else if (renewals().length === 0 && dues().length === 0) {
        <p class="mt-3 text-sm text-[var(--text-secondary)]">
          Nessun rinnovo o scadenza in arrivo.
        </p>
      } @else {
        <ul class="mt-3 flex flex-col gap-3">
          @for (item of renewals(); track item.id) {
            <li class="flex items-center justify-between gap-3">
              <div>
                <p class="font-medium">{{ item.name }}</p>
                <balance-badge>Rinnovo {{ formatDate(item.nextRenewalDate) }}</balance-badge>
              </div>
              <balance-amount-display
                [amountCents]="item.amountCents"
                [currency]="item.currency"
                kind="EXPENSE"
              />
            </li>
          }
          @for (item of dues(); track item.id) {
            <li class="flex items-center justify-between gap-3">
              <div>
                <p class="font-medium">{{ item.title }}</p>
                <balance-badge [tone]="daysUntil(item.dueAt) < 0 ? 'expense' : 'warning'">
                  {{ formatDue(item.dueAt) }}
                </balance-badge>
              </div>
              @if (item.amountCents !== null) {
                <balance-amount-display
                  [amountCents]="item.amountCents"
                  [currency]="currency()"
                  kind="EXPENSE"
                />
              }
            </li>
          }
        </ul>
      }
    </balance-card>
  `,
})
export class UpcomingPreviewComponent {
  private readonly subscriptions = inject(SubscriptionsStore);
  private readonly reminders = inject(RemindersStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly currency = computed(
    () => this.workspaces.activeWorkspace()?.currency ?? 'EUR',
  );
  protected readonly unavailable = computed(
    () => !!this.subscriptions.error() && !!this.reminders.error(),
  );
  protected readonly renewals = computed(() =>
    this.subscriptions.error() ? [] : this.subscriptions.upcoming().slice(0, 3),
  );
  protected readonly dues = computed(() => {
    if (this.reminders.error()) {
      return [];
    }
    return [...this.reminders.overdue(), ...this.reminders.upcoming()].slice(0, 3);
  });

  protected formatDate(iso: string): string {
    return formatItalianDate(iso);
  }

  protected formatDue(iso: string): string {
    return formatItalianDateTime(iso);
  }

  protected daysUntil(iso: string): number {
    return daysUntil(iso);
  }
}
