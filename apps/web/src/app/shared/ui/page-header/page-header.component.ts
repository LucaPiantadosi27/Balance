import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WorkspaceType } from '@balance/shared';
import { WorkspaceStore } from '../../../core/workspaces/workspace.store';
import { BadgeComponent } from '../badge/badge.component';

@Component({
  selector: 'balance-page-header',
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-sm font-medium text-[var(--text-muted)]">{{ eyebrow() }}</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {{ title() }}
        </h1>
        @if (description()) {
          <p class="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            {{ description() }}
          </p>
        }
      </div>
      @if (workspace(); as active) {
        <div
          class="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
        >
          <span
            class="h-2.5 w-2.5 rounded-full"
            [style.background]="active.color"
            aria-hidden="true"
          ></span>
          <span class="text-sm font-medium text-[var(--text-primary)]">{{ active.name }}</span>
          <balance-badge [tone]="active.type === sharedType ? 'accent' : 'neutral'">
            {{ active.type === sharedType ? 'Condiviso' : 'Personale' }}
          </balance-badge>
        </div>
      }
    </header>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly description = input('');
  readonly eyebrow = input('Balance');

  private readonly workspaces = inject(WorkspaceStore);
  protected readonly workspace = this.workspaces.activeWorkspace;
  protected readonly sharedType = WorkspaceType.SHARED;
  protected readonly hasWorkspace = computed(() => this.workspace() !== null);
}
