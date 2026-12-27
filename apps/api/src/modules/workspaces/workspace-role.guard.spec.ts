import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@balance/shared';
import { WorkspaceRoleGuard } from './workspace-role.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';

function createContext(options: {
  userId?: string;
  workspaceId?: string;
  requiredRole?: WorkspaceRole;
}) {
  const request = {
    user: options.userId ? { id: options.userId, email: 'user@balance.local' } : undefined,
    params: { workspaceId: options.workspaceId },
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
    request,
  };
}

describe('WorkspaceRoleGuard', () => {
  it('allows a MEMBER when VIEWER is required', async () => {
    const prisma = {
      workspaceMember: {
        findUnique: async () => ({
          id: 'member-1',
          workspaceId: 'ws-1',
          userId: 'user-1',
          role: WorkspaceRole.MEMBER,
        }),
      },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.VIEWER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: 'user-1', workspaceId: 'ws-1' });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });

  it('rejects a VIEWER on a MEMBER mutation', async () => {
    const prisma = {
      workspaceMember: {
        findUnique: async () => ({
          id: 'member-1',
          workspaceId: 'ws-1',
          userId: 'user-1',
          role: WorkspaceRole.VIEWER,
        }),
      },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.MEMBER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: 'user-1', workspaceId: 'ws-1' });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a non-member with 403', async () => {
    const prisma = {
      workspaceMember: {
        findUnique: async () => null,
      },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.VIEWER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: 'user-2', workspaceId: 'ws-1' });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
