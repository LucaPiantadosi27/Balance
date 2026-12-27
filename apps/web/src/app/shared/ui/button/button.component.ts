import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

@Component({
  selector: 'balance-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [class]="buttonClass()"
      [attr.type]="type()"
      [disabled]="disabled() || loading()"
      [attr.aria-busy]="loading() ? 'true' : null"
    >
      @if (loading()) {
        <span class="sr-only">Caricamento</span>
      }
      <ng-content />
    </button>
  `,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);

  protected readonly buttonClass = computed(() => {
    const sizeClass = this.size() === 'lg' ? 'min-h-12 text-base' : 'min-h-11';
    const base =
      'touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';

    switch (this.variant()) {
      case 'secondary':
        return `${base} ${sizeClass} border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]`;
      case 'ghost':
        return `${base} ${sizeClass} bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]`;
      case 'danger':
        return `${base} ${sizeClass} bg-[var(--color-expense)] text-white hover:opacity-90`;
      default:
        return `${base} ${sizeClass} bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:opacity-90`;
    }
  });
}
