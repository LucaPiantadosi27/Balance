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
  ReminderPriority,
  WorkspaceRole,
  completeReminderSchema,
  createReminderSchema,
  listRemindersQuerySchema,
  updateReminderSchema,
  type CompleteReminderInput,
  type CreateReminderInput,
  type ListRemindersQuery,
  type UpdateReminderInput,
} from '@balance/shared';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import {
  CompleteReminderDto,
  CreateReminderDto,
  ReminderDto,
  UpdateReminderDto,
} from './dto/reminder.dto.js';
import { RemindersService } from './reminders.service.js';

@ApiTags('reminders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/reminders')
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'COMPLETED', 'ALL'] })
  @ApiQuery({ name: 'priority', required: false, enum: ReminderPriority })
  @ApiQuery({ name: 'assignedToUserId', required: false })
  @ApiOkResponse({ type: ReminderDto, isArray: true })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listRemindersQuerySchema)) query: ListRemindersQuery,
  ) {
    return this.remindersService.list(workspaceId, query);
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: ReminderDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body(new ZodValidationPipe(createReminderSchema)) body: CreateReminderDto,
  ) {
    return this.remindersService.create(workspaceId, body as CreateReminderInput);
  }

  @Patch(':reminderId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: ReminderDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @Body(new ZodValidationPipe(updateReminderSchema)) body: UpdateReminderDto,
  ) {
    return this.remindersService.update(workspaceId, reminderId, body as UpdateReminderInput);
  }

  @Post(':reminderId/complete')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: ReminderDto })
  complete(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @Body(new ZodValidationPipe(completeReminderSchema)) body: CompleteReminderDto,
  ) {
    return this.remindersService.complete(workspaceId, reminderId, body as CompleteReminderInput);
  }

  @Delete(':reminderId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
  ) {
    return this.remindersService.remove(workspaceId, reminderId);
  }
}
