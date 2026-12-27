import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthStore } from '../../core/auth/auth.store';
import { ThemeService } from '../../core/theme/theme.service';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header.component';

@Component({
  selector: 'balance-settings-page',
  imports: [PageHeaderComponent, CardComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <balance-page-header
      title="Impostazioni"
      eyebrow="Profilo"
      description="Tema, account e preferenze dello spazio di lavoro."
    />

    <div class="grid gap-4 lg:grid-cols-2">
      <balance-card>
        <h2 class="text-base font-semibold">Account</h2>
        <p class="mt-2 text-sm text-[var(--text-secondary)]">{{ user()?.name }}</p>
        <p class="text-sm text-[var(--text-muted)]">{{ user()?.email }}</p>
      </balance-card>
      <balance-card>
        <h2 class="text-base font-semibold">Aspetto</h2>
        <p class="mt-2 text-sm text-[var(--text-secondary)]">
          Tema attuale: {{ theme.isDark() ? 'scuro' : 'chiaro' }}
        </p>
        <div class="mt-4 max-w-xs">
          <balance-button variant="secondary" (click)="theme.toggle()">Cambia tema</balance-button>
        </div>
      </balance-card>
    </div>
  `,
})
export class SettingsPage {
  private readonly authStore = inject(AuthStore);
  protected readonly theme = inject(ThemeService);
  protected readonly user = this.authStore.user;
}
