import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { compactParams, workspaceResourceUrl } from '../api/workspace-api';
import {
  CreateReminderRequest,
  ReminderDto,
  ReminderFilters,
  UpdateReminderRequest,
  normalizeReminder,
  normalizeReminderList,
} from './reminder.models';

@Injectable({ providedIn: 'root' })
export class RemindersService {
  private readonly http = inject(HttpClient);

  list(workspaceId: string, filters: ReminderFilters): Observable<ReminderDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'reminders'), {
        params: compactParams({
          from: filters.from,
          to: filters.to,
          status: filters.status,
          priority: filters.priority || undefined,
          assignedToUserId: filters.assignedToUserId,
        }),
        withCredentials: true,
      })
      .pipe(map((body) => normalizeReminderList(body)));
  }

  create(workspaceId: string, payload: CreateReminderRequest): Observable<ReminderDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'reminders'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const reminder = normalizeReminder(body);
          if (!reminder) {
            throw new Error('Reminder response is invalid');
          }
          return reminder;
        }),
      );
  }

  update(
    workspaceId: string,
    reminderId: string,
    payload: UpdateReminderRequest,
  ): Observable<ReminderDto> {
    return this.http
      .patch<unknown>(workspaceResourceUrl(workspaceId, `reminders/${reminderId}`), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const reminder = normalizeReminder(body);
          if (!reminder) {
            throw new Error('Reminder response is invalid');
          }
          return reminder;
        }),
      );
  }

  complete(workspaceId: string, reminderId: string, completed: boolean): Observable<ReminderDto> {
    return this.http
      .post<unknown>(
        workspaceResourceUrl(workspaceId, `reminders/${reminderId}/complete`),
        { completed },
        { withCredentials: true },
      )
      .pipe(
        map((body) => {
          const reminder = normalizeReminder(body);
          if (!reminder) {
            throw new Error('Complete reminder response is invalid');
          }
          return reminder;
        }),
      );
  }

  delete(workspaceId: string, reminderId: string): Observable<void> {
    return this.http.delete<void>(workspaceResourceUrl(workspaceId, `reminders/${reminderId}`), {
      withCredentials: true,
    });
  }
}
