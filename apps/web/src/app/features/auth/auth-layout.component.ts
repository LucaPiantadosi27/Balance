import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../core/theme/theme.service';
import { BalanceLogoComponent } from '../../shared/ui/balance-logo.component';

@Component({
  selector: 'balance-auth-layout',
  imports: [RouterLink, BalanceLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header class="flex items-center justify-between px-4 py-4 sm:px-8">
        <a routerLink="/login" class="inline-flex items-center" aria-label="Balance">
          <app-balance-logo variant="full" size="lg" />
        </a>
        <button
          type="button"
          class="touch-target rounded-xl border border-[var(--border-subtle)] px-3 text-sm font-medium text-[var(--text-secondary)]"
          (click)="theme.toggle()"
          [attr.aria-label]="theme.isDark() ? 'Attiva tema chiaro' : 'Attiva tema scuro'"
        >
          {{ theme.isDark() ? 'Tema chiaro' : 'Tema scuro' }}
        </button>
      </header>
      <main id="contenuto-principale" class="flex flex-1 items-center justify-center px-4 py-8">
        <ng-content />
      </main>
    </div>
  `,
})
export class AuthLayoutComponent {
  protected readonly theme = inject(ThemeService);
}
