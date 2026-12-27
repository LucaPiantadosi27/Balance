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
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
  type CreateAccountInput,
  type ListAccountsQuery,
  type UpdateAccountInput,
} from '@balance/shared';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import { AccountsService } from './accounts.service.js';
import { AccountDto, CreateAccountDto, UpdateAccountDto } from './dto/account.dto.js';

@ApiTags('accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  @ApiOkResponse({ type: AccountDto, isArray: true })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listAccountsQuerySchema)) query: ListAccountsQuery,
  ) {
    return this.accountsService.list(workspaceId, query.includeArchived ?? false);
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: AccountDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body(new ZodValidationPipe(createAccountSchema)) body: CreateAccountDto,
  ) {
    return this.accountsService.create(workspaceId, body as CreateAccountInput);
  }

  @Get(':accountId')
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: AccountDto })
  getById(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ) {
    return this.accountsService.getById(workspaceId, accountId);
  }

  @Patch(':accountId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: AccountDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body(new ZodValidationPipe(updateAccountSchema)) body: UpdateAccountDto,
  ) {
    return this.accountsService.update(workspaceId, accountId, body as UpdateAccountInput);
  }

  @Delete(':accountId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ) {
    return this.accountsService.remove(workspaceId, accountId);
  }
}
