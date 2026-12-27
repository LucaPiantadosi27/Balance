import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { AuthStore } from './auth.store';

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const store = inject(AuthStore);
  const router = inject(Router);

  if (store.status() === 'unknown') {
    await firstValueFrom(auth.restoreSession());
  }

  if (store.isAuthenticated()) {
    return router.parseUrl('/dashboard');
  }

  return true;
};
