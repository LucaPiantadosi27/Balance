import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { unwrapList } from '../api/api';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import {
  AccountDto,
  CreateAccountRequest,
  UpdateAccountRequest,
  normalizeAccount,
} from './account.models';

@Injectable({ providedIn: 'root' })
export class AccountsService {
  private readonly http = inject(HttpClient);

  list(workspaceId: string, includeArchived = false): Observable<AccountDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'accounts'), {
        params: compactParams({ includeArchived }),
        withCredentials: true,
      })
      .pipe(
        map((body) =>
          unwrapList<unknown>(body, ['items', 'data', 'accounts'])
            .map((item) => normalizeAccount(item))
            .filter((item): item is AccountDto => item !== null),
        ),
      );
  }

  create(workspaceId: string, payload: CreateAccountRequest): Observable<AccountDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'accounts'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const account = normalizeAccount(body);
          if (!account) {
            throw new Error('Account response is invalid');
          }
          return account;
        }),
      );
  }

  update(
    workspaceId: string,
    accountId: string,
    payload: UpdateAccountRequest,
  ): Observable<AccountDto> {
    return this.http
      .patch<unknown>(workspaceResourceUrl(workspaceId, `accounts/${accountId}`), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const account = normalizeAccount(body);
          if (!account) {
            throw new Error('Account response is invalid');
          }
          return account;
        }),
      );
  }

  delete(workspaceId: string, accountId: string): Observable<void> {
    return this.http.delete<void>(workspaceResourceUrl(workspaceId, `accounts/${accountId}`), {
      withCredentials: true,
    });
  }
}
