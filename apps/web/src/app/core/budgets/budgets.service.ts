import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BudgetPeriod } from '@balance/shared';
import { Observable, map } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import {
  BudgetStatusDto,
  CreateBudgetRequest,
  UpdateBudgetRequest,
  normalizeBudget,
  normalizeBudgetList,
} from './budget.models';

@Injectable({ providedIn: 'root' })
export class BudgetsService {
  private readonly http = inject(HttpClient);

  list(
    workspaceId: string,
    period: BudgetPeriod,
    referenceDate: string,
  ): Observable<BudgetStatusDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'budgets'), {
        params: compactParams({ period, referenceDate }),
        withCredentials: true,
      })
      .pipe(map((body) => normalizeBudgetList(body)));
  }

  create(workspaceId: string, payload: CreateBudgetRequest): Observable<BudgetStatusDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'budgets'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const budget = normalizeBudget(body);
          if (!budget) {
            throw new Error('Budget response is invalid');
          }
          return budget;
        }),
      );
  }

  update(
    workspaceId: string,
    budgetId: string,
    payload: UpdateBudgetRequest,
  ): Observable<BudgetStatusDto> {
    return this.http
      .patch<unknown>(workspaceResourceUrl(workspaceId, `budgets/${budgetId}`), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const budget = normalizeBudget(body);
          if (!budget) {
            throw new Error('Budget response is invalid');
          }
          return budget;
        }),
      );
  }

  delete(workspaceId: string, budgetId: string): Observable<void> {
    return this.http.delete<void>(workspaceResourceUrl(workspaceId, `budgets/${budgetId}`), {
      withCredentials: true,
    });
  }
}
