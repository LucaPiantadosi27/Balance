import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { WorkspaceRole } from '@balance/shared';
import { Observable, map } from 'rxjs';
import { unwrapList } from '../api/api';
import { workspaceResourceUrl } from '../api/workspace-api';
import {
  InvitationDto,
  WorkspaceMemberDto,
  normalizeInvitation,
  normalizeMember,
} from './member.models';

@Injectable({ providedIn: 'root' })
export class MembersService {
  private readonly http = inject(HttpClient);

  listMembers(workspaceId: string): Observable<WorkspaceMemberDto[]> {
    return this.http
      .get<unknown>(workspaceResourceUrl(workspaceId, 'members'), { withCredentials: true })
      .pipe(
        map((body) =>
          unwrapList<unknown>(body, ['items', 'data', 'members'])
            .map((item) => normalizeMember(item))
            .filter((item): item is WorkspaceMemberDto => item !== null),
        ),
      );
  }

  createInvitation(
    workspaceId: string,
    payload: { email?: string; role?: WorkspaceRole } = {},
  ): Observable<InvitationDto> {
    return this.http
      .post<unknown>(workspaceResourceUrl(workspaceId, 'invitations'), payload, {
        withCredentials: true,
      })
      .pipe(
        map((body) => {
          const invitation = normalizeInvitation(body);
          if (!invitation) {
            throw new Error('Invitation response is invalid');
          }
          return invitation;
        }),
      );
  }
}
