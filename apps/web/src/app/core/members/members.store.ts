import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { WorkspaceRole } from '@balance/shared';
import { Observable, tap } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { WorkspaceStore } from '../workspaces/workspace.store';
import { InvitationDto, WorkspaceMemberDto } from './member.models';
import { MembersService } from './members.service';

@Injectable({ providedIn: 'root' })
export class MembersStore {
  private readonly api = inject(MembersService);
  private readonly workspaces = inject(WorkspaceStore);

  private readonly membersSignal = signal<WorkspaceMemberDto[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private boundWorkspaceId: string | null = null;

  readonly members = this.membersSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  constructor() {
    effect(() => {
      const workspaceId = this.workspaces.activeWorkspaceId();
      const version = this.workspaces.workspaceVersion();
      untracked(() => this.syncWorkspace(workspaceId, version));
    });
  }

  load(): void {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      this.reset();
      return;
    }

    const seq = ++this.requestSeq;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.api.listMembers(workspaceId).subscribe({
      next: (members) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.membersSignal.set(members);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        if (seq !== this.requestSeq) {
          return;
        }
        this.loadingSignal.set(false);
        this.errorSignal.set(
          readApiErrorMessage(error, 'Non è stato possibile caricare i membri.'),
        );
      },
    });
  }

  createInvitation(payload: { email?: string; role?: WorkspaceRole } = {}): Observable<InvitationDto> {
    const workspaceId = this.workspaces.activeWorkspaceId();
    if (!workspaceId) {
      throw new Error('No active workspace');
    }
    return this.api.createInvitation(workspaceId, payload).pipe(tap(() => undefined));
  }

  reset(): void {
    this.requestSeq += 1;
    this.membersSignal.set([]);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
  }

  private syncWorkspace(workspaceId: string | null, version: number): void {
    void version;
    if (workspaceId === this.boundWorkspaceId && workspaceId !== null) {
      return;
    }
    this.boundWorkspaceId = workspaceId;
    this.reset();
    if (workspaceId) {
      this.load();
    }
  }
}
