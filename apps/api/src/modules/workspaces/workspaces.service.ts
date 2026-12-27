import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  WorkspaceRole,
  WorkspaceType,
  hasWorkspaceRole,
  type CreateInvitationInput,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
  type UpdateWorkspaceMemberInput,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { createInvitationToken } from '../auth/auth.tokens.js';
import { seedDefaultCategories } from './default-categories.js';

const DEFAULT_INVITE_TTL_MS = 7 * 86_400_000;
const DEFAULT_SHARED_COLOR = '#1D4ED8';
const DEFAULT_SHARED_ICON = 'users';

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: { workspace: true },
      orderBy: { joinedAt: 'asc' },
    });

    return memberships.map((membership) => this.toSummary(membership.workspace, membership.role));
  }

  async createShared(userId: string, input: CreateWorkspaceInput) {
    const workspace = await this.prisma.$transaction(async (tx) => {
      const created = await tx.workspace.create({
        data: {
          name: input.name,
          type: WorkspaceType.SHARED,
          currency: input.currency ?? 'EUR',
          color: input.color ?? DEFAULT_SHARED_COLOR,
          icon: input.icon ?? DEFAULT_SHARED_ICON,
          createdById: userId,
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: created.id,
          userId,
          role: WorkspaceRole.OWNER,
        },
      });

      await seedDefaultCategories(tx, created.id);
      return created;
    });

    return this.toSummary(workspace, WorkspaceRole.OWNER);
  }

  async getById(workspaceId: string, role: WorkspaceRole) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    return this.toSummary(workspace, role);
  }

  async update(workspaceId: string, role: WorkspaceRole, input: UpdateWorkspaceInput) {
    const workspace = await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        name: input.name,
        currency: input.currency,
        color: input.color,
        icon: input.icon,
      },
    });
    return this.toSummary(workspace, role);
  }

  async listMembers(workspaceId: string) {
    const members = await this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: true },
      orderBy: { joinedAt: 'asc' },
    });

    return members.map((member) => ({
      id: member.id,
      userId: member.userId,
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
      email: member.user.email,
      name: member.user.name,
      avatarUrl: member.user.avatarUrl,
    }));
  }

  async updateMember(
    workspaceId: string,
    memberId: string,
    actorRole: WorkspaceRole,
    input: UpdateWorkspaceMemberInput,
  ) {
    const member = await this.requireMember(workspaceId, memberId);
    this.assertCanManageMember(actorRole, member.role, input.role);

    if (member.role === WorkspaceRole.OWNER && input.role !== WorkspaceRole.OWNER) {
      await this.assertNotLastOwner(workspaceId);
    }

    const updated = await this.prisma.workspaceMember.update({
      where: { id: member.id },
      data: { role: input.role },
      include: { user: true },
    });

    return {
      id: updated.id,
      userId: updated.userId,
      role: updated.role,
      joinedAt: updated.joinedAt.toISOString(),
      email: updated.user.email,
      name: updated.user.name,
      avatarUrl: updated.user.avatarUrl,
    };
  }

  async removeMember(workspaceId: string, memberId: string, actorRole: WorkspaceRole) {
    const member = await this.requireMember(workspaceId, memberId);
    this.assertCanManageMember(actorRole, member.role);

    if (member.role === WorkspaceRole.OWNER) {
      await this.assertNotLastOwner(workspaceId);
    }

    await this.prisma.workspaceMember.delete({ where: { id: member.id } });
  }

  async createInvitation(
    workspaceId: string,
    invitedById: string,
    actorRole: WorkspaceRole,
    input: CreateInvitationInput,
  ) {
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
    if (workspace.type === WorkspaceType.PERSONAL) {
      throw new BadRequestException('Invitations are not allowed on PERSONAL workspaces');
    }

    const role = input.role ?? WorkspaceRole.MEMBER;
    if (role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Invitations cannot grant the OWNER role');
    }
    if (role === WorkspaceRole.ADMIN && actorRole !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only an OWNER can invite an ADMIN');
    }

    const expiresAt = input.expiresAt
      ? new Date(input.expiresAt)
      : new Date(Date.now() + DEFAULT_INVITE_TTL_MS);

    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      throw new ConflictException('Invitation expiry must be in the future');
    }

    const invitation = await this.prisma.workspaceInvitation.create({
      data: {
        workspaceId,
        email: input.email,
        role,
        token: createInvitationToken(),
        invitedById,
        expiresAt,
      },
    });

    return this.toInvitation(invitation);
  }

  async listInvitations(workspaceId: string) {
    const invitations = await this.prisma.workspaceInvitation.findMany({
      where: {
        workspaceId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((invitation) => this.toInvitation(invitation));
  }

  async acceptInvitation(token: string, user: { id: string; email: string }) {
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { token },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    if (invitation.acceptedAt) {
      throw new ConflictException('Invitation already accepted');
    }
    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new ConflictException('Invitation expired');
    }
    if (invitation.email && invitation.email !== user.email) {
      throw new ForbiddenException('Invitation email does not match the authenticated user');
    }

    const membership = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });

      if (claimed.count !== 1) {
        const current = await tx.workspaceInvitation.findUnique({ where: { id: invitation.id } });
        if (!current) {
          throw new NotFoundException('Invitation not found');
        }
        if (current.acceptedAt) {
          throw new ConflictException('Invitation already accepted');
        }
        throw new ConflictException('Invitation expired');
      }

      const existing = await tx.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: user.id,
          },
        },
      });
      if (existing) {
        throw new ConflictException('Already a member of this workspace');
      }

      return tx.workspaceMember.create({
        data: {
          workspaceId: invitation.workspaceId,
          userId: user.id,
          role: invitation.role,
        },
      });
    });

    const workspace = await this.prisma.workspace.findUniqueOrThrow({
      where: { id: invitation.workspaceId },
    });

    return this.toSummary(workspace, membership.role);
  }

  private async requireMember(workspaceId: string, memberId: string) {
    const member = await this.prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }
    return member;
  }

  private async assertNotLastOwner(workspaceId: string) {
    const ownerCount = await this.prisma.workspaceMember.count({
      where: { workspaceId, role: WorkspaceRole.OWNER },
    });
    if (ownerCount <= 1) {
      throw new ConflictException('Cannot remove or demote the last OWNER');
    }
  }

  private assertCanManageMember(
    actorRole: WorkspaceRole,
    targetRole: WorkspaceRole,
    nextRole?: WorkspaceRole,
  ) {
    if (targetRole === WorkspaceRole.OWNER && actorRole !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only an OWNER can manage another OWNER');
    }
    if (nextRole === WorkspaceRole.OWNER && actorRole !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only an OWNER can assign the OWNER role');
    }
    if (!hasWorkspaceRole(actorRole, WorkspaceRole.ADMIN)) {
      throw new ForbiddenException('Insufficient workspace role');
    }
  }

  private toSummary(
    workspace: {
      id: string;
      name: string;
      type: string;
      currency: string;
      color: string;
      icon: string;
      createdAt: Date;
      updatedAt: Date;
    },
    role: WorkspaceRole,
  ) {
    return {
      id: workspace.id,
      name: workspace.name,
      type: workspace.type,
      currency: workspace.currency,
      color: workspace.color,
      icon: workspace.icon,
      role,
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  private toInvitation(invitation: {
    id: string;
    workspaceId: string;
    email: string | null;
    role: string;
    token: string;
    expiresAt: Date;
    acceptedAt: Date | null;
    createdAt: Date;
  }) {
    const appUrl = (process.env.APP_URL ?? process.env.CORS_ORIGIN ?? 'http://localhost:4200').replace(
      /\/$/,
      '',
    );

    return {
      id: invitation.id,
      workspaceId: invitation.workspaceId,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      inviteUrl: `${appUrl}/invite/${invitation.token}`,
      expiresAt: invitation.expiresAt.toISOString(),
      acceptedAt: invitation.acceptedAt ? invitation.acceptedAt.toISOString() : null,
      createdAt: invitation.createdAt.toISOString(),
    };
  }
}
