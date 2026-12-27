import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'accent' | 'income' | 'expense' | 'warning' | 'transfer';

@Component({
  selector: 'balance-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide"
      [style.background]="background()"
      [style.color]="color()"
    >
      <ng-content />
    </span>
  `,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('neutral');

  protected readonly color = computed(() => {
    switch (this.tone()) {
      case 'accent':
        return 'var(--color-accent)';
      case 'income':
        return 'var(--color-income)';
      case 'expense':
        return 'var(--color-expense)';
      case 'warning':
        return 'var(--color-warning)';
      case 'transfer':
        return 'var(--color-transfer)';
      default:
        return 'var(--text-secondary)';
    }
  });

  protected readonly background = computed(() => {
    switch (this.tone()) {
      case 'accent':
        return 'var(--color-accent-soft)';
      case 'income':
        return 'color-mix(in srgb, var(--color-income) 16%, var(--bg-surface))';
      case 'expense':
        return 'color-mix(in srgb, var(--color-expense) 16%, var(--bg-surface))';
      case 'warning':
        return 'color-mix(in srgb, var(--color-warning) 16%, var(--bg-surface))';
      case 'transfer':
        return 'color-mix(in srgb, var(--color-transfer) 16%, var(--bg-surface))';
      default:
        return 'var(--bg-canvas)';
    }
  });
}
