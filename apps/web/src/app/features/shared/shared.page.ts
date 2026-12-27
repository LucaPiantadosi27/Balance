import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';

@Component({
  selector: 'balance-shared-page',
  imports: [PageHeaderComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Spese condivise"
      eyebrow="Saldi"
      description="Qui vedrai chi deve quanto a chi nello spazio condiviso attivo."
    />
    <balance-empty-state
      title="Nessun saldo condiviso"
      description="Crea o seleziona uno spazio condiviso dallo switcher. I rimborsi e gli split arriveranno con le transazioni."
    />
  `,
})
export class SharedPage {}
