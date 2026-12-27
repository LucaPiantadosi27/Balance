import { ConflictException } from '@nestjs/common';
import { WorkspaceRole } from '@balance/shared';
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
