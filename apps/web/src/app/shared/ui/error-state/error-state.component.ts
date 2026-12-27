import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

@Component({
  selector: 'balance-error-state',
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center"
      role="alert"
    >
      <p class="text-base font-semibold text-[var(--color-expense)]">{{ title() }}</p>
      <p class="max-w-md text-sm leading-6 text-[var(--text-secondary)]">{{ message() }}</p>
      @if (retryable()) {
        <balance-button variant="secondary" (click)="retry.emit()">Riprova</balance-button>
      }
    </div>
  `,
})
export class ErrorStateComponent {
  readonly title = input('Qualcosa è andato storto');
  readonly message = input('Non è stato possibile completare la richiesta.');
  readonly retryable = input(true);
  readonly retry = output<void>();
}
