import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'balance-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm"
      [class.shadow-lg]="elevated()"
    >
      <ng-content />
    </section>
  `,
})
export class CardComponent {
  readonly elevated = input(false);
}
