import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AmountDisplayComponent } from '../../shared/ui/amount-display/amount-display.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';

@Component({
  selector: 'balance-dashboard-page',
  imports: [PageHeaderComponent, CardComponent, EmptyStateComponent, AmountDisplayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Dashboard"
      eyebrow="Panoramica"
      description="Saldo, entrate, uscite e risparmio dello spazio attivo. I grafici arriveranno con i dati reali."
    />

    <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Saldo</p>
        <div class="mt-2">
          <balance-amount-display [amountCents]="0" kind="BALANCE" />
        </div>
      </balance-card>
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Entrate</p>
        <div class="mt-2">
          <balance-amount-display [amountCents]="0" kind="INCOME" />
        </div>
      </balance-card>
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Uscite</p>
        <div class="mt-2">
          <balance-amount-display [amountCents]="0" kind="EXPENSE" />
        </div>
      </balance-card>
      <balance-card>
        <p class="text-sm text-[var(--text-muted)]">Risparmio</p>
        <div class="mt-2">
          <balance-amount-display [amountCents]="0" kind="BALANCE" />
        </div>
      </balance-card>
    </div>

    <balance-empty-state
      title="Nessun movimento da mostrare"
      description="Quando collegheremo conti e transazioni, qui vedrai KPI e andamento dello spazio selezionato."
    />
  `,
})
export class DashboardPage {}
