import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'balance-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center"
    >
      <div
        class="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
        aria-hidden="true"
      >
        <ng-content select="[empty-icon]">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="h-6 w-6">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.8"
              d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
            />
            <path stroke-linecap="round" stroke-width="1.8" d="M8 10h8M8 14h5" />
          </svg>
        </ng-content>
      </div>
      <h2 class="text-lg font-semibold text-[var(--text-primary)]">{{ title() }}</h2>
      @if (description()) {
        <p class="max-w-md text-sm leading-6 text-[var(--text-secondary)]">{{ description() }}</p>
      }
      <div class="mt-2">
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input('');
}
