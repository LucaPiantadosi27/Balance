import { WorkspaceRole } from '@balance/shared';
import { asRecord, readNullableString, readString } from '../api/workspace-api';

export interface WorkspaceMemberDto {
  id: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface InvitationDto {
  id: string;
  workspaceId: string;
  email: string | null;
  role: WorkspaceRole;
  token: string;
  inviteUrl: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

const ROLES = new Set<string>(Object.values(WorkspaceRole));

export function normalizeMember(payload: unknown): WorkspaceMemberDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const userId = readString(record, 'userId');
  const name = readString(record, 'name');
  const email = readString(record, 'email');
  const role = readString(record, 'role');
  if (!id || !userId || !name || !email || !role || !ROLES.has(role)) {
    return null;
  }

  return {
    id,
    userId,
    role: role as WorkspaceRole,
    joinedAt: readString(record, 'joinedAt') ?? '',
    email,
    name,
    avatarUrl: readNullableString(record, 'avatarUrl'),
  };
}

export function normalizeInvitation(payload: unknown): InvitationDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const token = readString(record, 'token');
  const role = readString(record, 'role');
  if (!id || !token || !role || !ROLES.has(role)) {
    return null;
  }

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    email: readNullableString(record, 'email'),
    role: role as WorkspaceRole,
    token,
    inviteUrl: readString(record, 'inviteUrl') ?? '',
    expiresAt: readString(record, 'expiresAt') ?? '',
    acceptedAt: readNullableString(record, 'acceptedAt'),
    createdAt: readString(record, 'createdAt') ?? '',
  };
}

export function canonicalInviteUrl(token: string, origin = ''): string {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/invite/${token}`;
}
