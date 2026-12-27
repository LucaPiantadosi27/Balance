import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';

@Component({
  selector: 'balance-accounts-page',
  imports: [PageHeaderComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Conti"
      eyebrow="Patrimonio"
      description="Conti correnti, carte, contanti e risparmi dello spazio attivo."
    />
    <balance-empty-state
      title="Nessun conto configurato"
      description="La gestione dei conti sarà disponibile nella prossima fase. Lo spazio attivo è già selezionato."
    />
  `,
})
export class AccountsPage {}
