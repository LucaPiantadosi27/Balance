import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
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
import { MailService } from '../mail/mail.service.js';
import { seedDefaultCategories } from './default-categories.js';

const DEFAULT_INVITE_TTL_MS = 7 * 86_400_000;
const DEFAULT_SHARED_COLOR = '#1D4ED8';
const DEFAULT_SHARED_ICON = 'users';

export const INVITATION_ERRORS = {
  personalWorkspace: 'Gli inviti non sono consentiti sui workspace PERSONALI',
  ownerRole: 'Gli inviti non possono assegnare il ruolo OWNER',
  adminInvite: 'Solo un OWNER può invitare un ADMIN',
  expiryInFuture: 'La scadenza dell\'invito deve essere nel futuro',
  notFound: 'Invito non trovato',
  alreadyAccepted: 'Invito già accettato',
  expired: 'Invito scaduto',
  emailMismatch: 'L\'email dell\'invito non corrisponde all\'utente autenticato',
  alreadyMember: 'Sei già membro di questo workspace',
} as const;

@Injectable()
export class WorkspacesService {
  private readonly logger = new Logger(WorkspacesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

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
      throw new BadRequestException(INVITATION_ERRORS.personalWorkspace);
    }

    const role = input.role ?? WorkspaceRole.MEMBER;
    if (role === WorkspaceRole.OWNER) {
      throw new ForbiddenException(INVITATION_ERRORS.ownerRole);
    }
    if (role === WorkspaceRole.ADMIN && actorRole !== WorkspaceRole.OWNER) {
      throw new ForbiddenException(INVITATION_ERRORS.adminInvite);
    }

    const expiresAt = input.expiresAt
      ? new Date(input.expiresAt)
      : new Date(Date.now() + DEFAULT_INVITE_TTL_MS);

    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      throw new ConflictException(INVITATION_ERRORS.expiryInFuture);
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

    const created = this.toInvitation(invitation);
    const email = input.email?.trim();
    if (email) {
      await this.sendInvitationEmail({
        invitedById,
        workspaceName: workspace.name,
        email,
        role: invitation.role,
        inviteUrl: created.inviteUrl,
      });
    }

    return created;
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
      throw new NotFoundException(INVITATION_ERRORS.notFound);
    }
    if (invitation.acceptedAt) {
      throw new ConflictException(INVITATION_ERRORS.alreadyAccepted);
    }
    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new ConflictException(INVITATION_ERRORS.expired);
    }
    if (invitation.email && invitation.email !== user.email) {
      throw new ForbiddenException(INVITATION_ERRORS.emailMismatch);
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
          throw new NotFoundException(INVITATION_ERRORS.notFound);
        }
        if (current.acceptedAt) {
          throw new ConflictException(INVITATION_ERRORS.alreadyAccepted);
        }
        throw new ConflictException(INVITATION_ERRORS.expired);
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
        throw new ConflictException(INVITATION_ERRORS.alreadyMember);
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

  private async sendInvitationEmail(input: {
    invitedById: string;
    workspaceName: string;
    email: string;
    role: string;
    inviteUrl: string;
  }) {
    try {
      const inviter = await this.prisma.user.findUnique({
        where: { id: input.invitedById },
        select: { name: true },
      });

      await this.mailService.sendWorkspaceInvitation({
        to: input.email,
        workspaceName: input.workspaceName,
        role: input.role,
        inviterName: inviter?.name,
        inviteUrl: input.inviteUrl,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to send workspace invitation email: ${detail}`);
    }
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
