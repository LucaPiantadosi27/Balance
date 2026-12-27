import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkspaceType, centsToMajor } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { MembersStore } from '../../core/members/members.store';
import { formatItalianDateTime, parseMajorAmountToCents } from '../../core/money/parse-major-amount';
import { BalanceTransferDto } from '../../core/shared/shared.models';
import { SharedStore } from '../../core/shared/shared.store';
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
  selector: 'balance-shared-page',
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
      title="Spese condivise"
      eyebrow="Saldi"
      description="Chi deve cosa a chi nello spazio condiviso attivo."
    />

    @if (!isShared()) {
      <balance-empty-state
        title="Gli spazi condivisi servono a dividere le spese"
        description="Nel tuo spazio personale non ci sono saldi tra membri. Passa a uno spazio condiviso dallo switcher, oppure creane uno nuovo per registrare chi ha pagato e chi deve rimborsare."
      >
        <p class="text-sm text-[var(--text-secondary)]">
          Usa il selettore in alto per cambiare spazio, oppure crea uno spazio condiviso.
        </p>
      </balance-empty-state>
    } @else if (store.loading()) {
      <balance-card>
        <balance-skeleton-loader label="Caricamento saldi condivisi" [rows]="5" />
      </balance-card>
    } @else if (store.error()) {
      <balance-error-state
        title="Saldi non disponibili"
        [message]="store.error() ?? ''"
        (retry)="store.load()"
      />
    } @else {
      <section class="mb-6">
        <h2 class="mb-3 text-base font-semibold">Chi deve cosa a chi</h2>
        @if (store.balances().transfers.length === 0) {
          <balance-empty-state
            title="Nessun rimborso in sospeso"
            description="Quando registrerete spese divise, qui compariranno i saldi semplificati."
          />
        } @else {
          <ul class="grid gap-3 md:grid-cols-2">
            @for (transfer of store.balances().transfers; track transfer.fromUserId + transfer.toUserId) {
              <li>
                <balance-card>
                  <p class="text-sm text-[var(--text-muted)]">Direzione del rimborso</p>
                  <p class="mt-2 font-semibold">
                    <span aria-hidden="true">↗</span>
                    {{ transfer.fromUserName }} deve a {{ transfer.toUserName }}
                  </p>
                  <div class="mt-2 tabular-nums">
                    <balance-amount-display
                      [amountCents]="transfer.amountCents"
                      [currency]="store.balances().currency"
                      kind="EXPENSE"
                    />
                  </div>
                  <div class="mt-4 max-w-xs">
                    <balance-button (click)="openSettle(transfer)">Salda</balance-button>
                  </div>
                </balance-card>
              </li>
            }
          </ul>
        }
      </section>

      <section class="mb-6">
        <h2 class="mb-3 text-base font-semibold">Saldo netto dei membri</h2>
        <ul class="grid gap-3 md:grid-cols-2">
          @for (member of store.balances().members; track member.userId) {
            <li>
              <balance-card>
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="font-semibold">{{ member.name }}</p>
                    <p class="mt-1 text-sm text-[var(--text-secondary)]">
                      {{ netLabel(member.netBalanceCents) }}
                    </p>
                  </div>
                  <balance-badge [tone]="member.netBalanceCents >= 0 ? 'income' : 'expense'">
                    {{ member.netBalanceCents >= 0 ? 'A credito' : 'In debito' }}
                  </balance-badge>
                </div>
                <div class="mt-3 tabular-nums">
                  <balance-amount-display
                    [amountCents]="member.netBalanceCents"
                    [currency]="store.balances().currency"
                    kind="BALANCE"
                  />
                </div>
              </balance-card>
            </li>
          }
        </ul>
      </section>

      <section>
        <h2 class="mb-3 text-base font-semibold">Storico rimborsi</h2>
        @if (store.settlements().length === 0) {
          <balance-empty-state
            title="Nessun rimborso registrato"
            description="Quando saldi un debito, il movimento comparirà in questo elenco."
          />
        } @else {
          <ul class="flex flex-col gap-2">
            @for (settlement of store.settlements(); track settlement.id) {
              <li>
                <balance-card>
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <p class="font-medium">
                        {{ memberName(settlement.fromUserId) }} ha rimborsato
                        {{ memberName(settlement.toUserId) }}
                      </p>
                      <p class="text-sm text-[var(--text-muted)]">
                        {{ formatDate(settlement.settledAt) }}
                      </p>
                    </div>
                    <div class="tabular-nums">
                      <balance-amount-display
                        [amountCents]="settlement.amountCents"
                        [currency]="settlement.currency"
                        kind="TRANSFER"
                      />
                    </div>
                  </div>
                </balance-card>
              </li>
            }
          </ul>
        }
      </section>
    }

    <balance-modal
      title="Registra rimborso"
      description="Conferma importo, chi paga e chi riceve."
      [open]="settleOpen()"
      (closed)="settleOpen.set(false)"
    >
      <form class="flex flex-col gap-4" (ngSubmit)="submitSettle()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="settle-from">Da</label>
          <select
            id="settle-from"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="fromUserId()"
            (ngModelChange)="fromUserId.set($event)"
            name="fromUserId"
          >
            @for (member of members.members(); track member.userId) {
              <option [value]="member.userId">{{ member.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="settle-to">A</label>
          <select
            id="settle-to"
            class="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            [ngModel]="toUserId()"
            (ngModelChange)="toUserId.set($event)"
            name="toUserId"
          >
            @for (member of members.members(); track member.userId) {
              <option [value]="member.userId">{{ member.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="settle-amount">Importo</label>
          <input
            id="settle-amount"
            class="tabular-nums w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
            inputmode="decimal"
            [ngModel]="amountMajor()"
            (ngModelChange)="amountMajor.set($event)"
            name="amountMajor"
          />
        </div>
        @if (settleError()) {
          <p class="text-sm text-[var(--color-expense)]" role="alert">{{ settleError() }}</p>
        }
        <balance-button type="submit" [loading]="saving()">Conferma rimborso</balance-button>
      </form>
    </balance-modal>
  `,
})
export class SharedPage {
  protected readonly store = inject(SharedStore);
  protected readonly members = inject(MembersStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly settleOpen = signal(false);
  protected readonly fromUserId = signal('');
  protected readonly toUserId = signal('');
  protected readonly amountMajor = signal('');
  protected readonly settleError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly isShared = computed(
    () => this.workspaces.activeWorkspace()?.type === WorkspaceType.SHARED,
  );

  protected netLabel(netBalanceCents: number): string {
    if (netBalanceCents > 0) {
      return 'Deve ricevere un rimborso';
    }
    if (netBalanceCents < 0) {
      return 'Deve rimborsare gli altri membri';
    }
    return 'In pari';
  }

  protected memberName(userId: string): string {
    return (
      this.members.members().find((member) => member.userId === userId)?.name ??
      this.store.balances().members.find((member) => member.userId === userId)?.name ??
      'Membro'
    );
  }

  protected formatDate(iso: string): string {
    return formatItalianDateTime(iso);
  }

  protected openSettle(transfer: BalanceTransferDto): void {
    this.fromUserId.set(transfer.fromUserId);
    this.toUserId.set(transfer.toUserId);
    this.amountMajor.set(centsToMajor(transfer.amountCents).replace('.', ','));
    this.settleError.set(null);
    this.settleOpen.set(true);
  }

  protected async submitSettle(): Promise<void> {
    if (!this.fromUserId() || !this.toUserId() || this.fromUserId() === this.toUserId()) {
      this.settleError.set('Scegli due membri diversi.');
      return;
    }
    let amountCents: number;
    try {
      amountCents = parseMajorAmountToCents(this.amountMajor());
    } catch {
      this.settleError.set('Inserisci un importo valido.');
      return;
    }
    if (amountCents <= 0) {
      this.settleError.set('L’importo deve essere maggiore di zero.');
      return;
    }

    this.saving.set(true);
    this.settleError.set(null);
    try {
      await firstValueFrom(
        this.store.createSettlement({
          fromUserId: this.fromUserId(),
          toUserId: this.toUserId(),
          amountCents,
          currency: this.store.balances().currency,
        }),
      );
      this.settleOpen.set(false);
    } catch (error) {
      this.settleError.set(
        readApiErrorMessage(error, 'Non è stato possibile registrare il rimborso.'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
