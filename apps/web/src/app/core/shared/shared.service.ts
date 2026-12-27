import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { unwrapList } from '../api/api';
import { workspaceResourceUrl } from '../api/workspace-api';
import {
  BalancesDto,
  CreateSettlementRequest,
  SettlementDto,
  normalizeBalances,
  normalizeSettlement,
} from './shared.models';

@Injectable({ providedIn: 'root' })
export class SharedService {
  private readonly http = inject(HttpClient);

  getBalances(workspaceId: string): Observable<BalancesDto> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'balances'), { withCredentials: true })
      .pipe(map((body) => normalizeBalances(body)));
  }

  listSettlements(workspaceId: string): Observable<SettlementDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'settlements'), { withCredentials: true })
      .pipe(
        map((body) =>
          unwrapList<unknown>(body, ['items', 'data', 'settlements'])
            .map((item) => normalizeSettlement(item))
            .filter((item): item is SettlementDto => item !== null),
        ),
      );
  }

  createSettlement(
    workspaceId: string,
    payload: CreateSettlementRequest,
  ): Observable<SettlementDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'settlements'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const settlement = normalizeSettlement(body);
          if (!settlement) {
            throw new Error('Settlement response is invalid');
          }
          return settlement;
        }),
      );
  }

  deleteSettlement(workspaceId: string, settlementId: string): Observable<void> {
    return this.http.delete<void>(
      workspaceResourceUrl(workspaceId, `settlements/${settlementId}`),
      { withCredentials: true },
    );
  }
}
