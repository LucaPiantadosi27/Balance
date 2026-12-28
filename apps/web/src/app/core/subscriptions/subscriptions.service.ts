import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import { TransactionDto, normalizeTransaction } from '../transactions/transaction.models';
import {
  ConfirmSubscriptionRequest,
  CreateSubscriptionRequest,
  SubscriptionDto,
  SubscriptionsListDto,
  UpdateSubscriptionRequest,
  normalizeSubscription,
  normalizeSubscriptionsList,
} from './subscription.models';

@Injectable({ providedIn: 'root' })
export class SubscriptionsService {
  private readonly http = inject(HttpClient);

  list(workspaceId: string, isActive?: boolean, currency = 'EUR'): Observable<SubscriptionsListDto> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'subscriptions'), {
        params: compactParams({ isActive }),
        withCredentials: true,
      })
      .pipe(map((body) => normalizeSubscriptionsList(body, currency)));
  }

  create(workspaceId: string, payload: CreateSubscriptionRequest): Observable<SubscriptionDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'subscriptions'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const subscription = normalizeSubscription(body);
          if (!subscription) {
            throw new Error('Subscription response is invalid');
          }
          return subscription;
        }),
      );
  }

  update(
    workspaceId: string,
    subscriptionId: string,
    payload: UpdateSubscriptionRequest,
  ): Observable<SubscriptionDto> {
    return this.http
      .patch<unknown>(
        workspaceResourceUrl(workspaceId, `subscriptions/${subscriptionId}`),
        payload,
        { withCredentials: true },
      )
      .pipe(
        map((body) => {
          const subscription = normalizeSubscription(body);
          if (!subscription) {
            throw new Error('Subscription response is invalid');
          }
          return subscription;
        }),
      );
  }

  delete(workspaceId: string, subscriptionId: string): Observable<void> {
    return this.http.delete<void>(
      workspaceResourceUrl(workspaceId, `subscriptions/${subscriptionId}`),
      { withCredentials: true },
    );
  }

  confirm(
    workspaceId: string,
    subscriptionId: string,
    payload: ConfirmSubscriptionRequest = {},
  ): Observable<TransactionDto> {
    return this.http
      .post<unknown>(
        workspaceResourceUrl(workspaceId, `subscriptions/${subscriptionId}/confirm`),
        payload,
        { withCredentials: true },
      )
      .pipe(
        map((body) => {
          const transaction = normalizeTransaction(body);
          if (!transaction) {
            throw new Error('Confirm subscription response is invalid');
          }
          return transaction;
        }),
      );
  }
}
