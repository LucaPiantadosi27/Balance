import { BadRequestException, ConflictException } from '@nestjs/common';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { WorkspacesService } from './workspaces.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('WorkspacesService last OWNER protection', () => {
  it('prevents removing the last OWNER', async () => {
    const prisma = {
      workspaceMember: {
        findFirst: async () => ({
          id: 'member-1',
          workspaceId: 'ws-1',
          userId: 'user-1',
          role: WorkspaceRole.OWNER,
        }),
        count: async () => 1,
        delete: async () => undefined,
      },
    } as unknown as PrismaService;

    const service = new WorkspacesService(prisma);

    await expect(
      service.removeMember('ws-1', 'member-1', WorkspaceRole.OWNER),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('prevents demoting the last OWNER', async () => {
    const prisma = {
      workspaceMember: {
        findFirst: async () => ({
          id: 'member-1',
          workspaceId: 'ws-1',
          userId: 'user-1',
          role: WorkspaceRole.OWNER,
        }),
        count: async () => 1,
        update: async () => undefined,
      },
    } as unknown as PrismaService;

    const service = new WorkspacesService(prisma);

    await expect(
      service.updateMember('ws-1', 'member-1', WorkspaceRole.OWNER, {
        role: WorkspaceRole.ADMIN,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('WorkspacesService invitations', () => {
  it('blocks invitations on PERSONAL workspaces', async () => {
    const prisma = {
      workspace: {
        findUnique: async () => ({
          id: 'ws-personal',
          type: WorkspaceType.PERSONAL,
        }),
      },
    } as unknown as PrismaService;

    const service = new WorkspacesService(prisma);

    await expect(
      service.createInvitation('ws-personal', 'user-1', WorkspaceRole.OWNER, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a concurrent invitation acceptance when updateMany claims zero rows', async () => {
    const prisma = {
      workspaceInvitation: {
        findUnique: async () => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: null,
          role: WorkspaceRole.MEMBER,
          token: 'token-1',
          acceptedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      },
      $transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          workspaceInvitation: {
            updateMany: async () => ({ count: 0 }),
            findUnique: async () => ({
              id: 'invite-1',
              acceptedAt: new Date(),
              expiresAt: new Date(Date.now() + 60_000),
            }),
          },
        }),
    } as unknown as PrismaService;

    const service = new WorkspacesService(prisma);

    await expect(
      service.acceptInvitation('token-1', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
