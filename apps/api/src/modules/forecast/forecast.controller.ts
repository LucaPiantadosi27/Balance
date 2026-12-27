import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  WorkspaceRole,
  forecastQuerySchema,
  type ForecastQuery,
} from '@balance/shared';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import { ForecastResponseDto } from './dto/forecast.dto.js';
import { ForecastService } from './forecast.service.js';

@ApiTags('forecast')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/forecast')
export class ForecastController {
  constructor(private readonly forecastService: ForecastService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'months', required: false, enum: [3, 6, 12], example: 6 })
  @ApiOkResponse({ type: ForecastResponseDto })
  getForecast(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(forecastQuerySchema)) query: ForecastQuery,
  ) {
    return this.forecastService.getForecast(workspaceId, query);
  }
}
