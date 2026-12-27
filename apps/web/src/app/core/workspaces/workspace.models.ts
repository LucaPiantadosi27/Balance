import { WorkspaceRole, WorkspaceType } from '@balance/shared';

export interface Workspace {
  id: string;
  name: string;
  type: WorkspaceType;
  currency: string;
  color: string;
  icon: string;
  role: WorkspaceRole;
}

export interface CreateSharedWorkspaceRequest {
  name: string;
  color?: string;
  icon?: string;
}

export const ACTIVE_WORKSPACE_STORAGE_KEY = 'balance.activeWorkspaceId';

export function normalizeWorkspace(payload: unknown): Workspace | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const nested = record['workspace'];
  const source =
    nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : record;

  const id = source['id'];
  const name = source['name'];
  const type = source['type'];
  if (typeof id !== 'string' || typeof name !== 'string') {
    return null;
  }

  const workspaceType =
    type === WorkspaceType.SHARED || type === WorkspaceType.PERSONAL
      ? type
      : WorkspaceType.PERSONAL;

  const roleValue = source['role'];
  const role =
    roleValue === WorkspaceRole.OWNER ||
    roleValue === WorkspaceRole.ADMIN ||
    roleValue === WorkspaceRole.MEMBER ||
    roleValue === WorkspaceRole.VIEWER
      ? roleValue
      : WorkspaceRole.MEMBER;

  return {
    id,
    name,
    type: workspaceType,
    currency: typeof source['currency'] === 'string' ? source['currency'] : 'EUR',
    color: typeof source['color'] === 'string' ? source['color'] : '#0f766e',
    icon: typeof source['icon'] === 'string' ? source['icon'] : workspaceType === 'SHARED' ? 'users' : 'home',
    role,
  };
}
