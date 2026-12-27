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
  CategoryKind,
  WorkspaceRole,
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type ListCategoriesQuery,
  type UpdateCategoryInput,
} from '@balance/shared';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequireWorkspaceRole } from '../workspaces/workspace-role.decorator.js';
import { WorkspaceRoleGuard } from '../workspaces/workspace-role.guard.js';
import { CategoriesService } from './categories.service.js';
import { CategoryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

@ApiTags('categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @RequireWorkspaceRole(WorkspaceRole.VIEWER)
  @ApiQuery({ name: 'kind', required: false, enum: CategoryKind })
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  @ApiOkResponse({ type: CategoryDto, isArray: true })
  list(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query(new ZodValidationPipe(listCategoriesQuerySchema)) query: ListCategoriesQuery,
  ) {
    return this.categoriesService.list(workspaceId, {
      kind: query.kind,
      includeArchived: query.includeArchived ?? false,
    });
  }

  @Post()
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiCreatedResponse({ type: CategoryDto })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body(new ZodValidationPipe(createCategorySchema)) body: CreateCategoryDto,
  ) {
    return this.categoriesService.create(workspaceId, body as CreateCategoryInput);
  }

  @Patch(':categoryId')
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiOkResponse({ type: CategoryDto })
  update(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(workspaceId, categoryId, body as UpdateCategoryInput);
  }

  @Delete(':categoryId')
  @HttpCode(204)
  @RequireWorkspaceRole(WorkspaceRole.MEMBER)
  @ApiNoContentResponse()
  remove(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
  ) {
    return this.categoriesService.remove(workspaceId, categoryId);
  }
}
