import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import {
  CreateTransactionRequest,
  TransactionDto,
  TransactionFilters,
  TransactionListResponse,
  UpdateTransactionRequest,
  normalizeTransaction,
  normalizeTransactionList,
} from './transaction.models';

@Injectable({ providedIn: 'root' })
export class TransactionsService {
  private readonly http = inject(HttpClient);

  list(workspaceId: string, filters: TransactionFilters): Observable<TransactionListResponse> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'transactions'), {
        params: compactParams({
          from: filters.from,
          to: filters.to,
          type: filters.type,
          status: filters.status,
          categoryId: filters.categoryId,
          accountId: filters.accountId,
          search: filters.search,
          page: filters.page,
          pageSize: filters.pageSize,
        }),
        withCredentials: true,
      })
      .pipe(map((body) => normalizeTransactionList(body)));
  }

  getById(workspaceId: string, transactionId: string): Observable<TransactionDto> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, `transactions/${transactionId}`), {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const transaction = normalizeTransaction(body);
          if (!transaction) {
            throw new Error('Transaction response is invalid');
          }
          return transaction;
        }),
      );
  }

  create(workspaceId: string, payload: CreateTransactionRequest): Observable<TransactionDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'transactions'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const transaction = normalizeTransaction(body);
          if (!transaction) {
            throw new Error('Transaction response is invalid');
          }
          return transaction;
        }),
      );
  }

  update(
    workspaceId: string,
    transactionId: string,
    payload: UpdateTransactionRequest,
  ): Observable<TransactionDto> {
    return this.http
      .patch<unknown>(
        workspaceResourceUrl(workspaceId, `transactions/${transactionId}`),
        payload,
        { withCredentials: true },
      )
      .pipe(
        map((body) => {
          const transaction = normalizeTransaction(body);
          if (!transaction) {
            throw new Error('Transaction response is invalid');
          }
          return transaction;
        }),
      );
  }

  delete(workspaceId: string, transactionId: string): Observable<void> {
    return this.http.delete<void>(
      workspaceResourceUrl(workspaceId, `transactions/${transactionId}`),
      { withCredentials: true },
    );
  }
}
