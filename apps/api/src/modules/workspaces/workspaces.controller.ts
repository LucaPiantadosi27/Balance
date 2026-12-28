import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  WorkspaceRole,
  createInvitationSchema,
  createWorkspaceSchema,
  updateWorkspaceMemberSchema,
  updateWorkspaceSchema,
  type CreateInvitationInput,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
  type UpdateWorkspaceMemberInput,
} from '@balance/shared';
import type { Request } from 'express';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CreateInvitationDto,
  CreateWorkspaceDto,
  InvitationDto,
  UpdateWorkspaceDto,
  UpdateWorkspaceMemberDto,
  WorkspaceMemberDto,
  WorkspaceSummaryDto,
} from './dto/workspace.dto.js';
import { RequireWorkspaceRole } from './workspace-role.decorator.js';
import {
  WorkspaceRoleGuard,
  type WorkspaceMembershipContext,
} from './workspace-role.guard.js';
import { WorkspacesService } from './workspaces.service.js';

type WorkspaceRequest = Request & { workspaceMembership?: WorkspaceMembershipContext };

@ApiTags('workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Get()
  @ApiOkResponse({ type: WorkspaceSummaryDto, isArray: true })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.workspacesService.listForUser(user.id);
  }

  @Post()
  @ApiCreatedResponse({ type: WorkspaceSummaryDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createWorkspaceSchema)) body: CreateWorkspaceDto,
  ) {
    return this.workspacesService.createShared(user.id, body as CreateWorkspaceInput);
  }

  @Post('invitations/:token/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: WorkspaceSummaryDto })
  acceptInvitation(@CurrentUser() user: AuthenticatedUser, @Param('token') token: string) {
    return this.workspacesService.acceptInvitation(token, user);
  }

  @Get(':workspaceId')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: WorkspaceSummaryDto })
  getById(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Req() request: WorkspaceRequest,
  ) {
    return this.workspacesService.getById(workspaceId, request.workspaceMembership!.role);
  }

  @Patch(':workspaceId')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.ADMIN)
  @ApiOkResponse({ type: WorkspaceSummaryDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Req() request: WorkspaceRequest,
    @Body(new ZodValidationPipe(updateWorkspaceSchema)) body: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.update(
      workspaceId,
      request.workspaceMembership!.role,
      body as UpdateWorkspaceInput,
    );
  }

  @Get(':workspaceId/members')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: WorkspaceMemberDto, isArray: true })
  listMembers(@Param('workspaceId', ParseUUIDPipe) workspaceId: string) {
    return this.workspacesService.listMembers(workspaceId);
  }

  @Patch(':workspaceId/members/:memberId')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.ADMIN)
  @ApiOkResponse({ type: WorkspaceMemberDto })
  updateMember(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Req() request: WorkspaceRequest,
    @Body(new ZodValidationPipe(updateWorkspaceMemberSchema)) body: UpdateWorkspaceMemberDto,
  ) {
    return this.workspacesService.updateMember(
      workspaceId,
      memberId,
      request.workspaceMembership!.role,
      body as UpdateWorkspaceMemberInput,
    );
  }

  @Delete(':workspaceId/members/:memberId')
  @HttpCode(204)
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.ADMIN)
  removeMember(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Req() request: WorkspaceRequest,
  ) {
    return this.workspacesService.removeMember(
      workspaceId,
      memberId,
      request.workspaceMembership!.role,
    );
  }

  @Post(':workspaceId/invitations')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.ADMIN)
  @ApiCreatedResponse({ type: InvitationDto })
  createInvitation(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: WorkspaceRequest,
    @Body(new ZodValidationPipe(createInvitationSchema)) body: CreateInvitationDto,
  ) {
    return this.workspacesService.createInvitation(
      workspaceId,
      user.id,
      request.workspaceMembership!.role,
      body as CreateInvitationInput,
    );
  }

  @Get(':workspaceId/invitations')
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole(WorkspaceRole.ADMIN)
  @ApiOkResponse({ type: InvitationDto, isArray: true })
  listInvitations(@Param('workspaceId', ParseUUIDPipe) workspaceId: string) {
    return this.workspacesService.listInvitations(workspaceId);
  }
}
