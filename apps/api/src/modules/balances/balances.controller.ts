import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  WorkspaceRole,
  createSettlementSchema,
  type CreateSettlementInput,
} from '@balance/shared';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import { BalancesService } from './balances.service.js';
import {
  CreateSettlementDto,
  SettlementDto,
  WorkspaceBalancesDto,
} from './dto/balances.dto.js';

@ApiTags('balances')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId')
export class BalancesController {
  constructor(private readonly balancesService: BalancesService) {}

  @Get('balances')
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: WorkspaceBalancesDto })
  getBalances(@Param('workspaceId', ParseUUIDPipe) workspaceId: string) {
    return this.balancesService.getBalances(workspaceId);
  }

  @Get('settlements')
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiOkResponse({ type: SettlementDto, isArray: true })
  listSettlements(@Param('workspaceId', ParseUUIDPipe) workspaceId: string) {
    return this.balancesService.listSettlements(workspaceId);
  }

  @Post('settlements')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: SettlementDto })
  createSettlement(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createSettlementSchema)) body: CreateSettlementDto,
  ) {
    return this.balancesService.createSettlement(
      workspaceId,
      user.id,
      body as CreateSettlementInput,
    );
  }

  @Delete('settlements/:settlementId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  removeSettlement(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('settlementId', ParseUUIDPipe) settlementId: string,
  ) {
    return this.balancesService.removeSettlement(workspaceId, settlementId);
  }
}
