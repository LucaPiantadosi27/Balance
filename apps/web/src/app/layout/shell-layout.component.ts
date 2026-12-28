import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { AuthStore } from '../core/auth/auth.store';
import { QuickAddService } from '../core/layout/quick-add.service';
import { ThemeService } from '../core/theme/theme.service';
import { WorkspaceSwitcherComponent } from '../core/workspaces/workspace-switcher.component';
import { QuickAddFormComponent } from '../features/transactions/quick-add-form.component';
import { BalanceLogoComponent } from '../shared/ui/balance-logo.component';
import { ButtonComponent } from '../shared/ui/button/button.component';
import { ModalComponent } from '../shared/ui/modal/modal.component';

interface NavItem {
  path: string;
  label: string;
  mobileLabel: string;
}

@Component({
  selector: 'balance-shell-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    WorkspaceSwitcherComponent,
    ButtonComponent,
    ModalComponent,
    QuickAddFormComponent,
    BalanceLogoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell-layout.component.html',
})
export class ShellLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly authStore = inject(AuthStore);
  private readonly theme = inject(ThemeService);
  protected readonly quickAdd = inject(QuickAddService);

  protected readonly user = this.authStore.user;
  protected readonly isDark = this.theme.isDark;
  protected readonly userMenuOpen = signal(false);
  protected readonly moreMenuOpen = signal(false);

  protected readonly desktopNav: NavItem[] = [
    { path: '/dashboard', label: 'Dashboard', mobileLabel: 'Dashboard' },
    { path: '/transactions', label: 'Transazioni', mobileLabel: 'Transazioni' },
    { path: '/shared', label: 'Spese condivise', mobileLabel: 'Condivisi' },
    { path: '/accounts', label: 'Conti', mobileLabel: 'Conti' },
    { path: '/subscriptions', label: 'Abbonamenti', mobileLabel: 'Abbonamenti' },
    { path: '/reminders', label: 'Scadenze', mobileLabel: 'Scadenze' },
    { path: '/budgets', label: 'Budget', mobileLabel: 'Budget' },
    { path: '/forecast', label: 'Previsioni', mobileLabel: 'Previsioni' },
    { path: '/settings', label: 'Impostazioni', mobileLabel: 'Impostazioni' },
  ];

  protected readonly mobileNav: NavItem[] = [
    { path: '/dashboard', label: 'Dashboard', mobileLabel: 'Dashboard' },
    { path: '/transactions', label: 'Transazioni', mobileLabel: 'Transazioni' },
    { path: '/shared', label: 'Spese condivise', mobileLabel: 'Condivisi' },
    { path: '/accounts', label: 'Conti', mobileLabel: 'Conti' },
  ];

  protected readonly moreNav: NavItem[] = [
    { path: '/subscriptions', label: 'Abbonamenti', mobileLabel: 'Abbonamenti' },
    { path: '/reminders', label: 'Scadenze', mobileLabel: 'Scadenze' },
    { path: '/budgets', label: 'Budget', mobileLabel: 'Budget' },
    { path: '/forecast', label: 'Previsioni', mobileLabel: 'Previsioni' },
    { path: '/settings', label: 'Impostazioni', mobileLabel: 'Impostazioni' },
  ];

  protected readonly userInitial = computed(() => {
    const name = this.user()?.name?.trim();
    return name ? name.slice(0, 1).toUpperCase() : 'U';
  });

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.moreMenuOpen()) {
      this.closeMoreMenu();
      return;
    }
    if (event.key !== 'n' && event.key !== 'N') {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return;
      }
    }
    event.preventDefault();
    this.quickAdd.open();
  }

  protected toggleTheme(): void {
    this.theme.toggle();
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((value) => !value);
  }

  protected toggleMoreMenu(): void {
    this.moreMenuOpen.update((value) => !value);
  }

  protected closeMoreMenu(): void {
    this.moreMenuOpen.set(false);
  }

  protected openQuickAdd(): void {
    this.quickAdd.open();
  }

  protected closeQuickAdd(): void {
    this.quickAdd.close();
  }

  protected async logout(): Promise<void> {
    this.userMenuOpen.set(false);
    await this.auth.logoutAndRedirect();
  }
}
