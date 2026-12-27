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
  TransactionStatus,
  TransactionType,
  WorkspaceRole,
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
  type CreateTransactionInput,
  type ListTransactionsQuery,
  type UpdateTransactionInput,
} from '@balance/shared';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import {
  CreateTransactionDto,
  TransactionDto,
  TransactionListDto,
  UpdateTransactionDto,
} from './dto/transaction.dto.js';
import { TransactionsService } from './transactions.service.js';

@ApiTags('transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'type', required: false, enum: TransactionType })
  @ApiQuery({ name: 'status', required: false, enum: TransactionStatus })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'accountId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiOkResponse({ type: TransactionListDto })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listTransactionsQuerySchema)) query: ListTransactionsQuery,
  ) {
    return this.transactionsService.list(workspaceId, query);
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: TransactionDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionDto,
  ) {
    return this.transactionsService.create(workspaceId, user.id, body as CreateTransactionInput);
  }

  @Get(':transactionId')
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: TransactionDto })
  getById(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
  ) {
    return this.transactionsService.getById(workspaceId, transactionId);
  }

  @Patch(':transactionId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: TransactionDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateTransactionSchema)) body: UpdateTransactionDto,
  ) {
    return this.transactionsService.update(
      workspaceId,
      transactionId,
      user.id,
      body as UpdateTransactionInput,
    );
  }

  @Delete(':transactionId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
  ) {
    return this.transactionsService.remove(workspaceId, transactionId);
  }
}
