import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'balance-skeleton-loader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3" role="status" aria-live="polite" aria-busy="true">
      <span class="sr-only">{{ label() }}</span>
      @for (row of rowsArray(); track row) {
        <div
          class="h-4 animate-pulse rounded-lg bg-[var(--border-subtle)]"
          [style.width.%]="rowWidth(row)"
        ></div>
      }
    </div>
  `,
})
export class SkeletonLoaderComponent {
  readonly rows = input(3);
  readonly label = input('Caricamento in corso');

  protected rowsArray(): number[] {
    return Array.from({ length: this.rows() }, (_, index) => index);
  }

  protected rowWidth(index: number): number {
    return index === this.rows() - 1 ? 62 : 100;
  }
}
