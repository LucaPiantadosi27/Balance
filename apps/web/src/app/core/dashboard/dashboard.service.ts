import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import { AccountsService } from '../accounts/accounts.service';
import { CategoriesService } from '../categories/categories.service';
import { TransactionsService } from '../transactions/transactions.service';
import { aggregateDashboardFallback } from './dashboard.fallback';
import { DashboardDto, normalizeDashboard } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly accounts = inject(AccountsService);
  private readonly categories = inject(CategoriesService);
  private readonly transactions = inject(TransactionsService);

  getDashboard(
    workspaceId: string,
    from: string,
    to: string,
    currency = 'EUR',
  ): Observable<DashboardDto> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'dashboard'), {
        params: compactParams({ from, to }),
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const dashboard = normalizeDashboard(body);
          if (!dashboard) {
            throw new Error('Dashboard response is invalid');
          }
          return dashboard;
        }),
        catchError(() => this.loadFallback(workspaceId, from, to, currency)),
      );
  }

  private loadFallback(
    workspaceId: string,
    from: string,
    to: string,
    currency: string,
  ): Observable<DashboardDto> {
    return forkJoin({
      accounts: this.accounts.list(workspaceId).pipe(catchError(() => of([]))),
      categories: this.categories.list(workspaceId).pipe(catchError(() => of([]))),
      transactions: this.transactions
        .list(workspaceId, { from, to, page: 1, pageSize: 200 })
        .pipe(
          catchError(() => of({ items: [], total: 0, page: 1, pageSize: 200 })),
          map((response) => response.items),
        ),
    }).pipe(
      map(({ accounts, categories, transactions }) =>
        aggregateDashboardFallback({
          from,
          to,
          currency,
          accounts,
          categories,
          transactions,
        }),
      ),
    );
  }
}
