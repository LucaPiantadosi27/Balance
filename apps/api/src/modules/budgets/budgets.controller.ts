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
  BudgetPeriod,
  WorkspaceRole,
  createBudgetSchema,
  listBudgetsQuerySchema,
  updateBudgetSchema,
  type CreateBudgetInput,
  type ListBudgetsQuery,
  type UpdateBudgetInput,
} from '@balance/shared';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import { BudgetsService } from './budgets.service.js';
import { BudgetStatusDto, CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto.js';

@ApiTags('budgets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'period', required: false, enum: BudgetPeriod })
  @ApiQuery({ name: 'referenceDate', required: false })
  @ApiOkResponse({ type: BudgetStatusDto, isArray: true })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listBudgetsQuerySchema)) query: ListBudgetsQuery,
  ) {
    return this.budgetsService.list(workspaceId, query);
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: BudgetStatusDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body(new ZodValidationPipe(createBudgetSchema)) body: CreateBudgetDto,
  ) {
    return this.budgetsService.create(workspaceId, body as CreateBudgetInput);
  }

  @Patch(':budgetId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: BudgetStatusDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
    @Body(new ZodValidationPipe(updateBudgetSchema)) body: UpdateBudgetDto,
  ) {
    return this.budgetsService.update(workspaceId, budgetId, body as UpdateBudgetInput);
  }

  @Delete(':budgetId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('budgetId', ParseUUIDPipe) budgetId: string,
  ) {
    return this.budgetsService.remove(workspaceId, budgetId);
  }
}
