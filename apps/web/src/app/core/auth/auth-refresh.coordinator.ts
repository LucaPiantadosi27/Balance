import { Injectable, inject } from '@angular/core';
import { Observable, finalize, shareReplay } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class AuthRefreshCoordinator {
  private readonly auth = inject(AuthService);
  private inflight: Observable<string> | null = null;

  refreshOnce(): Observable<string> {
    if (!this.inflight) {
      this.inflight = this.auth.refresh().pipe(
        finalize(() => {
          this.inflight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.inflight;
  }
}
