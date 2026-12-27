import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DEFAULT_CURRENCY, TransactionType, formatCents } from '@balance/shared';

export type AmountKind = TransactionType | 'BALANCE';

@Component({
  selector: 'balance-amount-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="amount tabular-nums inline-flex items-center gap-1.5 font-semibold"
      data-amount
      [class]="toneClass()"
      [attr.aria-label]="ariaLabel()"
    >
      <span aria-hidden="true" class="inline-flex h-4 w-4 items-center justify-center">
        @switch (kind()) {
          @case ('INCOME') {
            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4">
              <path
                fill-rule="evenodd"
                d="M10 17a.75.75 0 0 1-.75-.75V5.56L6.03 8.78a.75.75 0 1 1-1.06-1.06l4.5-4.5a.75.75 0 0 1 1.06 0l4.5 4.5a.75.75 0 0 1-1.06 1.06L10.75 5.56v10.69A.75.75 0 0 1 10 17Z"
                clip-rule="evenodd"
              />
            </svg>
          }
          @case ('EXPENSE') {
            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4">
              <path
                fill-rule="evenodd"
                d="M10 3a.75.75 0 0 1 .75.75v10.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3.75A.75.75 0 0 1 10 3Z"
                clip-rule="evenodd"
              />
            </svg>
          }
          @case ('TRANSFER') {
            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4">
              <path
                fill-rule="evenodd"
                d="M13.2 3.22a.75.75 0 0 1 1.06 0l2.5 2.5a.75.75 0 0 1 0 1.06l-2.5 2.5a.75.75 0 1 1-1.06-1.06l1.22-1.22H4.75a.75.75 0 0 1 0-1.5h9.67L13.2 4.28a.75.75 0 0 1 0-1.06ZM6.8 16.78a.75.75 0 0 1-1.06 0l-2.5-2.5a.75.75 0 0 1 0-1.06l2.5-2.5a.75.75 0 1 1 1.06 1.06L5.58 13h9.67a.75.75 0 0 1 0 1.5H5.58l1.22 1.22a.75.75 0 0 1 0 1.06Z"
                clip-rule="evenodd"
              />
            </svg>
          }
          @default {
            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4">
              <path
                d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"
              />
            </svg>
          }
        }
      </span>
      <span>{{ signedLabel() }}</span>
    </span>
  `,
})
export class AmountDisplayComponent {
  readonly amountCents = input.required<number>();
  readonly currency = input(DEFAULT_CURRENCY);
  readonly kind = input<AmountKind>('BALANCE');
  readonly locale = input('it-IT');

  protected readonly formattedAbsolute = computed(() =>
    formatCents(Math.abs(this.amountCents()), this.currency(), this.locale()),
  );

  protected readonly sign = computed(() => {
    const kind = this.kind();
    if (kind === TransactionType.INCOME) {
      return '+';
    }
    if (kind === TransactionType.EXPENSE) {
      return '−';
    }
    if (kind === TransactionType.TRANSFER) {
      return '';
    }
    const value = this.amountCents();
    if (value > 0) {
      return '+';
    }
    if (value < 0) {
      return '−';
    }
    return '';
  });

  protected readonly signedLabel = computed(() => `${this.sign()}${this.formattedAbsolute()}`);

  protected readonly ariaLabel = computed(() => {
    const kind = this.kind();
    const amount = this.signedLabel();
    if (kind === TransactionType.INCOME) {
      return `Entrata ${amount}`;
    }
    if (kind === TransactionType.EXPENSE) {
      return `Uscita ${amount}`;
    }
    if (kind === TransactionType.TRANSFER) {
      return `Trasferimento ${this.formattedAbsolute()}`;
    }
    return `Importo ${amount}`;
  });

  protected toneClass(): string {
    switch (this.kind()) {
      case TransactionType.INCOME:
        return 'text-[var(--color-income)]';
      case TransactionType.EXPENSE:
        return 'text-[var(--color-expense)]';
      case TransactionType.TRANSFER:
        return 'text-[var(--color-transfer)]';
      default:
        return 'text-[var(--text-primary)]';
    }
  }
}
