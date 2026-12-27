import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@balance/shared';
import { WorkspaceRoleGuard } from './workspace-role.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const WORKSPACE_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';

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
          workspaceId: WORKSPACE_ID,
          userId: USER_ID,
          role: WorkspaceRole.MEMBER,
        }),
      },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.VIEWER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: USER_ID, workspaceId: WORKSPACE_ID });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });

  it('rejects a VIEWER on a MEMBER mutation', async () => {
    const prisma = {
      workspaceMember: {
        findUnique: async () => ({
          id: 'member-1',
          workspaceId: WORKSPACE_ID,
          userId: USER_ID,
          role: WorkspaceRole.VIEWER,
        }),
      },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.MEMBER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: USER_ID, workspaceId: WORKSPACE_ID });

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
    const context = createContext({
      userId: '33333333-3333-4333-8333-333333333333',
      workspaceId: WORKSPACE_ID,
    });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a malformed workspaceId with 400 before querying Prisma', async () => {
    const findUnique = vi.fn();
    const prisma = {
      workspaceMember: { findUnique },
    } as unknown as PrismaService;
    const reflector = {
      getAllAndOverride: () => WorkspaceRole.VIEWER,
    } as unknown as Reflector;

    const guard = new WorkspaceRoleGuard(reflector, prisma);
    const context = createContext({ userId: USER_ID, workspaceId: 'not-a-uuid' });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
