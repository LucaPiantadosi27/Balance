import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasWorkspaceRole, uuidSchema, type WorkspaceRole } from '@balance/shared';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { WORKSPACE_ROLE_KEY } from './workspace-role.decorator.js';

export interface WorkspaceMembershipContext {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

@Injectable()
export class WorkspaceRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRole =
      this.reflector.getAllAndOverride<WorkspaceRole>(WORKSPACE_ROLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'VIEWER';

    const request = context.switchToHttp().getRequest<
      Request & {
        user?: AuthenticatedUser;
        workspaceMembership?: WorkspaceMembershipContext;
      }
    >();

    const user = request.user;
    const workspaceId = request.params.workspaceId;

    if (!user || typeof workspaceId !== 'string' || workspaceId.length === 0) {
      throw new ForbiddenException('Workspace membership required');
    }

    if (!uuidSchema.safeParse(workspaceId).success) {
      throw new BadRequestException('workspaceId must be a valid UUID');
    }

    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: user.id,
        },
      },
    });

    if (!membership || !hasWorkspaceRole(membership.role, requiredRole)) {
      throw new ForbiddenException('Insufficient workspace role');
    }

    request.workspaceMembership = {
      id: membership.id,
      workspaceId: membership.workspaceId,
      userId: membership.userId,
      role: membership.role,
    };

    return true;
  }
}
