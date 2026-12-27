import { SetMetadata } from '@nestjs/common';
import type { WorkspaceRole } from '@balance/shared';

export const WORKSPACE_ROLE_KEY = 'workspaceRole';

export const RequireWorkspaceRole = (role: WorkspaceRole) =>
  SetMetadata(WORKSPACE_ROLE_KEY, role);
