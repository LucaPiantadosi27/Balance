import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'balance-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] p-0 sm:items-center sm:p-4"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="close()"
      >
        <div
          #dialog
          class="flex max-h-[92vh] w-full flex-col rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-elevated)] sm:max-w-lg sm:rounded-3xl"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          tabindex="-1"
        >
          <header
            class="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4"
          >
            <div>
              <h2 [id]="titleId" class="text-lg font-semibold text-[var(--text-primary)]">
                {{ title() }}
              </h2>
              @if (description()) {
                <p class="mt-1 text-sm text-[var(--text-secondary)]">{{ description() }}</p>
              }
            </div>
            <button
              type="button"
              class="touch-target inline-flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
              aria-label="Chiudi finestra"
              (click)="close()"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </header>
          <div class="overflow-y-auto px-5 py-4">
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent implements AfterViewInit, OnDestroy {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly description = input('');
  readonly closed = output<void>();

  protected readonly titleId = `balance-modal-title-${Math.random().toString(36).slice(2, 9)}`;

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private previouslyFocused: HTMLElement | null = null;
  private viewReady = false;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      if (!this.viewReady) {
        return;
      }
      if (isOpen) {
        this.captureFocus();
        queueMicrotask(() => this.focusDialog());
      } else {
        this.restoreFocus();
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.open()) {
      this.captureFocus();
      queueMicrotask(() => this.focusDialog());
    }
  }

  ngOnDestroy(): void {
    this.restoreFocus();
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (!this.open()) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Tab') {
      this.trapFocus(event);
    }
  }

  protected close(): void {
    this.closed.emit();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  private captureFocus(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const active = document.activeElement;
    this.previouslyFocused = active instanceof HTMLElement ? active : null;
  }

  private restoreFocus(): void {
    this.previouslyFocused?.focus();
    this.previouslyFocused = null;
  }

  private focusDialog(): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) {
      return;
    }
    const focusable = this.focusableElements(dialog);
    (focusable[0] ?? dialog).focus();
  }

  private trapFocus(event: KeyboardEvent): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) {
      return;
    }
    const focusable = this.focusableElements(dialog);
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  private focusableElements(root: HTMLElement): HTMLElement[] {
    const selector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
      (element) => !element.hasAttribute('disabled') && element.tabIndex !== -1,
    );
  }
}
