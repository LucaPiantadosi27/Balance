import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  WorkspaceRole,
  confirmSubscriptionSchema,
  createSubscriptionSchema,
  listSubscriptionsQuerySchema,
  updateSubscriptionSchema,
  type ConfirmSubscriptionInput,
  type CreateSubscriptionInput,
  type ListSubscriptionsQuery,
  type UpdateSubscriptionInput,
} from '@balance/shared';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { TransactionDto } from '../transactions/dto/transaction.dto.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import {
  ConfirmSubscriptionDto,
  CreateSubscriptionDto,
  SubscriptionDto,
  SubscriptionListResponseDto,
  UpdateSubscriptionDto,
} from './dto/subscription.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

@ApiTags('subscriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiOkResponse({ type: SubscriptionListResponseDto })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listSubscriptionsQuerySchema)) query: ListSubscriptionsQuery,
  ) {
    return this.subscriptionsService.list(workspaceId, query);
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: SubscriptionDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body(new ZodValidationPipe(createSubscriptionSchema)) body: CreateSubscriptionDto,
  ) {
    return this.subscriptionsService.create(workspaceId, body as CreateSubscriptionInput);
  }

  @Get(':subscriptionId')
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: SubscriptionDto })
  getById(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
  ) {
    return this.subscriptionsService.getById(workspaceId, subscriptionId);
  }

  @Patch(':subscriptionId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: SubscriptionDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body(new ZodValidationPipe(updateSubscriptionSchema)) body: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.update(
      workspaceId,
      subscriptionId,
      body as UpdateSubscriptionInput,
    );
  }

  @Delete(':subscriptionId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
  ) {
    return this.subscriptionsService.remove(workspaceId, subscriptionId);
  }

  @Post(':subscriptionId/confirm')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: TransactionDto })
  confirm(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(confirmSubscriptionSchema)) body: ConfirmSubscriptionDto,
  ) {
    return this.subscriptionsService.confirm(
      workspaceId,
      subscriptionId,
      user.id,
      body as ConfirmSubscriptionInput,
    );
  }
}
