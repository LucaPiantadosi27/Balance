import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';

@Component({
  selector: 'balance-transactions-page',
  imports: [PageHeaderComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Transazioni"
      eyebrow="Movimenti"
      description="Entrate, uscite e trasferimenti dello spazio attivo. Filtri e Quick Add arriveranno nella Fase 2."
    />
    <balance-empty-state
      title="Nessuna transazione"
      description="Usa il pulsante + per aprire l'inserimento rapido. Il salvataggio sarà disponibile quando l'API transazioni sarà collegata."
    />
  `,
})
export class TransactionsPage {}
