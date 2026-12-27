import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import { AuthStore } from '../../core/auth/auth.store';
import { WorkspaceStore } from '../../core/workspaces/workspace.store';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state.component';
import { SkeletonLoaderComponent } from '../../shared/ui/skeleton-loader/skeleton-loader.component';
import { AuthLayoutComponent } from './auth-layout.component';

@Component({
  selector: 'balance-invite',
  imports: [
    RouterLink,
    AuthLayoutComponent,
    CardComponent,
    ButtonComponent,
    ErrorStateComponent,
    SkeletonLoaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './invite.component.html',
})
export class InviteComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly authStore = inject(AuthStore);
  private readonly workspaces = inject(WorkspaceStore);

  protected readonly loading = signal(true);
  protected readonly accepting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly token = signal('');
  protected readonly isAuthenticated = this.authStore.isAuthenticated;

  async ngOnInit(): Promise<void> {
    const token = this.route.snapshot.paramMap.get('token') ?? '';
    this.token.set(token);

    if (this.authStore.status() === 'unknown') {
      await firstValueFrom(this.auth.restoreSession());
    }

    this.loading.set(false);
    if (this.authStore.isAuthenticated() && token) {
      await this.accept();
    }
  }

  protected loginLink(): string[] {
    return ['/login'];
  }

  protected registerLink(): string[] {
    return ['/register'];
  }

  protected returnUrl(): string {
    return `/invite/${this.token()}`;
  }

  protected async accept(): Promise<void> {
    if (!this.token() || this.accepting()) {
      return;
    }
    this.accepting.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.workspaces.acceptInvitation(this.token()));
      await this.router.navigateByUrl('/dashboard');
    } catch (error) {
      this.error.set(readApiErrorMessage(error, 'Invito non valido o scaduto.'));
    } finally {
      this.accepting.set(false);
    }
  }
}
