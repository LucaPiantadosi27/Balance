import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CategoryDto,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@balance/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

const DEFAULT_CATEGORY_ICON = 'tag';
const DEFAULT_CATEGORY_COLOR = '#64748B';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    workspaceId: string,
    options: { kind?: CategoryDto['kind']; includeArchived?: boolean } = {},
  ): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({
      where: {
        workspaceId,
        ...(options.kind ? { kind: options.kind } : {}),
        ...(options.includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [{ kind: 'asc' }, { name: 'asc' }],
    });

    return categories.map((category) => this.toDto(category));
  }

  async create(workspaceId: string, input: CreateCategoryInput): Promise<CategoryDto> {
    if (input.parentId) {
      await this.assertValidParent(workspaceId, input.parentId, input.kind);
    }

    const category = await this.prisma.category.create({
      data: {
        workspaceId,
        name: input.name,
        kind: input.kind,
        parentId: input.parentId ?? null,
        icon: input.icon ?? DEFAULT_CATEGORY_ICON,
        color: input.color ?? DEFAULT_CATEGORY_COLOR,
      },
    });

    return this.toDto(category);
  }

  async update(
    workspaceId: string,
    categoryId: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryDto> {
    const category = await this.requireCategory(workspaceId, categoryId);

    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === categoryId) {
        throw new BadRequestException('A category cannot be its own parent');
      }
      await this.assertValidParent(workspaceId, input.parentId, category.kind);
      await this.assertNoCycle(categoryId, input.parentId);
    }

    const updated = await this.prisma.category.update({
      where: { id: categoryId },
      data: {
        name: input.name,
        parentId: input.parentId === undefined ? undefined : input.parentId,
        icon: input.icon,
        color: input.color,
        isArchived: input.isArchived,
      },
    });

    return this.toDto(updated);
  }

  async remove(workspaceId: string, categoryId: string): Promise<void> {
    await this.requireCategory(workspaceId, categoryId);

    const [transactionCount, childCount, subscriptionCount, budgetCount] = await Promise.all([
      this.prisma.transaction.count({ where: { workspaceId, categoryId } }),
      this.prisma.category.count({ where: { workspaceId, parentId: categoryId } }),
      this.prisma.subscription.count({ where: { workspaceId, categoryId } }),
      this.prisma.budget.count({ where: { workspaceId, categoryId } }),
    ]);

    if (transactionCount > 0 || childCount > 0 || subscriptionCount > 0 || budgetCount > 0) {
      await this.prisma.category.update({
        where: { id: categoryId },
        data: { isArchived: true },
      });
      return;
    }

    await this.prisma.category.delete({ where: { id: categoryId } });
  }

  private async requireCategory(workspaceId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, workspaceId },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  private async assertValidParent(
    workspaceId: string,
    parentId: string,
    kind: CategoryDto['kind'],
  ) {
    const parent = await this.prisma.category.findFirst({
      where: { id: parentId, workspaceId },
    });
    if (!parent) {
      throw new BadRequestException('parentId must belong to the same workspace');
    }
    if (parent.kind !== kind) {
      throw new BadRequestException('parentId must have the same kind');
    }
  }

  private async assertNoCycle(categoryId: string, parentId: string) {
    let currentId: string | null = parentId;
    const visited = new Set<string>();

    while (currentId) {
      if (currentId === categoryId) {
        throw new BadRequestException('Category parent hierarchy cannot be circular');
      }
      if (visited.has(currentId)) {
        throw new BadRequestException('Category parent hierarchy cannot be circular');
      }
      visited.add(currentId);
      const current: { parentId: string | null } | null = await this.prisma.category.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      });
      currentId = current?.parentId ?? null;
    }
  }

  private toDto(category: {
    id: string;
    workspaceId: string;
    parentId: string | null;
    name: string;
    kind: CategoryDto['kind'];
    icon: string;
    color: string;
    isArchived: boolean;
  }): CategoryDto {
    return {
      id: category.id,
      workspaceId: category.workspaceId,
      parentId: category.parentId,
      name: category.name,
      kind: category.kind,
      icon: category.icon,
      color: category.color,
      isArchived: category.isArchived,
    };
  }
}
