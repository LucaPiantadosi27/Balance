import { BadRequestException, ConflictException } from '@nestjs/common';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import { WorkspacesService, INVITATION_ERRORS } from './workspaces.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';

function createMailServiceMock() {
  const sendWorkspaceInvitation = vi.fn().mockResolvedValue(undefined);
  return {
    mailService: { sendWorkspaceInvitation } as unknown as MailService,
    sendWorkspaceInvitation,
  };
}

function createService(
  prisma: PrismaService,
  mail = createMailServiceMock(),
) {
  return {
    service: new WorkspacesService(prisma, mail.mailService),
    sendWorkspaceInvitation: mail.sendWorkspaceInvitation,
  };
}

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

    const { service } = createService(prisma);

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

    const { service } = createService(prisma);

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

    const { service } = createService(prisma);

    await expect(
      service.createInvitation('ws-personal', 'user-1', WorkspaceRole.OWNER, {}),
    ).rejects.toMatchObject({
      constructor: BadRequestException,
      message: INVITATION_ERRORS.personalWorkspace,
    });
  });

  it('sends an invitation email when email is provided', async () => {
    const prisma = {
      workspace: {
        findUnique: async () => ({
          id: 'ws-1',
          name: 'Casa',
          type: WorkspaceType.SHARED,
        }),
      },
      workspaceInvitation: {
        create: async ({ data }: { data: { email?: string; role: string; token: string } }) => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: data.email ?? null,
          role: data.role,
          token: data.token,
          expiresAt: new Date(Date.now() + 60_000),
          acceptedAt: null,
          createdAt: new Date(),
        }),
      },
      user: {
        findUnique: async () => ({ name: 'Luca' }),
      },
    } as unknown as PrismaService;

    const { service, sendWorkspaceInvitation } = createService(prisma);

    const invitation = await service.createInvitation('ws-1', 'user-1', WorkspaceRole.OWNER, {
      email: 'guest@balance.local',
      role: WorkspaceRole.MEMBER,
    });

    expect(sendWorkspaceInvitation).toHaveBeenCalledTimes(1);
    expect(sendWorkspaceInvitation).toHaveBeenCalledWith({
      to: 'guest@balance.local',
      workspaceName: 'Casa',
      role: WorkspaceRole.MEMBER,
      inviterName: 'Luca',
      inviteUrl: invitation.inviteUrl,
    });
  });

  it('skips the invitation email when email is omitted', async () => {
    const prisma = {
      workspace: {
        findUnique: async () => ({
          id: 'ws-1',
          name: 'Casa',
          type: WorkspaceType.SHARED,
        }),
      },
      workspaceInvitation: {
        create: async ({ data }: { data: { email?: string; role: string; token: string } }) => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: data.email ?? null,
          role: data.role,
          token: data.token,
          expiresAt: new Date(Date.now() + 60_000),
          acceptedAt: null,
          createdAt: new Date(),
        }),
      },
    } as unknown as PrismaService;

    const { service, sendWorkspaceInvitation } = createService(prisma);

    await service.createInvitation('ws-1', 'user-1', WorkspaceRole.OWNER, {
      role: WorkspaceRole.VIEWER,
    });

    expect(sendWorkspaceInvitation).not.toHaveBeenCalled();
  });

  it('skips the invitation email when email is null', async () => {
    const prisma = {
      workspace: {
        findUnique: async () => ({
          id: 'ws-1',
          name: 'Casa',
          type: WorkspaceType.SHARED,
        }),
      },
      workspaceInvitation: {
        create: async ({ data }: { data: { email?: string | null; role: string; token: string } }) => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: data.email ?? null,
          role: data.role,
          token: data.token,
          expiresAt: new Date(Date.now() + 60_000),
          acceptedAt: null,
          createdAt: new Date(),
        }),
      },
    } as unknown as PrismaService;

    const { service, sendWorkspaceInvitation } = createService(prisma);

    await service.createInvitation('ws-1', 'user-1', WorkspaceRole.OWNER, {
      email: null,
      role: WorkspaceRole.MEMBER,
    } as never);

    expect(sendWorkspaceInvitation).not.toHaveBeenCalled();
  });

  it('still returns the invitation when sending the email fails', async () => {
    const prisma = {
      workspace: {
        findUnique: async () => ({
          id: 'ws-1',
          name: 'Casa',
          type: WorkspaceType.SHARED,
        }),
      },
      workspaceInvitation: {
        create: async ({ data }: { data: { email?: string; role: string; token: string } }) => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: data.email ?? null,
          role: data.role,
          token: data.token,
          expiresAt: new Date(Date.now() + 60_000),
          acceptedAt: null,
          createdAt: new Date(),
        }),
      },
      user: {
        findUnique: async () => ({ name: 'Luca' }),
      },
    } as unknown as PrismaService;

    const { service } = createService(prisma, {
      mailService: {
        sendWorkspaceInvitation: vi.fn().mockRejectedValue(new Error('smtp down')),
      } as unknown as MailService,
      sendWorkspaceInvitation: vi.fn(),
    });

    const invitation = await service.createInvitation('ws-1', 'user-1', WorkspaceRole.OWNER, {
      email: 'guest@balance.local',
    });

    expect(invitation.inviteUrl).toContain('/invite/');
    expect(invitation.email).toBe('guest@balance.local');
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

    const { service } = createService(prisma);

    await expect(
      service.acceptInvitation('token-1', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      message: INVITATION_ERRORS.alreadyAccepted,
    });
  });

  it('returns Italian errors for missing, expired, and already accepted invitations', async () => {
    const missingPrisma = {
      workspaceInvitation: {
        findUnique: async () => null,
      },
    } as unknown as PrismaService;
    const { service: missingService } = createService(missingPrisma);

    await expect(
      missingService.acceptInvitation('missing', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toMatchObject({ message: INVITATION_ERRORS.notFound });

    const acceptedPrisma = {
      workspaceInvitation: {
        findUnique: async () => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: null,
          role: WorkspaceRole.MEMBER,
          token: 'token-1',
          acceptedAt: new Date(),
          expiresAt: new Date(Date.now() + 60_000),
        }),
      },
    } as unknown as PrismaService;
    const { service: acceptedService } = createService(acceptedPrisma);

    await expect(
      acceptedService.acceptInvitation('token-1', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toMatchObject({ message: INVITATION_ERRORS.alreadyAccepted });

    const expiredPrisma = {
      workspaceInvitation: {
        findUnique: async () => ({
          id: 'invite-1',
          workspaceId: 'ws-1',
          email: null,
          role: WorkspaceRole.MEMBER,
          token: 'token-1',
          acceptedAt: null,
          expiresAt: new Date(Date.now() - 60_000),
        }),
      },
    } as unknown as PrismaService;
    const { service: expiredService } = createService(expiredPrisma);

    await expect(
      expiredService.acceptInvitation('token-1', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toMatchObject({ message: INVITATION_ERRORS.expired });
  });

  it('returns an Italian conflict when the user is already a member', async () => {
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
            updateMany: async () => ({ count: 1 }),
          },
          workspaceMember: {
            findUnique: async () => ({ id: 'member-2' }),
          },
        }),
    } as unknown as PrismaService;

    const { service } = createService(prisma);

    await expect(
      service.acceptInvitation('token-1', { id: 'user-2', email: 'guest@balance.local' }),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      message: INVITATION_ERRORS.alreadyMember,
    });
  });
});
